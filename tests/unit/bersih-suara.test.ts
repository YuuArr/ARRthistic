import { describe, expect, it } from 'vitest';
import { argsAudio, argsBersih, FILTER_BERSIH } from '../../src/media/ffmpeg-args';
import { buatProyek, validasiProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';
import { aturKlip } from '../../src/inti/perintah';
import { pathSuaraPratinjau } from '../../src/media/suara-bersih';

const bahan = (ubah: Partial<Bahan> = {}): Bahan => ({
  id: 'b', path: 'C:/m/rekam.mp4', jenis: 'video', pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true }, ...ubah,
});
const klip = (ubah: Partial<Klip> = {}): Klip => ({
  id: 'k', bahanId: 'b', baris: 'video1', mulai: 0, durasi: 30, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});
const proyek = (b: Bahan, k: Klip): Proyek => ({ ...buatProyek('uji', '9:16', 30), bahan: [b], klip: [k] });

describe('bersihkan suara', () => {
  it('bersih_valid_dan_ditolak_bila_salah', () => {
    expect(validasiProyek(proyek(bahan({ pathBersih: { ringan: 'C:/c/b-ringan.m4a' } }), klip({ bersih: 'kuat' }))).ok).toBe(true);
    expect(validasiProyek(proyek(bahan(), klip({ bersih: 'sangat' as never }))).ok).toBe(false);
    expect(validasiProyek(proyek(bahan({ pathBersih: { ringan: 5 as never } }), klip())).ok).toBe(false);
  });

  it('atur_bersih_mati_menghapus_bidang', () => {
    const p = aturKlip('k', { bersih: undefined }).jalankan(proyek(bahan(), klip({ bersih: 'ringan' })));
    expect('bersih' in p.klip[0]).toBe(false);
    const q = aturKlip('k', { bersih: 'kuat' }).jalankan(p);
    expect(q.klip[0].bersih).toBe('kuat');
  });

  it('ekspor_memakai_filter_bersih_hanya_pada_klip_itu', () => {
    const b = bahan();
    const p = { ...proyek(b, klip({ bersih: 'kuat' })), klip: [klip({ bersih: 'kuat' }), klip({ id: 'k2', baris: 'narasi' })] };
    const graf = argsAudio(p, (x) => x.path, 'C:/o.m4a')[argsAudio(p, (x) => x.path, 'C:/o.m4a').indexOf('-filter_complex') + 1];
    expect(graf.split(';').filter((x) => x.includes(FILTER_BERSIH.kuat))).toHaveLength(1);
    expect(graf).not.toContain(FILTER_BERSIH.ringan);
  });

  it('args_bersih_hanya_suara', () => {
    expect(argsBersih('C:/a b/x.mp4', 'C:/c/x-ringan.m4a', 'ringan')).toEqual([
      '-y', '-i', 'C:/a b/x.mp4', '-map', '0:a:0', '-vn', '-af', FILTER_BERSIH.ringan, '-c:a', 'aac', '-b:a', '192k', 'C:/c/x-ringan.m4a',
    ]);
  });

  it('pratinjau_pakai_suara_bersih_bila_sudah_siap', () => {
    const b = bahan({ pathKerja: 'C:/c/kerja.mp4', pathBersih: { kuat: 'C:/c/b-kuat.m4a' } });
    expect(pathSuaraPratinjau(b, klip())).toBe('C:/c/kerja.mp4');
    expect(pathSuaraPratinjau(b, klip({ bersih: 'kuat' }))).toBe('C:/c/b-kuat.m4a');
    expect(pathSuaraPratinjau(b, klip({ bersih: 'ringan' }))).toBe('C:/c/kerja.mp4'); // belum siap → suara asli
  });
});
