// Suara efek bawaan (Kenney, CC0). Berkasnya di public/suara/<id>.ogg; daftar dibuat oleh alat konversi
// (puncak −1 dBFS, hening awal dibuang, Ogg Vorbis 48 kHz). Lisensi: public/lisensi/kenney-CC0.txt.
import daftar from './daftar-suara.json';

export type KategoriSuara = 'transisi' | 'klik' | 'notifikasi' | 'benturan' | 'lucu' | 'benda' | 'jingle';

export interface SuaraEfek {
  id: string;
  nama: string;
  kategori: KategoriSuara;
  sinonim: string[];
  /** Detik. */
  durasi: number;
  sumber: string;
}

export const KATALOG_SUARA = daftar as SuaraEfek[];

export const KATEGORI_SUARA: { id: KategoriSuara; label: string }[] = [
  { id: 'transisi', label: 'Wus & transisi' },
  { id: 'klik', label: 'Klik & pop' },
  { id: 'notifikasi', label: 'Ding & notifikasi' },
  { id: 'benturan', label: 'Dentum & benturan' },
  { id: 'lucu', label: 'Lucu & glitch' },
  { id: 'benda', label: 'Benda sehari-hari' },
  { id: 'jingle', label: 'Jingle' },
];

/** URL berkas di dalam aplikasi (untuk dengar-coba dan disalin ke disk saat dipasang). */
export const urlSuara = (id: string) => `/suara/${id}.ogg`;

/** Cari lewat nama, sinonim, atau kategori; kueri kosong = semua. */
export function cariSuara(kueri: string): SuaraEfek[] {
  const k = kueri.trim().toLowerCase();
  if (!k) return KATALOG_SUARA;
  return KATALOG_SUARA.filter((s) => [s.nama, s.kategori, ...s.sinonim].some((t) => t.toLowerCase().includes(k)));
}
