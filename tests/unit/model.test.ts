import { describe, expect, test } from 'vitest';
import { buatProyek, pathAbsolut, pathRelatif, validasiProyek, type Proyek } from '../../src/inti/model';

const klipSah = {
  id: 'k1', bahanId: 'b1', baris: 'video1', mulai: 0, durasi: 90, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
};
const bahanSah = {
  id: 'b1', path: 'klip/a.mp4', jenis: 'video', pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
};

describe('model proyek', () => {
  test('proyek_baru_9_16', () => {
    const p = buatProyek('A', '9:16', 30);
    expect(p).toMatchObject({ format: 1, nama: 'A', lebar: 1080, tinggi: 1920, fps: 30, magnet: true });
    expect([p.bahan, p.klip, p.efek, p.transisi, p.teks, p.barisMati]).toEqual([[], [], [], [], [], []]);
    expect(buatProyek('B', '16:9', 24)).toMatchObject({ lebar: 1920, tinggi: 1080, fps: 24 });
  });

  test('validasi_terima_proyek_sah', () => {
    const p = { ...buatProyek('A', '9:16', 30), bahan: [bahanSah], klip: [klipSah] };
    const r = validasiProyek(JSON.parse(JSON.stringify(p)));
    expect(r.ok).toBe(true);
  });

  test('validasi_tolak_format_lain', () => {
    const r = validasiProyek({ ...buatProyek('A', '9:16', 30), format: 2 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.pesan).toContain('versi');
  });

  test('validasi_tolak_klip_baris_salah', () => {
    const p: unknown = { ...buatProyek('A', '9:16', 30), bahan: [bahanSah], klip: [{ ...klipSah, baris: 'video3' }] };
    expect(validasiProyek(p).ok).toBe(false);
  });

  test('validasi_tolak_nilai_di_luar_batas', () => {
    const dasar: Proyek = { ...buatProyek('A', '9:16', 30), bahan: [bahanSah as Proyek['bahan'][0]] };
    for (const ubah of [{ durasi: 0 }, { kecepatan: 5 }, { volume: 3 }, { bahanId: 'tidak-ada' }]) {
      expect(validasiProyek({ ...dasar, klip: [{ ...klipSah, ...ubah }] }).ok, JSON.stringify(ubah)).toBe(false);
    }
    expect(validasiProyek('bukan objek').ok).toBe(false);
  });

  test('path_relatif_windows', () => {
    const proyek = 'D:\\Ada Tapinya\\p.arrt';
    expect(pathRelatif(proyek, 'D:\\Ada Tapinya\\klip\\a.mp4')).toBe('klip/a.mp4');
    expect(pathRelatif(proyek, 'E:\\x.mp4')).toBe('E:\\x.mp4');
    expect(pathRelatif(proyek, 'D:\\Lain\\b.mp4')).toBe('D:\\Lain\\b.mp4');
    expect(pathAbsolut(proyek, 'klip/a.mp4')).toBe('D:\\Ada Tapinya\\klip\\a.mp4');
    expect(pathAbsolut(proyek, 'E:\\x.mp4')).toBe('E:\\x.mp4');
  });

  test('path_relatif_tidak_peka_huruf_drive', () => {
    expect(pathRelatif('d:\\Proyek\\p.arrt', 'D:\\Proyek\\a.mp4')).toBe('a.mp4');
  });
});

describe('font teks', () => {
  const teksSah = { id: 't1', efekId: 'bab', mulai: 0, durasi: 30, isi: 'Hai', isiKecil: '', nilai: {}, aktif: true };

  test('validasi_terima_font_proyek_dan_gaya_teks', () => {
    const p = {
      ...buatProyek('A', '9:16', 30),
      font: [{ keluarga: 'Poppins', path: 'C:\\data\\beku\\font-poppins.ttf' }],
      teks: [{ ...teksSah, font: 'Poppins', tebal: true, miring: false }],
    };
    const r = validasiProyek(JSON.parse(JSON.stringify(p)));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.proyek.teks[0]).toMatchObject({ font: 'Poppins', tebal: true, miring: false });
  });

  test('validasi_tolak_font_rusak', () => {
    const dasar = buatProyek('A', '9:16', 30);
    const salah: unknown[] = [
      { ...dasar, font: [{ keluarga: '', path: 'a.ttf' }] },
      { ...dasar, font: [{ keluarga: 'A', path: 'a.ttf' }, { keluarga: 'A', path: 'b.ttf' }] },
      { ...dasar, font: 'Poppins' },
      { ...dasar, teks: [{ ...teksSah, tebal: 'ya' }] },
      { ...dasar, teks: [{ ...teksSah, font: 5 }] },
    ];
    for (const p of salah) expect(validasiProyek(p).ok).toBe(false);
  });
});
