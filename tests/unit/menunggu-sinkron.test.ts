import { describe, expect, test } from 'vitest';
import { buatProyek, type Bahan, type Proyek } from '../../src/inti/model';
import { dariTeksProyek, keTeksProyek, periksaAda, tandaiHilang } from '../../src/inti/simpan';

const info = { durasi: 10, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0 as const, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true };
const HP = '/storage/emulated/0/Sync/Proyek A/Proyek A.arrt';
const bahan = (id: string, path: string, x: Partial<Bahan> = {}): Bahan => ({ id, path, jenis: 'video', info, pathKerja: null, pathProxy: null, ...x });
const proyek = (bs: Bahan[]): Proyek => ({ ...buatProyek('uji', '16:9', 30), bahan: bs });
const disk = (ada: string[]) => ({ adaBerkas: async (ps: string[]) => ps.map((p) => ada.includes(p)) });

describe('bahan menunggu sinkron di HP', () => {
  const D = '/storage/emulated/0/Sync/Proyek A';
  const p = proyek([
    bahan('a', `${D}/bahan/a.mp4`, { pathProxy: `${D}/.arrthistic/proxy/a-proxy.mp4` }),
    bahan('b', `${D}/bahan/b.mp4`, { pathProxy: `${D}/.arrthistic/proxy/b-proxy.mp4` }),
    bahan('c', `${D}/dari-hp/c.mp4`),
    bahan('w', 'D:\\video\\w.mp4'),
  ]);

  test('proxy_dipakai_bila_asli_tidak_ada', async () => {
    const ada = await periksaAda(disk([`${D}/.arrthistic/proxy/a-proxy.mp4`, `${D}/dari-hp/c.mp4`]), p, true);
    expect(ada).toEqual([true, false, true, false]);
    // Laptop: proxy saja tidak cukup (ekspor butuh asli).
    expect(await periksaAda(disk([`${D}/.arrthistic/proxy/a-proxy.mp4`]), p, false)).toEqual([false, false, false, false]);
  });

  test('path_windows_di_hp dan simpan_tidak_mengubah_bahan_menunggu', async () => {
    const q = tandaiHilang(p, await periksaAda(disk([]), p, true));
    expect(q.bahan.find((b) => b.id === 'w')?.hilang).toBe(true);
    const teks = keTeksProyek(q, HP);
    expect(teks).not.toContain('hilang');
    const h = dariTeksProyek(teks, HP);
    expect(h.ok && h.proyek.bahan.map((b) => b.path)).toEqual(p.bahan.map((b) => b.path));
    expect(h.ok && h.proyek.bahan[1].pathProxy).toBe(`${D}/.arrthistic/proxy/b-proxy.mp4`);
  });
});
