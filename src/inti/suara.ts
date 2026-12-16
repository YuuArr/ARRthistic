// Musik turun otomatis saat ada narasi (ducking). Murni: dipakai pratinjau dan ekspor FFmpeg.
import type { Proyek } from './model';
import { akhirItem } from './timeline';

/** Lama turun/naik (detik). Musik mulai turun sebelum narasi dan naik lagi sesudahnya. */
export const RAMPA_DUCK = 0.3;

/** Rentang frame yang berisi narasi terdengar; jeda ≤ 2× rampa digabung agar musik tidak naik-turun. */
export function rentangNarasi(p: Proyek): { mulai: number; akhir: number }[] {
  if (p.barisMati.includes('narasi')) return [];
  const bahan = new Map(p.bahan.map((b) => [b.id, b]));
  const r = p.klip
    .filter((k) => k.baris === 'narasi' && !k.bisu && k.volume > 0 && bahan.get(k.bahanId)?.info.adaAudio)
    .map((k) => ({ mulai: k.mulai, akhir: akhirItem(k) }))
    .sort((a, b) => a.mulai - b.mulai);
  const gabung: { mulai: number; akhir: number }[] = [];
  const batas = 2 * RAMPA_DUCK * p.fps;
  for (const x of r) {
    const akhir = gabung.at(-1);
    if (akhir && x.mulai - akhir.akhir <= batas) akhir.akhir = Math.max(akhir.akhir, x.akhir);
    else gabung.push({ ...x });
  }
  return gabung;
}

const jepit = (x: number) => Math.min(1, Math.max(0, x));

/** Pengali volume baris Musik di frame ini (1 = tidak turun). */
export function faktorDuck(p: Proyek, frame: number): number {
  if (p.duck === undefined) return 1;
  const t = frame / p.fps;
  let w = 0;
  for (const r of rentangNarasi(p)) {
    const a = r.mulai / p.fps;
    const b = r.akhir / p.fps;
    w = Math.max(w, jepit(Math.min((t - (a - RAMPA_DUCK)) / RAMPA_DUCK, (b + RAMPA_DUCK - t) / RAMPA_DUCK)));
  }
  return 1 - (1 - p.duck) * w;
}

const angka = (x: number) => String(Math.round(x * 1e4) / 1e4);

/** Ekspresi volume FFmpeg (t = detik keluaran) yang sama dengan faktorDuck; null bila tidak perlu. */
export function ekspresiDuck(p: Proyek): string | null {
  if (p.duck === undefined) return null;
  const r = rentangNarasi(p);
  if (!r.length) return null;
  const bagian = r.map(({ mulai, akhir }) => {
    const a = angka(mulai / p.fps - RAMPA_DUCK);
    const b = angka(akhir / p.fps + RAMPA_DUCK);
    return `clip(min((t-${a})/${RAMPA_DUCK},(${b}-t)/${RAMPA_DUCK}),0,1)`;
  });
  const maks = bagian.reduce((x, y) => `max(${x},${y})`);
  return `1-${angka(1 - p.duck)}*${maks}`;
}
