use rusqlite::{Connection, OptionalExtension, Result as SqlResult};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ChemicalSummary {
    pub cas_number: String,
    pub name: String,
    pub synonyms: Option<String>,
    pub formula: Option<String>,
    pub wel_ltel_ppm: Option<f64>,
    pub wel_ltel_mg_m3: Option<f64>,
    pub wel_stel_ppm: Option<f64>,
    pub wel_stel_mg_m3: Option<f64>,
    pub notations: Option<String>, // JSON array e.g. ["Carc","Sk"]
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ChemicalDetail {
    pub cas_number: String,
    pub name: String,
    pub synonyms: Option<String>,
    pub formula: Option<String>,
    pub molecular_weight: Option<f64>,
    pub wel_ltel_ppm: Option<f64>,
    pub wel_ltel_mg_m3: Option<f64>,
    pub wel_stel_ppm: Option<f64>,
    pub wel_stel_mg_m3: Option<f64>,
    pub bmgv_value: Option<f64>,
    pub bmgv_unit: Option<String>,
    pub notations: Option<String>,
    pub coshh_regulation_link: Option<String>,
    pub acop_l5_reference: Option<String>,
    pub ghs_classification: Option<String>,
    pub first_aid: Option<String>,
    pub ppe_recommendation: Option<String>,
    pub target_organs: Option<String>,
    pub incompatibilities: Option<String>,
    pub measurement_method: Option<String>,
    pub comments: Option<String>,
}

pub fn search(db_path: &Path, query: &str, limit: usize) -> Result<Vec<ChemicalSummary>, String> {
    let conn = open(db_path)?;
    let q = query.trim();
    if q.is_empty() {
        return Ok(vec![]);
    }

    let digits_only: String = q.chars().filter(|c| c.is_ascii_digit()).collect();
    if !digits_only.is_empty() && q.chars().all(|c| c.is_ascii_digit() || c == '-') {
        let cas_q = format!("{}%", q);
        let cas_digits_q = normalize_cas_prefix(&digits_only);
        let mut stmt = conn
            .prepare(
                "SELECT cas_number, name, synonyms, formula, \
                        wel_ltel_ppm, wel_ltel_mg_m3, wel_stel_ppm, wel_stel_mg_m3, notations \
                 FROM substances_uk WHERE cas_number LIKE ?1 OR cas_number LIKE ?2 LIMIT ?3",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(
                rusqlite::params![cas_q, cas_digits_q, limit as i64],
                row_to_summary,
            )
            .map_err(|e| e.to_string())?
            .filter_map(|r| r.ok())
            .collect::<Vec<_>>();
        if !rows.is_empty() {
            return Ok(rows);
        }
    }

    let fts_query = crate::abbreviations::expand_for_fts(q);
    let mut stmt = conn
        .prepare(
            "SELECT s.cas_number, s.name, s.synonyms, s.formula, \
                    s.wel_ltel_ppm, s.wel_ltel_mg_m3, s.wel_stel_ppm, s.wel_stel_mg_m3, s.notations \
             FROM substances_uk_fts f JOIN substances_uk s ON s.rowid = f.rowid \
             WHERE substances_uk_fts MATCH ?1 \
             ORDER BY rank LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params![fts_query, limit as i64], row_to_summary)
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect::<Vec<_>>();
    Ok(rows)
}

pub fn fetch_detail(db_path: &Path, cas_number: &str) -> Result<Option<ChemicalDetail>, String> {
    let conn = open(db_path)?;
    let normalized = normalize_cas(cas_number);
    let mut stmt = conn
        .prepare(
            "SELECT s.cas_number, s.name, s.synonyms, s.formula, s.molecular_weight, \
                    s.wel_ltel_ppm, s.wel_ltel_mg_m3, s.wel_stel_ppm, s.wel_stel_mg_m3, \
                    b.bmgv_value, b.bmgv_unit, \
                    s.notations, s.coshh_regulation_link, s.acop_l5_reference, \
                    s.ghs_classification, s.first_aid, s.ppe_recommendation, \
                    s.target_organs, s.incompatibilities, s.measurement_method, s.comments \
             FROM substances_uk s \
             LEFT JOIN bmgv b ON b.cas_number = s.cas_number \
             WHERE s.cas_number = ?1",
        )
        .map_err(|e| e.to_string())?;
    let result = stmt
        .query_row(rusqlite::params![normalized], row_to_detail)
        .optional()
        .map_err(|e| e.to_string())?;
    Ok(result)
}

pub fn fetch_carcinogens(
    db_path: &Path,
    notation_filter: Option<&str>,
) -> Result<Vec<ChemicalSummary>, String> {
    let conn = open(db_path)?;
    let pattern = match notation_filter {
        Some(n) => format!("%\"{}\"%" , n),
        None => "%\"Carc\"%".to_string(),
    };
    let mut stmt = conn
        .prepare(
            "SELECT cas_number, name, synonyms, formula, \
                    wel_ltel_ppm, wel_ltel_mg_m3, wel_stel_ppm, wel_stel_mg_m3, notations \
             FROM substances_uk WHERE notations LIKE ?1 ORDER BY name",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params![pattern], row_to_summary)
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(rows)
}

pub fn fetch_bulk(
    db_path: &Path,
    cas_numbers: &[String],
) -> Result<Vec<ChemicalDetail>, String> {
    if cas_numbers.is_empty() {
        return Ok(vec![]);
    }
    let conn = open(db_path)?;
    let placeholders = cas_numbers
        .iter()
        .enumerate()
        .map(|(i, _)| format!("?{}", i + 1))
        .collect::<Vec<_>>()
        .join(",");
    let sql = format!(
        "SELECT s.cas_number, s.name, s.synonyms, s.formula, s.molecular_weight, \
                s.wel_ltel_ppm, s.wel_ltel_mg_m3, s.wel_stel_ppm, s.wel_stel_mg_m3, \
                b.bmgv_value, b.bmgv_unit, \
                s.notations, s.coshh_regulation_link, s.acop_l5_reference, \
                s.ghs_classification, s.first_aid, s.ppe_recommendation, \
                s.target_organs, s.incompatibilities, s.measurement_method, s.comments \
         FROM substances_uk s \
         LEFT JOIN bmgv b ON b.cas_number = s.cas_number \
         WHERE s.cas_number IN ({})",
        placeholders
    );
    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let params: Vec<&dyn rusqlite::ToSql> = cas_numbers
        .iter()
        .map(|s| s as &dyn rusqlite::ToSql)
        .collect();
    let rows = stmt
        .query_map(params.as_slice(), row_to_detail)
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(rows)
}

// ── helpers ──────────────────────────────────────────────────────────────────

fn open(db_path: &Path) -> Result<Connection, String> {
    Connection::open(db_path).map_err(|e| e.to_string())
}

fn fix_mojibake(s: String) -> String {
    let bytes: Vec<u8> = s
        .chars()
        .filter(|c| (*c as u32) <= 0xFF)
        .map(|c| c as u8)
        .collect();
    String::from_utf8(bytes).unwrap_or(s)
}

pub fn normalize_cas(input: &str) -> String {
    let digits: String = input.chars().filter(|c| c.is_ascii_digit()).collect();
    match digits.len() {
        7..=10 => format!(
            "{}-{}-{}",
            &digits[..digits.len() - 3],
            &digits[digits.len() - 3..digits.len() - 1],
            &digits[digits.len() - 1..]
        ),
        _ => input.to_string(),
    }
}

fn normalize_cas_prefix(digits: &str) -> String {
    if digits.len() >= 7 {
        normalize_cas(digits)
    } else {
        format!("{}%", digits)
    }
}

fn row_to_summary(row: &rusqlite::Row<'_>) -> SqlResult<ChemicalSummary> {
    Ok(ChemicalSummary {
        cas_number: row.get(0)?,
        name: row.get(1)?,
        synonyms: row.get(2)?,
        formula: row.get::<_, Option<String>>(3)?.map(fix_mojibake),
        wel_ltel_ppm: row.get(4)?,
        wel_ltel_mg_m3: row.get(5)?,
        wel_stel_ppm: row.get(6)?,
        wel_stel_mg_m3: row.get(7)?,
        notations: row.get(8)?,
    })
}

fn row_to_detail(row: &rusqlite::Row<'_>) -> SqlResult<ChemicalDetail> {
    Ok(ChemicalDetail {
        cas_number: row.get(0)?,
        name: row.get(1)?,
        synonyms: row.get(2)?,
        formula: row.get::<_, Option<String>>(3)?.map(fix_mojibake),
        molecular_weight: row.get(4)?,
        wel_ltel_ppm: row.get(5)?,
        wel_ltel_mg_m3: row.get(6)?,
        wel_stel_ppm: row.get(7)?,
        wel_stel_mg_m3: row.get(8)?,
        bmgv_value: row.get(9)?,
        bmgv_unit: row.get(10)?,
        notations: row.get(11)?,
        coshh_regulation_link: row.get(12)?,
        acop_l5_reference: row.get(13)?,
        ghs_classification: row.get(14)?,
        first_aid: row.get(15)?,
        ppe_recommendation: row.get(16)?,
        target_organs: row.get(17)?,
        incompatibilities: row.get::<_, Option<String>>(18)?.map(fix_mojibake),
        measurement_method: row.get(19)?,
        comments: row.get(20)?,
    })
}
