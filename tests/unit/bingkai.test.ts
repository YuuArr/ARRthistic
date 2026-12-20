import { beforeEach, describe, expect, test } from 'vitest';
import { buatProyek, validasiProyek, type Bahan, type Proyek } from '../../src/inti/model';
import { kotakKlip, rapikanBingkai, zoomDiTitik } from '../../src/inti/bingkai';
import { aturKlip, aturPembuatId, gantiBahan, salinEfekKlip, tambahBahan, tambahKlip, tempelEfekKlip, type Perintah } from '../../src/inti/perintah';
import { faktorSupersampel } from '../../src/ekspor/ekspor';
import { Pustaka } from '../../src/efek/pustaka';

const info = (lebar: number, tinggi: number, rotasi: 0 | 90 = 0) => ({
  durasi: 10, lebar, tinggi, fps: 30, rotasi, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true,
});
const bahan = (id: string, lebar: number, tinggi: number, jenis: Bahan['jenis'] = 'video', rotasi: 0 | 90 = 0): Bahan => ({
  id, path: `C:/v/${id}.mp4`, jenis, info: info(lebar, tinggi, rotasi), pathKerja: null, pathProxy: null,
});
const LEBAR = bahan('lebar', 1920, 1080);
const TEGAK = bahan('tegak', 1080, 1920);
const SUARA = bahan('suara', 0, 0, 'audio');

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});
const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);

describe('rapikanBingkai', () => {
  test('100 % di tengah = kosong', () => {
    expect(rapikanBingkai({ skala: 1, x: 0, y: 0 })).toBeUndefined();
    expect(rapikanBingkai(undefined)).toBeUndefined();
  });
  test('dijepit ke batas', () => {
    expect(rapikanBingkai({ skala: 9, x: -5, y: 3 })).toEqual({ skala: 4, x: -2, y: 2 });
    expect(rapikanBingkai({ skala: 0.01, x: 0, y: 0 })).toEqual({ skala: 0.1, x: 0, y: 0 });
    expect(rapikanBingkai({ skala: NaN, x: 0.25, y: NaN })).toEqual({ skala: 1, x: 0.25, y: 0 });
  });
});

describe('kotakKlip', () => {
  test('16:9 di layar 16:9 memenuhi layar', () => {
    expect(kotakKlip(LEBAR, { paskan: 'isi' }, 1920, 1080)).toEqual({ x: 0, y: 0, l: 1, t: 1 });
  });
  test('video tegak: isi melewati atas-bawah, muat ada sisi kiri-kanan', () => {
    const isi = kotakKlip(TEGAK, { paskan: 'isi' }, 1920, 1080);
    expect(isi.l).toBeCloseTo(1);
    expect(isi.t).toBeCloseTo((1920 / 1080) * (1920 / 1080));
    const muat = kotakKlip(TEGAK, { paskan: 'muat-blur' }, 1920, 1080);
    expect(muat.t).toBeCloseTo(1);
    expect(muat.l).toBeCloseTo((1080 / 1920) / (1920 / 1080));
    expect(muat.x).toBeCloseTo((1 - muat.l) / 2);
  });
  test('rotasi 90 menukar sisi', () => {
    const r = bahan('r', 1920, 1080, 'video', 90);
    expect(kotakKlip(r, { paskan: 'muat-hitam' }, 1920, 1080).t).toBeCloseTo(1);
  });
  test('skala dan geser', () => {
    const b = kotakKlip(LEBAR, { paskan: 'isi', bingkai: { skala: 2, x: 0.1, y: -0.2 } }, 1920, 1080);
    expect(b.l).toBeCloseTo(2);
    expect(b.x).toBeCloseTo(0.6 - 1);
    expect(b.y).toBeCloseTo(0.3 - 1);
  });
});

describe('zoomDiTitik', () => {
  test('titik di bawah kursor tetap di tempat', () => {
    const awal = { skala: 1.5, x: 0.1, y: -0.05 };
    const baru = zoomDiTitik(awal, 3, 0.8, 0.3);
    // Titik gambar yang tadinya di (0.8, 0.3) masih di (0.8, 0.3).
    const posisi = (b: typeof awal, u: number, v: number) => [0.5 + b.x + u * b.skala, 0.5 + b.y + v * b.skala];
    const u = (0.8 - 0.5 - awal.x) / awal.skala;
    const v = (0.3 - 0.5 - awal.y) / awal.skala;
    const [px, py] = posisi(baru, u, v);
    expect(px).toBeCloseTo(0.8);
    expect(py).toBeCloseTo(0.3);
    expect(baru.skala).toBe(3);
  });
  test('skala dijepit 10–400 %', () => {
    expect(zoomDiTitik(undefined, 50, 0.5, 0.5).skala).toBe(4);
    expect(zoomDiTitik(undefined, 0, 0.5, 0.5).skala).toBe(0.1);
  });
});

describe('perintah', () => {
  const awal = () => jalankan(buatProyek('uji', '16:9', 30), tambahBahan(LEBAR), tambahBahan(TEGAK), tambahBahan(SUARA),
    tambahKlip('lebar', 'video1', 0), tambahKlip('tegak', 'video1', 300), tambahKlip('suara', 'musik', 0));

  test('aturKlip menyimpan, merapikan, dan menghapus bingkai', () => {
    let p = jalankan(awal(), aturKlip('id1', { bingkai: { skala: 2, x: 0.3, y: 0 } }));
    expect(p.klip.find((k) => k.id === 'id1')?.bingkai).toEqual({ skala: 2, x: 0.3, y: 0 });
    expect(validasiProyek(JSON.parse(JSON.stringify(p)))).toEqual(expect.objectContaining({ ok: true }));
    p = jalankan(p, aturKlip('id1', { bingkai: { skala: 1, x: 0, y: 0 } }));
    expect('bingkai' in p.klip.find((k) => k.id === 'id1')!).toBe(false);
  });

  test('cekProyek menolak bingkai di luar batas', () => {
    const p = awal();
    const rusak = { ...p, klip: p.klip.map((k) => (k.id === 'id1' ? { ...k, bingkai: { skala: 10, x: 0, y: 0 } } : k)) };
    const h = validasiProyek(JSON.parse(JSON.stringify(rusak)));
    expect(h.ok).toBe(false);
    expect(!h.ok && h.pesan).toMatch(/bingkai/);
  });

  test('ganti bahan mempertahankan bingkai', () => {
    const p = jalankan(awal(), aturKlip('id1', { bingkai: { skala: 1.2, x: 0, y: 0.1 } }), gantiBahan('id1', 'tegak'));
    expect(p.klip.find((k) => k.id === 'id1')?.bingkai).toEqual({ skala: 1.2, x: 0, y: 0.1 });
  });

  test('salin efek ikut membawa bingkai; klip suara tidak', () => {
    const p = jalankan(awal(), aturKlip('id1', { bingkai: { skala: 1.4, x: -0.1, y: 0 } }));
    const s = salinEfekKlip(p, 'id1');
    const q = jalankan(p, tempelEfekKlip(s, ['id2', 'id3']));
    expect(q.klip.find((k) => k.id === 'id2')?.bingkai).toEqual({ skala: 1.4, x: -0.1, y: 0 });
    expect(q.klip.find((k) => k.id === 'id3')?.bingkai).toBeUndefined();
    // Sumber tanpa bingkai mengembalikan tujuan ke 100 %.
    const r = jalankan(q, tempelEfekKlip(salinEfekKlip(q, 'id3'), ['id2']));
    expect(r.klip.find((k) => k.id === 'id2')?.bingkai).toBeUndefined();
  });

  test('ekspor 2× saat ada klip diperbesar/diperkecil', () => {
    const pustaka = new Pustaka();
    const p = awal();
    expect(faktorSupersampel(p, pustaka, 1920, 1080)).toBe(1);
    const q = jalankan(p, aturKlip('id1', { bingkai: { skala: 0.5, x: 0, y: 0 } }));
    expect(faktorSupersampel(q, pustaka, 1920, 1080)).toBe(2);
    const r = jalankan(p, aturKlip('id1', { bingkai: { skala: 1, x: 0.2, y: 0 } }));
    expect(faktorSupersampel(r, pustaka, 1920, 1080)).toBe(1);
  });
});
