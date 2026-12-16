import { describe, expect, it } from 'vitest';
import { ANIMASI_TEKS, keadaanAnimasi } from '../../src/render/animasi-teks';

describe('animasi teks', () => {
  it('semua animasi bernama ada', () => {
    expect(Object.keys(ANIMASI_TEKS).sort()).toEqual(['geser-naik', 'kedip', 'ketik', 'muncul', 'pantul', 'perbesar']);
  });

  it('muncul: mulai transparan, penuh di tengah, hilang di akhir', () => {
    expect(keadaanAnimasi('muncul', 0, 4).alfa).toBe(0);
    expect(keadaanAnimasi('muncul', 0.5, 4)).toEqual({ alfa: 1, skala: 1, geserY: 0, huruf: 1 });
    expect(keadaanAnimasi('muncul', 1, 4).alfa).toBe(0);
  });

  it('ketik: huruf bertambah lalu lengkap', () => {
    const awal = keadaanAnimasi('ketik', 0, 4).huruf;
    const tengah = keadaanAnimasi('ketik', 0.2, 4).huruf;
    expect(awal).toBe(0);
    expect(tengah).toBeGreaterThan(0);
    expect(tengah).toBeLessThan(1);
    expect(keadaanAnimasi('ketik', 0.6, 4).huruf).toBe(1);
  });

  it('pantul, geser-naik, perbesar, kedip menghasilkan nilai wajar', () => {
    expect(keadaanAnimasi('pantul', 0, 3).skala).toBeLessThan(1);
    expect(keadaanAnimasi('pantul', 0.5, 3).skala).toBeCloseTo(1, 5);
    expect(keadaanAnimasi('geser-naik', 0, 3).geserY).toBeGreaterThan(0);
    expect(keadaanAnimasi('geser-naik', 0.5, 3).geserY).toBe(0);
    expect(keadaanAnimasi('perbesar', 0.9, 3).skala).toBeGreaterThan(1);
    const kedip = [0.02, 0.05, 0.08, 0.11].map((p) => keadaanAnimasi('kedip', p, 5).alfa);
    expect(new Set(kedip).size).toBeGreaterThan(1);
    expect(keadaanAnimasi('kedip', 0.5, 5).alfa).toBe(1);
  });

  it('nama tidak dikenal = diam, nilai dijepit', () => {
    expect(keadaanAnimasi('tidak-ada', 0.5, 3)).toEqual({ alfa: 1, skala: 1, geserY: 0, huruf: 1 });
    for (const nama of Object.keys(ANIMASI_TEKS)) {
      for (const p of [-1, 0, 0.3, 1, 2]) {
        const k = keadaanAnimasi(nama, p, 2);
        expect(k.alfa).toBeGreaterThanOrEqual(0);
        expect(k.alfa).toBeLessThanOrEqual(1);
        expect(k.huruf).toBeGreaterThanOrEqual(0);
        expect(k.huruf).toBeLessThanOrEqual(1);
      }
    }
  });
});
