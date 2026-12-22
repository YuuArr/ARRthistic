// Menjalankan FFmpeg/ffprobe yang dibundel (sidecar). Argumen selalu array, tidak lewat shell.
use serde::Serialize;
use tauri::AppHandle;
#[cfg(desktop)]
use tauri_plugin_shell::ShellExt;

#[derive(Serialize)]
pub struct HasilSidecar {
    pub kode: i32,
    pub stdout: String,
    pub stderr: String,
}

pub fn nama_sidecar_valid(nama: &str) -> bool {
    matches!(nama, "ffmpeg" | "ffprobe")
}

#[cfg(mobile)]
#[tauri::command]
pub async fn jalankan_sidecar(_app: AppHandle, _nama: String, _args: Vec<String>) -> Result<HasilSidecar, String> {
    Err("Kerjakan di laptop: FFmpeg tidak ada di HP.".into())
}

#[cfg(desktop)]
#[tauri::command]
pub async fn jalankan_sidecar(app: AppHandle, nama: String, args: Vec<String>) -> Result<HasilSidecar, String> {
    if !nama_sidecar_valid(&nama) {
        return Err(format!("Program tidak dikenal: {nama}"));
    }
    let keluaran = app
        .shell()
        .sidecar(&nama)
        .map_err(|e| format!("{nama} tidak ditemukan: {e}"))?
        .args(args)
        .output()
        .await
        .map_err(|e| format!("{nama} gagal dijalankan: {e}"))?;
    Ok(HasilSidecar {
        kode: keluaran.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&keluaran.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&keluaran.stderr).into_owned(),
    })
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn hanya_ffmpeg_dan_ffprobe() {
        assert!(nama_sidecar_valid("ffmpeg"));
        assert!(nama_sidecar_valid("ffprobe"));
        assert!(!nama_sidecar_valid("cmd"));
        assert!(!nama_sidecar_valid("../ffmpeg"));
    }
}
