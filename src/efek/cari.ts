// Pencarian efek (port dari Ketik Efek): cocok persis, awalan, mengandung, lalu salah ketik per kata.
import type { DefEfek } from './format';

const MAKS_HASIL = 8;
const SKOR = { persis: 4, awalan: 3, mengandung: 2, mirip: 1 };

export function normalisasi(s: string): string {
  return s.toLowerCase().replace(/-/g, ' ').replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
}

// Jarak edit; huruf bersebelahan tertukar dihitung 1 (optimal string alignment).
export function levenshtein(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const biaya = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + biaya);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const batasSalah = (panjang: number) => (panjang >= 7 ? 2 : panjang >= 4 ? 1 : 0);

// Salah ketik dibandingkan dengan kata utuh atau dengan awal kata sepanjang kueri ("burm" ≈ "burn…").
function kataMirip(k: string, t: string): boolean {
  if (t.startsWith(k)) return true;
  const batas = batasSalah(k.length);
  return batas > 0 && (levenshtein(k, t) <= batas || levenshtein(k, t.slice(0, k.length)) <= batas);
}

// Setiap kata kueri harus cocok dengan salah satu kata target.
function mirip(kueri: string, target: string): boolean {
  const kataTarget = target.split(' ');
  return kueri.split(' ').every((k) => kataTarget.some((t) => kataMirip(k, t)));
}

function skorTeks(kueri: string, target: string): number {
  if (target === kueri) return SKOR.persis;
  if (target.startsWith(kueri)) return SKOR.awalan;
  if (target.includes(kueri)) return SKOR.mengandung;
  if (mirip(kueri, target)) return SKOR.mirip;
  return 0;
}

function skorEfek(kueri: string, efek: DefEfek): number {
  let terbaik = 0;
  for (const t of [efek.nama, ...efek.sinonim, efek.id]) {
    terbaik = Math.max(terbaik, skorTeks(kueri, normalisasi(t)));
    if (terbaik === SKOR.persis) break;
  }
  return terbaik;
}

/** Skor satu efek untuk kueri (0 = tidak cocok, 1 = salah ketik, 2–4 = cocok jelas). */
export const skorKueri = (kueri: string, efek: DefEfek) => skorEfek(normalisasi(kueri), efek);

// Urutan: skor, lalu favorit, lalu jumlah pemakaian, lalu urutan katalog.
export function cari(kueri: string, efek: DefEfek[], pakai: Record<string, number>, favorit: Set<string>): DefEfek[] {
  const q = normalisasi(kueri);
  if (!q) return [];
  return efek
    .map((e, urutan) => ({ e, urutan, skor: skorEfek(q, e), fav: favorit.has(e.id) ? 1 : 0, pakai: pakai[e.id] ?? 0 }))
    .filter((x) => x.skor > 0)
    .sort((a, b) => b.skor - a.skor || b.fav - a.fav || b.pakai - a.pakai || a.urutan - b.urutan)
    .slice(0, MAKS_HASIL)
    .map((x) => x.e);
}
