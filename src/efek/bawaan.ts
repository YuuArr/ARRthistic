// Efek bawaan aplikasi: semua berkas efek/**/*.efek dibundel saat build.
import { validasiEfek, type DefEfek } from './format';

const BERKAS = import.meta.glob('/efek/**/*.efek', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export function muatBawaan(): { efek: DefEfek[]; galat: string[] } {
  const efek: DefEfek[] = [];
  const galat: string[] = [];
  for (const [path, isi] of Object.entries(BERKAS).sort(([a], [b]) => a.localeCompare(b))) {
    const h = validasiEfek(isi);
    if (!h.ok) galat.push(`${path}: ${h.pesan}`);
    else if (!path.includes(`/efek/${h.efek.kelompok}/`)) galat.push(`${path}: kelompok "${h.efek.kelompok}" tidak sesuai folder`);
    else efek.push(h.efek);
  }
  return { efek, galat };
}
