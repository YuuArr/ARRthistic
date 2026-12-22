import { describe, expect, test } from 'vitest';
import { buatProyek, pathAbsolut, pathRelatif, type Bahan, type Proyek } from '../../src/inti/model';
import { dariTeksProyek, keTeksProyek } from '../../src/inti/simpan';
import { FOLDER_DATA, gabungPath, rencanaSiapHp } from '../../src/inti/siap-hp';

const info = { durasi: 10, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0 as const, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true };
const bahan = (id: string, path: string, x: Partial<Bahan> = {}): Bahan => ({ id, path, jenis: 'video', info, pathKerja: null, pathProxy: null, ...x });
const proyek = (bs: Bahan[]): Proyek => ({ ...buatProyek('uji', '16:9', 30), bahan: bs });
const PROYEK = 'D:\\Kanal\\Proyek A\\Proyek A.arrt';

describe('path di HP (Android)', () => {
  test('relatif dan absolut dengan garis miring /', () => {
    const p = '/storage/emulated/0/Sync/Proyek A/Proyek A.arrt';
    expect(pathRelatif(p, '/storage/emulated/0/Sync/Proyek A/bahan/a.mp4')).toBe('bahan/a.mp4');
    expect(pathAbsolut(p, 'bahan/a.mp4')).toBe('/storage/emulated/0/Sync/Proyek A/bahan/a.mp4');
    expect(pathRelatif(p, '/storage/emulated/0/DCIM/b.mp4')).toBe('/storage/emulated/0/DCIM/b.mp4');
  });
  test('proyek laptop dibuka di HP: path relatif ikut folder HP', () => {
    const p = proyek([bahan('a', 'D:\\Kanal\\Proyek A\\bahan\\a.mp4', { pathProxy: 'D:\\Kanal\\Proyek A\\.arrthistic\\proxy\\a-proxy.mp4' })]);
    const teks = keTeksProyek(p, PROYEK);
    const h = dariTeksProyek(teks, '/storage/emulated/0/Sync/Proyek A/Proyek A.arrt');
    expect(h.ok && h.proyek.bahan[0].path).toBe('/storage/emulated/0/Sync/Proyek A/bahan/a.mp4');
    expect(h.ok && h.proyek.bahan[0].pathProxy).toBe('/storage/emulated/0/Sync/Proyek A/.arrthistic/proxy/a-proxy.mp4');
  });
  test('gabungPath memakai pemisah folder', () => {
    expect(gabungPath('D:\\A', 'bahan', 'x.mp4')).toBe('D:\\A\\bahan\\x.mp4');
    expect(gabungPath('/s/A', 'bahan', 'x.mp4')).toBe('/s/A/bahan/x.mp4');
  });
});

describe('rencanaSiapHp', () => {
  test('bahan_luar_folder_masuk_bahan dan bahan_sudah_di_folder_tidak_dipindah', () => {
    const p = proyek([bahan('a', 'E:\\Rekaman\\a.mp4'), bahan('b', 'D:\\Kanal\\Proyek A\\klip\\b.mp4')]);
    const r = rencanaSiapHp(p, PROYEK, new Set());
    expect(r.langkah).toEqual([{ dari: 'E:\\Rekaman\\a.mp4', ke: 'D:\\Kanal\\Proyek A\\bahan\\a.mp4', jenis: 'bahan' }]);
    expect(r.proyek.bahan.map((b) => b.path)).toEqual(['D:\\Kanal\\Proyek A\\bahan\\a.mp4', 'D:\\Kanal\\Proyek A\\klip\\b.mp4']);
  });
  test('nama_kembar_dibuat_unik', () => {
    const p = proyek([bahan('a', 'E:\\Satu\\a.mp4'), bahan('b', 'E:\\Dua\\A.mp4'), bahan('c', 'E:\\Tiga\\a.mp4')]);
    const r = rencanaSiapHp(p, PROYEK, new Set(['a-2.mp4']));
    expect(r.langkah.map((l) => l.ke.split('\\').pop())).toEqual(['a.mp4', 'A-3.mp4', 'a-4.mp4']);
  });
  test('proxy_dan_kerja_masuk_folder_data', () => {
    const p = proyek([bahan('a', 'D:\\Kanal\\Proyek A\\bahan\\a.mp4', { pathProxy: 'C:\\Users\\u\\AppData\\Local\\ARRthistic\\proxy\\a-proxy.mp4', pathKerja: 'C:\\cache\\a-kerja.mp4' })]);
    const r = rencanaSiapHp(p, PROYEK, new Set());
    expect(r.langkah).toEqual([
      { dari: 'C:\\cache\\a-kerja.mp4', ke: `D:\\Kanal\\Proyek A\\${FOLDER_DATA}\\kerja\\a-kerja.mp4`, jenis: 'data' },
      { dari: 'C:\\Users\\u\\AppData\\Local\\ARRthistic\\proxy\\a-proxy.mp4', ke: `D:\\Kanal\\Proyek A\\${FOLDER_DATA}\\proxy\\a-proxy.mp4`, jenis: 'data' },
    ]);
    expect(r.proyek.bahan[0].pathProxy).toBe(`D:\\Kanal\\Proyek A\\${FOLDER_DATA}\\proxy\\a-proxy.mp4`);
  });
  test('pengganti_shot_ikut_masuk_bahan', () => {
    const p = proyek([bahan('p', 'C:\\Users\\u\\AppData\\Roaming\\ARRthistic\\beku\\pengganti-shot-1-aa.png', { jenis: 'foto' })]);
    const r = rencanaSiapHp(p, PROYEK, new Set());
    expect(r.proyek.bahan[0].path).toBe('D:\\Kanal\\Proyek A\\bahan\\pengganti-shot-1-aa.png');
  });
  test('proyek tanpa perubahan: rencana kosong', () => {
    const p = proyek([bahan('a', 'D:\\Kanal\\Proyek A\\bahan\\a.mp4')]);
    expect(rencanaSiapHp(p, PROYEK, new Set()).langkah).toEqual([]);
  });
});
