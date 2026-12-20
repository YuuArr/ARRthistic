// Model AI fitur Thumbnail: diunduh sekali dari rilis GitHub rembg ke <data>/model/.
// Hanya nama di daftar tetap yang boleh diunduh. Berkas ditulis ke .part dulu,
// lalu diganti nama setelah ukurannya cocok, jadi unduhan setengah jadi tidak pernah dipakai.
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

const ALAMAT: &str = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/";
pub const MODEL: [&str; 2] = ["isnet-anime", "isnet-general-use"];

#[derive(Default)]
pub struct Unduhan {
    pub batal: Arc<AtomicBool>,
}

pub fn path_model(folder: &Path, nama: &str) -> Result<PathBuf, String> {
    if !MODEL.contains(&nama) {
        return Err(format!("Model \"{nama}\" tidak dikenal."));
    }
    Ok(folder.join(format!("{nama}.onnx")))
}

pub fn ada(folder: &Path, nama: &str) -> Result<Option<String>, String> {
    let p = path_model(folder, nama)?;
    Ok(p.is_file().then(|| p.display().to_string()))
}

/// Salin dari `masuk` ke `part`, laporkan byte tiap 1 MB, lalu ganti nama ke `akhir` bila ukurannya cocok.
pub fn simpan_aliran(
    masuk: &mut dyn Read,
    part: &Path,
    akhir: &Path,
    panjang: Option<u64>,
    batal: &AtomicBool,
    progres: &mut dyn FnMut(u64),
) -> Result<(), String> {
    if let Some(induk) = part.parent() {
        fs::create_dir_all(induk).map_err(|e| format!("Gagal membuat folder model: {e}"))?;
    }
    let hasil = (|| {
        let mut f = File::create(part).map_err(|e| format!("Gagal membuat berkas model: {e}"))?;
        let mut buf = vec![0u8; 256 * 1024];
        let (mut total, mut lapor) = (0u64, 0u64);
        loop {
            if batal.load(Ordering::Relaxed) {
                return Err("Unduhan dibatalkan.".to_string());
            }
            let n = masuk.read(&mut buf).map_err(|e| format!("Unduhan terputus: {e}. Periksa internet lalu coba lagi."))?;
            if n == 0 {
                break;
            }
            f.write_all(&buf[..n]).map_err(|e| format!("Gagal menulis model (disk penuh?): {e}"))?;
            total += n as u64;
            if total - lapor >= 1 << 20 {
                lapor = total;
                progres(total);
            }
        }
        f.sync_all().map_err(|e| format!("Gagal menutup berkas model: {e}"))?;
        if let Some(p) = panjang {
            if p != total {
                return Err(format!("Unduhan tidak lengkap ({total} dari {p} byte). Coba lagi."));
            }
        }
        if total < 1 << 20 {
            return Err("Berkas model terlalu kecil, mungkin bukan model. Coba lagi.".to_string());
        }
        progres(total);
        Ok(())
    })();
    match hasil {
        Ok(()) => fs::rename(part, akhir).map_err(|e| format!("Gagal menyimpan model: {e}")),
        Err(e) => {
            let _ = fs::remove_file(part);
            Err(e)
        }
    }
}

pub fn unduh(folder: &Path, nama: &str, batal: &AtomicBool, progres: &mut dyn FnMut(u64)) -> Result<String, String> {
    let akhir = path_model(folder, nama)?;
    if akhir.is_file() {
        return Ok(akhir.display().to_string());
    }
    batal.store(false, Ordering::Relaxed);
    let agen = ureq::AgentBuilder::new().try_proxy_from_env(true).build();
    let jawab = agen
        .get(&format!("{ALAMAT}{nama}.onnx"))
        .call()
        .map_err(|e| format!("Tidak bisa mengunduh model ({e}). Periksa internet lalu coba lagi."))?;
    let panjang = jawab.header("Content-Length").and_then(|v| v.parse::<u64>().ok());
    let part = folder.join(format!("{nama}.onnx.part"));
    simpan_aliran(&mut jawab.into_reader(), &part, &akhir, panjang, batal, progres)?;
    Ok(akhir.display().to_string())
}

#[cfg(test)]
mod tes {
    use super::*;

    #[test]
    fn nama_model_dibatasi() {
        let d = tempfile::tempdir().unwrap();
        for n in ["../x", "u2net", "isnet-anime.onnx", ""] {
            assert!(path_model(d.path(), n).unwrap_err().contains("tidak dikenal"), "{n}");
            assert!(unduh(d.path(), n, &AtomicBool::new(false), &mut |_| {}).is_err());
        }
        assert_eq!(ada(d.path(), "isnet-anime").unwrap(), None);
    }

    #[test]
    fn aliran_lengkap_diganti_nama_yang_kurang_dibuang() {
        let d = tempfile::tempdir().unwrap();
        let part = d.path().join("m.onnx.part");
        let akhir = d.path().join("m.onnx");
        let data = vec![7u8; (1 << 20) + 5];
        let mut laporan = Vec::new();
        simpan_aliran(&mut &data[..], &part, &akhir, Some(data.len() as u64), &AtomicBool::new(false), &mut |n| laporan.push(n)).unwrap();
        assert!(akhir.is_file() && !part.exists());
        assert_eq!(*laporan.last().unwrap(), data.len() as u64);

        let akhir2 = d.path().join("n.onnx");
        let e = simpan_aliran(&mut &data[..], &part, &akhir2, Some(data.len() as u64 + 1), &AtomicBool::new(false), &mut |_| {}).unwrap_err();
        assert!(e.contains("tidak lengkap"));
        assert!(!akhir2.exists() && !part.exists());

        let e = simpan_aliran(&mut &data[..], &part, &akhir2, None, &AtomicBool::new(true), &mut |_| {}).unwrap_err();
        assert!(e.contains("dibatalkan"));
        assert!(!part.exists());
    }
}
