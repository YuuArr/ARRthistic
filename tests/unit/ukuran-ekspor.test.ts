import { describe, expect, it } from 'vitest';
import { buatProyek } from '../../src/inti/model';
import { ukuranKeluaran } from '../../src/ekspor/ukuran';

describe('ukuran ekspor', () => {
  it('ukuran_tegak_dan_mendatar', () => {
    const tegak = buatProyek('a', '9:16', 30);
    const datar = buatProyek('b', '16:9', 30);
    expect(ukuranKeluaran(tegak, '720p')).toMatchObject({ lebar: 720, tinggi: 1280 });
    expect(ukuranKeluaran(tegak, '1080p')).toMatchObject({ lebar: 1080, tinggi: 1920, skala: 1 });
    expect(ukuranKeluaran(tegak, '4k')).toMatchObject({ lebar: 2160, tinggi: 3840, skala: 2 });
    expect(ukuranKeluaran(datar, '720p')).toMatchObject({ lebar: 1280, tinggi: 720 });
    expect(ukuranKeluaran(datar, '4k')).toMatchObject({ lebar: 3840, tinggi: 2160 });
  });

  it('bitrate_mengikuti_jumlah_piksel', () => {
    const p = buatProyek('a', '16:9', 30);
    expect(ukuranKeluaran(p, '1080p').bitrate).toBe(12_000_000);
    expect(ukuranKeluaran(p, '720p').bitrate).toBeLessThan(12_000_000);
    expect(ukuranKeluaran(p, '720p').bitrate).toBeGreaterThanOrEqual(5_000_000);
    expect(ukuranKeluaran(p, '4k').bitrate).toBe(40_000_000);
  });

  it('kualitas_tinggi_menaikkan_bitrate', () => {
    const p = buatProyek('a', '16:9', 30);
    expect(ukuranKeluaran(p, '1080p', 'tinggi').bitrate).toBe(20_000_000);
    expect(ukuranKeluaran(p, '4k', 'tinggi').bitrate).toBe(80_000_000);
    expect(ukuranKeluaran(p, '720p', 'tinggi').bitrate).toBeGreaterThan(ukuranKeluaran(p, '720p', 'standar').bitrate);
    expect(ukuranKeluaran(p, '1080p', 'standar').bitrate).toBe(12_000_000);
  });

  it('ukuran_selalu_genap', () => {
    const p = { ...buatProyek('a', '9:16', 30), lebar: 1081, tinggi: 1921 };
    for (const u of ['720p', '1080p', '4k'] as const) {
      const k = ukuranKeluaran(p, u);
      expect(k.lebar % 2).toBe(0);
      expect(k.tinggi % 2).toBe(0);
    }
  });
});
