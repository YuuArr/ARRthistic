import { describe, expect, it } from 'vitest';
import { keTopeng, RiwayatThumbnail } from '../../src/ui/thumbnail-kuas';
import { letakFoto } from '../../src/thumbnail/gambar';
import { thumbnailBaru } from '../../src/thumbnail/model';

describe('kuas thumbnail', () => {
  it('titik kanvas dipetakan ke topeng, termasuk saat foto dibalik', () => {
    const t = thumbnailBaru('a', 1);
    const k = letakFoto(t, 1000, 1000);
    const tengah = keTopeng(t, 1000, 1000, 500, 500, k.x + k.l / 2, k.y + k.t / 2);
    expect(tengah.x).toBeCloseTo(250);
    expect(tengah.y).toBeCloseTo(250);
    const kiri = keTopeng(t, 1000, 1000, 500, 500, k.x, k.y);
    expect(kiri.x).toBeCloseTo(0);
    const balik = { ...t, foto: { ...t.foto, balik: true } };
    expect(keTopeng(balik, 1000, 1000, 500, 500, k.x, k.y).x).toBeCloseTo(500);
    expect(tengah.skala).toBeCloseTo(500 / k.l);
  });

  it('riwayat: urung, ulang, gabung ketikan beruntun, batas', () => {
    const r = new RiwayatThumbnail<string>(3);
    const s = (n: string) => ({ t: { ...thumbnailBaru('a', 1), nama: n }, topeng: null });
    r.catat(s('a'), 'judul', 0);
    r.catat(s('b'), 'judul', 500); // digabung
    r.catat(s('c'), 'judul', 3000); // terlalu lama, langkah baru
    expect(r.urung(s('d'))!.t.nama).toBe('c');
    expect(r.urung(s('c'))!.t.nama).toBe('a');
    expect(r.urung(s('a'))).toBeNull();
    expect(r.ulang(s('a'))!.t.nama).toBe('c');
    r.catat(s('x'));
    expect(r.bisaUlang).toBe(false);
    for (const n of ['1', '2', '3', '4']) r.catat(s(n));
    let n = 0;
    while (r.urung(s('z'))) n++;
    expect(n).toBe(3);
  });
});
