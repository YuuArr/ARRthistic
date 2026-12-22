// Di HP tidak ada ffprobe: jenis dan info media dibaca dari ekstensi dan elemen <video>/<img>/<audio>.
// fps dan ada-tidaknya suara tidak bisa dibaca peramban, jadi diperkirakan; laptop membaca ulang
// file di folder dari-hp/ dengan ffprobe saat proyek dibuka.
import type { Bahan, InfoMedia } from '../inti/model';

const EKSTENSI: Record<Bahan['jenis'], string[]> = {
  video: ['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', '3gp'],
  foto: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic'],
  audio: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus'],
};

export function jenisDariNama(path: string): Bahan['jenis'] | null {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  for (const [j, daftar] of Object.entries(EKSTENSI)) if (daftar.includes(ext)) return j as Bahan['jenis'];
  return null;
}

/** Info media dari ukuran yang terbaca peramban. Foto: durasi 0. */
export function infoDariUkuran(jenis: Bahan['jenis'], u: { durasi: number; lebar: number; tinggi: number }): InfoMedia {
  const durasi = jenis === 'foto' || !Number.isFinite(u.durasi) ? 0 : Math.max(0, u.durasi);
  return {
    durasi,
    lebar: jenis === 'audio' ? 0 : u.lebar,
    tinggi: jenis === 'audio' ? 0 : u.tinggi,
    fps: jenis === 'video' ? 30 : 0,
    rotasi: 0,
    codecVideo: jenis === 'audio' ? null : jenis === 'foto' ? 'gambar' : 'h264',
    codecAudio: jenis === 'foto' ? null : 'aac',
    adaAudio: jenis !== 'foto',
  };
}

const BATAS_MS = 15_000;

/** Baca durasi/ukuran lewat elemen media peramban (HP). */
export function bacaUkuranDiPeramban(url: string, jenis: Bahan['jenis']): Promise<{ durasi: number; lebar: number; tinggi: number }> {
  return new Promise((ok, gagal) => {
    const habis = setTimeout(() => gagal(new Error('Berkas terlalu lama dibaca.')), BATAS_MS);
    const selesai = (x: { durasi: number; lebar: number; tinggi: number }) => {
      clearTimeout(habis);
      ok(x);
    };
    const salah = () => {
      clearTimeout(habis);
      gagal(new Error('Format tidak bisa dibaca di HP. Masukkan lewat laptop.'));
    };
    if (jenis === 'foto') {
      const img = new Image();
      img.onload = () => selesai({ durasi: 0, lebar: img.naturalWidth, tinggi: img.naturalHeight });
      img.onerror = salah;
      img.src = url;
      return;
    }
    const el = document.createElement(jenis === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    el.muted = true;
    el.onloadedmetadata = () => {
      const v = el as HTMLVideoElement;
      selesai({ durasi: el.duration, lebar: v.videoWidth ?? 0, tinggi: v.videoHeight ?? 0 });
      el.removeAttribute('src');
      el.load();
    };
    el.onerror = salah;
    el.src = url;
  });
}
