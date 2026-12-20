import { describe, expect, it } from 'vitest';
import { thumbnailBaru, validasiThumbnail } from '../../src/thumbnail/model';

describe('model thumbnail', () => {
  it('thumbnail baru memakai templat esai, skala 1, logo nyala', () => {
    const t = thumbnailBaru('abc-1', 1000);
    expect(t).toMatchObject({ versi: 1, id: 'abc-1', templat: 'esai', logo: true, topeng: null, dibuat: 1000, diubah: 1000 });
    expect(t.tulisan).toEqual({ x: 0, y: 0, skala: 1, rata: 'kiri' });
    expect(t.foto).toEqual({ berkas: null, x: 0, y: 0, skala: 1, balik: false });
    expect(validasiThumbnail(JSON.parse(JSON.stringify(t)))).toEqual({ ok: true, nilai: t });
  });

  it('menolak isi yang salah', () => {
    const t = thumbnailBaru('abc-1', 1);
    const salah = (ubah: (x: Record<string, unknown>) => void) => {
      const x = JSON.parse(JSON.stringify(t));
      ubah(x);
      return validasiThumbnail(x).ok;
    };
    expect(salah((x) => (x.templat = 'poster'))).toBe(false);
    expect(salah((x) => ((x.tulisan as { skala: number }).skala = 2))).toBe(false);
    expect(salah((x) => ((x.tulisan as { skala: number }).skala = 0.5))).toBe(false);
    expect(salah((x) => ((x.foto as { berkas: string }).berkas = '../rahasia.png'))).toBe(false);
    expect(salah((x) => ((x.foto as { berkas: string }).berkas = 'a/b.png'))).toBe(false);
    expect(salah((x) => (x.topeng = 'x\\y.png'))).toBe(false);
    expect(salah((x) => (x.id = 'ID Besar'))).toBe(false);
    expect(salah((x) => ((x.teks as { baris1: number }).baris1 = 5))).toBe(false);
    expect(salah((x) => (x.versi = 2))).toBe(false);
    expect(validasiThumbnail(null).ok).toBe(false);
    expect(salah((x) => ((x.foto as { berkas: string }).berkas = 'foto.jpg'))).toBe(true);
  });
});
