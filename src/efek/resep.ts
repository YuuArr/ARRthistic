// Menjabarkan efek racikan (resep) menjadi daftar efek shader yang dijalankan berurutan.
import type { NilaiParam } from '../inti/model';
import type { DefEfek } from './format';
import type { Pustaka } from './pustaka';

export const KEDALAMAN_MAKS = 3;

export interface LangkahEfek {
  def: DefEfek;
  nilai: Record<string, NilaiParam>;
}

export function jabarkanResep(def: DefEfek, pustaka: Pustaka, jejak: string[] = []): LangkahEfek[] {
  if (!def.resep) return [{ def, nilai: {} }];
  if (jejak.includes(def.id)) throw new Error(`Resep efek berulang: ${[...jejak, def.id].join(' → ')}`);
  if (jejak.length >= KEDALAMAN_MAKS) throw new Error(`Resep efek terlalu dalam (maks ${KEDALAMAN_MAKS} lapis)`);
  return def.resep.flatMap((r) => {
    const anak = pustaka.dapat(r.efekId);
    if (!anak) throw new Error(`Efek "${r.efekId}" di resep "${def.nama}" tidak ditemukan`);
    if (!anak.resep) return [{ def: anak, nilai: { ...r.nilai } }];
    return jabarkanResep(anak, pustaka, [...jejak, def.id]);
  });
}
