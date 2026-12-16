// Kueri murni atas proyek: apa yang ada di frame tertentu, potongan, rentang.
import type { Baris, Klip, Proyek } from './model';

export const akhirItem = (x: { mulai: number; durasi: number }) => x.mulai + x.durasi;
export const BARIS_KLIP: Baris[] = ['overlay', 'video2', 'video1', 'musik', 'narasi'];

export function itemDi(p: Proyek, frame: number): { baris: Baris; id: string }[] {
  const kena = (x: { mulai: number; durasi: number }) => frame >= x.mulai && frame < akhirItem(x);
  return [
    ...p.klip.filter(kena).map((k) => ({ baris: k.baris, id: k.id })),
    ...p.efek.filter(kena).map((e) => ({ baris: 'efek' as const, id: e.id })),
    ...p.teks.filter(kena).map((t) => ({ baris: 'teks' as const, id: t.id })),
  ];
}

export function akhirProyek(p: Proyek): number {
  return Math.max(0, ...p.klip.map(akhirItem), ...p.efek.map(akhirItem), ...p.teks.map(akhirItem));
}

export const klipBaris = (p: Proyek, baris: Baris): Klip[] =>
  p.klip.filter((k) => k.baris === baris).sort((a, b) => a.mulai - b.mulai);

// Titik potong = akhir satu klip tepat sama dengan awal klip berikutnya di baris yang sama.
export function daftarPotongan(p: Proyek, baris: Baris): number[] {
  const k = klipBaris(p, baris);
  const hasil: number[] = [];
  for (let i = 1; i < k.length; i++) if (akhirItem(k[i - 1]) === k[i].mulai) hasil.push(k[i].mulai);
  return hasil;
}

export function potonganTerdekat(p: Proyek, baris: Baris, frame: number, maksFrame: number): number | null {
  let terbaik: number | null = null;
  for (const c of daftarPotongan(p, baris)) {
    const jarak = Math.abs(c - frame);
    if (jarak <= maksFrame && (terbaik === null || jarak < Math.abs(terbaik - frame))) terbaik = c;
  }
  return terbaik;
}

export function rentangKlip(p: Proyek, ids: string[]): { mulai: number; durasi: number } | null {
  const pilih = [...p.klip, ...p.efek, ...p.teks].filter((x) => ids.includes(x.id));
  if (!pilih.length) return null;
  const mulai = Math.min(...pilih.map((x) => x.mulai));
  return { mulai, durasi: Math.max(...pilih.map(akhirItem)) - mulai };
}

export function tetangga(p: Proyek, id: string): { kiri?: Klip; kanan?: Klip } {
  const k = p.klip.find((x) => x.id === id);
  if (!k) return {};
  const baris = klipBaris(p, k.baris).filter((x) => x.id !== id);
  return {
    kiri: [...baris].reverse().find((x) => akhirItem(x) <= k.mulai),
    kanan: baris.find((x) => x.mulai >= akhirItem(k)),
  };
}
