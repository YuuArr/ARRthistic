// Efek pasangan pengguna disimpan sebagai <id>.efek di folder data aplikasi.
use std::fs;
use std::path::Path;

pub const UKURAN_MAKS: usize = 262_144;

pub fn id_valid(id: &str) -> bool {
    (2..=40).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn path_efek(folder: &Path, id: &str) -> Result<std::path::PathBuf, String> {
    if !id_valid(id) {
        return Err(format!("Efek ditolak: nama efek \"{id}\" hanya boleh huruf kecil, angka, dan tanda minus (2-40 huruf)."));
    }
    Ok(folder.join(format!("{id}.efek")))
}

pub fn daftar(folder: &Path) -> Vec<String> {
    let Ok(isi) = fs::read_dir(folder) else { return Vec::new() };
    let mut paths: Vec<_> = isi
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "efek") && p.is_file())
        .collect();
    paths.sort();
    paths.iter().filter_map(|p| fs::read_to_string(p).ok()).collect()
}

pub fn simpan(folder: &Path, id: &str, isi: &str) -> Result<(), String> {
    let p = path_efek(folder, id)?;
    if isi.len() > UKURAN_MAKS {
        return Err("Efek ditolak: berkas terlalu besar (maksimal 256 KB).".into());
    }
    crate::proyek::simpan_atomik(&p, isi)
}

pub fn hapus(folder: &Path, id: &str) -> Result<(), String> {
    match fs::remove_file(path_efek(folder, id)?) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Gagal menghapus efek: {e}")),
    }
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn id_efek_tidak_boleh_path() {
        let d = tempfile::tempdir().unwrap();
        for id in ["../x", "a/b", "A", "x", "a b", "nul\\x"] {
            assert!(simpan(d.path(), id, "{}").unwrap_err().contains("nama efek"), "{id}");
        }
        assert!(id_valid("gempa-merah"));
    }

    #[test]
    fn simpan_daftar_hapus() {
        let d = tempfile::tempdir().unwrap();
        let folder = d.path().join("efek");
        assert!(daftar(&folder).is_empty());
        simpan(&folder, "b-efek", "{\"id\":\"b-efek\"}").unwrap();
        simpan(&folder, "a-efek", "{\"id\":\"a-efek\"}").unwrap();
        fs::write(folder.join("bukan.txt"), "x").unwrap();
        assert_eq!(daftar(&folder), vec!["{\"id\":\"a-efek\"}", "{\"id\":\"b-efek\"}"]);
        hapus(&folder, "a-efek").unwrap();
        assert_eq!(daftar(&folder).len(), 1);
        assert!(simpan(&folder, "besar", &"x".repeat(UKURAN_MAKS + 1)).unwrap_err().contains("terlalu besar"));
    }
}
