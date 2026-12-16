import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BackendPalsu } from '../../src/backend-palsu';
import { AntreanImpor } from '../../src/media/impor';
import type { Kemampuan } from '../../src/cek/cek';
import type { Bahan } from '../../src/inti/model';

const fixture = (n: string) => readFileSync(new URL(`../fixtures/probe/${n}`, import.meta.url), 'utf8');
const k: Kemampuan = {
  webgl2: true, h264Decode: true, h264EncodeHw: true, h264Encode: true, hevcDecode: false,
  fpsEncode1080: 36, fpsPratinjau540: 60, ffmpegQsv: true, ffmpegMf: true, versiWebView: '159',
};

function siapkan(probe: (path: string) => string) {
  const b = new BackendPalsu();
  const log: string[] = [];
  let aktif = 0;
  let maksAktif = 0;
  b.sidecar = async (nama, args) => {
    const path = args[args.length - 1];
    if (nama === 'ffprobe') {
      log.push(`probe ${path}`);
      return { kode: 0, stdout: probe(path), stderr: '' };
    }
    return { kode: 0, stdout: '', stderr: '' };
  };
  b.ffmpeg = async (_id, args) => {
    aktif++;
    maksAktif = Math.max(maksAktif, aktif);
    await new Promise((r) => setTimeout(r, 5));
    const keluar = args[args.length - 1];
    log.push(`ffmpeg ${keluar}`);
    b.berkas.set(keluar, new Uint8Array(1));
    aktif--;
  };
  return { b, log, maks: () => maksAktif };
}

let n = 0;
const buatId = () => `b${++n}`;

describe('AntreanImpor', () => {
  it('antrean_impor_proxy_berurutan', async () => {
    n = 0;
    const { b, log, maks } = siapkan(() => fixture('hp.json'));
    const antrean = new AntreanImpor(b, k, buatId);
    const siap: Bahan[] = [];
    antrean.onBahanSiap = (x) => siap.push(x);
    const hasil = await antrean.impor(['C:/a.mp4', 'C:/b.mp4', 'C:/c.mp4']);
    expect(hasil.map((x) => x.id)).toEqual(['b1', 'b2', 'b3']);
    expect(hasil.every((x) => x.pathProxy === null && x.jenis === 'video')).toBe(true);
    expect(log.filter((l) => l.startsWith('probe'))).toHaveLength(3);
    await antrean.selesai();
    expect(maks()).toBe(1);
    expect(siap.map((x) => x.pathProxy)).toEqual([
      'palsu:/cache/proxy/b1-proxy.mp4', 'palsu:/cache/proxy/b2-proxy.mp4', 'palsu:/cache/proxy/b3-proxy.mp4',
    ]);
  });

  it('HEVC dinormalisasi dulu lalu dibaca ulang, baru proxy', async () => {
    n = 0;
    const hevc = JSON.parse(fixture('hp.json'));
    hevc.streams[0].codec_name = 'hevc';
    const { b, log } = siapkan((p) => (p.endsWith('-kerja.mp4') ? fixture('hp.json') : JSON.stringify(hevc)));
    const antrean = new AntreanImpor(b, k, buatId);
    const siap: Bahan[] = [];
    antrean.onBahanSiap = (x) => siap.push(x);
    await antrean.impor(['C:/hp.mov']);
    await antrean.selesai();
    expect(log).toEqual([
      'probe C:/hp.mov',
      'ffmpeg palsu:/cache/proxy/b1-kerja.mp4',
      'probe palsu:/cache/proxy/b1-kerja.mp4',
      'ffmpeg palsu:/cache/proxy/b1-proxy.mp4',
    ]);
    expect(siap.at(-1)).toMatchObject({ pathKerja: 'palsu:/cache/proxy/b1-kerja.mp4', info: { codecVideo: 'h264' } });
  });

  it('foto dan audio tidak dibuatkan proxy', async () => {
    n = 0;
    const { b, log } = siapkan((p) => (p.endsWith('.png') ? fixture('foto.json') : fixture('wav.json')));
    const antrean = new AntreanImpor(b, k, buatId);
    const hasil = await antrean.impor(['C:/f.png', 'C:/s.wav']);
    await antrean.selesai();
    expect(hasil.map((x) => x.jenis)).toEqual(['foto', 'audio']);
    expect(log.filter((l) => l.startsWith('ffmpeg'))).toHaveLength(0);
  });

  it('berkas rusak tidak menggagalkan yang lain', async () => {
    n = 0;
    const { b } = siapkan((p) => (p.includes('rusak') ? '{"streams":[],"format":{}}' : fixture('wav.json')));
    const antrean = new AntreanImpor(b, k, buatId);
    const gagal: string[] = [];
    antrean.onGagal = (path, pesan) => gagal.push(`${path}: ${pesan}`);
    const hasil = await antrean.impor(['C:/rusak.txt', 'C:/s.wav']);
    expect(hasil).toHaveLength(1);
    expect(gagal[0]).toContain('C:/rusak.txt');
  });

  it('proxy gagal: bahan tetap dipakai dengan berkas asli', async () => {
    n = 0;
    const { b } = siapkan(() => fixture('hp.json'));
    b.ffmpeg = async () => {
      throw new Error('ffmpeg gagal');
    };
    const antrean = new AntreanImpor(b, k, buatId);
    const gagal: string[] = [];
    antrean.onGagal = (path, pesan) => gagal.push(`${path}: ${pesan}`);
    const [x] = await antrean.impor(['C:/a.mp4']);
    await antrean.selesai();
    expect(x.pathProxy).toBeNull();
    expect(gagal).toHaveLength(1);
  });
});

describe('AntreanImpor ruang disk', () => {
  it('ruang disk kurang: proxy tidak dijalankan, pesan jelas', async () => {
    n = 0;
    const { b, log } = siapkan(() => fixture('hp.json'));
    b.ruang = 10;
    const antrean = new AntreanImpor(b, k, buatId);
    const gagal: string[] = [];
    antrean.onGagal = (_p, pesan) => gagal.push(pesan);
    await antrean.impor(['C:/a.mp4']);
    await antrean.selesai();
    expect(log.filter((l) => l.startsWith('ffmpeg'))).toHaveLength(0);
    expect(gagal[0]).toContain('Ruang disk tidak cukup');
  });
});
