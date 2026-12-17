import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bacaProbe, perluNormalisasi } from '../../src/media/probe';
import type { Kemampuan } from '../../src/cek/cek';

const fixture = (n: string) => readFileSync(new URL(`../fixtures/probe/${n}`, import.meta.url), 'utf8');
const kemampuan = (hevcDecode: boolean): Kemampuan => ({
  webgl2: true, h264Decode: true, h264EncodeHw: true, h264Encode: true, hevcDecode,
  fpsEncode1080: 36, fpsPratinjau540: 60, ffmpegQsv: true, ffmpegMf: true, versiWebView: '159',
});

describe('bacaProbe', () => {
  it('probe_video_hp', () => {
    const { jenis, info } = bacaProbe(fixture('hp.json'), 'C:/Video/VID.mp4');
    expect(jenis).toBe('video');
    expect(info).toEqual({
      durasi: 1, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 90,
      codecVideo: 'h264', codecAudio: 'aac', adaAudio: true,
    });
  });

  it('probe_video_hdr_dikenali_dan_dinormalisasi', () => {
    for (const trc of ['smpte2084', 'arib-std-b67']) {
      const j = JSON.parse(fixture('hp.json'));
      j.streams[0].color_transfer = trc;
      const { info } = bacaProbe(JSON.stringify(j), 'C:/Video/VID.mp4');
      expect(info.hdr).toBe(true);
      expect(perluNormalisasi(info, 'C:/Video/VID.mp4', kemampuan(true))).toBe(true);
    }
    const j = JSON.parse(fixture('hp.json'));
    j.streams[0].color_transfer = 'bt709';
    expect(bacaProbe(JSON.stringify(j), 'a.mp4').info.hdr).toBeUndefined();
  });

  it('probe_rotasi dari tags.rotate', () => {
    const j = JSON.parse(fixture('hp.json'));
    delete j.streams[0].side_data_list;
    j.streams[0].tags = { ...j.streams[0].tags, rotate: '90' };
    const { info } = bacaProbe(JSON.stringify(j), 'a.mp4');
    expect(info.rotasi).toBe(90);
    expect([info.lebar, info.tinggi]).toEqual([1080, 1920]);
  });

  it('probe_rotasi 180 tidak menukar ukuran', () => {
    const j = JSON.parse(fixture('hp.json'));
    j.streams[0].side_data_list[0].rotation = 180;
    const { info } = bacaProbe(JSON.stringify(j), 'a.mp4');
    expect(info.rotasi).toBe(180);
    expect([info.lebar, info.tinggi]).toEqual([1920, 1080]);
  });

  it('probe_foto', () => {
    const { jenis, info } = bacaProbe(fixture('foto.json'), 'C:/Foto/merah.PNG');
    expect(jenis).toBe('foto');
    expect(info).toMatchObject({ lebar: 64, tinggi: 48, durasi: 0, adaAudio: false, rotasi: 0 });
  });

  it('probe_audio_wav', () => {
    const { jenis, info } = bacaProbe(fixture('wav.json'), 'C:/Suara/narasi.wav');
    expect(jenis).toBe('audio');
    expect(info).toMatchObject({ durasi: 2, adaAudio: true, codecVideo: null, lebar: 0, tinggi: 0 });
  });

  it('mp3 dengan sampul album tetap audio', () => {
    const j = JSON.parse(fixture('wav.json'));
    j.streams.push({ codec_type: 'video', codec_name: 'mjpeg', width: 500, height: 500, disposition: { attached_pic: 1 } });
    expect(bacaProbe(JSON.stringify(j), 'lagu.mp3').jenis).toBe('audio');
  });

  it('berkas tanpa video/audio ditolak dengan pesan jelas', () => {
    expect(() => bacaProbe('{"streams":[],"format":{}}', 'x.txt')).toThrow('tidak bisa dipakai');
    expect(() => bacaProbe('bukan json', 'x.mp4')).toThrow('tidak bisa dipakai');
  });
});

describe('perluNormalisasi', () => {
  const info = bacaProbe(fixture('hp.json'), 'a.mp4').info;
  it('normalisasi_hevc_tergantung_kemampuan', () => {
    const hevc = { ...info, codecVideo: 'hevc' };
    expect(perluNormalisasi(hevc, 'a.mp4', kemampuan(false))).toBe(true);
    expect(perluNormalisasi(hevc, 'a.MOV', kemampuan(true))).toBe(false);
    expect(perluNormalisasi(info, 'a.mp4', kemampuan(false))).toBe(false);
  });
  it('normalisasi_mkv', () => {
    expect(perluNormalisasi(info, 'a.mkv', kemampuan(true))).toBe(true);
    expect(perluNormalisasi({ ...info, codecVideo: 'prores' }, 'a.mov', kemampuan(true))).toBe(true);
  });
  it('foto dan audio tidak pernah dinormalisasi', () => {
    const foto = bacaProbe(fixture('foto.json'), 'a.webp').info;
    expect(perluNormalisasi(foto, 'a.webp', kemampuan(false))).toBe(false);
    const wav = bacaProbe(fixture('wav.json'), 'a.wav').info;
    expect(perluNormalisasi(wav, 'a.wav', kemampuan(false))).toBe(false);
  });
});
