import { describe, expect, test } from 'vitest';
import { pilihJalurEkspor, pilihEncoderFfmpeg, ringkasKemampuan, type Kemampuan } from '../../src/cek/cek';

const dasar: Kemampuan = {
  webgl2: true, h264Decode: true, h264EncodeHw: false, h264Encode: true, hevcDecode: false,
  fpsEncode1080: 40, fpsPratinjau540: 30, ffmpegQsv: false, ffmpegMf: true, versiWebView: '130.0',
};

describe('cek kemampuan', () => {
  test('jalur_webcodecs_bila_encode_ada', () => {
    expect(pilihJalurEkspor({ ...dasar, h264Decode: true, h264Encode: true })).toBe('webcodecs');
  });

  test('jalur_pipa_bila_encode_tidak_ada', () => {
    expect(pilihJalurEkspor({ ...dasar, h264Encode: false })).toBe('pipa-ffmpeg');
    expect(pilihJalurEkspor({ ...dasar, h264Decode: false })).toBe('pipa-ffmpeg');
  });

  test('encoder_qsv_dulu', () => {
    expect(pilihEncoderFfmpeg({ ...dasar, ffmpegQsv: true, ffmpegMf: true })).toBe('h264_qsv');
    expect(pilihEncoderFfmpeg({ ...dasar, ffmpegQsv: false, ffmpegMf: true })).toBe('h264_mf');
    expect(pilihEncoderFfmpeg({ ...dasar, ffmpegQsv: false, ffmpegMf: false })).toBeNull();
  });

  test('ringkasan_berbahasa_indonesia', () => {
    const r = ringkasKemampuan({ ...dasar, h264EncodeHw: true, fpsPratinjau540: 31.2 });
    expect(r).toContain('Encode H.264 (hardware): ya');
    expect(r).toContain('fps pratinjau 540p: 31');
  });
});
