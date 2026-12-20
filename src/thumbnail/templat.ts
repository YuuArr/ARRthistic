// Enam templat thumbnail ciri khas: kolase kertas lama + judul dua warna.
// Jenis huruf dan warna dikunci per templat; pengguna hanya menggeser, meratakan, dan menskalakan blok tulisan.
import type { IdTemplat, Rata, Thumbnail } from './model';

export const LEBAR = 1280;
export const TINGGI = 720;
export const MARGIN = 52;

const CASLON = "'Libre Caslon Condensed'";
const ANTON = "'Anton'";
const OSWALD = "'Oswald'";

type Peran = 'tanda' | 'label' | 'baris1' | 'baris2' | 'sub';

interface SpekBaris {
  peran: Peran;
  keluarga: string;
  berat: 400 | 700;
  miring?: boolean;
  ukuran: number;
  /** Tinggi kotak baris = ukuran × tinggi. */
  tinggi: number;
  /** Jarak dari baris sebelumnya (px pada skala 1). */
  celah: number;
  warna: string;
  /** Jarak antarhuruf dalam em. */
  spasi?: number;
  bayangan?: boolean;
  /** Geser mendatar kecil supaya tepi huruf terlihat sejajar. */
  dx?: number;
  awalan?: string;
}

export interface DefTemplat {
  id: IdTemplat;
  nama: string;
  keterangan: string;
  latar: 'gelap' | 'hitam' | 'terang';
  fotoKiri: boolean;
  rata: Rata;
  /** Filter CSS untuk foto supaya menyatu dengan kertas. */
  filterFoto: string;
  grain: number;
  /** Puncak blok tulisan pada skala 1. */
  y0: number;
  baris: SpekBaris[];
  /** Nama kolom isian di panel, sesuai peran. */
  kolom: Partial<Record<Exclude<Peran, 'tanda'>, string>>;
}

const KOLOM_BIASA = { label: 'Label seri (kecil, miring)', baris1: 'Baris 1', baris2: 'Baris 2 (merah)', sub: 'Subjudul' };

const esai = (warna: { label: string; b1: string; b2: string; sub: string }, bayangan: boolean): SpekBaris[] => [
  { peran: 'label', keluarga: CASLON, berat: 400, miring: true, ukuran: 34, tinggi: 1.2, celah: 0, warna: warna.label, dx: 4 },
  { peran: 'baris1', keluarga: CASLON, berat: 700, ukuran: 128, tinggi: 0.94, celah: 7, warna: warna.b1, bayangan },
  { peran: 'baris2', keluarga: CASLON, berat: 700, ukuran: 128, tinggi: 0.94, celah: 0, warna: warna.b2, bayangan },
  { peran: 'sub', keluarga: OSWALD, berat: 400, ukuran: 24, tinggi: 1.2, celah: 24, warna: warna.sub, spasi: 0.24, dx: 6 },
];
const sinema: SpekBaris[] = [
  { peran: 'label', keluarga: CASLON, berat: 400, miring: true, ukuran: 32, tinggi: 1.2, celah: 0, warna: '#dddddd', dx: 4 },
  { peran: 'baris1', keluarga: ANTON, berat: 400, ukuran: 138, tinggi: 0.93, celah: 5.6, warna: '#f3f4f6' },
  { peran: 'baris2', keluarga: ANTON, berat: 400, ukuran: 104, tinggi: 0.93, celah: 0, warna: '#df4436', dx: 2 },
  { peran: 'sub', keluarga: OSWALD, berat: 400, ukuran: 22, tinggi: 1.2, celah: 31, warna: '#8a8f96', spasi: 0.24, dx: 6 },
];
const FILTER_SEPIA = 'grayscale(0.6) sepia(0.35) contrast(1.15) brightness(0.85)';
const FILTER_KELAM = 'grayscale(0.85) contrast(1.2) brightness(0.75)';

export const TEMPLAT: DefTemplat[] = [
  {
    id: 'esai', nama: 'Esai', keterangan: 'Serif krem di kertas kecoklatan. Kesan esai dan sejarah.',
    latar: 'gelap', fotoKiri: false, rata: 'kiri', filterFoto: FILTER_SEPIA, grain: 0.2, y0: 150,
    baris: esai({ label: '#d8c49a', b1: '#efe2c6', b2: '#d9392b', sub: '#cdb98f' }, true), kolom: KOLOM_BIASA,
  },
  {
    id: 'sinema', nama: 'Sinema', keterangan: 'Huruf tegak putih di latar hampir hitam. Emosional.',
    latar: 'hitam', fotoKiri: false, rata: 'kiri', filterFoto: FILTER_KELAM, grain: 0.14, y0: 178, baris: sinema, kolom: KOLOM_BIASA,
  },
  {
    id: 'terang', nama: 'Kertas terang', keterangan: 'Kertas krem terang, tinta coklat. Untuk video yang lebih tenang.',
    latar: 'terang', fotoKiri: false, rata: 'kiri', filterFoto: 'grayscale(0.5) sepia(0.5) contrast(1.1) brightness(0.95)', grain: 0.25, y0: 150,
    baris: esai({ label: '#5a4128', b1: '#21160d', b2: '#b8261b', sub: '#4a3826' }, false), kolom: KOLOM_BIASA,
  },
  {
    id: 'dibalik', nama: 'Dibalik', keterangan: 'Tokoh di kiri, tulisan rata kanan. Untuk frame yang tokohnya menghadap kanan.',
    latar: 'hitam', fotoKiri: true, rata: 'kanan', filterFoto: FILTER_KELAM, grain: 0.14, y0: 178, baris: sinema, kolom: KOLOM_BIASA,
  },
  {
    id: 'satu-kata', nama: 'Satu kata', keterangan: 'Satu kata raksasa dan kalimat kecil merah. Untuk hook paling pendek.',
    latar: 'hitam', fotoKiri: false, rata: 'kiri', filterFoto: FILTER_KELAM, grain: 0.14, y0: 150,
    baris: [
      { peran: 'label', keluarga: CASLON, berat: 400, miring: true, ukuran: 32, tinggi: 1.2, celah: 0, warna: '#dddddd', dx: 4 },
      { peran: 'baris1', keluarga: ANTON, berat: 400, ukuran: 230, tinggi: 0.95, celah: 14, warna: '#f3f4f6', dx: -6 },
      { peran: 'baris2', keluarga: CASLON, berat: 400, miring: true, ukuran: 52, tinggi: 1.2, celah: 0, warna: '#df4436', dx: 6 },
      { peran: 'sub', keluarga: OSWALD, berat: 400, ukuran: 22, tinggi: 1.2, celah: 23, warna: '#8a8f96', spasi: 0.24, dx: 6 },
    ],
    kolom: { label: 'Label seri (kecil, miring)', baris1: 'Satu kata', baris2: 'Kalimat kecil (merah)', sub: 'Subjudul' },
  },
  {
    id: 'kutipan', nama: 'Kutipan', keterangan: 'Kalimat asli tokoh dengan tanda kutip merah besar.',
    latar: 'gelap', fotoKiri: false, rata: 'kiri', filterFoto: FILTER_SEPIA, grain: 0.2, y0: 130,
    baris: [
      { peran: 'tanda', keluarga: CASLON, berat: 700, ukuran: 200, tinggi: 0.45, celah: 0, warna: '#d9392b' },
      { peran: 'baris1', keluarga: CASLON, berat: 700, ukuran: 96, tinggi: 0.95, celah: 0, warna: '#efe2c6', bayangan: true },
      { peran: 'baris2', keluarga: OSWALD, berat: 400, ukuran: 26, tinggi: 1.2, celah: 26, warna: '#d9392b', spasi: 0.24, dx: 4, awalan: '— ' },
      { peran: 'label', keluarga: CASLON, berat: 400, miring: true, ukuran: 28, tinggi: 1.2, celah: 6, warna: '#cdb98f', dx: 4 },
    ],
    kolom: { baris1: 'Kutipan tokoh', baris2: 'Nama tokoh', label: 'Judul seri' },
  },
];

export function templat(id: IdTemplat): DefTemplat {
  return TEMPLAT.find((t) => t.id === id) ?? TEMPLAT[0];
}

/** Ukuran font supaya teks selebar `lebarTeks` (pada `ukuran`) muat di `lebarMaks`, tidak lebih kecil dari `min`. */
export function ukuranPas(lebarTeks: number, ukuran: number, lebarMaks: number, min: number): number {
  if (lebarTeks <= lebarMaks) return ukuran;
  return Math.max(min, (ukuran * lebarMaks) / lebarTeks);
}

/** Pecah kalimat per kata supaya tiap baris ≤ lebarMaks. Kata yang terlalu panjang tetap satu baris. */
export function bungkusBaris(teks: string, lebarMaks: number, ukur: (s: string) => number): string[] {
  const hasil: string[] = [];
  let kini = '';
  for (const kata of teks.split(/\s+/).filter(Boolean)) {
    const coba = kini ? `${kini} ${kata}` : kata;
    if (kini && ukur(coba) > lebarMaks) {
      hasil.push(kini);
      kini = kata;
    } else kini = coba;
  }
  if (kini) hasil.push(kini);
  return hasil;
}

export interface BarisTata {
  peran: Peran;
  teks: string;
  font: string;
  ukuran: number;
  x: number;
  /** Puncak kotak baris (textBaseline 'top'). */
  y: number;
  rata: Rata;
  warna: string;
  spasi: number;
  bayangan: boolean;
}

export type Pengukur = (teks: string, font: string) => number;

const fontDari = (s: SpekBaris, ukuran: number) => `${s.miring ? 'italic ' : ''}${s.berat} ${ukuran.toFixed(2)}px ${s.keluarga}`;

/** Letak tiap baris tulisan dan kotak pembungkusnya (untuk seret di pratinjau). */
export function tataTulisan(t: Thumbnail, ukur: Pengukur): { baris: BarisTata[]; kotak: { x: number; y: number; l: number; t: number } } {
  const def = templat(t.templat);
  const s = t.tulisan.skala;
  const rata = t.tulisan.rata;
  const jangkar = (rata === 'kiri' ? MARGIN : rata === 'kanan' ? LEBAR - MARGIN : LEBAR / 2) + t.tulisan.x;
  const ruang = Math.max(80, rata === 'kiri' ? LEBAR - MARGIN - jangkar : rata === 'kanan' ? jangkar - MARGIN : 2 * Math.min(jangkar - MARGIN, LEBAR - MARGIN - jangkar));
  const lebarDengan = (teks: string, font: string, ukuran: number, spasi: number) => ukur(teks, font) + spasi * ukuran * teks.length;

  const baris: BarisTata[] = [];
  let y = def.y0 + t.tulisan.y;
  let pertama = true;
  for (const sp of def.baris) {
    const isi = sp.peran === 'tanda' ? '\u201C' : t.teks[sp.peran].trim();
    if (!isi) continue;
    const teks = (sp.awalan ?? '') + isi;
    const spasi = sp.spasi ?? 0;
    const dx = (sp.dx ?? 0) * s * (rata === 'kanan' ? -1 : rata === 'tengah' ? 0 : 1);
    if (!pertama) y += sp.celah * s;
    pertama = false;
    const umum = { peran: sp.peran, x: jangkar + dx, rata, warna: sp.warna, spasi, bayangan: !!sp.bayangan };
    if (t.templat === 'kutipan' && sp.peran === 'baris1') {
      // Kutipan dibungkus: perkecil sampai paling banyak 3 baris.
      let ukuran = sp.ukuran * s;
      const lebarMaks = Math.min(640 * s, ruang);
      let potong = bungkusBaris(teks, lebarMaks, (x) => ukur(x, fontDari(sp, ukuran)));
      while (potong.length > 3 && ukuran > 28) {
        ukuran *= 0.9;
        potong = bungkusBaris(teks, lebarMaks, (x) => ukur(x, fontDari(sp, ukuran)));
      }
      for (const p of potong) {
        const font = fontDari(sp, ukuran);
        const u = ukuranPas(lebarDengan(p, font, ukuran, 0), ukuran, ruang, 24);
        baris.push({ ...umum, teks: p, font: fontDari(sp, u), ukuran: u, y });
        y += u * sp.tinggi;
      }
      continue;
    }
    const awal = sp.ukuran * s;
    const u = ukuranPas(lebarDengan(teks, fontDari(sp, awal), awal, spasi), awal, ruang - Math.abs(dx), 14);
    baris.push({ ...umum, teks, font: fontDari(sp, u), ukuran: u, y });
    y += u * sp.tinggi;
  }

  let x1 = Infinity, x2 = -Infinity;
  for (const b of baris) {
    const l = lebarDengan(b.teks, b.font, b.ukuran, b.spasi);
    const kiri = b.rata === 'kiri' ? b.x : b.rata === 'kanan' ? b.x - l : b.x - l / 2;
    x1 = Math.min(x1, kiri);
    x2 = Math.max(x2, kiri + l);
  }
  const puncak = baris[0]?.y ?? def.y0 + t.tulisan.y;
  if (!baris.length) return { baris, kotak: { x: jangkar, y: puncak, l: 0, t: 0 } };
  return { baris, kotak: { x: x1, y: puncak, l: x2 - x1, t: y - puncak } };
}
