// Pengaman proyek yang dibuka di laptop dan HP (folder disinkron Syncthing):
// kunci "sedang dibuka di …", berkas bentrok dari Syncthing, dan cadangan tiap simpan.

/** Kunci tanpa pembaruan selama ini dianggap tertinggal (aplikasi ditutup paksa). */
export const KUNCI_BASI_MS = 600_000;
/** Selama proyek terbuka, kunci diperbarui tiap menit. */
export const PERBARUI_KUNCI_MS = 60_000;
export const NAMA_KUNCI = 'terkunci.json';
export const FOLDER_CADANGAN = 'cadangan';
export const MAKS_CADANGAN = 20;

export type StatusKunci =
  | { status: 'bebas' }
  | { status: 'milikSendiri'; perangkat: string; sejak: number }
  | { status: 'dipakai' | 'basi'; perangkat: string; sejak: number };

export const isiKunci = (perangkat: string, sekarang: number) => JSON.stringify({ perangkat, sejak: sekarang });

export function cekKunci(isi: string | null, sekarang: number, perangkatIni: string): StatusKunci {
  if (!isi) return { status: 'bebas' };
  let k: { perangkat?: unknown; sejak?: unknown };
  try {
    k = JSON.parse(isi);
  } catch {
    return { status: 'bebas' };
  }
  if (typeof k.perangkat !== 'string' || typeof k.sejak !== 'number') return { status: 'bebas' };
  const dasar = { perangkat: k.perangkat, sejak: k.sejak };
  if (k.perangkat === perangkatIni) return { status: 'milikSendiri', ...dasar };
  return { status: sekarang - k.sejak > KUNCI_BASI_MS ? 'basi' : 'dipakai', ...dasar };
}

const tanpaEkor = (nama: string) => nama.replace(/\.arrt$/i, '');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Berkas bentrok Syncthing untuk proyek ini: "<nama>.sync-conflict-YYYYMMDD-HHMMSS-XXXXXXX.arrt". */
export function cariKonflik(namaArrt: string, daftar: string[]): string[] {
  const pola = new RegExp(`^${escape(tanpaEkor(namaArrt))}\\.sync-conflict-\\d{8}-\\d{6}-[A-Z0-9]+\\.arrt$`, 'i');
  return daftar.filter((n) => pola.test(n));
}

const dua = (n: number) => String(n).padStart(2, '0');
/** "Proyek A.arrt" + waktu → "Proyek A-20261222-100000.arrt" (UTC, urut sesuai nama). */
export function namaCadangan(namaArrt: string, waktu: number): string {
  const d = new Date(waktu);
  const cap = `${d.getUTCFullYear()}${dua(d.getUTCMonth() + 1)}${dua(d.getUTCDate())}-${dua(d.getUTCHours())}${dua(d.getUTCMinutes())}${dua(d.getUTCSeconds())}`;
  return `${tanpaEkor(namaArrt)}-${cap}.arrt`;
}

/** Cadangan proyek ini yang harus dihapus supaya tersisa `maks` terbaru. */
export function pangkasCadangan(namaArrt: string, daftar: string[], maks = MAKS_CADANGAN): string[] {
  const pola = new RegExp(`^${escape(tanpaEkor(namaArrt))}-\\d{8}-\\d{6}\\.arrt$`, 'i');
  const urut = daftar.filter((n) => pola.test(n)).sort();
  return urut.slice(0, Math.max(0, urut.length - maks));
}
