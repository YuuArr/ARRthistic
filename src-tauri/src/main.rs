// Menyembunyikan jendela konsol di Windows saat rilis.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ffmpeg;

use tauri::{AppHandle, Manager};

// Laporan cek kemampuan disimpan ke Desktop supaya mudah dikirim.
#[tauri::command]
fn simpan_laporan(app: AppHandle, isi: String) -> Result<String, String> {
    let folder = app
        .path()
        .desktop_dir()
        .or_else(|_| app.path().document_dir())
        .map_err(|e| format!("Folder Desktop tidak ditemukan: {e}"))?;
    let path = folder.join("arrthistic-cek.txt");
    std::fs::write(&path, isi).map_err(|e| format!("Tidak bisa menulis {}: {e}", path.display()))?;
    Ok(path.display().to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![ffmpeg::jalankan_sidecar, simpan_laporan])
        .run(tauri::generate_context!())
        .expect("ARRthistic gagal dijalankan");
}
