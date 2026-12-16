import { describe, expect, test } from 'vitest';
import { detikSumber, keDetik, keFrame, timecode } from '../../src/inti/waktu';
import type { Klip } from '../../src/inti/model';

const klip = (ubah: Partial<Klip>): Klip => ({
  id: 'k', bahanId: 'b', baris: 'video1', mulai: 0, durasi: 100, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});

describe('waktu', () => {
  test('frame_dan_detik', () => {
    expect(keFrame(1.5, 30)).toBe(45);
    expect(keFrame(0.016, 30)).toBe(0);
    expect(keDetik(45, 30)).toBe(1.5);
  });

  test('timecode', () => {
    expect(timecode((3605 * 30) + 15, 30)).toBe('1:00:05');
    expect(timecode(75 * 30, 30)).toBe('01:15');
    expect(timecode(0, 24)).toBe('00:00');
  });

  test('detik_sumber', () => {
    expect(detikSumber(klip({ mulai: 30, masuk: 2, kecepatan: 0.5 }), 90, 30)).toBe(3);
    expect(detikSumber(klip({ mulai: 0, masuk: 1, kecepatan: 2 }), 30, 30)).toBe(3);
  });
});
