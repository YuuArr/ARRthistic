// Ukuran hasil ekspor. Proyek selalu disusun di 1080p; saat ekspor digambar ulang pada skala lain.
import type { Proyek } from '../inti/model';

export type UkuranEkspor = '720p' | '1080p' | '4k';

export const UKURAN_EKSPOR: { id: UkuranEkspor; label: string; ket: string }[] = [
  { id: '720p', label: '720p', ket: 'file lebih kecil, cepat diunggah' },
  { id: '1080p', label: '1080p', ket: 'disarankan untuk YouTube dan Shorts' },
  { id: '4k', label: '4K', ket: 'paling tajam, ekspor sekitar 4× lebih lama' },
];

const SKALA: Record<UkuranEkspor, number> = { '720p': 2 / 3, '1080p': 1, '4k': 2 };
export type KualitasEkspor = 'standar' | 'tinggi';

export const KUALITAS_EKSPOR: { id: KualitasEkspor; label: string; ket: string }[] = [
  { id: 'tinggi', label: 'Tinggi', ket: 'detail terjaga di gerakan cepat dan bagian gelap, setara ekspor Premiere' },
  { id: 'standar', label: 'Standar', ket: 'file sekitar 40 % lebih kecil' },
];

// Bitrate 1080p; ukuran lain mengikuti jumlah piksel. Tinggi ≈ 1,7× agar encoder hardware setara encoder software.
const BITRATE_1080P: Record<KualitasEkspor, number> = { standar: 12_000_000, tinggi: 20_000_000 };
const BITRATE_MAKS: Record<KualitasEkspor, number> = { standar: 40_000_000, tinggi: 80_000_000 };

const genap = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export function ukuranKeluaran(p: Proyek, u: UkuranEkspor, k: KualitasEkspor = 'standar'): { lebar: number; tinggi: number; skala: number; bitrate: number } {
  const skala = SKALA[u];
  const lebar = genap(p.lebar * skala);
  const tinggi = genap(p.tinggi * skala);
  const bitrate = Math.min(BITRATE_MAKS[k], Math.round((BITRATE_1080P[k] * lebar * tinggi) / (1920 * 1080)));
  return { lebar, tinggi, skala, bitrate };
}
