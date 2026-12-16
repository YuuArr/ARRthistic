// Crop bebas per klip dan ganti bahan (replace) dengan posisi tetap.
import { beforeEach, describe, expect, test } from 'vitest';
import { buatProyek, validasiProyek, type Bahan, type Proyek } from '../../src/inti/model';
import { aturKlip, aturPembuatId, gantiBahan, tambahBahan, tambahKlip, trim, type Perintah } from '../../src/inti/perintah';

const bahan = (id: string, jenis: Bahan['jenis'], durasi: number): Bahan => ({
  id, path: `${id}.x`, jenis, pathKerja: null, pathProxy: null,
  info: { durasi, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
});
const V = bahan('v', 'video', 10);
const V2 = bahan('v2', 'video', 20);
const PENDEK = bahan('pendek', 'video', 2);
const F = bahan('f', 'foto', 0);
const A = bahan('a', 'audio', 60);
const A2 = bahan('a2', 'audio', 5);

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});
const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);
const dasar = () => jalankan(buatProyek('uji', '9:16', 30), ...[V, V2, PENDEK, F, A, A2].map(tambahBahan));
const CROP = { kiri: 0.1, kanan: 0.2, atas: 0, bawah: 0.3 };

describe('crop', () => {
  test('crop_disimpan_dan_sah', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), aturKlip('id1', { crop: CROP }));
    expect(p.klip[0].crop).toEqual(CROP);
    expect(validasiProyek(JSON.parse(JSON.stringify(p))).ok).toBe(true);
  });

  test('crop_terlalu_besar_ditolak', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0));
    const dengan = (crop: unknown) => JSON.parse(JSON.stringify({ ...p, klip: [{ ...p.klip[0], crop }] }));
    expect(validasiProyek(dengan({ kiri: 0.5, kanan: 0, atas: 0, bawah: 0 }))).toMatchObject({ ok: false, pesan: expect.stringMatching(/crop/) });
    expect(validasiProyek(dengan({ kiri: 0.45, kanan: 0.45, atas: 0.45, bawah: 0.45 })).ok).toBe(true);
    expect(validasiProyek(dengan({ kiri: -0.1, kanan: 0, atas: 0, bawah: 0 }))).toMatchObject({ ok: false, pesan: expect.stringMatching(/crop/) });
    expect(validasiProyek(dengan({ kiri: 0.1 }))).toMatchObject({ ok: false });
  });

  test('aturKlip_menjepit_crop_ke_batas', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), aturKlip('id1', { crop: { kiri: 0.8, kanan: 0.3, atas: -1, bawah: 0 } }));
    const c = p.klip[0].crop!;
    expect(c.kiri).toBeCloseTo(0.45);
    expect(c.kanan).toBeCloseTo(0.3);
    expect(c.atas).toBe(0);
    expect(validasiProyek(JSON.parse(JSON.stringify(p))).ok).toBe(true);
  });

  test('crop_nol_dihapus_dari_klip', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), aturKlip('id1', { crop: CROP }), aturKlip('id1', { crop: { kiri: 0, kanan: 0, atas: 0, bawah: 0 } }));
    expect('crop' in p.klip[0]).toBe(false);
  });
});

describe('ganti bahan', () => {
  test('posisi_panjang_dan_pengaturan_tetap', () => {
    let p = jalankan(dasar(), tambahKlip('v', 'video1', 0), trim('id1', 'akhir', 120));
    p = jalankan(p, aturKlip('id1', { volume: 0.5, opasitas: 0.8, fadeMasuk: 10, crop: CROP }));
    p = { ...p, klip: [{ ...p.klip[0], masuk: 3 }] };
    const q = gantiBahan('id1', 'v2').jalankan(p);
    const k = q.klip[0];
    expect([k.id, k.bahanId, k.mulai, k.durasi, k.masuk]).toEqual(['id1', 'v2', 0, 120, 0]);
    expect([k.volume, k.opasitas, k.fadeMasuk]).toEqual([0.5, 0.8, 10]);
    expect(k.crop).toBeUndefined(); // gambar baru, crop lama belum tentu cocok
  });

  test('bahan_lebih_pendek_klip_ikut_memendek', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0));
    expect(gantiBahan('id1', 'pendek').jalankan(p).klip[0].durasi).toBe(60);
    const cepat = jalankan(p, aturKlip('id1', { kecepatan: 2 }));
    expect(gantiBahan('id1', 'pendek').jalankan(cepat).klip[0].durasi).toBe(30);
  });

  test('foto_menggantikan_video_panjang_tetap', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0));
    expect(gantiBahan('id1', 'f').jalankan(p).klip[0].durasi).toBe(300);
  });

  test('audio_hanya_diganti_audio', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), tambahKlip('a', 'musik', 0));
    expect(() => gantiBahan('id1', 'a').jalankan(p)).toThrow('Klip video hanya bisa diganti video atau foto.');
    expect(() => gantiBahan('id2', 'v2').jalankan(p)).toThrow('Klip suara hanya bisa diganti file suara.');
    expect(gantiBahan('id2', 'a2').jalankan(p).klip[1].durasi).toBe(150);
  });
});
