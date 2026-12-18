// Aturan antarmuka yang murni (diuji tanpa tampilan).
import { barisTambahan, jenisBaris, namaBarisBaru, urutanBaris } from '../inti/baris';
import type { Bahan, Baris, JenisBahan, Proyek } from '../inti/model';
import { akhirItem, klipBaris, potonganTerdekat, rentangKlip } from '../inti/timeline';
import { keFrame } from '../inti/waktu';

export type JenisPilihan = 'klip' | 'efek' | 'teks' | 'transisi';
export interface Pilihan {
  jenis: JenisPilihan;
  ids: string[];
}

export const bolehDiBaris = (jenis: JenisBahan, baris: Baris): boolean =>
  jenisBaris(baris) === (jenis === 'audio' ? 'suara' : 'video');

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

/**
 * Baris untuk suara efek dari galeri: baris Suara tambahan pertama yang kosong di [mulai, mulai+durasi),
 * atau baris Suara tambahan baru. Narasi dan Musik tidak dipakai agar ducking musik tidak terpicu.
 * null = enam baris Suara tambahan sudah terisi semua di titik itu.
 */
export function barisUntukSuaraEfek(p: Proyek, mulai: number, durasi: number): { baris: Baris; baru: boolean } | null {
  for (const b of urutanBaris(p)) {
    if (jenisBaris(b) !== 'suara' || !barisTambahan(b)) continue;
    if (!klipBaris(p, b).some((k) => mulai < akhirItem(k) && k.mulai < mulai + durasi)) return { baris: b, baru: false };
  }
  const baru = namaBarisBaru(p, 'suara');
  return baru ? { baris: baru, baru: true } : null;
}

/** Rentang balok efek/teks baru: rentang klip terpilih, atau 3 detik dari playhead. */
export function sasaranEfek(p: Proyek, pilihan: Pilihan | null, playhead: number): { mulai: number; durasi: number } {
  if (pilihan?.jenis === 'klip') {
    const r = rentangKlip(p, pilihan.ids);
    if (r) return r;
  }
  return { mulai: playhead, durasi: keFrame(3, p.fps) };
}

/** Baris transisi: baris video klip terpilih (bukan Overlay); tanpa pilihan, baris video
 *  yang sambungannya paling dekat dari playhead; bila tidak ada sambungan, Video 1. */
export function barisTransisi(p: Proyek, pilihan: Pilihan | null, playhead = 0): Baris {
  const k = pilihan?.jenis === 'klip' ? p.klip.find((x) => pilihan.ids.includes(x.id) && /^video\d+$/.test(x.baris)) : undefined;
  if (k) return k.baris;
  let terbaik: { baris: Baris; jarak: number } | null = null;
  for (const baris of new Set(p.klip.map((x) => x.baris).filter((b) => /^video\d+$/.test(b)))) {
    const c = potonganTerdekat(p, baris, playhead, Infinity);
    if (c !== null && (!terbaik || Math.abs(c - playhead) < terbaik.jarak)) terbaik = { baris, jarak: Math.abs(c - playhead) };
  }
  return terbaik?.baris ?? 'video1';
}
