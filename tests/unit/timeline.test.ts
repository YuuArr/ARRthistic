import { describe, expect, test } from 'vitest';
import { buatProyek, type Bahan, type Proyek } from '../../src/inti/model';
import { aturPembuatId, potongDi, tambahBahan, tambahEfek, tambahKlip, tambahTeks, type Perintah } from '../../src/inti/perintah';
import { akhirProyek, itemDi, potonganTerdekat, rentangKlip, tetangga } from '../../src/inti/timeline';

const V: Bahan = { id: 'v', path: 'v.mp4', jenis: 'video', pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: null, adaAudio: false } };
const def = { id: 'e', versi: 1, parameter: [] };

function proyek(): Proyek {
  let n = 0;
  aturPembuatId(() => `id${++n}`);
  const cs: Perintah[] = [tambahBahan(V), tambahKlip('v', 'video1', 0), potongDi(120, 'semua'), tambahKlip('v', 'video2', 400),
    tambahEfek(def, 50, 100), tambahTeks(def, 600, 90, 'x', '')];
  return cs.reduce((p, c) => c.jalankan(p), buatProyek('u', '9:16', 30));
}

describe('kueri timeline', () => {
  test('item_di_frame', () => {
    const p = proyek();
    expect(itemDi(p, 60).map((i) => i.baris).sort()).toEqual(['efek', 'video1']);
    expect(itemDi(p, 300)).toEqual([]);
    expect(itemDi(p, 120).map((i) => i.id)).toContain('id2');
  });

  test('akhir_proyek', () => {
    expect(akhirProyek(proyek())).toBe(700);
    expect(akhirProyek(buatProyek('k', '9:16', 30))).toBe(0);
  });

  test('potongan_terdekat', () => {
    const p = proyek();
    expect(potonganTerdekat(p, 'video1', 140, 30)).toBe(120);
    expect(potonganTerdekat(p, 'video1', 200, 30)).toBeNull();
    expect(potonganTerdekat(p, 'video2', 400, 30)).toBeNull();
  });

  test('rentang_dan_tetangga', () => {
    const p = proyek();
    expect(rentangKlip(p, ['id1', 'id2'])).toEqual({ mulai: 0, durasi: 300 });
    expect(rentangKlip(p, [])).toBeNull();
    expect(tetangga(p, 'id1').kanan?.id).toBe('id2');
    expect(tetangga(p, 'id1').kiri).toBeUndefined();
  });
});
