use crate::pdf::{CompareExportEntry, ExportEntry};

fn cell(s: &str) -> String {
    if s.contains(',') || s.contains('"') || s.contains('\n') || s.contains('\r') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

fn opt_cell(v: &Option<String>) -> String {
    v.as_deref().map(cell).unwrap_or_default()
}

fn f64_cell(v: Option<f64>) -> String {
    v.map(|n| format!("{}", n)).unwrap_or_default()
}

pub fn export_compare(path: &str, chemicals: &[CompareExportEntry]) -> Result<(), String> {
    let mut out = String::new();

    out.push_str("Property");
    for c in chemicals {
        out.push(',');
        out.push_str(&cell(&c.name));
    }
    out.push('\n');

    out.push_str("CAS");
    for c in chemicals {
        out.push(',');
        out.push_str(&cell(&c.cas_number));
    }
    out.push('\n');

    type Getter = fn(&CompareExportEntry) -> Option<String>;
    let rows: &[(&str, Getter)] = &[
        ("Formula", |c| c.formula.clone()),
        ("Molecular Weight", |c| c.molecular_weight.map(|v| format!("{:.2}", v))),
        ("WEL LTEL (ppm)", |c| c.wel_ltel_ppm.map(|v| f64_cell(Some(v)))),
        ("WEL LTEL (mg/m3)", |c| c.wel_ltel_mg_m3.map(|v| f64_cell(Some(v)))),
        ("WEL STEL (ppm)", |c| c.wel_stel_ppm.map(|v| f64_cell(Some(v)))),
        ("WEL STEL (mg/m3)", |c| c.wel_stel_mg_m3.map(|v| f64_cell(Some(v)))),
        ("Notations", |c| c.notations.clone()),
        ("BMGV Value", |c| c.bmgv_value.map(|v| format!("{}", v))),
        ("BMGV Unit", |c| c.bmgv_unit.clone()),
        ("Target Organs", |c| c.target_organs.clone()),
        ("Incompatibilities", |c| c.incompatibilities.clone()),
        ("Measurement Method", |c| c.measurement_method.clone()),
        ("Comments", |c| c.comments.clone()),
    ];

    for (label, getter) in rows {
        let values: Vec<Option<String>> = chemicals.iter().map(getter).collect();
        if values.iter().all(|v| v.is_none()) {
            continue;
        }
        out.push_str(&cell(label));
        for v in &values {
            out.push(',');
            out.push_str(&opt_cell(v));
        }
        out.push('\n');
    }

    std::fs::write(path, out.as_bytes()).map_err(|e| format!("cannot write CSV: {e}"))
}

pub fn export_collection(path: &str, entries: &[ExportEntry]) -> Result<(), String> {
    let mut out = String::from("CAS,Name,Formula,WEL LTEL,Notations,Note\n");

    for e in entries {
        out.push_str(&cell(&e.cas_number));
        out.push(',');
        out.push_str(&cell(&e.name));
        out.push(',');
        out.push_str(&opt_cell(&e.formula));
        out.push(',');
        out.push_str(&opt_cell(&e.wel_ltel));
        out.push(',');
        out.push_str(&opt_cell(&e.notations));
        out.push(',');
        out.push_str(&opt_cell(&e.note));
        out.push('\n');
    }

    std::fs::write(path, out.as_bytes()).map_err(|e| format!("cannot write CSV: {e}"))
}
