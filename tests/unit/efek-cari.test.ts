import { describe, expect, test } from 'vitest';
import { cari, levenshtein } from '../../src/efek/cari';
import type { DefEfek } from '../../src/efek/format';

const ef = (id: string, nama: string, sinonim: string[] = []): DefEfek => ({
  format: 1, id, versi: 1, nama, sinonim, kelompok: 'gerak', jenis: 'efek', parameter: [], shader: 'void main(){}', resep: null, teks: null,
});
const KATALOG = [
  ef('zoom-pelan', 'Zoom pelan', ['zoom in', 'perbesar pelan']),
  ef('ken-burns-kanan', 'Ken Burns kanan', ['geser pelan', 'pan']),
  ef('ken-burns-kiri', 'Ken Burns kiri', ['geser pelan']),
  ef('perlambat', 'Slow motion', ['slowmo', 'lambat']),
  ef('vignette', 'Vignette', ['tepi gelap']),
  ef('blur-a', 'Blur A'), ef('blur-b', 'Blur B'),
];

describe('pencarian efek', () => {
  test('osa_transposisi', () => {
    expect(levenshtein('motoin', 'motion')).toBe(1);
  });

  test('cari_salah_ketik', () => {
    expect(cari('ken burm', KATALOG, {}, new Set())[0].id).toMatch(/^ken-burns/);
    expect(cari('slow motoin', KATALOG, {}, new Set())[0].id).toBe('perlambat');
    expect(cari('vignete', KATALOG, {}, new Set())[0].id).toBe('vignette');
  });

  test('cari_kosong_dan_tidak_ada', () => {
    expect(cari('  ', KATALOG, {}, new Set())).toEqual([]);
    expect(cari('qwerty', KATALOG, {}, new Set())).toEqual([]);
  });

  test('cari_favorit_di_atas_pemakaian', () => {
    expect(cari('blur', KATALOG, {}, new Set()).map((e) => e.id)).toEqual(['blur-a', 'blur-b']);
    expect(cari('blur', KATALOG, { 'blur-a': 5 }, new Set(['blur-b'])).map((e) => e.id)).toEqual(['blur-b', 'blur-a']);
    expect(cari('blur', KATALOG, { 'blur-b': 5 }, new Set()).map((e) => e.id)).toEqual(['blur-b', 'blur-a']);
  });

  test('maksimal_delapan', () => {
    const banyak = Array.from({ length: 12 }, (_, i) => ef(`x-${i}`, `Glitch ${i}`));
    expect(cari('glitch', banyak, {}, new Set()).length).toBe(8);
  });
});
