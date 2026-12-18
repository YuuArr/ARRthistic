import { describe, expect, test } from 'vitest';
import { muatBawaan } from '../../src/efek/bawaan';
import { buatProyek, type Klip, type Proyek } from '../../src/inti/model';
import { bacaShotlist, cocokkan, perintahShotlist, rencanakanShotlist, waktuKeDetik } from '../../src/shotlist/shotlist';

const EFEK = muatBawaan().efek;
const klip = (id: string, mulai: number, durasi: number): Klip => ({
  id, bahanId: 'b1', baris: 'video1', mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
});
const denganKlip = (): Proyek => ({
  ...buatProyek('A', '9:16', 30),
  bahan: [{ id: 'b1', path: 'a.mp4', jenis: 'video', pathKerja: null, pathProxy: null, info: { durasi: 60, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true } }],
  klip: [klip('k1', 0, 120), klip('k2', 120, 150), klip('k3', 270, 90)],
});

describe('baca shotlist', () => {
  test('waktu_berbagai_bentuk', () => {
    expect(waktuKeDetik('00:05')).toBe(5);
    expect(waktuKeDetik('1:02:03')).toBe(3723);
    expect(waktuKeDetik('7')).toBe(7);
    expect(waktuKeDetik('7 dtk')).toBe(7);
    expect(waktuKeDetik('2,5s')).toBe(2.5);
    expect(waktuKeDetik('0:04.5')).toBe(4.5);
    expect(waktuKeDetik('zoom')).toBeNull();
  });

  test('tabel_tempelan_word_excel_dengan_judul_kolom', () => {
    const isi = 'No\tWaktu\tVisual\tEfek\tTransisi\tTeks\tNarasi\n'
      + '1\t00:00 - 00:04\tWajah close up\tzoom pelan, warna hangat\t\t"Bab 1: Pulang"\tDulu...\n'
      + '2\t00:04–00:09\tJalan\tglitch + vignette\tlarut\t\t\n';
    const b = bacaShotlist(isi);
    expect(b).toHaveLength(2);
    expect(b[0]).toMatchObject({ shot: 1, mulai: 0, akhir: 4, efek: ['zoom pelan', 'warna hangat'], transisi: '', teks: 'Bab 1: Pulang' });
    expect(b[1]).toMatchObject({ shot: 2, mulai: 4, akhir: 9, efek: ['glitch', 'vignette'], transisi: 'larut' });
  });

  test('tabel_garis_tegak_dan_baris_bebas_tanpa_judul', () => {
    const b = bacaShotlist('| 00:01 | zoom pelan |\n|---|---|\n00:03 s/d 00:06 glitch dan hitam putih\n\nbaris tanpa waktu');
    expect(b.map((x) => [x.mulai, x.akhir, x.efek])).toEqual([
      [1, null, ['zoom pelan']],
      [3, 6, ['glitch', 'hitam putih']],
      [null, null, ['baris tanpa waktu']],
    ]);
  });

  test('csv_dengan_kutip_dan_titik_koma', () => {
    const b = bacaShotlist('Waktu;Efek;Teks\n00:02;"zoom pelan; vignette";"Halo; dunia"\n', { csv: true });
    expect(b[0]).toMatchObject({ mulai: 2, efek: ['zoom pelan', 'vignette'], teks: 'Halo; dunia' });
  });
});

describe('rencana shotlist', () => {
  test('cocokkan_efek_dan_waktu_ke_frame', () => {
    const r = rencanakanShotlist(bacaShotlist('Waktu\tEfek\n00:00-00:04\tzoom pelan, lumetri\n00:06\tglitch\n00:09\tefek ngawur xyz'), EFEK, buatProyek('A', '9:16', 30));
    expect(r[0]).toMatchObject({ mulai: 0, durasi: 120 });
    expect(r[0].efek.map((c) => c.def?.id)).toEqual(['zoom-pelan', 'koreksi-warna']);
    expect(r[0].efek.every((c) => c.yakin)).toBe(true);
    // Tanpa waktu akhir: sampai baris berikutnya; baris terakhir 3 detik.
    expect(r[1]).toMatchObject({ mulai: 180, durasi: 90 });
    expect(r[2]).toMatchObject({ mulai: 270, durasi: 90 });
    expect(r[2].efek[0].def).toBeNull();
  });

  test('efek_kurasi_menang_atas_gl_dan_lut_film', () => {
    const efek = (f: string) => cocokkan(f, EFEK, ['efek', 'teks', 'transisi']).def?.id;
    const transisi = (f: string) => cocokkan(f, EFEK, ['transisi']).def?.id;
    expect([efek('warna hangat'), efek('warna dingin'), efek('hitam putih'), efek('film grain')]).toEqual(['hangat', 'dingin', 'hitam-putih', 'grain']);
    expect([transisi('dissolve'), transisi('glitch'), transisi('zoom'), transisi('cube')]).toEqual(['larut', 'glitch-transisi', 'zoom-tembus', 'gl-cube']);
  });

  test('kata_pengisi_dibuang_saat_mencari', () => {
    const r = rencanakanShotlist(bacaShotlist('00:00\tpakai efek zoom pelan'), EFEK, buatProyek('A', '9:16', 30));
    expect(r[0].efek[0].def?.id).toBe('zoom-pelan');
  });

  test('nomor_shot_ikut_klip_video1_bila_tanpa_waktu', () => {
    const r = rencanakanShotlist(bacaShotlist('Shot\tEfek\n2\tglitch\n5\tglitch'), EFEK, denganKlip());
    expect(r[0]).toMatchObject({ mulai: 120, durasi: 150, masalah: [], siap: true });
    expect(r[1].masalah[0]).toMatch(/klip ke-5/);
    expect(r[1].siap).toBe(false);
    expect(perintahShotlist(r).perintah.jalankan(denganKlip()).efek.map((e) => e.mulai)).toEqual([120]);
  });

  test('pasang_semua_satu_langkah_dan_transisi_tanpa_potongan_dilewati', () => {
    const p = denganKlip();
    const isi = 'Waktu\tEfek\tTransisi\tTeks\n00:00-00:04\tzoom pelan\t\tHalo\n00:04-00:09\tvignette\tlarut\t\n00:20\t\tlarut\t';
    const r = rencanakanShotlist(bacaShotlist(isi), EFEK, p);
    expect(r[0].teks).toMatchObject({ isi: 'Halo' });
    expect(r[1].transisi?.def?.id).toBe('larut');
    const { perintah, dilewati } = perintahShotlist(r);
    const q = perintah.jalankan(p);
    expect(q.efek.map((e) => [e.efekId, e.mulai, e.durasi])).toEqual([['zoom-pelan', 0, 120], ['vignette', 120, 150]]);
    expect(q.teks.map((t) => [t.isi, t.mulai, t.durasi])).toEqual([['Halo', 0, 120]]);
    expect(q.transisi).toHaveLength(1);
    expect(q.transisi[0]).toMatchObject({ efekId: 'larut', potonganDi: 120 });
    expect(dilewati).toEqual([{ waktu: '00:20', pesan: null }]);
  });

  test('gaya_teks_di_kolom_efek_dipakai_untuk_teks', () => {
    const r = rencanakanShotlist(bacaShotlist('Waktu\tEfek\tTeks\n00:00\tketik, zoom pelan\tHalo'), EFEK, buatProyek('A', '9:16', 30));
    expect(r[0].teks?.def.id).toBe('teks-ketik');
    expect(r[0].efek.map((c) => c.def?.id)).toEqual(['zoom-pelan']);
  });
});
