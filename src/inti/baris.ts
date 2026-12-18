// Baris timeline: 7 baris tetap + baris tambahan (Video 3…8, Suara 1…6, Efek 2…7). Murni.
import { URUTAN_BARIS, type Baris, type Proyek } from './model';

export type JenisBaris = 'teks' | 'efek' | 'video' | 'suara';
export const BATAS_BARIS_TAMBAHAN = 6;

export const jenisBaris = (b: Baris): JenisBaris =>
  b === 'teks' ? 'teks' : b.startsWith('efek') ? 'efek' : b === 'musik' || b === 'narasi' || b.startsWith('suara') ? 'suara' : 'video';

export const urutanBaris = (p: Proyek): Baris[] => p.baris ?? URUTAN_BARIS;
export const barisTambahan = (b: Baris) => !(URUTAN_BARIS as Baris[]).includes(b);
export const barisKlip = (p: Proyek): Baris[] => urutanBaris(p).filter((b) => jenisBaris(b) === 'video' || jenisBaris(b) === 'suara');

const NAMA_JENIS = { video: 'video', suara: 'suara', efek: 'efek' } as const;
const AWAL_NOMOR = { video: 3, suara: 1, efek: 2 } as const;

/** Nama baris tambahan berikutnya (mis. "suara2"), atau null bila sudah 6. */
export function namaBarisBaru(p: Proyek, jenis: 'video' | 'suara' | 'efek'): Baris | null {
  const urut = urutanBaris(p);
  if (urut.filter((b) => jenisBaris(b) === jenis && barisTambahan(b)).length >= BATAS_BARIS_TAMBAHAN) return null;
  let nomor: number = AWAL_NOMOR[jenis];
  while (urut.includes(`${NAMA_JENIS[jenis]}${nomor}` as Baris)) nomor++;
  return `${NAMA_JENIS[jenis]}${nomor}` as Baris;
}

const LABEL_TETAP: Record<string, string> = {
  teks: 'Teks', efek: 'Efek', overlay: 'Overlay', video2: 'Video 2', video1: 'Video 1', musik: 'Musik', narasi: 'Narasi',
};

export function labelBaris(b: Baris): string {
  if (LABEL_TETAP[b]) return LABEL_TETAP[b];
  const m = /^(video|suara|efek)(\d+)$/.exec(b);
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}` : b;
}

/** Lajur kecil untuk balok yang bertumpuk: indeks lajur per balok (urutan masukan tetap). */
export function susunLajur(rentang: { mulai: number; durasi: number }[]): number[] {
  const akhirLajur: number[] = [];
  const hasil = new Array<number>(rentang.length);
  const urut = rentang.map((r, i) => ({ r, i })).sort((a, b) => a.r.mulai - b.r.mulai || a.i - b.i);
  for (const { r, i } of urut) {
    let lajur = akhirLajur.findIndex((akhir) => akhir <= r.mulai);
    if (lajur < 0) lajur = akhirLajur.length;
    akhirLajur[lajur] = r.mulai + r.durasi;
    hasil[i] = lajur;
  }
  return hasil;
}
