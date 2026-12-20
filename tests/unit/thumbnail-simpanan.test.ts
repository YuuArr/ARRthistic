import { describe, expect, it } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import { thumbnailBaru } from '../../src/thumbnail/model';
import { muatSemua, pasangFoto, pathBerkas, simpanThumbnail } from '../../src/thumbnail/simpanan';

describe('simpanan thumbnail', () => {
  it('simpan lalu muat, terbaru di depan, isi rusak dilewati', async () => {
    const b = new BackendPalsu();
    await simpanThumbnail(b, { ...thumbnailBaru('lama-1', 1), diubah: 10 });
    await simpanThumbnail(b, { ...thumbnailBaru('baru-2', 2), diubah: 20 });
    b.berkas.set(`${BackendPalsu.FOLDER_THUMBNAIL}/rusak-3/thumbnail.json`, '{tidak json');
    b.berkas.set(`${BackendPalsu.FOLDER_THUMBNAIL}/salah-4/thumbnail.json`, JSON.stringify({ versi: 9 }));
    const semua = await muatSemua(b);
    expect(semua.map((t) => t.id)).toEqual(['baru-2', 'lama-1']);
    await b.hapusThumbnail('baru-2');
    expect((await muatSemua(b)).map((t) => t.id)).toEqual(['lama-1']);
  });

  it('foto disalin ke folder thumbnail; sumber boleh dihapus', async () => {
    const b = new BackendPalsu();
    b.berkas.set('C:/foto/wajah.JPEG', new Uint8Array([1, 2, 3]));
    const t = { ...thumbnailBaru('foto-1', 1), topeng: 'topeng-lama.png' };
    const baca = async (_b: BackendPalsu, p: string) => b.berkas.get(p) as Uint8Array;
    const u = await pasangFoto(b, t, 'C:/foto/wajah.JPEG', baca as never);
    expect(u.foto.berkas).toMatch(/^foto-[a-z0-9]+\.jpg$/);
    expect(u.topeng).toBeNull();
    b.berkas.delete('C:/foto/wajah.JPEG');
    expect(b.berkas.get(await pathBerkas(b, u, u.foto.berkas!))).toEqual(new Uint8Array([1, 2, 3]));
    await expect(pasangFoto(b, t, 'C:/video.mp4', baca as never)).rejects.toThrow(/PNG, JPG/);
  });
});
