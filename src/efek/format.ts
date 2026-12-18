// Format berkas .efek: JSON tanpa JavaScript. Validasi ketat, pesan berbahasa Indonesia.
import type { NilaiParam } from '../inti/model';
import { bacaCube } from './cube';

export type TipeParam = 'angka' | 'pilihan' | 'titik' | 'warna' | 'teks';
export type Kelompok = 'gerak' | 'warna' | 'tekstur' | 'fokus' | 'transisi' | 'teks';
export const KELOMPOK: Kelompok[] = ['gerak', 'warna', 'tekstur', 'fokus', 'transisi', 'teks'];

export interface DefParam {
  id: string;
  label: string;
  tipe: TipeParam;
  min?: number;
  maks?: number;
  langkah?: number;
  satuan?: string;
  pilihan?: string[];
  bawaan: number | number[] | string;
  animasi?: boolean;
}

export type TataTeks = 'tengah' | 'bawah-kiri' | 'lower-third' | 'judul' | 'bab';

export interface DefTeks {
  tata: TataTeks;
  animasi: string;
  font: string;
  berat: number;
  ukuran: number;
  warna: string;
  latar: string | null;
  /** Dari pilihan per balok (tidak ditulis di berkas .efek). */
  miring?: boolean;
}

export interface DefEfek {
  format: 1;
  id: string;
  versi: number;
  nama: string;
  sinonim: string[];
  kelompok: Kelompok;
  jenis: 'efek' | 'transisi' | 'teks';
  parameter: DefParam[];
  shader: string | null;
  resep: { efekId: string; nilai: Record<string, NilaiParam> }[] | null;
  teks: DefTeks | null;
  lut?: string; // isi .cube untuk efek LUT
}

export const UKURAN_MAKS = 262_144;
export const POLA_ID = /^[a-z0-9-]{2,40}$/;
const POLA_PARAM = /^[a-z][a-zA-Z0-9]{0,20}$/;
const POLA_WARNA = /^#[0-9a-fA-F]{6}$/;
const BIDANG_EFEK = ['format', 'id', 'versi', 'nama', 'sinonim', 'kelompok', 'jenis', 'parameter', 'shader', 'resep', 'teks', 'lut'];
const BIDANG_PARAM = ['id', 'label', 'tipe', 'min', 'maks', 'langkah', 'satuan', 'pilihan', 'bawaan', 'animasi'];
const BIDANG_TEKS = ['tata', 'animasi', 'font', 'berat', 'ukuran', 'warna', 'latar'];

class Galat extends Error {}
const gagal = (pesan: string): never => {
  throw new Galat(pesan);
};
const objek = (x: unknown, nama: string): Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : gagal(`${nama} harus objek`);
const teks = (x: unknown, nama: string): string => (typeof x === 'string' ? x : gagal(`${nama} harus teks`));
const angka = (x: unknown, nama: string): number =>
  typeof x === 'number' && Number.isFinite(x) ? x : gagal(`${nama} harus angka`);
function hanyaBidang(o: Record<string, unknown>, boleh: string[], nama: string) {
  const asing = Object.keys(o).filter((k) => !boleh.includes(k));
  if (asing.length) gagal(`bidang ${nama} tidak dikenal: ${asing.join(', ')}`);
}
function salahSatu<T extends string>(x: unknown, pilihan: readonly T[], nama: string): T {
  return pilihan.includes(x as T) ? (x as T) : gagal(`${nama} harus salah satu dari: ${pilihan.join(', ')}`);
}

function cekParam(x: unknown, i: number): DefParam {
  const o = objek(x, `parameter ke-${i + 1}`);
  hanyaBidang(o, BIDANG_PARAM, `parameter ke-${i + 1}`);
  const id = teks(o.id, `id parameter ke-${i + 1}`);
  if (!POLA_PARAM.test(id)) gagal(`id parameter "${id}" tidak sah (huruf kecil di depan, tanpa spasi)`);
  teks(o.label, `label parameter "${id}"`);
  const tipe = salahSatu(o.tipe, ['angka', 'pilihan', 'titik', 'warna', 'teks'] as const, `tipe parameter "${id}"`);
  const b = o.bawaan;
  const salah = (alasan: string) => gagal(`nilai bawaan parameter "${id}" ${alasan}`);
  if (tipe === 'angka') {
    const min = angka(o.min, `min parameter "${id}"`);
    const maks = angka(o.maks, `maks parameter "${id}"`);
    if (min >= maks) gagal(`min parameter "${id}" harus lebih kecil dari maks`);
    if (typeof b !== 'number' || b < min || b > maks) salah(`harus angka ${min}–${maks}`);
  } else if (tipe === 'pilihan') {
    const pilihan = o.pilihan;
    if (!Array.isArray(pilihan) || pilihan.length < 2 || !pilihan.every((p) => typeof p === 'string')) {
      gagal(`parameter "${id}" butuh minimal 2 pilihan teks`);
    }
    if (!(pilihan as string[]).includes(b as string)) salah('harus salah satu pilihan');
  } else if (tipe === 'titik') {
    if (!Array.isArray(b) || b.length !== 2 || !b.every((v) => typeof v === 'number' && v >= 0 && v <= 1)) salah('harus [x, y] antara 0 dan 1');
  } else if (tipe === 'warna') {
    if (typeof b !== 'string' || !POLA_WARNA.test(b)) salah('harus warna seperti #ffaa00');
  } else if (typeof b !== 'string') salah('harus teks');
  if (o.animasi !== undefined && typeof o.animasi !== 'boolean') gagal(`animasi parameter "${id}" harus true/false`);
  return o as unknown as DefParam;
}

function cekTeks(x: unknown) {
  const o = objek(x, 'teks');
  hanyaBidang(o, BIDANG_TEKS, 'teks');
  salahSatu(o.tata, ['tengah', 'bawah-kiri', 'lower-third', 'judul', 'bab'] as const, 'teks.tata');
  teks(o.animasi, 'teks.animasi');
  teks(o.font, 'teks.font');
  angka(o.berat, 'teks.berat');
  if (angka(o.ukuran, 'teks.ukuran') <= 0) gagal('teks.ukuran harus lebih dari 0');
  if (!POLA_WARNA.test(teks(o.warna, 'teks.warna'))) gagal('teks.warna harus seperti #ffaa00');
  if (o.latar !== null && !POLA_WARNA.test(teks(o.latar, 'teks.latar'))) gagal('teks.latar harus warna atau null');
}

function cekResep(x: unknown) {
  if (!Array.isArray(x) || x.length === 0) gagal('resep harus daftar berisi minimal satu efek');
  (x as unknown[]).forEach((r, i) => {
    const o = objek(r, `resep ke-${i + 1}`);
    hanyaBidang(o, ['efekId', 'nilai'], `resep ke-${i + 1}`);
    teks(o.efekId, `efekId resep ke-${i + 1}`);
    objek(o.nilai, `nilai resep ke-${i + 1}`);
  });
}

function cekEfek(isi: string): DefEfek {
  if (new TextEncoder().encode(isi).length > UKURAN_MAKS) gagal('Berkas efek terlalu besar (maks 256 KB)');
  let x: unknown;
  try {
    x = JSON.parse(isi);
  } catch {
    return gagal('Berkas efek bukan JSON yang sah');
  }
  const o = objek(x, 'berkas efek');
  hanyaBidang(o, BIDANG_EFEK, 'efek');
  if (o.format !== 1) gagal('versi format efek tidak didukung');
  const id = teks(o.id, 'id');
  if (!POLA_ID.test(id)) gagal(`id "${id}" tidak sah (huruf kecil, angka, tanda minus; 2–40 karakter)`);
  const v = angka(o.versi, 'versi');
  if (!Number.isInteger(v) || v < 1) gagal('versi harus bilangan bulat ≥ 1');
  const nama = teks(o.nama, 'nama');
  if (nama.length < 1 || nama.length > 40) gagal('nama harus 1–40 karakter');
  if (!Array.isArray(o.sinonim) || !o.sinonim.every((s) => typeof s === 'string')) gagal('sinonim harus daftar teks');
  salahSatu(o.kelompok, KELOMPOK, 'kelompok');
  const jenis = salahSatu(o.jenis, ['efek', 'transisi', 'teks'] as const, 'jenis');
  if (!Array.isArray(o.parameter)) gagal('parameter harus daftar');
  const param = (o.parameter as unknown[]).map(cekParam);
  if (param.length > 12) gagal('parameter maksimal 12');
  if (new Set(param.map((p) => p.id)).size !== param.length) gagal('id parameter ganda');

  const ada = { shader: o.shader != null, resep: o.resep != null, teks: o.teks != null };
  if ([ada.shader, ada.resep, ada.teks].filter(Boolean).length !== 1) gagal('isi efek harus salah satu dari: shader, resep, teks');
  if (jenis === 'teks' && !ada.teks) gagal('efek jenis teks harus berisi bagian "teks"');
  if (jenis !== 'teks' && ada.teks) gagal('bagian "teks" hanya untuk efek jenis teks');
  if (jenis === 'transisi' && !ada.shader) gagal('transisi harus berisi shader');
  if (ada.shader && !teks(o.shader, 'shader').includes('void main')) gagal('shader harus berisi fungsi void main');
  if (ada.resep) cekResep(o.resep);
  if (ada.teks) cekTeks(o.teks);
  if (o.lut !== undefined) {
    if (!ada.shader) gagal('efek LUT harus berisi shader');
    try {
      bacaCube(teks(o.lut, 'lut'));
    } catch (e) {
      gagal((e as Error).message);
    }
  }
  for (const k of ['shader', 'resep', 'teks'] as const) if (o[k] === undefined) o[k] = null;
  return o as unknown as DefEfek;
}

export function validasiEfek(isi: string): { ok: true; efek: DefEfek } | { ok: false; pesan: string } {
  try {
    return { ok: true, efek: cekEfek(isi) };
  } catch (e) {
    if (e instanceof Galat) return { ok: false, pesan: `Efek ditolak: ${e.message}.` };
    throw e;
  }
}
