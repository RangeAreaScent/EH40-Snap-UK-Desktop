mod abbreviations;
mod calculator;
mod csv;
mod eh40;
mod license;
mod menu;
mod pdf;
mod sds;
mod store;

use std::path::PathBuf;
use tauri::Manager;

pub struct AppState {
    pub db_path: PathBuf,
    pub data_dir: PathBuf,
}

#[tauri::command]
fn search_chemicals(
    state: tauri::State<'_, AppState>,
    query: String,
    limit: Option<usize>,
) -> Result<Vec<eh40::ChemicalSummary>, String> {
    eh40::search(&state.db_path, &query, limit.unwrap_or(50))
}

#[tauri::command]
fn get_chemical_detail(
    state: tauri::State<'_, AppState>,
    cas_number: String,
) -> Result<Option<eh40::ChemicalDetail>, String> {
    eh40::fetch_detail(&state.db_path, &cas_number)
}

#[tauri::command]
fn list_carcinogens(
    state: tauri::State<'_, AppState>,
    class_filter: Option<String>,
) -> Result<Vec<eh40::ChemicalSummary>, String> {
    eh40::fetch_carcinogens(&state.db_path, class_filter.as_deref())
}

#[tauri::command]
fn get_chemicals_bulk(
    state: tauri::State<'_, AppState>,
    cas_numbers: Vec<String>,
) -> Result<Vec<eh40::ChemicalDetail>, String> {
    eh40::fetch_bulk(&state.db_path, &cas_numbers)
}

#[tauri::command]
fn compute_twa(
    state: tauri::State<'_, AppState>,
    cas_number: Option<String>,
    entries: Vec<calculator::TwaEntry>,
) -> Result<calculator::TwaResult, String> {
    calculator::compute_twa(&state.db_path, cas_number.as_deref(), &entries)
}

#[tauri::command]
fn compute_mixture(
    state: tauri::State<'_, AppState>,
    entries: Vec<calculator::MixtureEntry>,
) -> Result<calculator::MixtureResult, String> {
    calculator::compute_mixture(&state.db_path, &entries)
}

#[tauri::command]
fn store_read(
    state: tauri::State<'_, AppState>,
    name: String,
) -> Result<Option<String>, String> {
    store::read(&state.data_dir, &name)
}

#[tauri::command]
fn store_write(
    state: tauri::State<'_, AppState>,
    name: String,
    content: String,
) -> Result<(), String> {
    store::write(&state.data_dir, &name, &content)
}

#[tauri::command]
fn export_collection_pdf(
    path: String,
    title: String,
    entries: Vec<pdf::ExportEntry>,
) -> Result<(), String> {
    pdf::export_collection(&path, &title, &entries)
}

#[tauri::command]
fn export_twa_pdf(path: String, input: pdf::TwaExportInput) -> Result<(), String> {
    pdf::export_twa(&path, &input)
}

#[tauri::command]
fn export_sds_pdf(path: String, draft: sds::SdsDraft) -> Result<(), String> {
    pdf::export_sds(&path, &draft)
}

#[tauri::command]
fn export_compare_pdf(
    path: String,
    chemicals: Vec<pdf::CompareExportEntry>,
) -> Result<(), String> {
    pdf::export_compare(&path, &chemicals)
}

#[tauri::command]
fn export_compare_csv(
    path: String,
    chemicals: Vec<pdf::CompareExportEntry>,
) -> Result<(), String> {
    csv::export_compare(&path, &chemicals)
}

#[tauri::command]
fn export_collection_csv(
    path: String,
    entries: Vec<pdf::ExportEntry>,
) -> Result<(), String> {
    csv::export_collection(&path, &entries)
}

#[tauri::command]
fn license_status(state: tauri::State<'_, AppState>) -> license::LicenseState {
    license::status(&state.data_dir)
}

#[tauri::command]
fn license_activate(
    state: tauri::State<'_, AppState>,
    key: String,
) -> Result<license::LicenseState, String> {
    license::activate(&state.data_dir, &key)
}

#[tauri::command]
fn license_validate(state: tauri::State<'_, AppState>) -> license::LicenseState {
    license::validate(&state.data_dir)
}

#[tauri::command]
fn license_deactivate(
    state: tauri::State<'_, AppState>,
) -> Result<license::LicenseState, String> {
    license::deactivate(&state.data_dir)
}

#[tauri::command]
fn license_toggle_override(
    state: tauri::State<'_, AppState>,
) -> Result<license::LicenseState, String> {
    license::toggle_override(&state.data_dir)
}

#[tauri::command]
fn suggest_pictograms(
    carcinogen_class: Option<String>,
    flash_point: Option<String>,
    upper_explosive_limit: Option<String>,
    wel_ltel_mg_m3: Option<f64>,
) -> Vec<sds::GhsPictogram> {
    sds::suggest_pictograms(
        carcinogen_class.as_deref(),
        flash_point.as_deref(),
        upper_explosive_limit.as_deref(),
        wel_ltel_mg_m3,
    )
}

#[tauri::command]
fn list_abbreviations() -> Vec<(String, String)> {
    abbreviations::list()
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let db_path = app
                .path()
                .resolve("resources/eh40_snap_uk.sqlite", tauri::path::BaseDirectory::Resource)
                .expect("failed to resolve db path");
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve data dir");
            app.manage(AppState { db_path, data_dir });
            menu::install(app.handle())?;
            Ok(())
        })
        .on_menu_event(|app, event| menu::handle(app, event.id().as_ref()))
        .invoke_handler(tauri::generate_handler![
            search_chemicals,
            get_chemical_detail,
            list_carcinogens,
            get_chemicals_bulk,
            compute_twa,
            compute_mixture,
            store_read,
            store_write,
            export_collection_pdf,
            export_collection_csv,
            export_twa_pdf,
            export_sds_pdf,
            export_compare_pdf,
            export_compare_csv,
            license_status,
            license_activate,
            license_validate,
            license_deactivate,
            license_toggle_override,
            suggest_pictograms,
            list_abbreviations,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
