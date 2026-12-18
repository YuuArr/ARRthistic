// Gambar pengganti footage: satu klip foto per shot di Video 1, supaya efek dan transisi bisa dicek sebelum footage ada.
// Nanti tiap klip diganti footage asli (pilih klip, tekan G): posisi, panjang, efek, dan transisi tetap.
import type { Bahan, Klip } from '../inti/model';
import type { Perintah } from '../inti/perintah';
import type { RencanaShot } from './shotlist';

export interface RentangPengganti {
  nomor: number;
  mulai: number; // frame
  durasi: number;
  label: string;
  /** Judul di gambar, mis. "Shot 3 · S-03". */
  judul: string;
  visual: string;
}

/**
 * Rentang shot yang dipakai, urut waktu, tidak bertumpuk. Bila shot mulai sebelum shot sebelumnya selesai,
 * shot sebelumnya dipendekkan: sambungan jatuh tepat di waktu mulai shot berikut (tempat transisinya).
 */
export function rentangPengganti(rencana: RencanaShot[], dipakai?: Set<number>): RentangPengganti[] {
  const pilih = rencana
    .filter((r) => r.siap && r.durasi >= 1 && (!dipakai || dipakai.has(r.nomor)))
    .sort((a, b) => a.mulai - b.mulai || a.nomor - b.nomor);
  const hasil: RentangPengganti[] = [];
  for (const r of pilih) {
    const sebelum = hasil[hasil.length - 1];
    if (sebelum && sebelum.mulai + sebelum.durasi > r.mulai) {
      sebelum.durasi = r.mulai - sebelum.mulai;
      if (sebelum.durasi < 1) hasil.pop();
    }
    const judul = [r.shot !== null ? `Shot ${r.shot}` : `Baris ${r.nomor}`, r.kode].filter(Boolean).join(' · ');
    hasil.push({ nomor: r.nomor, mulai: r.mulai, durasi: r.durasi, label: r.label, judul, visual: r.visual });
  }
  return hasil;
}

/** Bahan foto untuk gambar yang dibuat aplikasi (tanpa ffprobe). */
export function bahanFoto(id: string, path: string, lebar: number, tinggi: number): Bahan {
  return {
    id, path, jenis: 'foto', pathKerja: null, pathProxy: null,
    info: { durasi: 0, lebar, tinggi, fps: 0, rotasi: 0, codecVideo: 'png', codecAudio: null, adaAudio: false },
  };
}

/** Tambah bahan[i] sebagai klip di Video 1 pada rentang[i]. Video 1 harus kosong. */
export function perintahPengganti(rentang: RentangPengganti[], bahan: Bahan[], buatId: () => string = () => crypto.randomUUID()): Perintah {
  if (bahan.length !== rentang.length) throw new Error('Jumlah gambar pengganti tidak cocok dengan jumlah shot.');
  return {
    nama: 'Gambar pengganti',
    jalankan: (p) => {
      if (p.klip.some((k) => k.baris === 'video1')) throw new Error('Video 1 sudah berisi klip; gambar pengganti hanya untuk Video 1 yang kosong.');
      const klip: Klip[] = rentang.map((r, i) => ({
        id: buatId(), bahanId: bahan[i].id, baris: 'video1', mulai: r.mulai, durasi: r.durasi,
        masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
      }));
      return { ...p, bahan: [...p.bahan, ...bahan], klip: [...p.klip, ...klip] };
    },
  };
}

/** Video 1 kosong: tawarkan gambar pengganti. */
export const video1Kosong = (klip: Klip[]) => !klip.some((k) => k.baris === 'video1');
