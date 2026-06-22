//! Native menu bar for EH40 Snap (UK) Desktop.
//!
//! Menu IDs (stable contract with App.tsx):
//!   file.new_search
//!   file.command_palette
//!   file.export_collection            ⌘E   (PDF)
//!   file.export_collection_csv        ⌘⇧E  (CSV — context-dependent)
//!   file.export_compare               (PDF)
//!   file.export_compare_csv           (CSV)
//!   file.export_twa                   (PDF)
//!   file.export_sds                   (PDF)
//!   edit.copy_cas
//!   edit.copy_name
//!   edit.find
//!   view.tab_search          ⌘1
//!   view.tab_compare         ⌘2
//!   view.tab_twa             ⌘3
//!   view.tab_convert         ⌘4
//!   view.tab_sds             ⌘5
//!   view.tab_favorites       ⌘6
//!   view.tab_collections     ⌘7
//!   view.tab_settings        ⌘,
//!   view.reset_splitter
//!   view.show_carcinogens
//!   help.how_to_use
//!   help.database_details
//!   help.privacy_policy      (opens URL)
//!   help.hse_eh40            (opens URL)
//!
//! ⚠️ Tauri 2 event names reject '.'. Dots are replaced with '_' before emit.
//!    App.tsx `on()` helper must apply the same replacement.

use tauri::menu::{
    AboutMetadata, Menu, MenuBuilder, MenuItem, PredefinedMenuItem, SubmenuBuilder,
};
use tauri::{AppHandle, Emitter, Runtime, Wry};

pub fn install<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let menu = build_menu(app)?;
    app.set_menu(menu)?;
    Ok(())
}

fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let app_about = AboutMetadata {
        name: Some("EH40 Snap (UK)".into()),
        version: Some(env!("CARGO_PKG_VERSION").into()),
        copyright: Some("© Ryan".into()),
        ..Default::default()
    };
    let app_submenu = SubmenuBuilder::new(app, "EH40 Snap (UK)")
        .item(&PredefinedMenuItem::about(app, None, Some(app_about))?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "view.tab_settings",
            "Preferences…",
            true,
            Some("CmdOrCtrl+,"),
        )?)
        .separator()
        .item(&PredefinedMenuItem::services(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::hide(app, None)?)
        .item(&PredefinedMenuItem::hide_others(app, None)?)
        .item(&PredefinedMenuItem::show_all(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::quit(app, None)?)
        .build()?;

    let file_submenu = SubmenuBuilder::new(app, "File")
        .item(&MenuItem::with_id(
            app,
            "file.new_search",
            "New Search",
            true,
            Some("CmdOrCtrl+N"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "file.command_palette",
            "Open Command Palette…",
            true,
            Some("CmdOrCtrl+K"),
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "file.export_collection",
            "Export Collection as PDF…",
            true,
            Some("CmdOrCtrl+E"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "file.export_collection_csv",
            "Export Collection as CSV…",
            true,
            Some("CmdOrCtrl+Shift+E"),
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "file.export_compare",
            "Export Comparison as PDF…",
            true,
            None::<&str>,
        )?)
        .item(&MenuItem::with_id(
            app,
            "file.export_compare_csv",
            "Export Comparison as CSV…",
            true,
            None::<&str>,
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "file.export_twa",
            "Export TWA Result as PDF…",
            true,
            None::<&str>,
        )?)
        .item(&MenuItem::with_id(
            app,
            "file.export_sds",
            "Export SDS as PDF…",
            true,
            Some("CmdOrCtrl+Shift+S"),
        )?)
        .build()?;

    let edit_submenu = SubmenuBuilder::new(app, "Edit")
        .item(&PredefinedMenuItem::undo(app, None)?)
        .item(&PredefinedMenuItem::redo(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::cut(app, None)?)
        .item(&PredefinedMenuItem::copy(app, None)?)
        .item(&PredefinedMenuItem::paste(app, None)?)
        .item(&PredefinedMenuItem::select_all(app, None)?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "edit.copy_cas",
            "Copy CAS Number",
            true,
            Some("CmdOrCtrl+Shift+C"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "edit.copy_name",
            "Copy Chemical Name",
            true,
            Some("CmdOrCtrl+Shift+N"),
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "edit.find",
            "Find…",
            true,
            Some("CmdOrCtrl+F"),
        )?)
        .build()?;

    let view_submenu = SubmenuBuilder::new(app, "View")
        .item(&MenuItem::with_id(
            app,
            "view.tab_search",
            "Search",
            true,
            Some("CmdOrCtrl+1"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_compare",
            "Compare",
            true,
            Some("CmdOrCtrl+2"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_twa",
            "TWA Calculator",
            true,
            Some("CmdOrCtrl+3"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_convert",
            "Unit Converter",
            true,
            Some("CmdOrCtrl+4"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_sds",
            "SDS Writer",
            true,
            Some("CmdOrCtrl+5"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_favorites",
            "Favorites",
            true,
            Some("CmdOrCtrl+6"),
        )?)
        .item(&MenuItem::with_id(
            app,
            "view.tab_collections",
            "Collections",
            true,
            Some("CmdOrCtrl+7"),
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "view.show_carcinogens",
            "Show Carcinogens List",
            true,
            None::<&str>,
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "view.reset_splitter",
            "Reset Splitter Width",
            true,
            None::<&str>,
        )?)
        .build()?;

    let window_submenu = SubmenuBuilder::new(app, "Window")
        .item(&PredefinedMenuItem::minimize(app, None)?)
        .item(&PredefinedMenuItem::maximize(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::close_window(app, None)?)
        .build()?;

    let help_submenu = SubmenuBuilder::new(app, "Help")
        .item(&MenuItem::with_id(
            app,
            "help.how_to_use",
            "How to Use…",
            true,
            None::<&str>,
        )?)
        .item(&MenuItem::with_id(
            app,
            "help.database_details",
            "Database Details…",
            true,
            None::<&str>,
        )?)
        .separator()
        .item(&MenuItem::with_id(
            app,
            "help.privacy_policy",
            "Privacy Policy",
            true,
            None::<&str>,
        )?)
        .item(&MenuItem::with_id(
            app,
            "help.hse_eh40",
            "HSE EH40 Workplace Exposure Limits (web)",
            true,
            None::<&str>,
        )?)
        .build()?;

    MenuBuilder::new(app)
        .item(&app_submenu)
        .item(&file_submenu)
        .item(&edit_submenu)
        .item(&view_submenu)
        .item(&window_submenu)
        .item(&help_submenu)
        .build()
}

pub fn handle(app: &AppHandle<Wry>, id: &str) {
    match id {
        "help.privacy_policy" => {
            open_url(app, "https://rangeareascent.github.io/Snap_Series/eh40snap/privacy/");
        }
        "help.hse_eh40" => {
            open_url(app, "https://www.hse.gov.uk/pubns/priced/eh40.pdf");
        }
        other => {
            // ⚠️ Tauri 2 rejects '.' in event names — replace with '_'
            let event_name = format!("menu:{}", other.replace('.', "_"));
            match app.emit(&event_name, ()) {
                Ok(()) => eprintln!("[menu] emitted: {event_name}"),
                Err(e) => eprintln!("[menu] EMIT FAILED for {event_name}: {e}"),
            }
        }
    }
}

fn open_url(app: &AppHandle<Wry>, url: &str) {
    use tauri_plugin_opener::OpenerExt;
    let _ = app.opener().open_url(url, None::<&str>);
}
