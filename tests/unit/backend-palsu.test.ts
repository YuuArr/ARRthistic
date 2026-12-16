import { describe, expect, it } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import { dapatBackend } from '../../src/backend';

describe('backend palsu', () => {
  it('proyek dan pemulihan bolak-balik', async () => {
    const b = new BackendPalsu();
    await b.simpanProyek('C:/a/b.arrt', '{"x":1}');
    expect(await b.bacaProyek('C:/a/b.arrt')).toBe('{"x":1}');
    await expect(b.bacaProyek('C:/tidak.arrt')).rejects.toThrow('tidak ditemukan');
    expect(await b.bacaPemulihan()).toBeNull();
    await b.simpanPemulihan('p');
    expect(await b.bacaPemulihan()).toBe('p');
    await b.hapusPemulihan();
    expect(await b.bacaPemulihan()).toBeNull();
  });

  it('tulis bertahap, selesai dan batal', async () => {
    const b = new BackendPalsu();
    const a = await b.tulisMulai('C:/out/v.mp4');
    await b.tulisTambah(a, new Uint8Array([1, 2]));
    await b.tulisTambah(a, new Uint8Array([3]));
    await b.tulisSelesai(a);
    expect(Array.from(b.berkas.get('C:/out/v.mp4') as Uint8Array)).toEqual([1, 2, 3]);
    const c = await b.tulisMulai('C:/out/w.mp4');
    await b.tulisTambah(c, new Uint8Array([9]));
    await b.tulisBatal(c);
    expect(await b.adaBerkas(['C:/out/v.mp4', 'C:/out/w.mp4'])).toEqual([true, false]);
    await expect(b.tulisTambah(c, new Uint8Array([1]))).rejects.toThrow('tidak terbuka');
  });

  it('efek pengguna menolak nama berbahaya', async () => {
    const b = new BackendPalsu();
    await expect(b.simpanEfekPengguna('../x', '{}')).rejects.toThrow('nama efek');
    await b.simpanEfekPengguna('b-efek', 'B');
    await b.simpanEfekPengguna('a-efek', 'A');
    expect(await b.daftarEfekPengguna()).toEqual(['A', 'B']);
    await b.hapusEfekPengguna('a-efek');
    expect(await b.daftarEfekPengguna()).toEqual(['B']);
  });

  it('cache: ukuran lalu bersihkan', async () => {
    const b = new BackendPalsu();
    const f = await b.folderCache();
    b.berkas.set(`${f}/a.mp4`, new Uint8Array(100));
    b.berkas.set('C:/proyek/lain.mp4', new Uint8Array(5));
    expect(await b.ukuranCache()).toBe(100);
    expect(await b.bersihkanCache()).toBe(100);
    expect(await b.ukuranCache()).toBe(0);
    expect(await b.adaBerkas(['C:/proyek/lain.mp4'])).toEqual([true]);
  });

  it('dapatBackend memilih palsu di luar Tauri', () => {
    expect(dapatBackend()).toBeInstanceOf(BackendPalsu);
  });
});
