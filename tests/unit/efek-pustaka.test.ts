import { describe, expect, test } from 'vitest';
import type { DefEfek } from '../../src/efek/format';
import { Pustaka } from '../../src/efek/pustaka';
import { jabarkanResep } from '../../src/efek/resep';
import { bacaCube } from '../../src/efek/cube';

const dasar = (id: string, ubah: Partial<DefEfek> = {}): DefEfek => ({
  format: 1, id, versi: 1, nama: id, sinonim: [], kelompok: 'fokus', jenis: 'efek', parameter: [],
  shader: 'void main(){}', resep: null, teks: null, ...ubah,
});
const resep = (id: string, isi: { efekId: string; nilai: Record<string, number> }[]) => dasar(id, { shader: null, resep: isi });

describe('pustaka dan resep', () => {
  test('pustaka_kelompok_dan_ganda', () => {
    const p = new Pustaka();
    p.tambah(dasar('a'), 'bawaan');
    p.tambah(dasar('b', { kelompok: 'warna' }), 'pengguna');
    expect(p.dapat('a')?.id).toBe('a');
    expect(p.sumber('b')).toBe('pengguna');
    expect([...p.perKelompok().keys()]).toEqual(['warna', 'fokus']);
    expect(() => p.tambah(dasar('a'), 'pengguna')).toThrow('sudah ada');
  });

  test('resep_dijabarkan', () => {
    const p = new Pustaka();
    p.tambah(dasar('blur-h'), 'bawaan');
    p.tambah(dasar('blur-v'), 'bawaan');
    p.tambah(resep('blur', [{ efekId: 'blur-h', nilai: { kuat: 4 } }, { efekId: 'blur-v', nilai: { kuat: 4 } }]), 'bawaan');
    p.tambah(resep('mimpi', [{ efekId: 'blur', nilai: {} }, { efekId: 'blur-h', nilai: { kuat: 9 } }]), 'pengguna');
    const hasil = jabarkanResep(p.dapat('mimpi')!, p);
    expect(hasil.map((x) => [x.def.id, x.nilai.kuat])).toEqual([['blur-h', 4], ['blur-v', 4], ['blur-h', 9]]);
    expect(jabarkanResep(p.dapat('blur-h')!, p)).toEqual([{ def: p.dapat('blur-h'), nilai: {} }]);
  });

  test('resep_siklus_ditolak', () => {
    const p = new Pustaka();
    p.tambah(resep('a', [{ efekId: 'b', nilai: {} }]), 'pengguna');
    p.tambah(resep('b', [{ efekId: 'a', nilai: {} }]), 'pengguna');
    expect(() => jabarkanResep(p.dapat('a')!, p)).toThrow('berulang');
    p.tambah(resep('c', [{ efekId: 'hilang', nilai: {} }]), 'pengguna');
    expect(() => jabarkanResep(p.dapat('c')!, p)).toThrow('tidak ditemukan');
  });

  test('resep_terlalu_dalam', () => {
    const p = new Pustaka();
    p.tambah(dasar('daun'), 'bawaan');
    p.tambah(resep('r1', [{ efekId: 'daun', nilai: {} }]), 'pengguna');
    p.tambah(resep('r2', [{ efekId: 'r1', nilai: {} }]), 'pengguna');
    p.tambah(resep('r3', [{ efekId: 'r2', nilai: {} }]), 'pengguna');
    p.tambah(resep('r4', [{ efekId: 'r3', nilai: {} }]), 'pengguna');
    expect(jabarkanResep(p.dapat('r3')!, p).length).toBe(1);
    expect(() => jabarkanResep(p.dapat('r4')!, p)).toThrow('terlalu dalam');
  });
});

function cubeIdentitas(n: number): string {
  const baris = ['# uji', 'TITLE "identitas"', `LUT_3D_SIZE ${n}`, 'DOMAIN_MIN 0 0 0', 'DOMAIN_MAX 1 1 1'];
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    baris.push([r, g, b].map((v) => (v / (n - 1)).toFixed(6)).join(' '));
  }
  return baris.join('\r\n');
}

describe('LUT .cube', () => {
  test('cube_17', () => {
    const l = bacaCube(cubeIdentitas(17));
    expect(l.ukuran).toBe(17);
    expect(l.data.length).toBe(17 * 17 * 17 * 3);
    expect([...l.data.slice(-3)]).toEqual([1, 1, 1]);
    expect([...l.data.slice(3, 6)].map((v) => Math.round(v * 16))).toEqual([1, 0, 0]);
  });

  test('cube_rusak', () => {
    const potong = cubeIdentitas(17).split('\r\n').slice(0, -1).join('\n');
    expect(() => bacaCube(potong)).toThrow('LUT rusak');
    expect(() => bacaCube('LUT_3D_SIZE 2\n0 0 x\n')).toThrow('LUT rusak');
    expect(() => bacaCube('LUT_1D_SIZE 16\n')).toThrow('LUT rusak');
  });
});
