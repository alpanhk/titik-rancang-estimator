#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Shell desktop Windows (Tauri v2) offline untuk Titik Rancang Estimator NEXT — tahap N2.
//!
//! Batas perintah IPC tahap N2 (tepat 4 perintah, sesuai docs/arena-next/N2.md §5.2):
//! 1. `next_ping`                 — versi shell & versi adapter IPC
//! 2. `next_project_read`         — baca berkas proyek JSON skema 6 (tervalidasi path & SHA-256)
//! 3. `next_project_write_atomic` — tulis atomik (temp sefolder -> sync_all -> rename -> baca-balik SHA-256)
//! 4. `next_project_pick`         — dialog OS buka/simpan (`rfd`); mode `save_xlsx`
//!                                  khusus dialog simpan Excel (filter & ekstensi .xlsx)
//!
//! Shell ini TIDAK menjalankan rumus hitungan (itu N3), TIDAK membuka `.tre3` (itu N4),
//! TIDAK memiliki akses jaringan/updater/telemetri, dan TIDAK mengekspor API R17.

mod security;
mod storage;

use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PingResult {
    shell: &'static str,
    shell_version: &'static str,
    adapter_version: u32,
    schema_max: u64,
    platform: &'static str,
    offline: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PickResult {
    cancelled: bool,
    path: Option<String>,
}

#[tauri::command]
fn next_ping() -> PingResult {
    PingResult {
        shell: "tr_next_desktop",
        shell_version: env!("CARGO_PKG_VERSION"),
        adapter_version: 1,
        schema_max: storage::MAX_SCHEMA,
        platform: std::env::consts::OS,
        offline: true,
    }
}

#[tauri::command]
async fn next_project_read(path: String) -> Result<storage::ReadResult, String> {
    let valid = security::validate_project_path(&path, security::ALLOWED_PROJECT_EXTS)?;
    tauri::async_runtime::spawn_blocking(move || storage::read_project_file(&valid))
        .await
        .map_err(|e| format!("Gagal menjalankan tugas baca berkas: {e}"))?
}

#[tauri::command]
async fn next_project_write_atomic(
    path: String,
    content: String,
    expected_sha256: Option<String>,
) -> Result<storage::WriteResult, String> {
    let valid = security::validate_project_path(&path, security::ALLOWED_PROJECT_EXTS)?;
    tauri::async_runtime::spawn_blocking(move || {
        storage::write_project_file_atomic(&valid, &content, expected_sha256.as_deref())
    })
    .await
    .map_err(|e| format!("Gagal menjalankan tugas tulis berkas: {e}"))?
}

#[tauri::command]
async fn next_project_pick(
    app: tauri::AppHandle,
    mode: String,
    default_name: Option<String>,
) -> Result<PickResult, String> {
    if mode != "open" && mode != "save" && mode != "save_xlsx" {
        return Err("Mode dialog harus 'open', 'save', atau 'save_xlsx'.".into());
    }
    // Dialog Excel dipisah dari dialog proyek: filter, nama bawaan, dan ekstensi
    // .xlsx dikelola fungsi khusus security::sanitize_default_xlsx_file_name /
    // ensure_save_xlsx_extension, agar ".xlsx" tidak pernah menjadi ".xlsx.trnext.json".
    let is_xlsx = mode == "save_xlsx";
    let file_name = if is_xlsx {
        security::sanitize_default_xlsx_file_name(default_name.as_deref())
    } else {
        security::sanitize_default_file_name(default_name.as_deref())
    };
    // Ikat dialog berkas ke jendela utama: dialog yatim (rfd tanpa parent) merebut
    // foreground sendiri dan lepas asosiasi aksesibilitasnya dari jendela aplikasi.
    // Ini BUKAN pemaksaan fokus jendela aplikasi — aplikasi tidak memanggil
    // set_focus/unminimize/show; dialog hanya muncul sebagai milik jendela ini
    // saat pengguna sendiri yang memicu perintah buka/simpan.
    let parent = {
        use tauri::Manager;
        app.get_webview_window("main")
    };
    tauri::async_runtime::spawn_blocking(move || {
        let dialog = if is_xlsx {
            rfd::FileDialog::new().add_filter("Workbook Excel (*.xlsx)", &["xlsx"])
        } else {
            rfd::FileDialog::new()
                .add_filter("Proyek Estimator NEXT (*.trnext.json; *.json)", &["json"])
        };
        let dialog = match &parent {
            Some(w) => dialog.set_parent(w),
            None => dialog,
        };
        let picked = if mode == "save" {
            dialog
                .set_file_name(&file_name)
                .save_file()
                .map(security::ensure_save_extension)
        } else if is_xlsx {
            dialog
                .set_file_name(&file_name)
                .save_file()
                .map(security::ensure_save_xlsx_extension)
        } else {
            dialog.pick_file()
        };
        match picked {
            Some(p) => Ok(PickResult {
                cancelled: false,
                path: Some(p.to_string_lossy().into_owned()),
            }),
            None => Ok(PickResult {
                cancelled: true,
                path: None,
            }),
        }
    })
    .await
    .map_err(|e| format!("Gagal membuka dialog berkas: {e}"))?
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            use tauri::Manager;
            // Menegaskan ulang perilaku jendela Windows agar tidak bergantung default implisit
            // (mengikuti pola studio/src-tauri/src/main.rs R17).
            // Sengaja TANPA set_focus/show/unminimize: fokus startup normal dipertahankan
            // untuk penggunaan manusia (tauri.conf.json tanpa "focus": false).
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_decorations(true);
                let _ = w.set_resizable(true);
                let _ = w.set_maximizable(true);
                let _ = w.set_minimizable(true);
                let _ = w.set_min_size(Some(tauri::Size::Logical(tauri::LogicalSize::new(
                    970.0, 640.0,
                ))));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            next_ping,
            next_project_read,
            next_project_write_atomic,
            next_project_pick
        ])
        .run(tauri::generate_context!())
        .expect("Gagal menjalankan Titik Rancang Estimator NEXT");
}
