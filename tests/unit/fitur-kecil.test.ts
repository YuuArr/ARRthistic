// Fitur kecil: musik turun saat narasi, samakan volume, salin/tempel/duplikat, hapus+rapat, penanda.
import { beforeEach, describe, expect, test } from 'vitest';
import { buatProyek, validasiProyek, type Bahan, type Proyek } from '../../src/inti/model';
import {
  aturDuck, aturPembuatId, aturPenanda, duplikat, hapusRapat, salinItem, tambahBahan, tambahEfek, tambahKlip, tempel, trim,
  type Perintah,
} from '../../src/inti/perintah';
import { ekspresiDuck, faktorDuck, rentangNarasi } from '../../src/inti/suara';
import { argsAudio } from '../../src/media/ffmpeg-args';

const bahan = (id: string, jenis: Bahan['jenis'], durasi: number): Bahan => ({
  id, path: `${id}.x`, jenis, pathKerja: null, pathProxy: null,
  info: { durasi, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
});
const V = bahan('v', 'video', 10);
const N = bahan('n', 'audio', 2);
const M = bahan('m', 'audio', 60);
const ZOOM = { id: 'zoom', versi: 1, parameter: [] };

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});
const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);
const dasar = () => jalankan(buatProyek('uji', '9:16', 30), tambahBahan(V), tambahBahan(N), tambahBahan(M));
const sah = (p: Proyek) => expect(validasiProyek(JSON.parse(JSON.stringify(p))).ok).toBe(true);

describe('musik turun saat narasi', () => {
  // Narasi 2 detik di frame 60–120 dan 135–195 (jeda 0,5 detik digabung), musik 0–1800.
  const dengan = () => jalankan(dasar(), tambahKlip('m', 'musik', 0), tambahKlip('n', 'narasi', 60), tambahKlip('n', 'narasi', 135));

  test('rentang_narasi_digabung_bila_jeda_pendek', () => {
    expect(rentangNarasi(dengan())).toEqual([{ mulai: 60, akhir: 195 }]);
    const bisu = dengan();
    expect(rentangNarasi({ ...bisu, klip: bisu.klip.map((k) => (k.mulai === 135 ? { ...k, bisu: true } : k)) })).toEqual([{ mulai: 60, akhir: 120 }]);
    expect(rentangNarasi({ ...bisu, barisMati: ['narasi'] })).toEqual([]);
  });

  test('faktor_turun_halus_lalu_naik_lagi', () => {
    const mati = dengan();
    expect(faktorDuck(mati, 100)).toBe(1); // belum dinyalakan
    const p = aturDuck(0.25).jalankan(mati);
    sah(p);
    expect(faktorDuck(p, 0)).toBe(1);
    expect(faktorDuck(p, 51)).toBe(1); // turun mulai 0,3 detik sebelum narasi
    expect(faktorDuck(p, 54)).toBeCloseTo(0.75); // sepertiga jalan
    expect(faktorDuck(p, 60)).toBeCloseTo(0.25);
    expect(faktorDuck(p, 150)).toBeCloseTo(0.25);
    expect(faktorDuck(p, 201)).toBeCloseTo(0.75);
    expect(faktorDuck(p, 204)).toBe(1);
    expect(faktorDuck(p, 300)).toBe(1);
    expect(aturDuck(undefined).jalankan(p).duck).toBeUndefined();
  });

  test('ekspresi_ffmpeg_dan_hanya_baris_musik', () => {
    const p = aturDuck(0.25).jalankan(dengan());
    expect(ekspresiDuck(dengan())).toBeNull();
    expect(ekspresiDuck(p)).toBe('1-0.75*clip(min((t-1.7)/0.3,(6.8-t)/0.3),0,1)');
    const args = argsAudio(p, (b) => b.path, 'k.m4a');
    const graf = args[args.indexOf('-filter_complex') + 1];
    const rantai = graf.split(';');
    expect(rantai.filter((r) => r.includes("volume='1-0.75*"))).toHaveLength(1);
    expect(rantai.find((r) => r.includes("volume='1-0.75*"))).toMatch(/^\[0:a\]/); // klip musik = masukan pertama
  });
});

describe('samakan volume', () => {
  test('loudnorm_hanya_bila_diminta', () => {
    const p = jalankan(dasar(), tambahKlip('n', 'narasi', 0));
    const graf = (o?: { samakanVolume: boolean }) => { const a = argsAudio(p, (b) => b.path, 'k.m4a', o); return a[a.indexOf('-filter_complex') + 1]; };
    expect(graf()).not.toContain('loudnorm');
    expect(graf({ samakanVolume: true })).toContain('loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000');
  });
});

describe('salin, tempel, duplikat', () => {
  // Video 1: [0,90) [90,180) [180,270)
  const tiga = () => {
    let p = dasar();
    for (let i = 0; i < 3; i++) p = jalankan(p, tambahKlip('v', 'video1', i * 90), trim(`id${i + 1}`, 'akhir', i * 90 + 90));
    return p;
  };

  test('tempel_di_ujung_klip_menyisip_dan_mendorong', () => {
    const p = tiga();
    const s = salinItem(p, ['id1']);
    const q = tempel(s, 90).jalankan(p);
    const v1 = q.klip.filter((k) => k.baris === 'video1').sort((a, b) => a.mulai - b.mulai).map((k) => [k.id, k.mulai]);
    expect(v1).toEqual([['id1', 0], ['id4', 90], ['id2', 180], ['id3', 270]]);
    sah(q);
  });

  test('tempel_di_tengah_klip_ditolak', () => {
    const p = tiga();
    expect(() => tempel(salinItem(p, ['id1']), 45).jalankan(p)).toThrow('Playhead ada di tengah klip');
  });

  test('tempel_di_tempat_kosong_tanpa_mendorong', () => {
    const p = tiga();
    const q = tempel(salinItem(p, ['id2']), 400).jalankan(p);
    expect(q.klip.find((k) => k.id === 'id4')).toMatchObject({ mulai: 400, durasi: 90, bahanId: 'v' });
    expect(q.klip.find((k) => k.id === 'id3')?.mulai).toBe(180);
  });

  test('duplikat_klip_dan_efek_tepat_sesudahnya', () => {
    let p = tiga();
    p = duplikat(['id1', 'id2']).jalankan(p);
    const v1 = p.klip.filter((k) => k.baris === 'video1').sort((a, b) => a.mulai - b.mulai).map((k) => k.mulai);
    expect(v1).toEqual([0, 90, 180, 270, 360]);
    p = jalankan(p, tambahEfek(ZOOM, 10, 30));
    const efekId = p.efek[0].id;
    p = duplikat([efekId]).jalankan(p);
    expect(p.efek.map((e) => [e.mulai, e.durasi])).toEqual([[10, 30], [40, 30]]);
    expect(p.efek[1].id).not.toBe(efekId);
  });
});

describe('hapus sambil merapatkan', () => {
  test('klip_sesudahnya_bergeser_menutup_celah', () => {
    let p = dasar();
    for (let i = 0; i < 3; i++) p = jalankan(p, tambahKlip('v', 'video2', i * 100), trim(`id${i + 1}`, 'akhir', i * 100 + 90));
    p = jalankan(p, tambahKlip('n', 'narasi', 200));
    const q = hapusRapat(['id2']).jalankan(p);
    expect(q.klip.filter((k) => k.baris === 'video2').map((k) => [k.id, k.mulai])).toEqual([['id1', 0], ['id3', 110]]);
    expect(q.klip.find((k) => k.baris === 'narasi')?.mulai).toBe(200); // baris lain tidak ikut
  });
});

describe('penanda', () => {
  test('N_menambah_atau_menghapus_penanda', () => {
    let p = jalankan(dasar(), aturPenanda(90), aturPenanda(30), aturPenanda(90.4 as number));
    expect(p.penanda).toEqual([30]);
    sah(p);
    p = aturPenanda(30).jalankan(p);
    expect(p.penanda).toBeUndefined();
    expect(validasiProyek({ ...JSON.parse(JSON.stringify(dasar())), penanda: [-1] }).ok).toBe(false);
  });
});
