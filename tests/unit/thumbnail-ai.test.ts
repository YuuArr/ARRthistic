import { describe, expect, it } from 'vitest';
import { keRgbaTopeng, keTensor, MODEL, normalisasi, siapkanModel, ukuranTopeng } from '../../src/thumbnail/ai';
import { BackendPalsu } from '../../src/backend-palsu';

describe('AI thumbnail', () => {
  it('keTensor membuat NCHW dengan rata dan std model', () => {
    // 2×2: piksel pertama merah penuh, sisanya hitam.
    const rgba = new Uint8ClampedArray(16);
    rgba.set([255, 0, 0, 255], 0);
    const t = keTensor(rgba, 2, MODEL.u2netp.std);
    expect(t.length).toBe(12);
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 5);
    expect(t[1]).toBeCloseTo(-0.485 / 0.229, 5);
    expect(t[4]).toBeCloseTo(-0.456 / 0.224, 5); // kanal G piksel pertama
    const isnet = keTensor(rgba, 2, MODEL['isnet-anime'].std);
    expect(isnet[0]).toBeCloseTo(1 - 0.485, 5);
  });

  it('normalisasi meregang ke 0..1 dan keluaran datar jadi 0', () => {
    expect([...normalisasi(new Float32Array([2, 4, 3]))]).toEqual([0, 1, 0.5]);
    expect([...normalisasi(new Float32Array([5, 5]))]).toEqual([0, 0]);
    expect([...normalisasi(new Float32Array([NaN, 1]))]).toEqual([0, 0]);
  });

  it('topeng putih dengan alfa = peluang, ukuran dibatasi 2048', () => {
    const rgba = keRgbaTopeng(new Float32Array([0, 1]), 1);
    expect([...rgba.slice(0, 4)]).toEqual([255, 255, 255, 0]);
    expect(ukuranTopeng(6000, 4000)).toEqual({ lebar: 2048, tinggi: 1365 });
    expect(ukuranTopeng(1080, 1920)).toEqual({ lebar: 1080, tinggi: 1920 });
    expect(ukuranTopeng(1080, 4000)).toEqual({ lebar: 553, tinggi: 2048 });
  });

  it('siapkanModel mengunduh sekali dan melaporkan progres', async () => {
    const b = new BackendPalsu();
    const progres: number[] = [];
    await siapkanModel(b, 'isnet-anime', (p) => progres.push(p));
    expect(progres.length).toBe(3);
    expect(progres[2]).toBeGreaterThan(0);
    expect(await b.adaModel('isnet-anime')).not.toBeNull();
    let dipanggil = 0;
    b.unduh = async () => {
      dipanggil++;
    };
    await siapkanModel(b, 'isnet-anime');
    await siapkanModel(b, 'u2netp'); // dibawa aplikasi, tidak diunduh
    expect(dipanggil).toBe(0);
  });

  it('unduhan dibatalkan memberi pesan jelas dan tidak meninggalkan model', async () => {
    const b = new BackendPalsu();
    b.unduh = async () => {
      await b.batalUnduh();
    };
    await expect(siapkanModel(b, 'isnet-general-use')).rejects.toThrow('Unduhan dibatalkan.');
    expect(await b.adaModel('isnet-general-use')).toBeNull();
    await expect(b.unduhModel('../x')).rejects.toThrow('tidak dikenal');
  });
});
