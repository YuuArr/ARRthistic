import { describe, expect, test } from 'vitest';
import { berkasFont, keluargaDariPath, FONT_BAWAAN_TEKS } from '../../src/media/font-pengguna';
import { buatProyek } from '../../src/inti/model';
import { Riwayat, tambahFont, aturBalok } from '../../src/inti/perintah';

describe('font pengguna', () => {
  test('hanya ttf_otf_woff_woff2', () => {
    expect(['a.ttf', 'B.OTF', 'c.woff', 'd.woff2'].every(berkasFont)).toBe(true);
    expect(['a.mp4', 'a.ttf.txt', 'font'].some(berkasFont)).toBe(false);
  });

  test('nama_keluarga_dari_nama_file_dan_tidak_bentrok', () => {
    expect(keluargaDariPath('C:\\Fonts\\Poppins-Bold.ttf', [])).toBe('Poppins-Bold');
    expect(keluargaDariPath('/x/My "Font"_1.otf', [])).toBe('My Font_1');
    expect(keluargaDariPath('C:\\a\\Inter.ttf', [...FONT_BAWAAN_TEKS])).toBe('Inter (2)');
    expect(keluargaDariPath('C:\\a\\Pop.ttf', ['Pop', 'Pop (2)'])).toBe('Pop (3)');
    expect(keluargaDariPath('C:\\a\\.ttf', [])).toBe('Font');
  });

  test('tambah_font_masuk_proyek_bisa_diurungkan', () => {
    const r = new Riwayat(buatProyek('A', '9:16', 30));
    r.lakukan(tambahFont({ keluarga: 'Pop', path: 'x/font-pop.ttf' }));
    expect(r.sekarang.font).toEqual([{ keluarga: 'Pop', path: 'x/font-pop.ttf' }]);
    r.urungkan();
    expect(r.sekarang.font ?? []).toEqual([]);
  });

  test('atur_font_teks_dan_kembali_ikut_gaya', () => {
    const p = { ...buatProyek('A', '9:16', 30), teks: [{ id: 't1', efekId: 'bab', mulai: 0, durasi: 30, isi: 'Hai', isiKecil: '', nilai: {}, aktif: true }] };
    const r = new Riwayat(p);
    r.lakukan(aturBalok('t1', { font: 'Pop', tebal: true, miring: true }));
    expect(r.sekarang.teks[0]).toMatchObject({ font: 'Pop', tebal: true, miring: true });
    r.lakukan(aturBalok('t1', { font: undefined }));
    expect(JSON.parse(JSON.stringify(r.sekarang.teks[0])).font).toBeUndefined();
  });
});
