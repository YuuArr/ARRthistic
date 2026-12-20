import { describe, expect, it } from 'vitest';
import { nilaiDasar, nilaiTokoh, pilihTerbaik } from '../../src/thumbnail/frame-terbaik';
import { argsKandidat, fpsKandidat } from '../../src/media/ffmpeg-args';

function gambar(l: number, t: number, warna: (x: number, y: number) => number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(l * t * 4);
  for (let y = 0; y < t; y++) for (let x = 0; x < l; x++) {
    const v = warna(x, y);
    px.set([v, v, v, 255], (y * l + x) * 4);
  }
  return px;
}

describe('frame terbaik', () => {
  it('frame hitam dan putih silau diberi skor 0', () => {
    expect(nilaiDasar(gambar(32, 18, () => 0), 32, 18).skor).toBe(0);
    expect(nilaiDasar(gambar(32, 18, () => 255), 32, 18).skor).toBe(0);
  });

  it('papan catur lebih tajam dari gradasi', () => {
    const catur = nilaiDasar(gambar(32, 32, (x, y) => (((x >> 2) + (y >> 2)) % 2 ? 230 : 30)), 32, 32);
    const gradasi = nilaiDasar(gambar(32, 32, (x) => 30 + x * 6), 32, 32);
    expect(catur.tajam).toBeGreaterThan(gradasi.tajam);
    expect(catur.skor).toBeGreaterThan(gradasi.skor);
  });

  it('pilihTerbaik tidak memberi dua frame berjarak < 3 detik', () => {
    const k = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => ({ detik: d, skor: d === 5 ? 10 : d === 6 ? 9 : 1 + d / 100 }));
    const hasil = pilihTerbaik(k, 6, 3);
    expect(hasil[0].detik).toBe(5);
    for (const a of hasil) for (const c of hasil) if (a !== c) expect(Math.abs(a.detik - c.detik)).toBeGreaterThanOrEqual(3);
    expect(hasil.length).toBeLessThanOrEqual(4);
    expect(pilihTerbaik([{ detik: 0, skor: 0 }], 6, 3)).toEqual([]);
  });

  it('nilaiTokoh: kosong 0, lingkaran tengah 30 % menang dari topeng penuh dan tokoh di tepi', () => {
    const sisi = 100;
    const isi = (f: (x: number, y: number) => boolean) => {
      const t = new Float32Array(sisi * sisi);
      for (let y = 0; y < sisi; y++) for (let x = 0; x < sisi; x++) t[y * sisi + x] = f(x, y) ? 1 : 0;
      return t;
    };
    const r = Math.sqrt((0.3 * sisi * sisi) / Math.PI);
    const tengah = nilaiTokoh(isi((x, y) => (x - 50) ** 2 + (y - 50) ** 2 < r * r), sisi);
    expect(nilaiTokoh(new Float32Array(sisi * sisi), sisi)).toBe(0);
    expect(tengah).toBe(1);
    expect(nilaiTokoh(isi(() => true), sisi)).toBeLessThan(tengah);
    expect(nilaiTokoh(isi((x) => x > 92), sisi)).toBeLessThan(tengah);
  });

  it('argumen kandidat: 1 fps sampai 10 menit, lebih jarang untuk video panjang', () => {
    expect(argsKandidat('a.mp4', 'f-%04d.jpg', 120)).toEqual([
      '-y', '-i', 'a.mp4', '-an', '-sn', '-vf', 'fps=1,scale=320:-2', '-q:v', '4', 'f-%04d.jpg',
    ]);
    expect(fpsKandidat(1200)).toBe(0.5);
    expect(fpsKandidat(7200)).toBe(0.125);
    expect(7200 * fpsKandidat(7200)).toBeLessThanOrEqual(900);
  });
});
