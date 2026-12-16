// Model data proyek ARRthistic. Murni: tanpa DOM, tanpa Tauri.

export type Baris = 'teks' | 'efek' | 'overlay' | 'video2' | 'video1' | 'musik' | 'narasi';
export const URUTAN_BARIS: Baris[] = ['teks', 'efek', 'overlay', 'video2', 'video1', 'musik', 'narasi']; // atas→bawah
export type JenisBahan = 'video' | 'audio' | 'foto';

export interface InfoMedia {
  durasi: number;
  lebar: number;
  tinggi: number;
  fps: number;
  rotasi: 0 | 90 | 180 | 270;
  codecVideo: string | null;
  codecAudio: string | null;
  adaAudio: boolean;
}

export interface Bahan {
  id: string;
  path: string;
  jenis: JenisBahan;
  info: InfoMedia;
  pathKerja: string | null; // hasil normalisasi
  pathProxy: string | null;
  hilang?: boolean;
}

export type Paskan = 'isi' | 'muat-blur' | 'muat-hitam';
export type Campur = 'normal' | 'screen' | 'overlay' | 'multiply' | 'tambah';

export interface Klip {
  id: string;
  bahanId: string;
  baris: Baris;
  mulai: number; // frame
  durasi: number; // frame
  masuk: number; // detik sumber
  kecepatan: number;
  volume: number;
  bisu: boolean;
  fadeMasuk: number; // frame
  fadeKeluar: number; // frame
  paskan: Paskan;
  campur: Campur;
  opasitas: number;
}

export type Easing = 'linear' | 'halus' | 'masuk' | 'keluar';
export type NilaiParam = number | number[] | string | { awal: number; akhir: number; easing: Easing };

export interface BalokEfek {
  id: string;
  efekId: string;
  versiEfek: number;
  mulai: number;
  durasi: number;
  nilai: Record<string, NilaiParam>;
  aktif: boolean;
  seed: number;
}

export interface Transisi {
  id: string;
  efekId: string;
  baris: 'video1' | 'video2';
  potonganDi: number;
  durasi: number;
  nilai: Record<string, NilaiParam>;
}

export interface BalokTeks {
  id: string;
  efekId: string;
  mulai: number;
  durasi: number;
  isi: string;
  isiKecil: string;
  nilai: Record<string, NilaiParam>;
  aktif: boolean;
}

export interface Proyek {
  format: 1;
  nama: string;
  lebar: number;
  tinggi: number;
  fps: 24 | 25 | 30;
  bahan: Bahan[];
  klip: Klip[];
  efek: BalokEfek[];
  transisi: Transisi[];
  teks: BalokTeks[];
  barisMati: Baris[];
  magnet: boolean;
}

export const EKSTENSI_PROYEK = '.arrt';

export function buatProyek(nama: string, rasio: '9:16' | '16:9', fps: 24 | 25 | 30): Proyek {
  const tegak = rasio === '9:16';
  return {
    format: 1, nama, lebar: tegak ? 1080 : 1920, tinggi: tegak ? 1920 : 1080, fps,
    bahan: [], klip: [], efek: [], transisi: [], teks: [], barisMati: [], magnet: true,
  };
}

// ---- Validasi berkas proyek ----

type Hasil = { ok: true; proyek: Proyek } | { ok: false; pesan: string };

class GalatValidasi extends Error {}
const gagal = (pesan: string): never => {
  throw new GalatValidasi(pesan);
};

const objek = (x: unknown, nama: string): Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : gagal(`${nama} bukan objek`);
const daftar = (x: unknown, nama: string): unknown[] => (Array.isArray(x) ? x : gagal(`${nama} bukan daftar`));
const teks = (x: unknown, nama: string): string => (typeof x === 'string' ? x : gagal(`${nama} bukan teks`));
const benar = (x: unknown, nama: string): boolean => (typeof x === 'boolean' ? x : gagal(`${nama} bukan ya/tidak`));
function angka(x: unknown, nama: string, min = -Infinity, maks = Infinity): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return gagal(`${nama} bukan angka`);
  if (x < min || x > maks) return gagal(`${nama} di luar batas (${min}–${maks})`);
  return x;
}
const bulat = (x: unknown, nama: string, min = 0) => {
  const n = angka(x, nama, min);
  return Number.isInteger(n) ? n : gagal(`${nama} harus bilangan bulat`);
};
function salahSatu<T extends string | number>(x: unknown, pilihan: readonly T[], nama: string): T {
  return pilihan.includes(x as T) ? (x as T) : gagal(`${nama} tidak dikenal: ${String(x)}`);
}
const tunggal = (ids: string[], nama: string) => {
  if (new Set(ids).size !== ids.length) gagal(`id ${nama} ganda`);
};

function cekRentang(o: Record<string, unknown>, nama: string) {
  bulat(o.mulai, `${nama}.mulai`, 0);
  bulat(o.durasi, `${nama}.durasi`, 1);
}

function cekNilai(x: unknown, nama: string) {
  for (const [k, v] of Object.entries(objek(x, nama))) {
    if (typeof v === 'number' || typeof v === 'string') continue;
    if (Array.isArray(v) && v.every((n) => typeof n === 'number')) continue;
    const a = objek(v, `${nama}.${k}`);
    angka(a.awal, `${nama}.${k}.awal`);
    angka(a.akhir, `${nama}.${k}.akhir`);
    salahSatu(a.easing, ['linear', 'halus', 'masuk', 'keluar'] as const, `${nama}.${k}.easing`);
  }
}

function cekProyek(x: unknown): Proyek {
  const p = objek(x, 'proyek');
  if (p.format !== 1) gagal(`Berkas proyek versi ${String(p.format)} tidak didukung versi aplikasi ini`);
  teks(p.nama, 'nama');
  bulat(p.lebar, 'lebar', 16);
  bulat(p.tinggi, 'tinggi', 16);
  salahSatu(p.fps, [24, 25, 30] as const, 'fps');
  benar(p.magnet, 'magnet');
  daftar(p.barisMati, 'barisMati').forEach((b, i) => salahSatu(b, URUTAN_BARIS, `barisMati[${i}]`));

  const bahan = daftar(p.bahan, 'bahan').map((b, i) => {
    const o = objek(b, `bahan[${i}]`);
    teks(o.id, `bahan[${i}].id`);
    teks(o.path, `bahan[${i}].path`);
    salahSatu(o.jenis, ['video', 'audio', 'foto'] as const, `bahan[${i}].jenis`);
    if (o.pathKerja !== null) teks(o.pathKerja, `bahan[${i}].pathKerja`);
    if (o.pathProxy !== null) teks(o.pathProxy, `bahan[${i}].pathProxy`);
    const info = objek(o.info, `bahan[${i}].info`);
    angka(info.durasi, `bahan[${i}].info.durasi`, 0);
    bulat(info.lebar, `bahan[${i}].info.lebar`);
    bulat(info.tinggi, `bahan[${i}].info.tinggi`);
    angka(info.fps, `bahan[${i}].info.fps`, 0);
    salahSatu(info.rotasi, [0, 90, 180, 270] as const, `bahan[${i}].info.rotasi`);
    benar(info.adaAudio, `bahan[${i}].info.adaAudio`);
    return o.id as string;
  });
  tunggal(bahan, 'bahan');

  const klip = daftar(p.klip, 'klip').map((k, i) => {
    const n = `klip[${i}]`;
    const o = objek(k, n);
    teks(o.id, `${n}.id`);
    if (!bahan.includes(teks(o.bahanId, `${n}.bahanId`))) gagal(`${n} memakai bahan yang tidak ada`);
    salahSatu(o.baris, URUTAN_BARIS, `${n}.baris`);
    cekRentang(o, n);
    angka(o.masuk, `${n}.masuk`, 0);
    angka(o.kecepatan, `${n}.kecepatan`, 0.25, 4);
    angka(o.volume, `${n}.volume`, 0, 2);
    benar(o.bisu, `${n}.bisu`);
    bulat(o.fadeMasuk, `${n}.fadeMasuk`);
    bulat(o.fadeKeluar, `${n}.fadeKeluar`);
    salahSatu(o.paskan, ['isi', 'muat-blur', 'muat-hitam'] as const, `${n}.paskan`);
    salahSatu(o.campur, ['normal', 'screen', 'overlay', 'multiply', 'tambah'] as const, `${n}.campur`);
    angka(o.opasitas, `${n}.opasitas`, 0, 1);
    return o.id as string;
  });

  const efek = daftar(p.efek, 'efek').map((e, i) => {
    const n = `efek[${i}]`;
    const o = objek(e, n);
    teks(o.efekId, `${n}.efekId`);
    bulat(o.versiEfek, `${n}.versiEfek`, 1);
    cekRentang(o, n);
    cekNilai(o.nilai, `${n}.nilai`);
    benar(o.aktif, `${n}.aktif`);
    angka(o.seed, `${n}.seed`);
    return teks(o.id, `${n}.id`);
  });

  const transisi = daftar(p.transisi, 'transisi').map((t, i) => {
    const n = `transisi[${i}]`;
    const o = objek(t, n);
    teks(o.efekId, `${n}.efekId`);
    salahSatu(o.baris, ['video1', 'video2'] as const, `${n}.baris`);
    bulat(o.potonganDi, `${n}.potonganDi`);
    bulat(o.durasi, `${n}.durasi`, 1);
    cekNilai(o.nilai, `${n}.nilai`);
    return teks(o.id, `${n}.id`);
  });

  const teksBalok = daftar(p.teks, 'teks').map((t, i) => {
    const n = `teks[${i}]`;
    const o = objek(t, n);
    teks(o.efekId, `${n}.efekId`);
    cekRentang(o, n);
    teks(o.isi, `${n}.isi`);
    teks(o.isiKecil, `${n}.isiKecil`);
    cekNilai(o.nilai, `${n}.nilai`);
    benar(o.aktif, `${n}.aktif`);
    return teks(o.id, `${n}.id`);
  });

  tunggal([...klip, ...efek, ...transisi, ...teksBalok], 'item');
  return p as unknown as Proyek;
}

export function validasiProyek(x: unknown): Hasil {
  try {
    return { ok: true, proyek: cekProyek(x) };
  } catch (e) {
    if (e instanceof GalatValidasi) return { ok: false, pesan: `Berkas proyek rusak: ${e.message}` };
    throw e;
  }
}

// ---- Path relatif terhadap folder proyek (Windows) ----

const folderDari = (path: string) => path.slice(0, Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')));

// Bahan di dalam folder proyek (atau subfoldernya) disimpan relatif dengan '/', selain itu absolut.
export function pathRelatif(pathProyek: string, pathBahan: string): string {
  const folder = `${folderDari(pathProyek).replace(/\//g, '\\')}\\`;
  const bahan = pathBahan.replace(/\//g, '\\');
  if (bahan.toLowerCase().startsWith(folder.toLowerCase())) return bahan.slice(folder.length).replace(/\\/g, '/');
  return pathBahan;
}

const absolut = (p: string) => /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\') || p.startsWith('/');

export function pathAbsolut(pathProyek: string, simpanan: string): string {
  if (absolut(simpanan)) return simpanan;
  return `${folderDari(pathProyek).replace(/\//g, '\\')}\\${simpanan.replace(/\//g, '\\')}`;
}
