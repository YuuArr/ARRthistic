import { describe, expect, test } from 'vitest';
import type { DefEfek } from '../../src/efek/format';
import { nilaiPada } from '../../src/inti/interpolasi';

const def: DefEfek = {
  format: 1, id: 'z', versi: 1, nama: 'z', sinonim: [], kelompok: 'gerak', jenis: 'efek', shader: 'void main(){}', resep: null, teks: null,
  parameter: [
    { id: 'skala', label: 'Zoom', tipe: 'angka', min: 100, maks: 200, bawaan: 104, animasi: true },
    { id: 'arah', label: 'Arah', tipe: 'pilihan', pilihan: ['masuk', 'keluar'], bawaan: 'masuk' },
    { id: 'titik', label: 'Titik', tipe: 'titik', bawaan: [0.5, 0.5] },
  ],
};

describe('interpolasi parameter', () => {
  test('interpolasi_halus', () => {
    const nilai = { skala: { awal: 100, akhir: 104, easing: 'halus' as const } };
    expect(nilaiPada(def, nilai, 0.5).skala).toBeCloseTo(102);
    expect(nilaiPada(def, nilai, 0.25).skala).toBeCloseTo(100 + 4 * 0.15625);
  });

  test('easing_lain_dan_jepit', () => {
    const v = (easing: 'linear' | 'masuk' | 'keluar', t: number) => nilaiPada(def, { skala: { awal: 0, akhir: 10, easing } }, t).skala;
    expect(v('linear', 0.3)).toBeCloseTo(3);
    expect(v('masuk', 0.5)).toBeCloseTo(2.5);
    expect(v('keluar', 0.5)).toBeCloseTo(7.5);
    expect(v('linear', 1.7)).toBeCloseTo(10);
    expect(v('linear', -1)).toBeCloseTo(0);
  });

  test('bawaan_bila_kosong', () => {
    expect(nilaiPada(def, {}, 0.5)).toEqual({ skala: 104, arah: 'masuk', titik: [0.5, 0.5] });
    expect(nilaiPada(def, { arah: 'keluar', skala: 150 }, 0).skala).toBe(150);
  });
});
