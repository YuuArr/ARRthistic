// Berkas proyek .arrt: path bahan disimpan relatif terhadap folder proyek bila memungkinkan.
import { pathAbsolut, pathRelatif, validasiProyek, type Proyek } from './model';

export function keTeksProyek(p: Proyek, pathProyek: string): string {
  const simpanan: Proyek = {
    ...p,
    // Tanda "hilang" tidak disimpan: diperiksa ulang tiap kali proyek dibuka.
    bahan: p.bahan.map(({ hilang: _h, ...b }) => ({ ...b, path: pathRelatif(pathProyek, b.path) })),
  };
  return JSON.stringify(simpanan, null, 1);
}

export function dariTeksProyek(isi: string, pathProyek: string): { ok: true; proyek: Proyek } | { ok: false; pesan: string } {
  let data: unknown;
  try {
    data = JSON.parse(isi);
  } catch {
    return { ok: false, pesan: 'Berkas proyek rusak: bukan JSON yang sah.' };
  }
  const h = validasiProyek(data);
  if (!h.ok) return h;
  return { ok: true, proyek: { ...h.proyek, bahan: h.proyek.bahan.map((b) => ({ ...b, path: pathAbsolut(pathProyek, b.path) })) } };
}
