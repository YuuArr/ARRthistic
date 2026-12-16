// Folder salinan kecil (proxy): hitung ukuran dan bersihkan.
use std::fs;
use std::path::Path;

pub fn ukuran(folder: &Path) -> u64 {
    let Ok(isi) = fs::read_dir(folder) else { return 0 };
    isi.flatten()
        .map(|e| match e.file_type() {
            Ok(t) if t.is_dir() => ukuran(&e.path()),
            Ok(t) if t.is_file() => e.metadata().map(|m| m.len()).unwrap_or(0),
            _ => 0,
        })
        .sum()
}

// Hapus isi folder (folder tetap ada). Mengembalikan jumlah byte yang dihapus.
pub fn bersihkan(folder: &Path) -> Result<u64, String> {
    let Ok(isi) = fs::read_dir(folder) else { return Ok(0) };
    let mut total = 0;
    for e in isi.flatten() {
        let p = e.path();
        let besar = if p.is_dir() { ukuran(&p) } else { e.metadata().map(|m| m.len()).unwrap_or(0) };
        let hasil = if p.is_dir() { fs::remove_dir_all(&p) } else { fs::remove_file(&p) };
        // Berkas yang sedang dipakai (terkunci di Windows) dilewati, bukan menggagalkan semuanya.
        if hasil.is_ok() {
            total += besar;
        }
    }
    Ok(total)
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn bersihkan_cache_hitung_byte() {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("a.mp4"), vec![0u8; 1000]).unwrap();
        fs::create_dir(d.path().join("sub")).unwrap();
        fs::write(d.path().join("sub").join("b.png"), vec![0u8; 234]).unwrap();
        assert_eq!(ukuran(d.path()), 1234);
        assert_eq!(bersihkan(d.path()).unwrap(), 1234);
        assert_eq!(ukuran(d.path()), 0);
        assert!(d.path().exists());
        assert_eq!(ukuran(&d.path().join("tidak-ada")), 0);
    }
}
