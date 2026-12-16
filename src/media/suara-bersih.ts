// Berkas suara yang diputar pratinjau untuk sebuah klip: salinan bersih bila sudah siap, selain itu suara asli.
import type { Bahan, Klip } from '../inti/model';

export function pathSuaraPratinjau(b: Bahan, k: Klip): string {
  const bersih = k.bersih ? b.pathBersih?.[k.bersih] : undefined;
  return bersih ?? b.pathKerja ?? b.path;
}
