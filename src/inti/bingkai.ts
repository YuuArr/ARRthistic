// Ukuran & posisi gambar klip (Scale/Position). Satu rumus untuk renderer, kotak di pratinjau, dan seret/zoom.
import { GESER_BINGKAI_MAKS, SKALA_BINGKAI_MAKS, SKALA_BINGKAI_MIN, type Bahan, type Bingkai, type Klip } from './model';

export const BINGKAI_NOL: Bingkai = { skala: 1, x: 0, y: 0 };

/** Jepit ke batas; 100 % di tengah = tanpa bingkai (undefined). */
export function rapikanBingkai(b: Bingkai | undefined): Bingkai | undefined {
  if (!b) return undefined;
  const jepit = (v: number, min: number, maks: number, cadangan: number) => (Number.isFinite(v) ? Math.min(maks, Math.max(min, v)) : cadangan);
  const skala = Math.round(jepit(b.skala, SKALA_BINGKAI_MIN, SKALA_BINGKAI_MAKS, 1) * 1000) / 1000;
  const x = Math.round(jepit(b.x, -GESER_BINGKAI_MAKS, GESER_BINGKAI_MAKS, 0) * 10000) / 10000;
  const y = Math.round(jepit(b.y, -GESER_BINGKAI_MAKS, GESER_BINGKAI_MAKS, 0) * 10000) / 10000;
  return skala === 1 && x === 0 && y === 0 ? undefined : { skala, x, y };
}

/** Rasio lebar/tinggi gambar klip yang tampil (setelah rotasi dan crop). */
export function rasioGambar(bahan: Pick<Bahan, 'info'>, k: Pick<Klip, 'crop'>): number {
  const { lebar, tinggi, rotasi } = bahan.info;
  const tegak = rotasi === 90 || rotasi === 270;
  const c = k.crop ?? { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
  return ((tegak ? tinggi : lebar) * (1 - c.kiri - c.kanan)) / ((tegak ? lebar : tinggi) * (1 - c.atas - c.bawah));
}

/** Kotak gambar klip di layar dalam pecahan (0..1, bisa melewati tepi). Sama dengan u_k di compositor. */
export function kotakKlip(
  bahan: Pick<Bahan, 'info'>, k: Pick<Klip, 'crop' | 'paskan' | 'bingkai'>, lebarLayar: number, tinggiLayar: number,
): { x: number; y: number; l: number; t: number } {
  const as = rasioGambar(bahan, k);
  const ac = lebarLayar / tinggiLayar;
  const tutup = k.paskan === 'isi';
  // Lebar/tinggi gambar relatif layar sebelum diskala.
  const [l0, t0] = as > ac === tutup ? [as / ac, 1] : [1, ac / as];
  const b = k.bingkai ?? BINGKAI_NOL;
  const l = l0 * b.skala;
  const t = t0 * b.skala;
  return { x: 0.5 + b.x - l / 2, y: 0.5 + b.y - t / 2, l, t };
}

/** Zoom dengan titik (pecahan layar) tetap di tempatnya, mis. di bawah kursor. */
export function zoomDiTitik(b: Bingkai | undefined, skalaBaru: number, tx: number, ty: number): Bingkai {
  const a = b ?? BINGKAI_NOL;
  const s = Math.min(SKALA_BINGKAI_MAKS, Math.max(SKALA_BINGKAI_MIN, skalaBaru));
  const r = s / a.skala;
  const cx = 0.5 + a.x;
  const cy = 0.5 + a.y;
  return { skala: s, x: tx - (tx - cx) * r - 0.5, y: ty - (ty - cy) * r - 0.5 };
}
