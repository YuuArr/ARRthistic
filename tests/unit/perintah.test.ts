import { beforeEach, describe, expect, test } from 'vitest';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';
import {
  aturBaris, aturKlip, aturMagnet, aturPembuatId, bekukanFrame, geser, hapus, potongDi, Riwayat, tambahBahan,
  tambahEfek, tambahKlip, tambahTeks, tambahTransisi, trim, type DefEfekMinimal, type Perintah,
} from '../../src/inti/perintah';
import { detikSumber } from '../../src/inti/waktu';

const info = (durasi: number, fps = 30) => ({
  durasi, lebar: 1080, tinggi: 1920, fps, rotasi: 0 as const, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true,
});
const bahan = (id: string, jenis: Bahan['jenis'], durasi: number, fps = 30): Bahan => ({
  id, path: `${id}.x`, jenis, info: info(durasi, fps), pathKerja: null, pathProxy: null,
});
const V = bahan('v', 'video', 10);
const F = bahan('f', 'foto', 0);
const N = bahan('n', 'audio', 60);
const ZOOM: DefEfekMinimal = { id: 'zoom-pelan', versi: 1, parameter: [{ id: 'akhir', bawaan: 104 }] };
const DISSOLVE: DefEfekMinimal = { id: 'dissolve', versi: 1, parameter: [] };
const KUTIPAN: DefEfekMinimal = { id: 'kutipan', versi: 2, parameter: [{ id: 'ukuran', bawaan: 72 }] };

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});

const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);
const dasar = () => jalankan(buatProyek('uji', '9:16', 30), tambahBahan(V), tambahBahan(F), tambahBahan(N));
const klipDi = (p: Proyek, baris = 'video1') =>
  p.klip.filter((k) => k.baris === baris).sort((a, b) => a.mulai - b.mulai);
const ringkas = (k: Klip) => [k.mulai, k.durasi, Math.round(k.masuk * 1000) / 1000];

// Tiga klip video berurutan di video1: [0,100) [100,200) [200,300)
function tigaKlip() {
  let p = dasar();
  for (let i = 0; i < 3; i++) p = jalankan(p, tambahKlip('v', 'video1', i * 100), trim(`id${i + 1}`, 'akhir', i * 100 + 100));
  return p;
}

describe('riwayat', () => {
  test('undo_redo_bolak_balik', () => {
    const awal = dasar();
    const r = new Riwayat(awal);
    let dipanggil = 0;
    r.berubah = () => dipanggil++;
    r.lakukan(tambahKlip('v', 'video1', 0));
    r.lakukan(potongDi(120, 'semua'));
    r.lakukan(aturMagnet(false));
    const akhir = r.sekarang;
    expect(r.urungkan() && r.urungkan() && r.urungkan()).toBe(true);
    expect(r.sekarang).toEqual(awal);
    expect(r.urungkan()).toBe(false);
    expect(r.ulangi() && r.ulangi() && r.ulangi()).toBe(true);
    expect(r.sekarang).toEqual(akhir);
    r.urungkan();
    r.lakukan(aturBaris('musik', true));
    expect(r.bisaUlangi).toBe(false);
    expect(dipanggil).toBe(11);
  });

  test('perintah_gagal_tidak_mengubah', () => {
    const r = new Riwayat(dasar());
    const sebelum = r.sekarang;
    expect(() => r.lakukan(tambahTransisi(DISSOLVE, 'video1', 50))).toThrow();
    expect(r.sekarang).toBe(sebelum);
    expect(r.bisaUrungkan).toBe(false);
  });
});

describe('operasi timeline', () => {
  test('foto_dan_video_durasi_awal', () => {
    const p = jalankan(dasar(), tambahKlip('f', 'video1', 0), tambahKlip('v', 'video2', 10));
    expect(p.klip[0]).toMatchObject({ bahanId: 'f', mulai: 0, durasi: 90 });
    expect(p.klip[1]).toMatchObject({ bahanId: 'v', mulai: 10, durasi: 300, kecepatan: 1, volume: 1, paskan: 'isi' });
  });

  test('tambah_klip_di_posisi_terisi_ke_akhir', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), tambahKlip('f', 'video1', 50));
    expect(ringkas(klipDi(p)[1])).toEqual([300, 90, 0]);
  });

  test('potong_membagi_klip', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), potongDi(120, ['video1']));
    expect(klipDi(p).map(ringkas)).toEqual([[0, 120, 0], [120, 180, 4]]);
  });

  test('potong_hanya_baris_dipilih', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), tambahKlip('n', 'narasi', 0), potongDi(60, ['narasi']));
    expect(klipDi(p).length).toBe(1);
    expect(klipDi(p, 'narasi').length).toBe(2);
  });

  test('hapus_magnet_rapat', () => {
    const p = tigaKlip();
    expect(klipDi(jalankan(p, hapus(['id2']))).map(ringkas)).toEqual([[0, 100, 0], [100, 100, 0]]);
    expect(klipDi(jalankan(p, aturMagnet(false), hapus(['id2']))).map((k) => k.mulai)).toEqual([0, 200]);
  });

  test('hapus_klip_ikut_hapus_transisi_potongannya', () => {
    const p = jalankan(tigaKlip(), tambahTransisi(DISSOLVE, 'video1', 105), hapus(['id2']));
    expect(p.transisi).toEqual([]);
  });

  test('geser_tidak_tumpuk', () => {
    let p = jalankan(dasar(), tambahKlip('f', 'video2', 0), tambahKlip('f', 'video2', 200));
    p = jalankan(p, geser('id2', 50));
    expect(klipDi(p, 'video2').map((k) => k.mulai)).toEqual([0, 90]);
    p = jalankan(p, geser('id2', 500, 'overlay'));
    expect(p.klip.find((k) => k.id === 'id2')).toMatchObject({ baris: 'overlay', mulai: 500 });
  });

  test('geser_lompat_ke_ruang_kosong_terdekat', () => {
    // celah 10 frame di antara dua foto, foto ketiga 90 frame tidak muat
    const p0 = jalankan(dasar(), tambahKlip('f', 'video2', 0), tambahKlip('f', 'video2', 100), tambahKlip('f', 'video2', 400));
    const p = jalankan(p0, geser('id3', 92));
    expect(p.klip.find((k) => k.id === 'id3')!.mulai).toBe(190);
  });

  test('trim_dijepit_bahan', () => {
    let p = jalankan(dasar(), tambahKlip('v', 'video1', 0), trim('id1', 'akhir', 400));
    expect(p.klip[0].durasi).toBe(300);
    p = jalankan(p, trim('id1', 'awal', 60));
    expect(ringkas(p.klip[0])).toEqual([60, 240, 2]);
    p = jalankan(p, trim('id1', 'awal', 0));
    expect(ringkas(p.klip[0])).toEqual([0, 300, 0]);
  });

  test('trim_foto_bebas', () => {
    const p = jalankan(dasar(), tambahKlip('f', 'video1', 0), trim('id1', 'akhir', 600));
    expect(p.klip[0].durasi).toBe(600);
  });

  test('kecepatan_ubah_durasi', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), aturKlip('id1', { kecepatan: 0.5 }));
    expect(p.klip[0].durasi).toBe(600);
    expect(jalankan(p, aturKlip('id1', { kecepatan: 2 })).klip[0].durasi).toBe(150);
  });

  test('kecepatan_magnet_dorong_klip_berikut', () => {
    const p = jalankan(tigaKlip(), aturKlip('id1', { kecepatan: 0.5 }));
    expect(klipDi(p).map((k) => k.mulai)).toEqual([0, 200, 300]);
  });

  test('waktu_sumber_fps_beda', () => {
    const p = jalankan(buatProyek('u', '9:16', 30), tambahBahan(bahan('h', 'video', 20, 59.94)), tambahKlip('h', 'video1', 30),
      trim('id1', 'awal', 75));
    const k = p.klip[0];
    expect(k.masuk).toBe(1.5);
    expect(detikSumber(k, k.mulai + 45, 30)).toBe(3);
  });

  test('transisi_butuh_potongan', () => {
    const tanpa = jalankan(dasar(), tambahKlip('v', 'video1', 0));
    expect(() => tambahTransisi(DISSOLVE, 'video1', 130).jalankan(tanpa)).toThrow('Video 1 baru ada 1 klip');
    const p = jalankan(tanpa, potongDi(120, 'semua'), tambahTransisi(DISSOLVE, 'video1', 130));
    expect(p.transisi[0]).toMatchObject({ efekId: 'dissolve', baris: 'video1', potonganDi: 120, durasi: 15 });
  });

  test('transisi_ke_potongan_terdekat_walau_playhead_jauh', () => {
    const tiga = tigaKlip();
    expect(jalankan(tiga, tambahTransisi(DISSOLVE, 'video1', 290)).transisi[0].potonganDi).toBe(200);
    expect(jalankan(tiga, tambahTransisi(DISSOLVE, 'video1', 0)).transisi[0].potonganDi).toBe(100);
  });

  test('transisi_pesan_jelas_bila_tidak_ada_sambungan', () => {
    expect(() => tambahTransisi(DISSOLVE, 'video1', 0).jalankan(dasar())).toThrow('Video 1 belum ada klip');
    const satu = jalankan(dasar(), tambahKlip('v', 'video1', 0));
    expect(() => tambahTransisi(DISSOLVE, 'video1', 0).jalankan(satu)).toThrow('baru ada 1 klip');
    const celah = jalankan(satu, tambahKlip('v', 'video1', 400));
    expect(() => tambahTransisi(DISSOLVE, 'video1', 0).jalankan(celah)).toThrow('masih ada celah');
  });

  test('transisi_durasi_dijepit_klip_pendek', () => {
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), potongDi(10, 'semua'), tambahTransisi(DISSOLVE, 'video1', 10));
    expect(p.transisi[0].durasi).toBe(10);
  });

  test('bekukan_frame_sisip', () => {
    const foto = bahan('beku', 'foto', 0);
    const p = jalankan(dasar(), tambahKlip('v', 'video1', 0), bekukanFrame('id1', 100, foto));
    expect(klipDi(p).map((k) => [k.bahanId, ...ringkas(k)])).toEqual([
      ['v', 0, 100, 0], ['beku', 100, 90, 0], ['v', 190, 200, 3.333],
    ]);
    expect(p.bahan.some((b) => b.id === 'beku')).toBe(true);
  });

  test('efek_dan_teks_boleh_bertumpuk', () => {
    const p = jalankan(dasar(), tambahEfek(ZOOM, 0, 90), tambahEfek(ZOOM, 30, 90), tambahTeks(KUTIPAN, 0, 60, 'Halo', ''),
      tambahTeks(KUTIPAN, 10, 60, 'Dua', ''));
    expect(p.efek.map((e) => e.mulai)).toEqual([0, 30]);
    expect(p.efek[0]).toMatchObject({ efekId: 'zoom-pelan', versiEfek: 1, durasi: 90, nilai: { akhir: 104 }, aktif: true });
    expect(p.teks[1]).toMatchObject({ efekId: 'kutipan', isi: 'Dua', nilai: { ukuran: 72 }, aktif: true });
  });

  test('hapus_efek_tanpa_geser_klip', () => {
    const p = jalankan(tigaKlip(), tambahEfek(ZOOM, 0, 90), hapus(['id4']));
    expect(p.efek).toEqual([]);
    expect(klipDi(p).map((k) => k.mulai)).toEqual([0, 100, 200]);
  });
});
