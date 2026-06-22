use rusqlite::Connection;
use rust_decimal::prelude::*;
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use std::path::Path;

// ── TWA (Time-Weighted Average) ───────────────────────────────────────────────

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TwaEntry {
    pub duration_hours: f64,
    pub concentration: String,
    pub unit: String, // "ppm" | "mg/m3"
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TwaStatus {
    Safe,
    Over,
    AtLimit,
    Unknown,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TwaResult {
    pub twa_value: String,
    pub unit: String,
    pub total_hours: String,
    /// Comparison against HSE EH40 WEL LTEL (8-hour TWA).
    pub ltel_status: TwaStatus,
    /// HSE WEL LTEL in the user's chosen unit. None when substance has no LTEL in that unit.
    pub ltel_limit: Option<String>,
}

pub fn compute_twa(
    db_path: &Path,
    cas_number: Option<&str>,
    entries: &[TwaEntry],
) -> Result<TwaResult, String> {
    if entries.is_empty() {
        return Err("No entries provided".into());
    }

    let unit = &entries[0].unit;
    if entries.iter().any(|e| &e.unit != unit) {
        return Err("All entries must use the same unit (ppm or mg/m3)".into());
    }

    let mut sum = Decimal::ZERO;
    let mut total_hours = Decimal::ZERO;

    for entry in entries {
        let duration = Decimal::from_f64(entry.duration_hours).ok_or("Invalid duration")?;
        let conc = parse_concentration(&entry.concentration)?;
        sum += conc * duration;
        total_hours += duration;
    }

    if total_hours.is_zero() {
        return Err("Total duration cannot be zero".into());
    }

    let eight = Decimal::from(8u32);
    let twa = sum / eight;

    let (ltel_status, ltel_limit) = if let Some(cas) = cas_number {
        match Connection::open(db_path).and_then(|conn| {
            conn.query_row(
                "SELECT wel_ltel_ppm, wel_ltel_mg_m3 FROM substances_uk WHERE cas_number = ?1",
                rusqlite::params![cas],
                |row| Ok((row.get::<_, Option<f64>>(0)?, row.get::<_, Option<f64>>(1)?)),
            )
        }) {
            Ok((ltel_ppm, ltel_mg_m3)) => {
                let is_ppm = unit == "ppm";
                let ltel_raw = if is_ppm { ltel_ppm } else { ltel_mg_m3 };
                let ltel_dec = ltel_raw.and_then(|v| Decimal::from_f64(v));
                let ltel_str = ltel_dec.map(format_decimal);
                let classify = |limit: Option<Decimal>| match limit {
                    None => TwaStatus::Unknown,
                    Some(lim) if twa < lim => TwaStatus::Safe,
                    Some(lim) if twa == lim => TwaStatus::AtLimit,
                    _ => TwaStatus::Over,
                };
                (classify(ltel_dec), ltel_str)
            }
            Err(_) => (TwaStatus::Unknown, None),
        }
    } else {
        (TwaStatus::Unknown, None)
    };

    Ok(TwaResult {
        twa_value: format_decimal(twa),
        unit: unit.clone(),
        total_hours: format_decimal(total_hours),
        ltel_status,
        ltel_limit,
    })
}

// ── Mixture (HSE COSHH Schedule 2a ∑Cᵢ/LTELᵢ ≤ 1) ──────────────────────────

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MixtureEntry {
    pub cas_number: String,
    pub twa_value: String,
    pub unit: String, // "ppm" | "mg/m3"
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MixtureComponent {
    pub cas_number: String,
    pub name: String,
    pub twa_value: String,
    pub limit_used: String,
    pub ratio: String,
    pub unit: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MixtureResult {
    pub mixture_ratio: String,
    pub is_over_limit: bool,
    pub components: Vec<MixtureComponent>,
    pub missing_limits: Vec<String>,
}

pub fn compute_mixture(
    db_path: &Path,
    entries: &[MixtureEntry],
) -> Result<MixtureResult, String> {
    if entries.is_empty() {
        return Err("No mixture components provided".into());
    }

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    let mut components = Vec::new();
    let mut missing_limits = Vec::new();
    let mut total_ratio = Decimal::ZERO;

    for entry in entries {
        let (name, ltel_ppm, ltel_mg_m3) = fetch_ltel(&conn, &entry.cas_number)?;
        let twa = parse_concentration(&entry.twa_value)?;

        let ltel_raw = match entry.unit.as_str() {
            "ppm" => ltel_ppm,
            _ => ltel_mg_m3,
        };

        let limit_val = match ltel_raw.and_then(|v| Decimal::from_f64(v)) {
            Some(v) if v > Decimal::ZERO => v,
            _ => {
                missing_limits.push(entry.cas_number.clone());
                continue;
            }
        };

        let ratio = twa / limit_val;
        total_ratio += ratio;

        components.push(MixtureComponent {
            cas_number: entry.cas_number.clone(),
            name,
            twa_value: entry.twa_value.clone(),
            limit_used: format_decimal(limit_val),
            ratio: format!("{:.4}", ratio),
            unit: entry.unit.clone(),
        });
    }

    Ok(MixtureResult {
        mixture_ratio: format!("{:.4}", total_ratio),
        is_over_limit: total_ratio > Decimal::ONE,
        components,
        missing_limits,
    })
}

// ── helpers ───────────────────────────────────────────────────────────────────

fn parse_concentration(raw: &str) -> Result<Decimal, String> {
    let cleaned = raw
        .trim()
        .split_whitespace()
        .next()
        .unwrap_or(raw)
        .replace(',', "");
    Decimal::from_str(&cleaned).map_err(|_| format!("Cannot parse concentration: '{}'", raw))
}

fn fetch_ltel(
    conn: &Connection,
    cas_number: &str,
) -> Result<(String, Option<f64>, Option<f64>), String> {
    conn.query_row(
        "SELECT name, wel_ltel_ppm, wel_ltel_mg_m3 FROM substances_uk WHERE cas_number = ?1",
        rusqlite::params![cas_number],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )
    .map_err(|e| format!("Substance not found ({}): {}", cas_number, e))
}

fn format_decimal(d: Decimal) -> String {
    let s = format!("{:.4}", d);
    let s = s.trim_end_matches('0');
    let s = s.trim_end_matches('.');
    s.to_string()
}
