import { describe, expect, it } from 'vitest';
import { keWav, lamaKetik, sintesisKetik, waktuKetik } from '../../src/suara/bunyi-ketik';
import { keadaanAnimasi } from '../../src/render/animasi-teks';

describe('bunyi mesin ketik', () => {
  it('satu_ketukan_per_huruf_bukan_spasi', () => {
    expect(waktuKetik('ab  c', 10)).toHaveLength(3);
    expect(waktuKetik('a\n\nb', 10)).toHaveLength(2);
    expect(waktuKetik('   ', 10)).toEqual([]);
  });

  it('waktu_sama_dengan_animasi_ketik', () => {
    const isi = 'Halo dunia';
    const durasi = 5;
    const n = isi.length;
    for (const [i, t] of waktuKetik(isi, durasi).entries()) {
      // Sesaat sesudah ketukan, animasi sudah menampilkan huruf itu.
      const k = keadaanAnimasi('ketik', (t + 0.01) / durasi, durasi);
      const indeks = [...isi].map((c, j) => (c.trim() ? j : -1)).filter((j) => j >= 0)[i];
      expect(Math.round(k.huruf * n)).toBeGreaterThanOrEqual(indeks + 1);
    }
    expect(Math.max(...waktuKetik(isi, durasi))).toBeLessThan(lamaKetik(durasi));
  });

  it('sintesis_deterministik_berpuncak_0_8_dan_ada_bunyi_di_ketukan', () => {
    const w = [0.1, 0.5];
    const a = sintesisKetik(w, 1, 8000);
    expect(a).toEqual(sintesisKetik(w, 1, 8000));
    expect(Math.max(...a.map(Math.abs))).toBeCloseTo(0.8, 5);
    const energi = (dari: number, ke: number) => a.slice(dari, ke).reduce((n, v) => n + v * v, 0);
    expect(energi(800, 1000)).toBeGreaterThan(0.1);
    expect(energi(0, 700)).toBe(0);
  });

  it('wav_pcm16_mono_kepala_benar', () => {
    const w = keWav(new Float32Array([0, 1, -1]), 48000);
    const v = new DataView(w.buffer);
    expect(String.fromCharCode(...w.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...w.slice(8, 12))).toBe('WAVE');
    expect(v.getUint32(24, true)).toBe(48000);
    expect(v.getUint32(40, true)).toBe(6);
    expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([0, 32767, -32767]);
    expect(w.length).toBe(50);
  });
});
