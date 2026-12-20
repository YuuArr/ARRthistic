// Menyembunyikan jendela konsol di Windows saat rilis.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod berkas;
mod cache;
mod efek;
mod ffmpeg;
mod pelari;
mod perintah;
mod proyek;
mod model;
mod thumbnail;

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
        .plugin(tauri_plugin_dialog::init())
        .manage(berkas::PenulisBerkas::default())
        .manage(pelari::PelariFfmpeg::default())
        .manage(model::Unduhan::default())
        .invoke_handler(tauri::generate_handler![
            ffmpeg::jalankan_sidecar,
            simpan_laporan,
            perintah::simpan_proyek,
            perintah::baca_proyek,
            perintah::simpan_pemulihan,
            perintah::baca_pemulihan,
            perintah::hapus_pemulihan,
            perintah::folder_cache,
            perintah::folder_beku,
            perintah::ukuran_cache,
            perintah::bersihkan_cache,
            perintah::ruang_kosong,
            perintah::ada_berkas,
            perintah::hapus_sementara,
            perintah::tulis_mulai,
            perintah::tulis_tambah,
            perintah::tulis_selesai,
            perintah::tulis_batal,
            perintah::daftar_efek_pengguna,
            perintah::simpan_efek_pengguna,
            perintah::hapus_efek_pengguna,
            perintah::folder_thumbnail,
            perintah::daftar_thumbnail,
            perintah::hapus_thumbnail,
            perintah::ada_model,
            perintah::unduh_model,
            perintah::batal_unduh,
            perintah::jalankan_ffmpeg,
            perintah::batal_ffmpeg,
        ])
        .run(tauri::generate_context!())
        .expect("ARRthistic gagal dijalankan");
}
