// Cek khusus HP: baca-tulis folder penyimpanan bersama dan putar + lompat video lokal.
import type { Backend } from '../backend';

export interface HasilCekHp {
  folder: string;
  video: string;
}

const EKSTENSI_VIDEO = /\.(mp4|mov|m4v|webm|3gp|mkv)$/i;

/** Tulis, baca, hapus berkas kecil di folder. Kembalikan teks ✓/✗. */
export async function cekFolder(backend: Backend, folder: string): Promise<string> {
  const path = `${folder}/cek-arrthistic.txt`;
  const isi = `cek ${Date.now()}`;
  try {
    await backend.simpanProyek(path, isi);
    const balik = await backend.bacaProyek(path);
    await backend.hapusBerkas(path);
    return balik === isi ? `✓ Folder ${folder} bisa dibaca dan ditulis` : `✗ Folder ${folder}: isi berbeda saat dibaca`;
  } catch (e) {
    return `✗ Folder ${folder}: ${e instanceof Error ? e.message : String(e)}`;
  }
}

/** Video terbaru di folder (mis. DCIM/Camera), atau null. */
export async function videoTerbaru(backend: Backend, folder: string): Promise<string | null> {
  try {
    const isi = await backend.daftarFolder(folder);
    const v = isi.filter((x) => !x.folder && EKSTENSI_VIDEO.test(x.nama)).sort((a, b) => b.waktu - a.waktu)[0];
    return v ? `${folder}/${v.nama}` : null;
  } catch {
    return null;
  }
}

const tunggu = (el: HTMLMediaElement, ev: string, ms: number) =>
  new Promise<boolean>((selesai) => {
    const t = setTimeout(() => selesai(false), ms);
    el.addEventListener(ev, () => { clearTimeout(t); selesai(true); }, { once: true });
    el.addEventListener('error', () => { clearTimeout(t); selesai(false); }, { once: true });
  });

/** Muat video dari URL, lompat ke 50 % lalu 10 %. Kembalikan teks ✓/✗ dengan waktu lompat. */
export async function cekVideo(url: string, nama: string): Promise<string> {
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  v.src = url;
  try {
    if (!(await tunggu(v, 'loadedmetadata', 8000))) return `✗ Video ${nama} tidak bisa dibuka (${v.error?.message ?? 'waktu habis'})`;
    const durasi = v.duration;
    const hasil: string[] = [];
    for (const bagian of [0.5, 0.1]) {
      const mulai = performance.now();
      v.currentTime = durasi * bagian;
      if (!(await tunggu(v, 'seeked', 8000))) return `✗ Video ${nama}: lompat ke ${bagian * 100} % gagal`;
      hasil.push(`${bagian * 100} %: ${Math.round(performance.now() - mulai)} ms`);
    }
    return `✓ Video ${nama} ${v.videoWidth}×${v.videoHeight}, ${durasi.toFixed(1)} dtk; lompat ${hasil.join(', ')}`;
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}
