// Simpan/baca berkas proyek dan salinan pemulihan. Tulis selalu atomik (berkas .tmp lalu rename).
use std::fs;
use std::path::{Path, PathBuf};

pub const NAMA_PEMULIHAN: &str = "pemulihan.arrt";

pub fn simpan_atomik(path: &Path, isi: &str) -> Result<(), String> {
    let gagal = |e: std::io::Error| format!("Gagal menyimpan {}: {e}", path.display());
    if let Some(induk) = path.parent() {
        fs::create_dir_all(induk).map_err(gagal)?;
    }
    let mut nama_tmp = path.as_os_str().to_owned();
    nama_tmp.push(".tmp");
    let tmp = PathBuf::from(nama_tmp);
    fs::write(&tmp, isi).map_err(gagal)?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        gagal(e)
    })
}

pub fn baca(path: &Path) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| match e.kind() {
        std::io::ErrorKind::NotFound => format!("Berkas tidak ditemukan: {}", path.display()),
        _ => format!("Gagal membaca {}: {e}", path.display()),
    })
}

pub fn path_pemulihan(folder: &Path) -> PathBuf {
    folder.join(NAMA_PEMULIHAN)
}

pub fn baca_pemulihan(folder: &Path) -> Option<String> {
    fs::read_to_string(path_pemulihan(folder)).ok()
}

pub fn hapus_pemulihan(folder: &Path) -> Result<(), String> {
    match fs::remove_file(path_pemulihan(folder)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Gagal menghapus salinan pemulihan: {e}")),
    }
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn simpan_atomik_dan_baca() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("sub folder é").join("a.arrt");
        simpan_atomik(&p, "satu").unwrap();
        simpan_atomik(&p, "dua").unwrap();
        assert_eq!(baca(&p).unwrap(), "dua");
        assert!(!p.with_extension("arrt.tmp").exists());
    }

    #[test]
    fn berkas_lama_utuh_bila_tulis_gagal() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("a.arrt");
        simpan_atomik(&p, "lama").unwrap();
        // .tmp berupa folder: menulis gagal, berkas asli tidak boleh tersentuh.
        fs::create_dir(d.path().join("a.arrt.tmp")).unwrap();
        let galat = simpan_atomik(&p, "baru").unwrap_err();
        assert!(galat.contains("Gagal menyimpan"), "{galat}");
        assert_eq!(baca(&p).unwrap(), "lama");
    }

    #[test]
    fn baca_tidak_ada_pesan_jelas() {
        let d = tempfile::tempdir().unwrap();
        assert!(baca(&d.path().join("x.arrt")).unwrap_err().contains("tidak ditemukan"));
    }

    #[test]
    fn pemulihan_bolak_balik() {
        let d = tempfile::tempdir().unwrap();
        assert_eq!(baca_pemulihan(d.path()), None);
        simpan_atomik(&path_pemulihan(d.path()), "{\"format\":1}").unwrap();
        assert_eq!(baca_pemulihan(d.path()).as_deref(), Some("{\"format\":1}"));
        hapus_pemulihan(d.path()).unwrap();
        assert_eq!(baca_pemulihan(d.path()), None);
        hapus_pemulihan(d.path()).unwrap();
    }
}
