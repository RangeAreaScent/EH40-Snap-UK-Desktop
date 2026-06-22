use serde::{Deserialize, Serialize};

/// GHS pictogram identifiers (1–9)
#[derive(Debug, Serialize, Deserialize, Clone, PartialEq)]
pub enum GhsPictogram {
    #[serde(rename = "GHS01")]
    Explosive,
    #[serde(rename = "GHS02")]
    Flammable,
    #[serde(rename = "GHS03")]
    Oxidizing,
    #[serde(rename = "GHS04")]
    CompressedGas,
    #[serde(rename = "GHS05")]
    Corrosive,
    #[serde(rename = "GHS06")]
    AcuteToxic,
    #[serde(rename = "GHS07")]
    Harmful,
    #[serde(rename = "GHS08")]
    HealthHazard,
    #[serde(rename = "GHS09")]
    Environmental,
}

/// One section of the 16-section GHS SDS.
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SdsSection {
    pub number: u8,         // 1–16
    pub title: String,
    pub content: String,    // free-form text the user edits
    pub auto_filled: bool,  // true = populated from EH40 data
}

/// A saved SDS draft.
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SdsDraft {
    pub id: String,
    pub name: String,             // user-visible draft name
    pub cas_number: Option<String>,
    pub chemical_name: String,
    pub created_at: u64,
    pub updated_at: u64,
    pub sections: Vec<SdsSection>,
    pub pictograms: Vec<GhsPictogram>,
}

/// Determine which GHS pictograms are likely applicable from EH40 data.
/// Returns a suggested list; the user can override in the UI.
pub fn suggest_pictograms(
    carcinogen_class: Option<&str>,
    flash_point: Option<&str>,
    upper_explosive_limit: Option<&str>,
    wel_ltel_mg_m3: Option<f64>,
) -> Vec<GhsPictogram> {
    let mut pics = Vec::new();

    // GHS01 Explosive — has explosive limits data
    if upper_explosive_limit.is_some() {
        pics.push(GhsPictogram::Explosive);
    }

    // GHS02 Flammable — flash point parseable and reasonably low
    if let Some(fp) = flash_point {
        if flash_point_suggests_flammable(fp) {
            pics.push(GhsPictogram::Flammable);
        }
    }

    // GHS06 Acute Toxic or GHS07 Harmful — derived from WEL LTEL (EH40 heuristic)
    // Very low WEL (< 0.1 mg/m³, e.g. isocyanates, some heavy metals) → AcuteToxic
    // WEL present at any level → at minimum Harmful
    match wel_ltel_mg_m3 {
        Some(ltel) if ltel < 0.1 => pics.push(GhsPictogram::AcuteToxic),
        Some(_) => pics.push(GhsPictogram::Harmful),
        None => {}
    }

    // GHS08 Health Hazard — carcinogens (Carc notation)
    if carcinogen_class.is_some() {
        pics.push(GhsPictogram::HealthHazard);
    }

    pics
}

fn flash_point_suggests_flammable(fp: &str) -> bool {
    // Look for a °C or °F value below 93°C (200°F) — "flammable" threshold
    let lower = fp.to_lowercase();
    if lower.contains("non-flammable") || lower.contains("not flammable") {
        return false;
    }
    // Try to extract a leading number
    let num_str: String = fp
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '-' || *c == '.')
        .collect();
    if let Ok(val) = num_str.parse::<f64>() {
        // If °F, convert: < 200°F ≈ 93°C
        if lower.contains('f') && !lower.contains('c') {
            return val < 200.0;
        }
        return val < 93.0;
    }
    true // unknown flash point → assume flammable to be conservative
}

