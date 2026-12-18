import { describe, expect, it } from 'vitest';
import { bungkus, potongHuruf, tataTeks } from '../../src/render/teks';
import type { DefTeks } from '../../src/efek/format';

// Ukuran palsu: tiap huruf selebar setengah ukuran font.
const ukur = (t: string, ukuran: number, spasiEm: number) => t.length * ukuran * (0.5 + spasiEm);
const gaya = (tata: DefTeks['tata'], latar: string | null = '#000000'): DefTeks => ({
  tata, animasi: 'muncul', font: 'Cormorant Garamond', berat: 600, ukuran: 80, warna: '#ffffff', latar,
});

describe('tata teks', () => {
  it('bungkus per kata dan \\n', () => {
    expect(bungkus('satu dua tiga', 9, (t) => t.length)).toEqual(['satu dua', 'tiga']);
    expect(bungkus('a\nb', 100, (t) => t.length)).toEqual(['a', 'b']);
    expect(bungkus('superpanjangsekali', 3, (t) => t.length)).toEqual(['superpanjangsekali']);
  });

  it('tengah: di tengah, ukuran diskala sisi pendek', () => {
    const t = tataTeks({ isi: 'Halo', isiKecil: '', lebar: 540, tinggi: 960, gaya: gaya('tengah'), ukur });
    expect(t.baris).toHaveLength(1);
    expect(t.baris[0]).toMatchObject({ teks: 'Halo', ukuran: 40, rata: 'center', x: 270, y: 480 });
    expect(t.latar).toBe('#000000');
  });

  it('bab: teks kecil kapital di atas judul', () => {
    const t = tataTeks({ isi: 'Pulang', isiKecil: 'bab satu', lebar: 1080, tinggi: 1920, gaya: gaya('bab'), ukur });
    expect(t.baris.map((b) => b.teks)).toEqual(['BAB SATU', 'Pulang']);
    expect(t.baris[0].y).toBeLessThan(t.baris[1].y);
    expect(t.baris[0].spasi).toBeGreaterThan(0);
  });

  it('bawah-kiri dan lower-third rata kiri di bawah, tanpa latar penuh', () => {
    const a = tataTeks({ isi: 'Rina', isiKecil: '', lebar: 1080, tinggi: 1920, gaya: gaya('bawah-kiri', null), ukur });
    expect(a.baris[0]).toMatchObject({ rata: 'left', x: 1080 * 0.06 });
    expect(a.baris[0].y).toBeGreaterThan(1920 * 0.8);
    expect(a.latar).toBeNull();
    const l = tataTeks({ isi: 'Rina', isiKecil: 'pemilik warung', lebar: 1080, tinggi: 1920, gaya: gaya('lower-third', null), ukur });
    expect(l.baris.map((b) => b.teks)).toEqual(['Rina', 'pemilik warung']);
    expect(l.kotak).not.toBeNull();
    expect(l.latar).toBeNull();
  });

  it('judul lebih besar dari tengah; teks panjang dibungkus dalam 80% lebar', () => {
    const tengah = tataTeks({ isi: 'A', isiKecil: '', lebar: 1080, tinggi: 1920, gaya: gaya('tengah'), ukur });
    const judul = tataTeks({ isi: 'A', isiKecil: '', lebar: 1080, tinggi: 1920, gaya: gaya('judul'), ukur });
    expect(judul.baris[0].ukuran).toBeGreaterThan(tengah.baris[0].ukuran);
    const panjang = tataTeks({ isi: 'kata '.repeat(40), isiKecil: '', lebar: 1080, tinggi: 1920, gaya: gaya('tengah'), ukur });
    expect(panjang.baris.length).toBeGreaterThan(1);
    for (const b of panjang.baris) expect(ukur(b.teks, b.ukuran, 0)).toBeLessThanOrEqual(1080 * 0.8);
  });

  it('potongHuruf untuk animasi ketik', () => {
    const t = tataTeks({ isi: 'ab cd', isiKecil: 'xy', lebar: 1080, tinggi: 1920, gaya: gaya('bab'), ukur });
    expect(potongHuruf(t, 0).baris.map((b) => b.teks)).toEqual(['', '']);
    expect(potongHuruf(t, 0.5).baris.map((b) => b.teks).join('|')).toBe('XY|ab');
    expect(potongHuruf(t, 1).baris.map((b) => b.teks)).toEqual(['XY', 'ab cd']);
    // Teks penuh disimpan supaya huruf digambar di posisi akhirnya (baris tidak bergeser saat mengetik).
    expect(potongHuruf(t, 0.5).baris.map((b) => b.penuh)).toEqual(['XY', 'ab cd']);
  });
});

describe('font pilihan per teks', () => {
  it('font, tebal, miring dari balok menimpa gaya; kosong = ikut gaya', async () => {
    const { gayaBalok } = await import('../../src/render/teks');
    const g = gaya('tengah');
    expect(gayaBalok(g, {})).toEqual(g);
    expect(gayaBalok(g, { font: 'Poppins', tebal: false, miring: true })).toMatchObject({ font: 'Poppins', berat: 400, miring: true });
    expect(gayaBalok(g, { tebal: true }).berat).toBe(700);
  });

  it('miring masuk ke font CSS semua baris, termasuk teks kecil', () => {
    const t = tataTeks({ isi: 'Pulang', isiKecil: 'bab', lebar: 1080, tinggi: 1920, gaya: { ...gaya('bab'), miring: true }, ukur });
    expect(t.baris.every((b) => b.font.startsWith('italic '))).toBe(true);
    expect(t.baris[1].font).toBe('italic 600 80px "Cormorant Garamond"');
    const tegak = tataTeks({ isi: 'Pulang', isiKecil: '', lebar: 1080, tinggi: 1920, gaya: gaya('tengah'), ukur });
    expect(tegak.baris[0].font).toBe('600 80px "Cormorant Garamond"');
  });
});
