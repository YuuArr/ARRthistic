import { describe, expect, it } from 'vitest';
import { bacaCube } from '../../src/efek/cube';
import { UKURAN_MAKS, validasiEfek } from '../../src/efek/format';
import { defDariCube, keCube, ringkasLut, tulisCube } from '../../src/efek/lut';

const identitas = (n: number) => {
  const data = new Float32Array(n ** 3 * 3);
  let i = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    data[i++] = r / (n - 1);
    data[i++] = g / (n - 1);
    data[i++] = b / (n - 1);
  }
  return { ukuran: n, data };
};

describe('LUT', () => {
  it('tulis_lalu_baca_sama', () => {
    const l = identitas(5);
    const b = bacaCube(tulisCube(l, 'uji'));
    expect(b.ukuran).toBe(5);
    expect(Array.from(b.data)).toEqual(Array.from(l.data).map((v) => +v.toFixed(5)));
  });

  it('ringkas_identitas_tetap_identitas', () => {
    const r = ringkasLut(identitas(33), 17);
    const id = identitas(17);
    r.data.forEach((v, i) => expect(v).toBeCloseTo(id.data[i], 5));
  });

  it('cube_besar_diringkas_dan_lolos_validasi', () => {
    const isi = tulisCube(identitas(33), 'Besar');
    expect(isi.length).toBeGreaterThan(UKURAN_MAKS);
    const def = defDariCube('C:/LUT/Film Hangat.cube', isi);
    expect(def.id).toBe('lut-film-hangat');
    expect(def.nama).toBe('Film Hangat');
    expect(def.kelompok).toBe('warna');
    expect(def.parameter.map((p) => p.id)).toEqual(['intensitas']);
    const h = validasiEfek(JSON.stringify(def));
    expect(h.ok).toBe(true);
    expect(bacaCube(def.lut!).ukuran).toBe(17);
  });

  it('cube_rusak_ditolak', () => {
    expect(() => defDariCube('x.cube', 'LUT_3D_SIZE 2\n0 0 0\n')).toThrow(/LUT rusak/);
  });

  it('keCube_dari_fungsi', () => {
    const l = keCube(3, (r, g, b) => [r, g, b]);
    expect(Array.from(l.data)).toEqual(Array.from(identitas(3).data));
  });
});
