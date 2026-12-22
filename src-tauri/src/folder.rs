// Operasi folder proyek "siap HP": daftar isi, pindah/salin bahan, hapus, nama perangkat.
// Dipakai di laptop (Siapkan untuk HP, cadangan, kunci) dan di HP (penjelajah folder, tambah file).
use serde::Serialize;
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

#[derive(Serialize, Debug, PartialEq)]
pub struct IsiFolder {
    pub nama: String,
    pub folder: bool,
    pub ukuran: u64,
    /** Waktu ubah, milidetik sejak 1970. */
    pub waktu: f64,
}

pub fn daftar(path: &Path) -> Result<Vec<IsiFolder>, String> {
    let gagal = |e: std::io::Error| format!("Tidak bisa membuka folder {}: {e}", path.display());
    let mut hasil = Vec::new();
    for e in fs::read_dir(path).map_err(gagal)? {
        let Ok(e) = e else { continue };
        let Ok(m) = e.metadata() else { continue };
        let waktu = m
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as f64)
            .unwrap_or(0.0);
        hasil.push(IsiFolder { nama: e.file_name().to_string_lossy().into_owned(), folder: m.is_dir(), ukuran: m.len(), waktu });
    }
    hasil.sort_by(|a, b| b.folder.cmp(&a.folder).then_with(|| a.nama.to_lowercase().cmp(&b.nama.to_lowercase())));
    Ok(hasil)
}

/// Pindah berkas. Rename dulu (cepat, satu disk); bila beda disk, salin lalu hapus asal.
/// Tujuan yang sudah ada tidak ditimpa.
pub fn pindah(dari: &Path, ke: &Path) -> Result<(), String> {
    cek_tujuan(ke)?;
    if fs::rename(dari, ke).is_ok() {
        return Ok(());
    }
    salin(dari, ke)?;
    fs::remove_file(dari).map_err(|e| format!("Tersalin, tapi asal tidak bisa dihapus {}: {e}", dari.display()))
}

pub fn salin(dari: &Path, ke: &Path) -> Result<(), String> {
    cek_tujuan(ke)?;
    let mut tmp = ke.as_os_str().to_owned();
    tmp.push(".sebagian");
    let tmp = std::path::PathBuf::from(tmp);
    fs::copy(dari, &tmp).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Gagal menyalin {}: {e}", dari.display())
    })?;
    fs::rename(&tmp, ke).map_err(|e| format!("Gagal menyalin ke {}: {e}", ke.display()))
}

fn cek_tujuan(ke: &Path) -> Result<(), String> {
    if ke.exists() {
        return Err(format!("Sudah ada: {}", ke.display()));
    }
    if let Some(induk) = ke.parent() {
        fs::create_dir_all(induk).map_err(|e| format!("Tidak bisa membuat folder {}: {e}", induk.display()))?;
    }
    Ok(())
}

pub fn hapus(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Gagal menghapus {}: {e}", path.display())),
    }
}

pub fn nama_perangkat() -> String {
    if cfg!(target_os = "android") {
        return "HP".into();
    }
    std::env::var("COMPUTERNAME").or_else(|_| std::env::var("HOSTNAME")).unwrap_or_else(|_| "Laptop".into())
}

#[tauri::command]
pub fn daftar_folder(path: String) -> Result<Vec<IsiFolder>, String> {
    daftar(Path::new(&path))
}
#[tauri::command]
pub fn pindah_berkas(dari: String, ke: String) -> Result<(), String> {
    pindah(Path::new(&dari), Path::new(&ke))
}
#[tauri::command]
pub fn salin_berkas(dari: String, ke: String) -> Result<(), String> {
    salin(Path::new(&dari), Path::new(&ke))
}
#[tauri::command]
pub fn hapus_berkas(path: String) -> Result<(), String> {
    hapus(Path::new(&path))
}
#[tauri::command]
pub fn buat_folder(path: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| format!("Tidak bisa membuat folder {path}: {e}"))
}
#[tauri::command]
pub fn perangkat() -> String {
    nama_perangkat()
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn daftar_folder_dulu_lalu_nama() {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("b.mp4"), b"12345").unwrap();
        fs::write(d.path().join("A.arrt"), b"{}").unwrap();
        fs::create_dir(d.path().join("zz")).unwrap();
        let isi = daftar(d.path()).unwrap();
        let nama: Vec<_> = isi.iter().map(|x| x.nama.as_str()).collect();
        assert_eq!(nama, ["zz", "A.arrt", "b.mp4"]);
        assert_eq!(isi[2].ukuran, 5);
        assert!(isi[2].waktu > 0.0);
    }

    #[test]
    fn pindah_dan_salin_tidak_menimpa() {
        let d = tempfile::tempdir().unwrap();
        let a = d.path().join("a.mp4");
        fs::write(&a, b"isi").unwrap();
        let b = d.path().join("bahan/sub/a.mp4");
        salin(&a, &b).unwrap();
        assert!(a.exists() && b.exists());
        assert!(salin(&a, &b).unwrap_err().contains("Sudah ada"));
        let c = d.path().join("bahan/c.mp4");
        pindah(&a, &c).unwrap();
        assert!(!a.exists());
        assert_eq!(fs::read(&c).unwrap(), b"isi");
        assert!(!d.path().join("bahan/sub/a.mp4.sebagian").exists());
    }

    #[test]
    fn hapus_yang_tidak_ada_bukan_galat() {
        let d = tempfile::tempdir().unwrap();
        assert!(hapus(&d.path().join("tidak-ada")).is_ok());
    }
}
