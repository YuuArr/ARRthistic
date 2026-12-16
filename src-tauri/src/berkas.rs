// Bantuan berkas: cek keberadaan, ruang disk, dan penulis bertahap untuk ekspor.
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub fn ada_berkas(paths: &[String]) -> Vec<bool> {
    paths.iter().map(|p| Path::new(p).is_file()).collect()
}

// Ruang kosong pada disk tempat `path` (atau folder induk terdekat yang ada).
pub fn ruang_kosong(path: &Path) -> Result<u64, String> {
    let mut cek = path;
    while !cek.exists() {
        cek = cek.parent().ok_or_else(|| format!("Lokasi tidak ditemukan: {}", path.display()))?;
    }
    fs4::available_space(cek).map_err(|e| format!("Gagal membaca ruang disk: {e}"))
}

// Hanya berkas sementara ekspor (nama berisi ".arrtmp.") yang boleh dihapus dari antarmuka.
pub fn hapus_sementara(path: &Path) -> Result<(), String> {
    let nama = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    if !nama.contains(".arrtmp.") {
        return Err(format!("Hanya berkas sementara yang boleh dihapus: {}", path.display()));
    }
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Gagal menghapus berkas sementara: {e}")),
    }
}

#[derive(Default)]
pub struct PenulisBerkas {
    terbuka: Mutex<HashMap<u32, (PathBuf, File)>>,
    berikut: Mutex<u32>,
}

impl PenulisBerkas {
    pub fn mulai(&self, path: &Path) -> Result<u32, String> {
        if let Some(induk) = path.parent() {
            fs::create_dir_all(induk).map_err(|e| format!("Gagal membuat folder: {e}"))?;
        }
        let berkas = File::create(path).map_err(|e| format!("Gagal membuat {}: {e}", path.display()))?;
        let id = {
            let mut b = self.berikut.lock().map_err(|_| "Penulis rusak".to_string())?;
            *b += 1;
            *b
        };
        self.terbuka.lock().map_err(|_| "Penulis rusak".to_string())?.insert(id, (path.to_path_buf(), berkas));
        Ok(id)
    }
    pub fn tambah(&self, id: u32, data: &[u8]) -> Result<(), String> {
        let mut peta = self.terbuka.lock().map_err(|_| "Penulis rusak".to_string())?;
        let (_, berkas) = peta.get_mut(&id).ok_or_else(|| format!("Berkas {id} tidak terbuka"))?;
        berkas.write_all(data).map_err(|e| format!("Gagal menulis (disk penuh?): {e}"))
    }
    pub fn selesai(&self, id: u32) -> Result<(), String> {
        let (_, berkas) = self.ambil(id)?;
        berkas.sync_all().map_err(|e| format!("Gagal menutup berkas: {e}"))
    }
    pub fn batal(&self, id: u32) -> Result<(), String> {
        let (path, berkas) = self.ambil(id)?;
        drop(berkas);
        fs::remove_file(&path).map_err(|e| format!("Gagal menghapus berkas setengah jadi: {e}"))
    }
    fn ambil(&self, id: u32) -> Result<(PathBuf, File), String> {
        self.terbuka
            .lock()
            .map_err(|_| "Penulis rusak".to_string())?
            .remove(&id)
            .ok_or_else(|| format!("Berkas {id} tidak terbuka"))
    }
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn tulis_bertahap_lalu_selesai() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("keluar").join("v.mp4");
        let w = PenulisBerkas::default();
        let id = w.mulai(&p).unwrap();
        w.tambah(id, b"abc").unwrap();
        w.tambah(id, b"def").unwrap();
        w.selesai(id).unwrap();
        assert_eq!(std::fs::read(&p).unwrap(), b"abcdef");
        assert!(w.tambah(id, b"x").unwrap_err().contains("tidak terbuka"));
    }

    #[test]
    fn tulis_bertahap_lalu_batal_hapus_berkas() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("v.mp4");
        let w = PenulisBerkas::default();
        let a = w.mulai(&p).unwrap();
        let b = w.mulai(&d.path().join("lain.m4a")).unwrap();
        assert_ne!(a, b);
        w.tambah(a, b"setengah").unwrap();
        w.batal(a).unwrap();
        assert!(!p.exists());
        w.selesai(b).unwrap();
    }

    #[test]
    fn hapus_sementara_hanya_arrtmp() {
        let d = tempfile::tempdir().unwrap();
        let tmp = d.path().join("v.mp4.arrtmp.video.mp4");
        let asli = d.path().join("v.mp4");
        std::fs::write(&tmp, "x").unwrap();
        std::fs::write(&asli, "x").unwrap();
        hapus_sementara(&tmp).unwrap();
        assert!(!tmp.exists());
        hapus_sementara(&tmp).unwrap();
        assert!(hapus_sementara(&asli).unwrap_err().contains("sementara"));
        assert!(asli.exists());
        // Folder bernama .arrtmp. tidak membuat berkas di dalamnya boleh dihapus.
        assert!(hapus_sementara(&d.path().join("a.arrtmp.x").join("asli.mp4")).is_err());
    }

    #[test]
    fn ada_berkas_dan_ruang() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("a.txt");
        std::fs::write(&p, "x").unwrap();
        let hasil = ada_berkas(&[p.display().to_string(), d.path().join("b").display().to_string()]);
        assert_eq!(hasil, vec![true, false]);
        assert!(ruang_kosong(&d.path().join("belum").join("ada.mp4")).unwrap() > 0);
    }
}
