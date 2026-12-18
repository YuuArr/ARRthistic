import { describe, expect, test } from 'vitest';
import { muatBawaan } from '../../src/efek/bawaan';
import { buatProyek, validasiProyek } from '../../src/inti/model';
import { bacaTabel, perintahShotlist, rencanakanShotlist } from '../../src/shotlist/shotlist';
import { bahanFoto, perintahPengganti, rentangPengganti } from '../../src/shotlist/pengganti';
import { bungkusTeks, namaWarna, rapikanWarna } from '../../src/media/gambar-dibuat';

const EFEK = muatBawaan().efek;
const TABEL = [
  ['No', 'Perkiraan waktu', 'Visual / adegan', 'ID katalog', 'Efek (Premiere Pro)', 'Transisi'],
  ['1', '00:00–00:05', 'Patung dalam cahaya lilin', 'S-01', 'Noise 6%', 'Dip to Black (masuk, 1 dtk)'],
  ['2', '00:05–00:10', 'Asap dupa', 'S-02', 'Noise 6%', 'Cross Dissolve 1 dtk'],
  ['3', '00:09–00:14', 'Langit malam', 'S-03', 'Noise 6%', 'Dip to Black 12 frame'],
  ['4', '', 'Tanpa waktu', 'S-04', 'Noise 6%', ''],
];

describe('gambar pengganti shotlist', () => {
  const p = buatProyek('A', '16:9', 30);
  const r = rencanakanShotlist(bacaTabel(TABEL), EFEK, p);

  test('kolom_id_katalog_dan_visual_ikut_rencana', () => {
    expect(r.map((x) => [x.kode, x.visual])).toEqual([
      ['S-01', 'Patung dalam cahaya lilin'], ['S-02', 'Asap dupa'], ['S-03', 'Langit malam'], ['S-04', 'Tanpa waktu'],
    ]);
  });

  test('rentang_urut_shot_bertumpuk_memendekkan_sebelumnya_dan_lewati_yang_belum_siap', () => {
    // nomor = nomor baris tabel (baris 1 = judul kolom); judul gambar memakai kolom No dan ID katalog.
    expect(rentangPengganti(r).map((x) => [x.nomor, x.mulai, x.durasi, x.judul])).toEqual([
      [2, 0, 150, 'Shot 1 · S-01'], [3, 150, 120, 'Shot 2 · S-02'], [4, 270, 150, 'Shot 3 · S-03'],
    ]);
    expect(rentangPengganti(r, new Set([2, 4])).map((x) => [x.nomor, x.mulai, x.durasi])).toEqual([[2, 0, 150], [4, 270, 150]]);
  });

  test('pengganti_membuat_sambungan_sehingga_transisi_terpasang', () => {
    const rentang = rentangPengganti(r);
    const bahan = rentang.map((x, i) => bahanFoto(`g${i}`, `beku/g${i}.png`, p.lebar, p.tinggi));
    let n = 0;
    const q0 = perintahPengganti(rentang, bahan, () => `k${n++}`).jalankan(p);
    const { perintah, dilewati } = perintahShotlist(r);
    const q = perintah.jalankan(q0);
    expect(q.klip.map((k) => [k.baris, k.bahanId, k.mulai, k.durasi])).toEqual([
      ['video1', 'g0', 0, 150], ['video1', 'g1', 150, 120], ['video1', 'g2', 270, 150],
    ]);
    expect(q.transisi.map((t) => [t.efekId, t.potonganDi])).toEqual([['larut', 150], ['fade-hitam', 270]]);
    expect(dilewati.map((d) => d.waktu)).toEqual(['00:00']);
    expect(q.bahan.every((b) => b.jenis === 'foto' && b.info.lebar === p.lebar)).toBe(true);
    expect(() => validasiProyek(JSON.parse(JSON.stringify(q)))).not.toThrow();
  });

  test('pengganti_ditolak_bila_video1_sudah_berisi', () => {
    const rentang = rentangPengganti(r);
    const bahan = rentang.map((x, i) => bahanFoto(`g${i}`, `beku/g${i}.png`, 1920, 1080));
    const q = perintahPengganti(rentang, bahan).jalankan(p);
    expect(() => perintahPengganti(rentang, bahan).jalankan(q)).toThrow(/Video 1 sudah berisi/);
    expect(() => perintahPengganti(rentang, bahan.slice(1))).toThrow(/tidak cocok/);
  });
});

describe('warna solid dan teks gambar', () => {
  test('rapikan_warna', () => {
    expect(rapikanWarna('#F3E3C3')).toBe('#f3e3c3');
    expect(rapikanWarna('fff')).toBe('#ffffff');
    expect(rapikanWarna(' #000 ')).toBe('#000000');
    expect(rapikanWarna('merah')).toBeNull();
    expect(rapikanWarna('#12345')).toBeNull();
  });

  test('nama_warna', () => {
    expect(namaWarna('#000000')).toBe('Hitam');
    expect(namaWarna('#f3e3c3')).toBe('Krem');
    expect(namaWarna('#12ab34')).toBe('#12AB34');
  });

  test('bungkus_teks_dan_potong_dengan_elipsis', () => {
    const ukur = (s: string) => s.length;
    expect(bungkusTeks(ukur, 'satu dua tiga empat', 9, 3)).toEqual(['satu dua', 'tiga', 'empat']);
    expect(bungkusTeks(ukur, 'satu dua tiga empat lima enam', 9, 2)).toEqual(['satu dua', 'tiga…']);
    expect(bungkusTeks(ukur, '', 9, 2)).toEqual([]);
    expect(bungkusTeks(ukur, 'katapanjangsekali', 5, 2)).toEqual(['katapanjangsekali']);
  });
});
