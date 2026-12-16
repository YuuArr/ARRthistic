// Aturan antarmuka yang murni (diuji tanpa tampilan).
import type { Bahan, Baris, JenisBahan, Proyek } from '../inti/model';
import { akhirItem, klipBaris, rentangKlip } from '../inti/timeline';
import { keFrame } from '../inti/waktu';

export type JenisPilihan = 'klip' | 'efek' | 'teks' | 'transisi';
export interface Pilihan {
  jenis: JenisPilihan;
  ids: string[];
}

const BARIS_GAMBAR: Baris[] = ['video1', 'video2', 'overlay'];
const BARIS_SUARA: Baris[] = ['narasi', 'musik'];

export const bolehDiBaris = (jenis: JenisBahan, baris: Baris): boolean =>
  jenis === 'audio' ? BARIS_SUARA.includes(baris) : BARIS_GAMBAR.includes(baris);

/** Baris tujuan saat bahan diseret ke timeline. */
export function barisUntukBahan(p: Proyek, b: Bahan, frame: number, mod: { shift: boolean; alt: boolean }, diminta?: Baris): Baris {
  if (b.jenis !== 'audio' && mod.alt) return 'overlay';
  if (b.jenis !== 'audio' && mod.shift) return 'video2';
  if (diminta && bolehDiBaris(b.jenis, diminta)) return diminta;
  if (b.jenis === 'audio') {
    const durasi = Math.max(1, keFrame(b.info.durasi, p.fps));
    const terisi = klipBaris(p, 'narasi').some((k) => frame < akhirItem(k) && k.mulai < frame + durasi);
    return terisi ? 'musik' : 'narasi';
  }
  return 'video1';
}

/** Rentang balok efek/teks baru: rentang klip terpilih, atau 3 detik dari playhead. */
export function sasaranEfek(p: Proyek, pilihan: Pilihan | null, playhead: number): { mulai: number; durasi: number } {
  if (pilihan?.jenis === 'klip') {
    const r = rentangKlip(p, pilihan.ids);
    if (r) return r;
  }
  return { mulai: playhead, durasi: keFrame(3, p.fps) };
}

export function barisTransisi(p: Proyek, pilihan: Pilihan | null): 'video1' | 'video2' {
  if (pilihan?.jenis === 'klip' && p.klip.some((k) => pilihan.ids.includes(k.id) && k.baris === 'video2')) return 'video2';
  return 'video1';
}
