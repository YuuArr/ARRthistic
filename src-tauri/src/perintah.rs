// Pembungkus tipis: perintah Tauri yang dipanggil dari antarmuka. Logikanya ada di modul lain dan diuji di sana.
use std::path::{Path, PathBuf};

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager, State};

use crate::berkas::{self, PenulisBerkas};
use crate::{cache, efek, proyek};

const NAMA_APP: &str = "ARRthistic";

// %APPDATA%\ARRthistic
fn folder_data(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().data_dir().map(|p| p.join(NAMA_APP)).map_err(|e| format!("Folder data tidak ditemukan: {e}"))
}

// %LOCALAPPDATA%\ARRthistic\proxy
fn folder_proxy(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .local_data_dir()
        .map(|p| p.join(NAMA_APP).join("proxy"))
        .map_err(|e| format!("Folder cache tidak ditemukan: {e}"))
}

#[tauri::command]
pub fn simpan_proyek(path: String, isi: String) -> Result<(), String> {
    proyek::simpan_atomik(Path::new(&path), &isi)
}

#[tauri::command]
pub fn baca_proyek(path: String) -> Result<String, String> {
    proyek::baca(Path::new(&path))
}

#[tauri::command]
pub fn simpan_pemulihan(app: AppHandle, isi: String) -> Result<(), String> {
    proyek::simpan_atomik(&proyek::path_pemulihan(&folder_data(&app)?), &isi)
}

#[tauri::command]
pub fn baca_pemulihan(app: AppHandle) -> Result<Option<String>, String> {
    Ok(proyek::baca_pemulihan(&folder_data(&app)?))
}

#[tauri::command]
pub fn hapus_pemulihan(app: AppHandle) -> Result<(), String> {
    proyek::hapus_pemulihan(&folder_data(&app)?)
}

#[tauri::command]
pub fn folder_cache(app: AppHandle) -> Result<String, String> {
    let f = folder_proxy(&app)?;
    std::fs::create_dir_all(&f).map_err(|e| format!("Gagal membuat folder cache: {e}"))?;
    Ok(f.display().to_string())
}

// %LOCALAPPDATA%\ARRthistic\beku — gambar "bekukan frame". Terpisah dari cache agar tidak ikut dibersihkan.
#[tauri::command]
pub fn folder_beku(app: AppHandle) -> Result<String, String> {
    let f = app
        .path()
        .local_data_dir()
        .map(|p| p.join(NAMA_APP).join("beku"))
        .map_err(|e| format!("Folder data tidak ditemukan: {e}"))?;
    std::fs::create_dir_all(&f).map_err(|e| format!("Gagal membuat folder bekukan frame: {e}"))?;
    Ok(f.display().to_string())
}

#[tauri::command]
pub fn ukuran_cache(app: AppHandle) -> Result<u64, String> {
    Ok(cache::ukuran(&folder_proxy(&app)?))
}

#[tauri::command]
pub fn bersihkan_cache(app: AppHandle) -> Result<u64, String> {
    cache::bersihkan(&folder_proxy(&app)?)
}

#[tauri::command]
pub fn ruang_kosong(path: String) -> Result<u64, String> {
    berkas::ruang_kosong(Path::new(&path))
}

#[tauri::command]
pub fn ada_berkas(paths: Vec<String>) -> Vec<bool> {
    berkas::ada_berkas(&paths)
}

#[tauri::command]
pub fn hapus_sementara(path: String) -> Result<(), String> {
    berkas::hapus_sementara(Path::new(&path))
}

#[tauri::command]
pub fn tulis_mulai(penulis: State<'_, PenulisBerkas>, path: String) -> Result<u32, String> {
    penulis.mulai(Path::new(&path))
}

// Data ekspor dikirim sebagai byte mentah (bukan JSON) supaya cepat; id ada di header x-id.
#[tauri::command]
pub fn tulis_tambah(penulis: State<'_, PenulisBerkas>, request: Request<'_>) -> Result<(), String> {
    let id: u32 = request
        .headers()
        .get("x-id")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse().ok())
        .ok_or("Header x-id tidak ada")?;
    let InvokeBody::Raw(data) = request.body() else {
        return Err("Data harus berupa byte mentah".into());
    };
    penulis.tambah(id, data)
}

#[tauri::command]
pub fn tulis_selesai(penulis: State<'_, PenulisBerkas>, id: u32) -> Result<(), String> {
    penulis.selesai(id)
}

#[tauri::command]
pub fn tulis_batal(penulis: State<'_, PenulisBerkas>, id: u32) -> Result<(), String> {
    penulis.batal(id)
}

#[tauri::command]
pub fn daftar_efek_pengguna(app: AppHandle) -> Result<Vec<String>, String> {
    Ok(efek::daftar(&folder_data(&app)?.join("efek")))
}

#[tauri::command]
pub fn simpan_efek_pengguna(app: AppHandle, id: String, isi: String) -> Result<(), String> {
    efek::simpan(&folder_data(&app)?.join("efek"), &id, &isi)
}

#[tauri::command]
pub fn hapus_efek_pengguna(app: AppHandle, id: String) -> Result<(), String> {
    efek::hapus(&folder_data(&app)?.join("efek"), &id)
}

fn folder_thumbnail_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(folder_data(app)?.join("thumbnail"))
}

#[tauri::command]
pub fn folder_thumbnail(app: AppHandle) -> Result<String, String> {
    let f = folder_thumbnail_path(&app)?;
    std::fs::create_dir_all(&f).map_err(|e| format!("Gagal membuat folder thumbnail: {e}"))?;
    Ok(f.display().to_string())
}

#[tauri::command]
pub fn daftar_thumbnail(app: AppHandle) -> Result<Vec<String>, String> {
    Ok(crate::thumbnail::daftar(&folder_thumbnail_path(&app)?))
}

#[tauri::command]
pub fn hapus_thumbnail(app: AppHandle, id: String) -> Result<(), String> {
    crate::thumbnail::hapus(&folder_thumbnail_path(&app)?, &id)
}

fn folder_model(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(folder_data(app)?.join("model"))
}

#[tauri::command]
pub fn ada_model(app: AppHandle, nama: String) -> Result<Option<String>, String> {
    crate::model::ada(&folder_model(&app)?, &nama)
}

#[tauri::command]
pub async fn unduh_model(
    app: AppHandle,
    unduhan: tauri::State<'_, crate::model::Unduhan>,
    nama: String,
    on_progres: tauri::ipc::Channel<u64>,
) -> Result<String, String> {
    let folder = folder_model(&app)?;
    let batal = unduhan.batal.clone();
    // Unduhan memblokir; jalankan di utas terpisah supaya antarmuka tetap hidup.
    tauri::async_runtime::spawn_blocking(move || {
        crate::model::unduh(&folder, &nama, &batal, &mut |n| {
            let _ = on_progres.send(n);
        })
    })
    .await
    .map_err(|e| format!("Unduhan gagal: {e}"))?
}

#[tauri::command]
pub fn batal_unduh(unduhan: tauri::State<'_, crate::model::Unduhan>) {
    unduhan.batal.store(true, std::sync::atomic::Ordering::Relaxed);
}

#[derive(Clone, serde::Serialize)]
struct Progres {
    id: String,
    persen: f64,
}

// Proses panjang berjalan di thread terpisah; progres dikirim lewat event `ffmpeg://progres`.
#[tauri::command]
pub async fn jalankan_ffmpeg(app: AppHandle, id: String, args: Vec<String>, durasi: f64) -> Result<(), String> {
    use tauri::Emitter;
    let program = crate::pelari::path_sidecar("ffmpeg")?;
    tauri::async_runtime::spawn_blocking(move || {
        let pelari = app.state::<crate::pelari::PelariFfmpeg>();
        pelari.jalankan(&program, &id, &args, durasi, |persen| {
            let _ = app.emit("ffmpeg://progres", Progres { id: id.clone(), persen });
        })
    })
    .await
    .map_err(|e| format!("FFmpeg berhenti tidak normal: {e}"))?
}

#[tauri::command]
pub fn batal_ffmpeg(pelari: State<'_, crate::pelari::PelariFfmpeg>, id: String) {
    pelari.batal(&id);
}
