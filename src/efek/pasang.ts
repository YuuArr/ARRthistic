// Memasang efek buatan orang (.efek) atau LUT (.cube), memuat efek pengguna, dan membuat resep sendiri.
import type { Backend } from '../backend';
import type { NilaiParam } from '../inti/model';
import { validasiEfek, type DefEfek } from './format';
import { defDariCube } from './lut';
import type { Pustaka } from './pustaka';
import { jabarkanResep } from './resep';

export type HasilPasang = { ok: true; def: DefEfek } | { ok: false; pesan: string };

/** Uji kompilasi shader; kembalikan pesan galat atau null bila lolos. */
export type UjiShader = (def: DefEfek) => string | null;

const nama = (path: string) => path.split(/[\\/]/).pop() ?? path;

function periksa(def: DefEfek, pustaka: Pustaka, uji: UjiShader): string | null {
  if (pustaka.sumber(def.id) === 'bawaan') return `id "${def.id}" sudah dipakai efek bawaan. Ganti id di berkasnya.`;
  try {
    // Resep harus bisa dijabarkan (efek yang dirujuk ada, tidak berulang).
    if (def.resep) jabarkanResep(def, pustaka);
  } catch (e) {
    return (e as Error).message;
  }
  const galat = def.shader ? uji(def) : null;
  return galat ? `Shader gagal dikompilasi: ${galat}` : null;
}

export async function pasangBerkas(path: string, backend: Backend, pustaka: Pustaka, uji: UjiShader): Promise<HasilPasang> {
  const tolak = (alasan: string): HasilPasang => ({ ok: false, pesan: `Efek tidak bisa dipasang (${nama(path)}): ${alasan}` });
  let isi: string;
  try {
    isi = await backend.bacaTeks(path);
  } catch (e) {
    return tolak(e instanceof Error ? e.message : String(e));
  }
  let def: DefEfek;
  let simpanan: string;
  if (/\.cube$/i.test(path)) {
    try {
      def = defDariCube(path, isi);
    } catch (e) {
      return tolak((e as Error).message);
    }
    simpanan = JSON.stringify(def);
  } else {
    const h = validasiEfek(isi);
    if (!h.ok) return tolak(h.pesan.replace(/^Efek ditolak: /, ''));
    def = h.efek;
    simpanan = isi;
  }
  const masalah = periksa(def, pustaka, uji);
  if (masalah) return tolak(masalah);
  try {
    await backend.simpanEfekPengguna(def.id, simpanan);
  } catch (e) {
    return tolak(e instanceof Error ? e.message : String(e));
  }
  pustaka.ganti(def, 'pengguna');
  return { ok: true, def };
}

/** Muat efek pengguna yang tersimpan. Yang rusak dilewati; pesannya dikembalikan. */
export async function muatEfekPengguna(backend: Backend, pustaka: Pustaka): Promise<string[]> {
  const galat: string[] = [];
  for (const isi of await backend.daftarEfekPengguna()) {
    const h = validasiEfek(isi);
    if (!h.ok) galat.push(h.pesan);
    else if (pustaka.sumber(h.efek.id) === 'bawaan') galat.push(`Efek saya "${h.efek.id}" bentrok dengan efek bawaan; dilewati.`);
    else pustaka.ganti(h.efek, 'pengguna');
  }
  return galat;
}

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Resep "Efek saya" dari balok-balok efek terpilih (urut waktu mulai). */
export function buatResep(
  namaResep: string,
  balok: { efekId: string; mulai: number; nilai: Record<string, NilaiParam> }[],
  pustaka: Pustaka,
  akhiran = Math.random().toString(36).slice(2, 6),
): DefEfek {
  const urut = [...balok].sort((a, b) => a.mulai - b.mulai);
  const pertama = pustaka.dapat(urut[0]?.efekId ?? '');
  const n = namaResep.trim().slice(0, 40) || 'Efek saya';
  const dasar = `saya-${slug(n) || 'efek'}`.slice(0, 40 - akhiran.length - 1).replace(/-+$/, '');
  return {
    format: 1, id: `${dasar}-${akhiran}`, versi: 1, nama: n, sinonim: [n.toLowerCase(), 'efek saya'],
    kelompok: pertama?.kelompok === 'teks' || pertama?.kelompok === 'transisi' ? 'gerak' : (pertama?.kelompok ?? 'gerak'),
    jenis: 'efek', parameter: [], shader: null,
    resep: urut.map((b) => ({ efekId: b.efekId, nilai: structuredClone(b.nilai) })), teks: null,
  };
}
