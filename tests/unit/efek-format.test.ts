import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { validasiEfek } from '../../src/efek/format';

const ZOOM = readFileSync(new URL('../fixtures/efek/zoom-uji.efek', import.meta.url), 'utf8');
const ubah = (fn: (o: Record<string, unknown>) => void) => {
  const o = JSON.parse(ZOOM);
  fn(o);
  return JSON.stringify(o);
};
const pesan = (s: string) => {
  const r = validasiEfek(s);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.pesan;
};

describe('format .efek', () => {
  test('efek_valid_lolos', () => {
    const r = validasiEfek(ZOOM);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.efek).toMatchObject({ id: 'zoom-uji', kelompok: 'gerak', jenis: 'efek' });
  });

  test('tolak_bidang_tak_dikenal', () => {
    expect(pesan(ubah((o) => { o.skrip = 'alert(1)'; }))).toContain('tidak dikenal');
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[0].onchange = 'x'; }))).toContain('tidak dikenal');
  });

  test('tolak_besar', () => {
    expect(pesan(ubah((o) => { o.shader = `${o.shader}\n//${'x'.repeat(300_000)}`; }))).toContain('terlalu besar');
  });

  test('tolak_bukan_json', () => {
    expect(pesan('{ bukan json')).toContain('JSON');
  });

  test('tolak_bawaan_di_luar_rentang', () => {
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[0].bawaan = 300; }))).toContain('skala');
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[1].bawaan = 'atas'; }))).toContain('arah');
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[2].bawaan = [2, 0]; }))).toContain('titik');
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[3].bawaan = 'merah'; }))).toContain('warna');
  });

  test('tolak_shader_dan_resep_sekaligus', () => {
    expect(pesan(ubah((o) => { o.resep = [{ efekId: 'a', nilai: {} }]; }))).toContain('salah satu');
  });

  test('tolak_isi_tidak_sesuai_jenis', () => {
    expect(pesan(ubah((o) => { o.jenis = 'teks'; }))).toContain('teks');
    expect(pesan(ubah((o) => { o.shader = 'precision highp float;'; }))).toContain('void main');
    expect(pesan(ubah((o) => { o.id = 'Zoom Uji!'; }))).toContain('id');
  });

  test('tolak_parameter_ganda_dan_terlalu_banyak', () => {
    expect(pesan(ubah((o) => { (o.parameter as Record<string, unknown>[])[1].id = 'skala'; }))).toContain('ganda');
    expect(pesan(ubah((o) => {
      o.parameter = Array.from({ length: 13 }, (_, i) => ({ id: `p${i}`, label: 'x', tipe: 'teks', bawaan: '' }));
    }))).toContain('12');
  });

  test('efek_teks_dan_resep_valid', () => {
    const teks = ubah((o) => {
      o.jenis = 'teks'; o.kelompok = 'teks'; o.shader = null;
      o.teks = { tata: 'tengah', animasi: 'muncul', font: 'Cormorant Garamond', berat: 600, ukuran: 72, warna: '#F3E3C3', latar: null };
    });
    expect(validasiEfek(teks).ok).toBe(true);
    const resep = ubah((o) => { o.shader = null; o.resep = [{ efekId: 'blur-h', nilai: { kuat: 5 } }]; });
    expect(validasiEfek(resep).ok).toBe(true);
  });
});
