import { describe, expect, it } from 'vitest';
import { thumbnailBaru } from '../../src/thumbnail/model';
import { bungkusBaris, TEMPLAT, tataTulisan, ukuranPas } from '../../src/thumbnail/templat';

// Pengukur palsu: tiap huruf selebar 0,5 × ukuran font.
const ukur = (teks: string, font: string) => teks.length * 0.5 * Number(/(\d+(?:\.\d+)?)px/.exec(font)![1]);

describe('tata letak thumbnail', () => {
  it('ukuranPas mengecilkan teks yang kepanjangan, tidak di bawah minimum', () => {
    expect(ukuranPas(2000, 128, 1100, 48)).toBeCloseTo(70.4);
    expect(ukuranPas(500, 128, 1100, 48)).toBe(128);
    expect(ukuranPas(9000, 128, 1100, 48)).toBe(48);
  });

  it('enam templat dengan urutan tetap', () => {
    expect(TEMPLAT.map((t) => t.id)).toEqual(['esai', 'sinema', 'terang', 'dibalik', 'satu-kata', 'kutipan']);
    expect(TEMPLAT.find((t) => t.id === 'dibalik')).toMatchObject({ fotoKiri: true, rata: 'kanan' });
  });

  it('judul panjang tidak keluar dari tepi 52 px', () => {
    const t = thumbnailBaru('a', 1);
    t.teks.baris1 = 'SANGAT PANJANG SEKALI JUDUL INI SAMPAI TIDAK MUAT DI SATU BARIS';
    for (const id of ['esai', 'sinema', 'satu-kata'] as const) {
      t.templat = id;
      const { baris, kotak } = tataTulisan(t, ukur);
      const b1 = baris.find((b) => b.peran === 'baris1')!;
      expect(b1.x + ukur(b1.teks, b1.font)).toBeLessThanOrEqual(1280 - 52 + 0.5);
      expect(kotak.x).toBeGreaterThanOrEqual(52 - 8); // satu-kata sengaja digeser 6 px (sisi huruf raksasa)
    }
  });

  it('rata kanan menempelkan blok di tepi kanan; geser dan skala ikut', () => {
    const t = thumbnailBaru('a', 1);
    t.templat = 'sinema';
    t.tulisan.rata = 'kanan';
    const a = tataTulisan(t, ukur).kotak;
    expect(a.x + a.l).toBeCloseTo(1228, 0);
    t.tulisan.x = -100;
    t.tulisan.y = 40;
    const b = tataTulisan(t, ukur).kotak;
    expect(b.x + b.l).toBeCloseTo(1128, 0);
    expect(b.y).toBeCloseTo(a.y + 40, 0);
    t.tulisan.skala = 0.8;
    expect(tataTulisan(t, ukur).kotak.t).toBeLessThan(b.t);
  });

  it('kutipan dibungkus paling banyak 3 baris', () => {
    expect(bungkusBaris('satu dua tiga empat lima', 100, (s) => s.length * 10)).toEqual(['satu dua', 'tiga empat', 'lima']);
    const t = thumbnailBaru('a', 1);
    t.templat = 'kutipan';
    t.teks.baris1 = 'Kalimat yang sangat panjang sekali dan terus berlanjut tanpa henti sampai jauh ke ujung dunia ini';
    const isi = tataTulisan(t, ukur).baris.filter((b) => b.peran === 'baris1');
    expect(isi.length).toBeLessThanOrEqual(3);
    expect(isi.length).toBeGreaterThan(1);
  });

  it('baris kosong tidak digambar', () => {
    const t = thumbnailBaru('a', 1);
    t.teks.sub = '';
    expect(tataTulisan(t, ukur).baris.some((b) => b.peran === 'sub')).toBe(false);
  });
});
