import { describe, expect, test } from 'vitest';
import { infoDariUkuran, jenisDariNama } from '../../src/media/info-hp';

describe('info media di HP', () => {
  test('jenis dari ekstensi', () => {
    expect(jenisDariNama('/a/VID_1.MP4')).toBe('video');
    expect(jenisDariNama('/a/b.heic')).toBe('foto');
    expect(jenisDariNama('/a/c.m4a')).toBe('audio');
    expect(jenisDariNama('/a/d.txt')).toBeNull();
  });
  test('info perkiraan', () => {
    expect(infoDariUkuran('video', { durasi: 12.5, lebar: 1080, tinggi: 1920 })).toMatchObject({ durasi: 12.5, lebar: 1080, tinggi: 1920, fps: 30, adaAudio: true });
    expect(infoDariUkuran('foto', { durasi: NaN, lebar: 4000, tinggi: 3000 })).toMatchObject({ durasi: 0, adaAudio: false, codecAudio: null });
    expect(infoDariUkuran('audio', { durasi: Infinity, lebar: 0, tinggi: 0 }).durasi).toBe(0);
  });
});
