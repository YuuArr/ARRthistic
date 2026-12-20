// Thumbnail disimpan per folder: <data>/thumbnail/<id>/thumbnail.json + foto + topeng.
use std::fs;
use std::path::Path;

pub fn daftar(folder: &Path) -> Vec<String> {
    let Ok(isi) = fs::read_dir(folder) else { return Vec::new() };
    let mut paths: Vec<_> = isi
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_dir() && p.file_name().and_then(|n| n.to_str()).is_some_and(crate::efek::id_valid))
        .map(|p| p.join("thumbnail.json"))
        .filter(|p| p.is_file())
        .collect();
    paths.sort();
    paths.iter().filter_map(|p| fs::read_to_string(p).ok()).collect()
}

pub fn hapus(folder: &Path, id: &str) -> Result<(), String> {
    if !crate::efek::id_valid(id) {
        return Err(format!("Thumbnail ditolak: id \"{id}\" tidak sah."));
    }
    match fs::remove_dir_all(folder.join(id)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Gagal menghapus thumbnail: {e}")),
    }
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn daftar_dan_hapus() {
        let d = tempfile::tempdir().unwrap();
        let f = d.path().join("thumbnail");
        assert!(daftar(&f).is_empty());
        for (id, isi) in [("b-2", "{\"id\":\"b-2\"}"), ("a-1", "{\"id\":\"a-1\"}")] {
            fs::create_dir_all(f.join(id)).unwrap();
            fs::write(f.join(id).join("thumbnail.json"), isi).unwrap();
            fs::write(f.join(id).join("foto.png"), b"x").unwrap();
        }
        fs::create_dir_all(f.join("kosong")).unwrap();
        fs::create_dir_all(f.join("BESAR")).unwrap();
        fs::write(f.join("BESAR").join("thumbnail.json"), "{}").unwrap();
        assert_eq!(daftar(&f), vec!["{\"id\":\"a-1\"}", "{\"id\":\"b-2\"}"]);
        hapus(&f, "a-1").unwrap();
        assert!(!f.join("a-1").exists());
        hapus(&f, "tidak-ada").unwrap();
        for id in ["../x", "a/b", "..", "A"] {
            assert!(hapus(&f, id).unwrap_err().contains("tidak sah"), "{id}");
        }
        assert!(f.join("b-2").exists());
    }
}
