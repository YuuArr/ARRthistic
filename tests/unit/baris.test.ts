// Baris tambahan seperti track Premiere: Video 3…8, Suara 1…6, Efek 2…7.
import { beforeEach, describe, expect, test } from 'vitest';
import { BATAS_BARIS_TAMBAHAN, jenisBaris, labelBaris, susunLajur, urutanBaris } from '../../src/inti/baris';
import { buatProyek, URUTAN_BARIS, validasiProyek, type Bahan, type Baris, type Proyek } from '../../src/inti/model';
import {
  aturPembuatId, geser, hapusBaris, pindahBaris, potongDi, tambahBahan, tambahBaris, tambahEfek, tambahKlip, tambahTransisi,
  type Perintah,
} from '../../src/inti/perintah';
import { bolehDiBaris, barisTransisi } from '../../src/ui/aturan';

const V: Bahan = {
  id: 'v', path: 'v.mp4', jenis: 'video', pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
};
const LARUT = { id: 'larut', versi: 1, parameter: [] };
const ZOOM = { id: 'zoom', versi: 1, parameter: [] };

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});
const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);
const baru = () => jalankan(buatProyek('uji', '9:16', 30), tambahBahan(V));

describe('baris tambahan', () => {
  test('proyek_baru_tujuh_baris', () => {
    expect(urutanBaris(buatProyek('a', '9:16', 30))).toEqual(URUTAN_BARIS);
  });

  test('jenis_dan_label', () => {
    expect((['teks', 'efek', 'efek3', 'overlay', 'video1', 'video5', 'musik', 'narasi', 'suara2'] as Baris[]).map(jenisBaris))
      .toEqual(['teks', 'efek', 'efek', 'video', 'video', 'video', 'suara', 'suara', 'suara']);
    expect((['video3', 'suara1', 'efek2', 'video1', 'overlay'] as Baris[]).map(labelBaris)).toEqual(['Video 3', 'Suara 1', 'Efek 2', 'Video 1', 'Overlay']);
  });

  test('tambah_baris_video_di_atas_video_tertinggi', () => {
    const p = jalankan(baru(), tambahBaris('video'), tambahBaris('video'));
    expect(urutanBaris(p)).toEqual(['teks', 'efek', 'overlay', 'video4', 'video3', 'video2', 'video1', 'musik', 'narasi']);
  });

  test('tambah_baris_suara_di_bawah', () => {
    const p = jalankan(baru(), tambahBaris('suara'), tambahBaris('suara'));
    expect(urutanBaris(p).slice(-4)).toEqual(['musik', 'narasi', 'suara1', 'suara2']);
  });

  test('tambah_baris_efek_di_bawah_overlay', () => {
    const p = jalankan(baru(), tambahBaris('video'), tambahBaris('efek'));
    expect(urutanBaris(p)).toEqual(['teks', 'efek', 'overlay', 'efek2', 'video3', 'video2', 'video1', 'musik', 'narasi']);
  });

  test('batas_enam_per_jenis', () => {
    let p = baru();
    for (let i = 0; i < BATAS_BARIS_TAMBAHAN; i++) p = tambahBaris('video').jalankan(p);
    expect(urutanBaris(p)).toContain('video8');
    expect(() => tambahBaris('video').jalankan(p)).toThrow('paling banyak 6');
  });

  test('nama_dipakai_ulang_setelah_dihapus', () => {
    const p = jalankan(baru(), tambahBaris('video'), tambahBaris('video'), hapusBaris('video3'), tambahBaris('video'));
    expect(urutanBaris(p).filter((b) => jenisBaris(b) === 'video')).toEqual(['overlay', 'video3', 'video4', 'video2', 'video1']);
  });

  test('pindah_baris_efek_naik_turun_dalam_batas', () => {
    let p = jalankan(baru(), tambahBaris('video'), tambahBaris('efek'));
    p = pindahBaris('efek2', 1).jalankan(p);
    expect(urutanBaris(p).slice(2, 7)).toEqual(['overlay', 'video3', 'efek2', 'video2', 'video1']);
    p = jalankan(p, pindahBaris('efek2', 1));
    expect(urutanBaris(p).slice(2, 7)).toEqual(['overlay', 'video3', 'video2', 'efek2', 'video1']);
    // Tidak boleh di bawah Video 1.
    expect(urutanBaris(pindahBaris('efek2', 1).jalankan(p))).toEqual(urutanBaris(p));
    p = jalankan(p, pindahBaris('efek2', -1), pindahBaris('efek2', -1), pindahBaris('efek2', -1));
    expect(urutanBaris(p).slice(1, 4)).toEqual(['efek', 'efek2', 'overlay']);
    // Tidak boleh di atas baris Efek utama.
    expect(urutanBaris(pindahBaris('efek2', -1).jalankan(p))).toEqual(urutanBaris(p));
  });

  test('hanya_baris_efek_tambahan_yang_bisa_dipindah', () => {
    const p = jalankan(baru(), tambahBaris('video'));
    expect(() => pindahBaris('video3', -1).jalankan(p)).toThrow();
    expect(() => pindahBaris('efek', 1).jalankan(p)).toThrow();
  });

  test('hapus_baris_ikut_hapus_isinya', () => {
    let p = jalankan(baru(), tambahBaris('video'), tambahBaris('efek'), tambahKlip('v', 'video3', 0), potongDi(100, ['video3']));
    p = jalankan(p, tambahTransisi(LARUT, 'video3', 100), tambahEfek(ZOOM, 0, 30));
    p = geser('id4', 0, 'efek2').jalankan(p);
    expect(p.efek[0].baris).toBe('efek2');
    p = { ...p, barisMati: ['video3'] };
    const q = jalankan(p, hapusBaris('video3'), hapusBaris('efek2'));
    expect(urutanBaris(q)).toEqual(URUTAN_BARIS);
    expect([q.klip, q.transisi, q.efek, q.barisMati]).toEqual([[], [], [], []]);
    expect(() => hapusBaris('video1').jalankan(p)).toThrow();
  });

  test('potong_semua_kena_baris_tambahan', () => {
    const p = jalankan(baru(), tambahBaris('video'), tambahKlip('v', 'video3', 0), potongDi(30, 'semua'));
    expect(p.klip.filter((k) => k.baris === 'video3')).toHaveLength(2);
  });

  test('aturan_baris_tambahan', () => {
    expect(bolehDiBaris('video', 'video3')).toBe(true);
    expect(bolehDiBaris('foto', 'video8')).toBe(true);
    expect(bolehDiBaris('audio', 'suara1')).toBe(true);
    expect(bolehDiBaris('audio', 'video3')).toBe(false);
    expect(bolehDiBaris('video', 'suara1')).toBe(false);
    expect(bolehDiBaris('video', 'efek2')).toBe(false);
    const p = jalankan(baru(), tambahBaris('video'), tambahKlip('v', 'video3', 0));
    expect(barisTransisi(p, { jenis: 'klip', ids: ['id1'] })).toBe('video3');
  });

  test('geser_balok_efek_hanya_ke_baris_efek', () => {
    const p = jalankan(baru(), tambahBaris('efek'), tambahEfek(ZOOM, 0, 30));
    expect(geser('id1', 5, 'efek2').jalankan(p).efek[0]).toMatchObject({ mulai: 5, baris: 'efek2' });
    expect(geser('id1', 5, 'video1').jalankan(p).efek[0].baris).toBeUndefined();
  });

  test('validasi_proyek_dengan_baris_tambahan', () => {
    const simpan = (p: Proyek) => JSON.parse(JSON.stringify(p));
    const p = jalankan(baru(), tambahBaris('video'), tambahBaris('suara'), tambahBaris('efek'), tambahKlip('v', 'video3', 0), tambahEfek(ZOOM, 0, 30));
    const q = geser('id2', 0, 'efek2').jalankan(p);
    expect(validasiProyek(simpan(q)).ok).toBe(true);
    // Klip di baris yang tidak terdaftar ditolak.
    const salah = simpan(q);
    salah.klip[0].baris = 'video9';
    expect(validasiProyek(salah)).toMatchObject({ ok: false });
    // Daftar baris tanpa baris tetap ditolak.
    const kurang = simpan(q);
    kurang.baris = kurang.baris.filter((b: string) => b !== 'video1');
    expect(validasiProyek(kurang)).toMatchObject({ ok: false });
    // Balok efek di baris video ditolak.
    const efekSalah = simpan(q);
    efekSalah.efek[0].baris = 'video3';
    expect(validasiProyek(efekSalah)).toMatchObject({ ok: false });
  });

  test('proyek_lama_tanpa_daftar_baris_tetap_sah', () => {
    const p = JSON.parse(JSON.stringify(baru()));
    delete p.baris;
    expect(validasiProyek(p).ok).toBe(true);
  });
});

describe('susunLajur', () => {
  test('balok_bertumpuk_ke_lajur_berbeda', () => {
    expect(susunLajur([{ mulai: 0, durasi: 10 }, { mulai: 5, durasi: 10 }, { mulai: 12, durasi: 3 }, { mulai: 6, durasi: 2 }])).toEqual([0, 1, 0, 2]);
    expect(susunLajur([{ mulai: 0, durasi: 10 }, { mulai: 10, durasi: 5 }])).toEqual([0, 0]);
    expect(susunLajur([])).toEqual([]);
  });
});
