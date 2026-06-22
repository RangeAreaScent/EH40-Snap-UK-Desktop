use crate::sds::SdsDraft;
use printpdf::*;
use serde::{Deserialize, Serialize};

const NANUM_REGULAR: &[u8] = include_bytes!("../resources/fonts/NanumGothic-Regular.ttf");
const NANUM_BOLD: &[u8] = include_bytes!("../resources/fonts/NanumGothic-Bold.ttf");

const MM_PER_PT: f32 = 0.352_777_8;

fn mm_to_pt(mm: f32) -> f32 {
    mm / MM_PER_PT
}

// ── Public input types ────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportEntry {
    pub cas_number: String,
    pub name: String,
    pub formula: Option<String>,
    pub wel_ltel: Option<String>,  // formatted e.g. "1 ppm / 3.25 mg/m³"
    pub notations: Option<String>, // display string e.g. "Carc, Sk"
    pub note: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TwaEntryExport {
    pub duration_hours: f64,
    pub concentration: String,
    pub unit: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MixtureComponentExport {
    pub cas_number: String,
    pub name: String,
    pub twa_value: String,
    pub limit_used: String,
    pub ratio: String,
    pub unit: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TwaExportInput {
    pub chemical_name: String,
    pub cas_number: Option<String>,
    pub wel_ltel: Option<String>,  // HSE WEL LTEL in chosen unit
    pub entries: Vec<TwaEntryExport>,
    pub twa_value: String,
    pub unit: String,
    pub total_hours: String,
    pub ltel_status: String,
    pub mixture_components: Option<Vec<MixtureComponentExport>>,
    pub mixture_ratio: Option<String>,
    pub mixture_over_limit: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareExportEntry {
    pub cas_number: String,
    pub name: String,
    pub formula: Option<String>,
    pub molecular_weight: Option<f64>,
    pub wel_ltel_ppm: Option<f64>,
    pub wel_ltel_mg_m3: Option<f64>,
    pub wel_stel_ppm: Option<f64>,
    pub wel_stel_mg_m3: Option<f64>,
    pub notations: Option<String>,
    pub bmgv_value: Option<f64>,
    pub bmgv_unit: Option<String>,
    pub target_organs: Option<String>,
    pub incompatibilities: Option<String>,
    pub measurement_method: Option<String>,
    pub comments: Option<String>,
}

// ── Layout ────────────────────────────────────────────────────────────────────

struct Layout {
    regular: FontId,
    bold: FontId,
    pages: Vec<Vec<Op>>,
    cur: Vec<Op>,
    y: f32,
    pw: f32,
    ph: f32,
    mg: f32,
    bl: f32,
}

impl Layout {
    fn portrait(regular: FontId, bold: FontId) -> Self {
        Self::new_dims(regular, bold, 210.0, 297.0, 18.0, 16.0)
    }

    fn landscape(regular: FontId, bold: FontId) -> Self {
        Self::new_dims(regular, bold, 297.0, 210.0, 14.0, 14.0)
    }

    fn new_dims(regular: FontId, bold: FontId, pw: f32, ph: f32, mg: f32, bl: f32) -> Self {
        Self {
            regular,
            bold,
            pages: Vec::new(),
            cur: vec![Op::StartTextSection],
            y: ph - mg,
            pw,
            ph,
            mg,
            bl,
        }
    }

    fn new_page(&mut self) {
        self.cur.push(Op::EndTextSection);
        let finished = std::mem::replace(&mut self.cur, vec![Op::StartTextSection]);
        self.pages.push(finished);
        self.y = self.ph - self.mg;
    }

    fn gap(&mut self, mm: f32) {
        self.y -= mm;
        if self.y < self.bl {
            self.new_page();
        }
    }

    fn text(&mut self, s: &str, size: f32, indent: f32, bold: bool) {
        let font = if bold { self.bold.clone() } else { self.regular.clone() };
        let line_h = size * 1.34 * MM_PER_PT;
        let avail = self.pw - 2.0 * self.mg - indent;
        for line in wrap(s, size, avail) {
            if self.y < self.bl {
                self.new_page();
            }
            self.cur.push(Op::SetTextMatrix {
                matrix: TextMatrix::Translate(
                    Pt(mm_to_pt(self.mg + indent)),
                    Pt(mm_to_pt(self.y)),
                ),
            });
            self.cur.push(Op::SetFontSize { size: Pt(size), font: font.clone() });
            self.cur.push(Op::WriteText {
                items: vec![TextItem::Text(line)],
                font: font.clone(),
            });
            self.y -= line_h;
        }
    }

    fn text_centered(&mut self, s: &str, size: f32, bold: bool) {
        let font = if bold { self.bold.clone() } else { self.regular.clone() };
        let line_h = size * 1.34 * MM_PER_PT;
        if self.y < self.bl {
            self.new_page();
        }
        let text_width_mm = (s.len() as f32) * 0.5 * size * MM_PER_PT;
        let left_mm = ((self.pw - text_width_mm) / 2.0).max(self.mg);
        self.cur.push(Op::SetTextMatrix {
            matrix: TextMatrix::Translate(Pt(mm_to_pt(left_mm)), Pt(mm_to_pt(self.y))),
        });
        self.cur.push(Op::SetFontSize { size: Pt(size), font: font.clone() });
        self.cur.push(Op::WriteText {
            items: vec![TextItem::Text(s.to_string())],
            font,
        });
        self.y -= line_h;
    }

    fn row(&mut self, label: &str, value: &str, bold_value: bool, size: f32) {
        let line_h = size * 1.5 * MM_PER_PT;
        if self.y < self.bl {
            self.new_page();
        }
        let y = mm_to_pt(self.y);
        self.cur.push(Op::SetTextMatrix {
            matrix: TextMatrix::Translate(Pt(mm_to_pt(self.mg)), Pt(y)),
        });
        self.cur.push(Op::SetFontSize {
            size: Pt(size),
            font: self.regular.clone(),
        });
        self.cur.push(Op::WriteText {
            items: vec![TextItem::Text(label.to_string())],
            font: self.regular.clone(),
        });
        let vfont = if bold_value { self.bold.clone() } else { self.regular.clone() };
        self.cur.push(Op::SetTextMatrix {
            matrix: TextMatrix::Translate(Pt(mm_to_pt(self.pw - self.mg - 80.0)), Pt(y)),
        });
        self.cur.push(Op::SetFontSize { size: Pt(size), font: vfont.clone() });
        self.cur.push(Op::WriteText {
            items: vec![TextItem::Text(value.to_string())],
            font: vfont,
        });
        self.y -= line_h;
    }

    fn hr(&mut self) {
        self.cur.push(Op::EndTextSection);
        self.cur.push(Op::SetOutlineColor {
            col: Color::Rgb(Rgb { r: 0.85, g: 0.85, b: 0.85, icc_profile: None }),
        });
        self.cur.push(Op::SetOutlineThickness { pt: Pt(0.4) });
        let y = mm_to_pt(self.y + 4.5);
        self.cur.push(Op::DrawLine {
            line: Line {
                points: vec![
                    LinePoint { p: Point { x: Pt(mm_to_pt(self.mg)), y: Pt(y) }, bezier: false },
                    LinePoint {
                        p: Point { x: Pt(mm_to_pt(self.pw - self.mg)), y: Pt(y) },
                        bezier: false,
                    },
                ],
                is_closed: false,
            },
        });
        self.cur.push(Op::StartTextSection);
    }

    fn section_header(&mut self, number: u8, title: &str) {
        self.gap(3.0);
        let label = format!("Section {} — {}", number, title.to_uppercase());
        self.text(&label, 9.5, 0.0, true);
        self.gap(1.0);
        self.hr();
        self.gap(1.5);
    }

    // ── Compare table helpers ─────────────────────────────────────────────────

    fn text_at(&mut self, s: &str, x_mm: f32, y_mm: f32, size: f32, bold: bool) {
        let font = if bold { self.bold.clone() } else { self.regular.clone() };
        self.cur.push(Op::SetTextMatrix {
            matrix: TextMatrix::Translate(Pt(mm_to_pt(x_mm)), Pt(mm_to_pt(y_mm))),
        });
        self.cur.push(Op::SetFontSize { size: Pt(size), font: font.clone() });
        self.cur.push(Op::WriteText {
            items: vec![TextItem::Text(s.to_string())],
            font,
        });
    }

    fn compare_row(
        &mut self,
        label: &str,
        values: &[Option<String>],
        label_w: f32,
        col_w: f32,
        size: f32,
    ) {
        let line_h = size * 1.38 * MM_PER_PT;
        let pad = 2.5_f32;
        let label_lines = wrap(label, size * 0.82, label_w - pad);
        let value_lines: Vec<Vec<String>> = values
            .iter()
            .map(|v| match v.as_deref() {
                Some(t) if !t.trim().is_empty() => wrap(t, size, col_w - pad * 2.0),
                _ => vec!["—".to_string()],
            })
            .collect();

        let max_lines = label_lines
            .len()
            .max(value_lines.iter().map(|vl| vl.len()).max().unwrap_or(0))
            .max(1);
        let row_h = max_lines as f32 * line_h + 2.5;

        if self.y < self.bl + row_h {
            self.new_page();
        }

        let y0 = self.y;
        for (i, line) in label_lines.iter().enumerate() {
            self.text_at(line, self.mg, y0 - i as f32 * line_h, size * 0.82, true);
        }
        let data_x0 = self.mg + label_w;
        for (ci, lines) in value_lines.iter().enumerate() {
            let x = data_x0 + ci as f32 * col_w;
            for (li, line) in lines.iter().enumerate() {
                self.text_at(line, x, y0 - li as f32 * line_h, size, false);
            }
        }
        self.y = y0 - row_h;
    }

    fn compare_hr(&mut self) {
        self.cur.push(Op::EndTextSection);
        self.cur.push(Op::SetOutlineColor {
            col: Color::Rgb(Rgb { r: 0.88, g: 0.88, b: 0.88, icc_profile: None }),
        });
        self.cur.push(Op::SetOutlineThickness { pt: Pt(0.3) });
        let y = mm_to_pt(self.y + 1.2);
        self.cur.push(Op::DrawLine {
            line: Line {
                points: vec![
                    LinePoint { p: Point { x: Pt(mm_to_pt(self.mg)), y: Pt(y) }, bezier: false },
                    LinePoint {
                        p: Point { x: Pt(mm_to_pt(self.pw - self.mg)), y: Pt(y) },
                        bezier: false,
                    },
                ],
                is_closed: false,
            },
        });
        self.cur.push(Op::StartTextSection);
    }

    fn finish(mut self) -> Vec<PdfPage> {
        if self.cur.len() > 1 {
            self.cur.push(Op::EndTextSection);
            self.pages.push(self.cur);
        }
        if self.pages.is_empty() {
            self.pages.push(vec![Op::StartTextSection, Op::EndTextSection]);
        }
        let (pw, ph) = (self.pw, self.ph);
        self.pages
            .into_iter()
            .map(|ops| PdfPage::new(Mm(pw), Mm(ph), ops))
            .collect()
    }
}

fn wrap(s: &str, size: f32, avail_mm: f32) -> Vec<String> {
    let unit_mm = 0.5 * size * MM_PER_PT;
    let max_chars = ((avail_mm / unit_mm).floor() as usize).max(8);
    let mut lines = Vec::new();
    for paragraph in s.split('\n') {
        let mut cur = String::new();
        for word in paragraph.split_whitespace() {
            if cur.is_empty() {
                cur = word.to_string();
            } else if cur.len() + 1 + word.len() <= max_chars {
                cur.push(' ');
                cur.push_str(word);
            } else {
                lines.push(std::mem::take(&mut cur));
                cur = word.to_string();
            }
        }
        lines.push(cur);
    }
    if lines.is_empty() {
        lines.push(String::new());
    }
    lines
}

fn make_fonts(doc: &mut PdfDocument) -> Result<(FontId, FontId), String> {
    let regular = ParsedFont::from_bytes(NANUM_REGULAR, 0, &mut Vec::new())
        .ok_or("failed to parse regular font")?;
    let bold = ParsedFont::from_bytes(NANUM_BOLD, 0, &mut Vec::new())
        .ok_or("failed to parse bold font")?;
    Ok((doc.add_font(&regular), doc.add_font(&bold)))
}

fn save_doc(mut doc: PdfDocument, pages: Vec<PdfPage>, path: &str) -> Result<(), String> {
    let bytes = doc
        .with_pages(pages)
        .save(&PdfSaveOptions::default(), &mut Vec::new());
    std::fs::write(path, bytes).map_err(|e| format!("cannot write PDF: {e}"))
}

// ── Collection export ─────────────────────────────────────────────────────────

pub fn export_collection(path: &str, title: &str, entries: &[ExportEntry]) -> Result<(), String> {
    let mut doc = PdfDocument::new(title);
    let (regular_id, bold_id) = make_fonts(&mut doc)?;
    let mut layout = Layout::portrait(regular_id, bold_id);

    layout.text(title, 16.0, 0.0, true);
    layout.gap(1.5);
    layout.text(
        &format!("{} substances  —  HSE EH40/2005 (4th ed., 2020)", entries.len()),
        9.0,
        0.0,
        false,
    );
    layout.gap(4.0);

    for e in entries {
        layout.text(&e.name, 12.0, 0.0, true);
        layout.text(&format!("CAS: {}", e.cas_number), 9.0, 4.0, false);
        if let Some(f) = &e.formula {
            if !f.is_empty() {
                layout.text(&format!("Formula: {}", f), 9.0, 4.0, false);
            }
        }
        if let Some(w) = &e.wel_ltel {
            layout.text(&format!("WEL LTEL: {}", w), 9.0, 4.0, false);
        }
        if let Some(n) = &e.notations {
            if !n.is_empty() {
                layout.text(&format!("Notations: {}", n), 9.0, 4.0, true);
            }
        }
        if let Some(n) = &e.note {
            if !n.is_empty() {
                layout.text(&format!("Note: {}", n), 8.5, 4.0, false);
            }
        }
        layout.gap(4.0);
    }

    layout.gap(8.0);
    layout.text(
        "HSE EH40/2005 Workplace Exposure Limits (4th ed., 2020). Open Government Licence v3.0.",
        7.5,
        0.0,
        false,
    );

    let pages = layout.finish();
    save_doc(doc, pages, path)
}

// ── TWA export ────────────────────────────────────────────────────────────────

pub fn export_twa(path: &str, input: &TwaExportInput) -> Result<(), String> {
    let title = format!("TWA Report — {}", input.chemical_name);
    let mut doc = PdfDocument::new(&title);
    let (regular_id, bold_id) = make_fonts(&mut doc)?;
    let mut layout = Layout::portrait(regular_id, bold_id);

    layout.text_centered("EH40 SNAP (UK) — TWA EXPOSURE REPORT", 15.0, true);
    layout.gap(1.5);
    layout.text_centered("HSE EH40 8-Hour Time-Weighted Average Calculation", 9.0, false);
    layout.gap(6.0);

    layout.row("Chemical", &input.chemical_name, true, 9.5);
    if let Some(cas) = &input.cas_number {
        layout.row("CAS Number", cas, false, 9.5);
    }
    if let Some(ltel) = &input.wel_ltel {
        layout.row("HSE WEL LTEL", ltel, false, 9.5);
    }
    layout.gap(5.0);

    layout.text("MEASUREMENTS", 9.0, 0.0, true);
    layout.gap(3.0);
    for entry in &input.entries {
        layout.row(
            &format!("{:.1} h", entry.duration_hours),
            &format!("{} {}", entry.concentration, entry.unit),
            false,
            9.5,
        );
        layout.hr();
    }
    layout.gap(5.0);

    layout.text("RESULT", 9.0, 0.0, true);
    layout.gap(3.0);
    layout.row(
        "8-hr TWA",
        &format!("{} {}", input.twa_value, input.unit),
        true,
        12.0,
    );
    layout.hr();
    layout.row("vs HSE WEL LTEL", &input.ltel_status, false, 9.5);

    if let Some(components) = &input.mixture_components {
        layout.gap(6.0);
        layout.text("MIXTURE ANALYSIS (HSE COSHH Schedule 2a — Sum Ci/LTELi)", 9.0, 0.0, true);
        layout.gap(3.0);
        for comp in components {
            layout.row(
                &comp.name,
                &format!("{}/{} = {}", comp.twa_value, comp.limit_used, comp.ratio),
                false,
                8.5,
            );
            layout.hr();
        }
        layout.gap(2.0);
        if let Some(ratio) = &input.mixture_ratio {
            let over = input.mixture_over_limit.unwrap_or(false);
            layout.row(
                "Sum(Ci/LTELi)",
                &format!(
                    "{}  —  {}",
                    ratio,
                    if over { "OVER LIMIT" } else { "Within limit" }
                ),
                true,
                10.0,
            );
        }
    }

    layout.gap(8.0);
    layout.text(
        "Estimates only. Always verify with a qualified industrial hygienist.",
        8.0,
        0.0,
        false,
    );
    layout.text(
        "Source: HSE EH40/2005 Workplace Exposure Limits (4th ed., 2020). Open Government Licence v3.0.",
        8.0,
        0.0,
        false,
    );

    let pages = layout.finish();
    save_doc(doc, pages, path)
}

// ── SDS export ────────────────────────────────────────────────────────────────

pub fn export_sds(path: &str, draft: &SdsDraft) -> Result<(), String> {
    let title = format!("SDS — {}", draft.chemical_name);
    let mut doc = PdfDocument::new(&title);
    let (regular_id, bold_id) = make_fonts(&mut doc)?;
    let mut layout = Layout::portrait(regular_id, bold_id);

    layout.text_centered("SAFETY DATA SHEET", 18.0, true);
    layout.gap(1.0);
    layout.text_centered("According to GHS / GB CLP (SI 2019/720)", 8.5, false);
    layout.gap(2.0);

    if !draft.pictograms.is_empty() {
        let labels: Vec<&str> = draft
            .pictograms
            .iter()
            .map(|p| match p {
                crate::sds::GhsPictogram::Explosive => "[GHS01 Explosive]",
                crate::sds::GhsPictogram::Flammable => "[GHS02 Flammable]",
                crate::sds::GhsPictogram::Oxidizing => "[GHS03 Oxidizing]",
                crate::sds::GhsPictogram::CompressedGas => "[GHS04 Gas]",
                crate::sds::GhsPictogram::Corrosive => "[GHS05 Corrosive]",
                crate::sds::GhsPictogram::AcuteToxic => "[GHS06 Toxic]",
                crate::sds::GhsPictogram::Harmful => "[GHS07 Harmful]",
                crate::sds::GhsPictogram::HealthHazard => "[GHS08 Health Hazard]",
                crate::sds::GhsPictogram::Environmental => "[GHS09 Environmental]",
            })
            .collect();
        layout.text(&labels.join("  "), 8.5, 0.0, false);
        layout.gap(2.0);
    }

    for section in &draft.sections {
        layout.section_header(section.number, &section.title);
        if section.content.trim().is_empty() {
            layout.text("(not completed)", 8.5, 4.0, false);
        } else {
            let avail = layout.pw - 2.0 * layout.mg - 4.0;
            for line in wrap(&section.content, 8.5, avail) {
                layout.text(&line, 8.5, 4.0, false);
            }
        }
    }

    layout.gap(8.0);
    layout.text(
        "HSE EH40/2005 WEL data: Open Government Licence v3.0. SDS content entered by user.",
        7.5,
        0.0,
        false,
    );

    let pages = layout.finish();
    save_doc(doc, pages, path)
}

// ── Compare export (landscape) ────────────────────────────────────────────────

pub fn export_compare(path: &str, chemicals: &[CompareExportEntry]) -> Result<(), String> {
    let n = chemicals.len().min(4);
    if n == 0 {
        return Err("No chemicals to compare".into());
    }
    let chem = &chemicals[..n];

    let doc_title = format!(
        "Compare — {}",
        chem.iter().map(|c| c.name.as_str()).collect::<Vec<_>>().join(", ")
    );
    let mut doc = PdfDocument::new(&doc_title);
    let (regular_id, bold_id) = make_fonts(&mut doc)?;
    let mut layout = Layout::landscape(regular_id, bold_id);

    let label_w = 36.0_f32;
    let data_w = (layout.pw - 2.0 * layout.mg - label_w) / n as f32;

    layout.text_centered("CHEMICAL COMPARISON — HSE EH40/2005 WORKPLACE EXPOSURE LIMITS", 11.0, true);
    layout.gap(1.5);

    let name_y = layout.y;
    for (i, c) in chem.iter().enumerate() {
        let x = layout.mg + label_w + i as f32 * data_w;
        let max_chars = ((data_w - 3.0) / (8.0 * 0.5 * MM_PER_PT)).floor() as usize;
        let display_name = if c.name.len() > max_chars && max_chars > 3 {
            format!("{}…", &c.name[..max_chars.saturating_sub(1)])
        } else {
            c.name.clone()
        };
        layout.text_at(&display_name, x, name_y, 8.0, true);
    }
    layout.y = name_y - 8.0 * 1.34 * MM_PER_PT;

    let cas_y = layout.y;
    for (i, c) in chem.iter().enumerate() {
        let x = layout.mg + label_w + i as f32 * data_w;
        layout.text_at(&c.cas_number, x, cas_y, 7.0, false);
    }
    layout.y = cas_y - 7.0 * 1.34 * MM_PER_PT;
    layout.gap(1.5);
    layout.hr();
    layout.gap(2.0);

    type Getter = fn(&CompareExportEntry) -> Option<String>;
    let rows: &[(&str, Getter)] = &[
        ("Formula", |c| c.formula.clone()),
        ("Mol. wt.", |c| c.molecular_weight.map(|v| format!("{:.2}", v))),
        ("WEL LTEL ppm", |c| c.wel_ltel_ppm.map(|v| format!("{}", v))),
        ("WEL LTEL mg/m3", |c| c.wel_ltel_mg_m3.map(|v| format!("{}", v))),
        ("WEL STEL ppm", |c| c.wel_stel_ppm.map(|v| format!("{}", v))),
        ("WEL STEL mg/m3", |c| c.wel_stel_mg_m3.map(|v| format!("{}", v))),
        ("Notations", |c| c.notations.clone()),
        ("BMGV", |c| match (c.bmgv_value, &c.bmgv_unit) {
            (Some(v), Some(u)) => Some(format!("{} {}", v, u)),
            (Some(v), None) => Some(format!("{}", v)),
            _ => None,
        }),
        ("Target organs", |c| c.target_organs.clone()),
        ("Incompatibilities", |c| c.incompatibilities.clone()),
        ("Measurement", |c| c.measurement_method.clone()),
        ("Comments", |c| c.comments.clone()),
    ];

    for (label, getter) in rows.iter() {
        let values: Vec<Option<String>> = chem.iter().map(getter).collect();
        if values.iter().all(|v| v.is_none()) {
            continue;
        }
        layout.compare_row(label, &values, label_w, data_w, 7.5);
        layout.compare_hr();
    }

    layout.gap(5.0);
    layout.text(
        "Source: HSE EH40/2005 Workplace Exposure Limits (4th ed., 2020). Open Government Licence v3.0. Generated by EH40 Snap (UK).",
        6.5,
        0.0,
        false,
    );

    let pages = layout.finish();
    save_doc(doc, pages, path)
}
