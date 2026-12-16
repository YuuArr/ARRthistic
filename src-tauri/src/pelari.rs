// Menjalankan FFmpeg panjang (normalisasi, proxy, audio ekspor) dengan progres dan bisa dibatalkan.
// Memakai std::process langsung (bukan plugin shell) agar bisa diuji tanpa Tauri dan proses bisa dimatikan.
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

#[derive(Default)]
pub struct PelariFfmpeg {
    proses: Mutex<HashMap<String, Child>>,
}

// Sidecar dibundel Tauri di samping program utama, tanpa akhiran target.
pub fn path_sidecar(nama: &str) -> Result<PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| format!("Lokasi program tidak diketahui: {e}"))?;
    let folder = exe.parent().ok_or("Lokasi program tidak diketahui")?;
    Ok(folder.join(format!("{nama}{}", std::env::consts::EXE_SUFFIX)))
}

pub fn persen_dari(baris: &str, durasi: f64) -> Option<f64> {
    if baris.trim() == "progress=end" {
        return Some(100.0);
    }
    let us: f64 = baris.trim().strip_prefix("out_time_us=")?.parse().ok()?;
    (durasi > 0.0).then(|| (us / (durasi * 1e6) * 100.0).clamp(0.0, 100.0))
}

// Simpan hanya ekor keluaran galat ffmpeg (bagian yang menjelaskan masalah).
const EKOR_GALAT: usize = 1500;

fn ekor(s: &str) -> &str {
    let mulai = s.len().saturating_sub(EKOR_GALAT);
    let mulai = (mulai..=s.len()).find(|&i| s.is_char_boundary(i)).unwrap_or(s.len());
    s[mulai..].trim()
}

impl PelariFfmpeg {
    pub fn jalankan(
        &self,
        program: &Path,
        id: &str,
        args: &[String],
        durasi: f64,
        mut lapor: impl FnMut(f64),
    ) -> Result<(), String> {
        let mut perintah = Command::new(program);
        perintah
            .args(["-hide_banner", "-nostats", "-progress", "pipe:1"])
            .args(args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            // CREATE_NO_WINDOW: jangan munculkan jendela konsol hitam.
            use std::os::windows::process::CommandExt;
            perintah.creation_flags(0x0800_0000);
        }
        let mut anak = perintah.spawn().map_err(|e| format!("FFmpeg tidak bisa dijalankan: {e}"))?;
        let keluar = anak.stdout.take().ok_or("Keluaran FFmpeg tidak tersedia")?;
        let mut galat = anak.stderr.take().ok_or("Keluaran FFmpeg tidak tersedia")?;
        {
            let mut peta = self.proses.lock().map_err(|_| "Pelari rusak")?;
            if peta.contains_key(id) {
                let _ = anak.kill();
                let _ = anak.wait();
                return Err(format!("Proses {id} sudah berjalan"));
            }
            peta.insert(id.to_string(), anak);
        }
        let pembaca_galat = std::thread::spawn(move || {
            let mut isi = String::new();
            let _ = galat.read_to_string(&mut isi);
            isi
        });
        let mut terakhir = -1.0;
        for baris in BufReader::new(keluar).lines().map_while(Result::ok) {
            if let Some(persen) = persen_dari(&baris, durasi) {
                // Kirim hanya bila naik minimal 1% agar antarmuka tidak dibanjiri.
                if persen >= terakhir + 1.0 || (persen == 100.0 && terakhir < 100.0) {
                    terakhir = persen;
                    lapor(persen);
                }
            }
        }
        let galat = pembaca_galat.join().unwrap_or_default();
        let anak = self.proses.lock().map_err(|_| "Pelari rusak")?.remove(id);
        let Some(mut anak) = anak else {
            return Err("dibatalkan".into());
        };
        let status = anak.wait().map_err(|e| format!("FFmpeg berhenti tidak normal: {e}"))?;
        if status.success() {
            Ok(())
        } else {
            Err(format!("FFmpeg gagal: {}", ekor(&galat)))
        }
    }

    /// Mengembalikan true bila ada proses dengan id itu yang dimatikan.
    pub fn batal(&self, id: &str) -> bool {
        let Some(mut anak) = self.proses.lock().ok().and_then(|mut p| p.remove(id)) else {
            return false;
        };
        let _ = anak.kill();
        let _ = anak.wait();
        true
    }
}

#[cfg(test)]
mod tes {
    use super::*;
    use std::sync::{mpsc, Arc};

    fn s(x: &[&str]) -> Vec<String> {
        x.iter().map(|a| a.to_string()).collect()
    }

    #[test]
    fn baca_baris_progres() {
        assert_eq!(persen_dari("out_time_us=5000000", 10.0), Some(50.0));
        assert_eq!(persen_dari("out_time_us=N/A", 10.0), None);
        assert_eq!(persen_dari("out_time_us=99000000", 10.0), Some(100.0));
        assert_eq!(persen_dari("progress=end", 10.0), Some(100.0));
        assert_eq!(persen_dari("out_time_us=5000000", 0.0), None);
        assert_eq!(persen_dari("frame=12", 10.0), None);
    }

    #[test]
    fn runner_path_spasi_unicode() {
        let d = tempfile::tempdir().unwrap();
        let folder = d.path().join("uji spasi é");
        std::fs::create_dir(&folder).unwrap();
        let berkas = folder.join("klip satu.mp4").display().to_string();
        let p = PelariFfmpeg::default();
        let mut progres = Vec::new();
        p.jalankan(
            Path::new("ffmpeg"),
            "buat",
            &s(&["-y", "-f", "lavfi", "-i", "testsrc=d=1:s=320x240", "-c:v", "mpeg4", &berkas]),
            1.0,
            |x| progres.push(x),
        )
        .unwrap();
        assert!(std::path::Path::new(&berkas).exists());
        assert_eq!(progres.last(), Some(&100.0));
        // Berkas tidak ada → galat berisi keterangan dari ffmpeg.
        let galat = p
            .jalankan(Path::new("ffmpeg"), "x", &s(&["-i", "tidak-ada.mp4", "-f", "null", "-"]), 1.0, |_| {})
            .unwrap_err();
        assert!(galat.contains("tidak-ada.mp4"), "{galat}");
    }

    #[test]
    fn runner_progres_dan_batal() {
        let p = Arc::new(PelariFfmpeg::default());
        let (kirim, terima) = mpsc::channel();
        let p2 = p.clone();
        let tugas = std::thread::spawn(move || {
            p2.jalankan(
                Path::new("ffmpeg"),
                "lama",
                &s(&["-re", "-f", "lavfi", "-i", "testsrc=d=10:s=320x240", "-f", "null", "-"]),
                10.0,
                |x| {
                    let _ = kirim.send(x);
                },
            )
        });
        let pertama = terima.recv_timeout(std::time::Duration::from_secs(10)).unwrap();
        assert!(pertama < 100.0);
        assert!(p.batal("lama"));
        let hasil = tugas.join().unwrap();
        assert_eq!(hasil.unwrap_err(), "dibatalkan");
        assert!(!p.batal("lama"));
    }

    #[test]
    fn program_tidak_ada_pesan_jelas() {
        let p = PelariFfmpeg::default();
        let galat = p.jalankan(Path::new("/tidak/ada/ffmpeg"), "x", &[], 1.0, |_| {}).unwrap_err();
        assert!(galat.contains("FFmpeg tidak bisa dijalankan"), "{galat}");
    }
}
