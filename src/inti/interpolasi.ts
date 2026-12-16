// Nilai parameter efek pada titik tertentu di sepanjang balok (progres 0..1).
import type { DefEfek } from '../efek/format';
import type { Easing, NilaiParam } from './model';

const EASING: Record<Easing, (t: number) => number> = {
  linear: (t) => t,
  halus: (t) => t * t * (3 - 2 * t),
  masuk: (t) => t * t,
  keluar: (t) => 1 - (1 - t) * (1 - t),
};

export function nilaiPada(def: DefEfek, nilai: Record<string, NilaiParam>, progres: number): Record<string, number | number[] | string> {
  const t = Math.min(1, Math.max(0, progres));
  const hasil: Record<string, number | number[] | string> = {};
  for (const p of def.parameter) {
    const v = nilai[p.id] ?? p.bawaan;
    if (typeof v === 'object' && !Array.isArray(v)) hasil[p.id] = v.awal + (v.akhir - v.awal) * EASING[v.easing](t);
    else hasil[p.id] = Array.isArray(v) ? [...v] : v;
  }
  return hasil;
}
