import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';
import {
  cekPengganti, dariTeksProyek, keTeksProyek, PenyimpanOtomatis, pakaiDetik, tandaiHilang, tawaranPemulihan, teksPemulihan,
} from '../../src/inti/simpan';

const bahan = (id: string, path: string, durasi = 10): Bahan => ({
  id, path, jenis: 'video', pathKerja: null, pathProxy: null,
  info: { durasi, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
});
const klip = (id: string, bahanId: string, ubah: Partial<Klip> = {}): Klip => ({
  id, bahanId, baris: 'video1', mulai: 0, durasi: 60, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});
const proyek = (): Proyek => ({
  ...buatProyek('Uji', '9:16', 30),
  bahan: [bahan('a', 'D:\\Video\\Proyek\\klip\\a.mp4'), bahan('b', 'E:\\lain\\b.mp4')],
  klip: [klip('k1', 'a'), klip('k2', 'b', { mulai: 60, masuk: 4, durasi: 90, kecepatan: 2 })],
});
const PATH = 'D:\\Video\\Proyek\\uji.arrt';

describe('simpan', () => {
  let b: BackendPalsu;
  beforeEach(() => {
    b = new BackendPalsu();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('teks_proyek_bolak_balik_dengan_path_relatif', () => {
    const p = { ...proyek(), bahan: proyek().bahan.map((x, i) => ({ ...x, hilang: i === 0 })) };
    const teks = keTeksProyek(p, PATH);
    expect(teks).toContain('"klip/a.mp4"');
    expect(teks).not.toContain('hilang');
    const h = dariTeksProyek(teks, PATH);
    expect(h.ok && h.proyek.bahan.map((x) => x.path)).toEqual(['D:\\Video\\Proyek\\klip\\a.mp4', 'E:\\lain\\b.mp4']);
  });

  it('simpan_ditunda_2_detik', async () => {
    const tulis = vi.spyOn(b, 'simpanProyek');
    const pulih = vi.spyOn(b, 'simpanPemulihan');
    const s = new PenyimpanOtomatis(b);
    const tersimpan: number[] = [];
    s.onTersimpan = (v) => tersimpan.push(v);
    for (let i = 1; i <= 5; i++) {
      s.ubah({ ...proyek(), nama: `v${i}` }, PATH, i);
      await vi.advanceTimersByTimeAsync(200);
    }
    expect(tulis).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(tulis).toHaveBeenCalledTimes(1);
    expect(pulih).toHaveBeenCalledTimes(1);
    expect(tulis.mock.calls[0][1]).toContain('"v5"');
    expect(tersimpan).toEqual([5]);
  });

  it('tanpa_path_hanya_pemulihan', async () => {
    const tulis = vi.spyOn(b, 'simpanProyek');
    const s = new PenyimpanOtomatis(b);
    s.ubah(proyek(), null, 1);
    await s.segera();
    expect(tulis).not.toHaveBeenCalled();
    expect(b.pemulihan).toContain('"Uji"');
  });

  it('gagal_tulis_dilaporkan', async () => {
    b.simpanProyek = async () => {
      throw new Error('disk penuh');
    };
    const s = new PenyimpanOtomatis(b);
    let pesan = '';
    s.onGagal = (m) => (pesan = m);
    s.ubah(proyek(), PATH, 1);
    await s.segera();
    expect(pesan).toBe('Simpan otomatis gagal: disk penuh');
  });

  it('pemulihan_ditawarkan', async () => {
    b.pemulihan = teksPemulihan(proyek(), null);
    const t = await tawaranPemulihan(b);
    expect(t?.proyek.nama).toBe('Uji');
    expect(t?.path).toBeNull();
  });

  it('pemulihan_sama_dengan_berkas_tidak_ditawarkan', async () => {
    b.berkas.set(PATH, keTeksProyek(proyek(), PATH));
    b.pemulihan = teksPemulihan(proyek(), PATH);
    expect(await tawaranPemulihan(b)).toBeNull();
    expect(b.pemulihan).toBeNull();
  });

  it('pemulihan_rusak_dibuang', async () => {
    b.pemulihan = '{rusak';
    expect(await tawaranPemulihan(b)).toBeNull();
    expect(b.pemulihan).toBeNull();
  });

  it('bahan_hilang_ditandai', () => {
    const p = tandaiHilang(proyek(), [true, false]);
    expect(p.bahan.map((x) => x.hilang)).toEqual([false, true]);
  });

  it('pakai_detik_bahan', () => {
    // k2: masuk 4 dtk + 90 frame × 2 / 30 fps = 4 + 6 = 10 dtk.
    expect(pakaiDetik(proyek(), 'b')).toBeCloseTo(10);
    expect(pakaiDetik(proyek(), 'a')).toBeCloseTo(2);
  });

  it('relink_durasi_kurang_ditolak', () => {
    const p = proyek();
    expect(cekPengganti(p, 'b', { ...p.bahan[1].info, durasi: 8 })).toBe(
      'File pengganti terlalu pendek: 8,0 detik, padahal yang dipakai di timeline sampai detik 10,0.',
    );
    expect(cekPengganti(p, 'b', { ...p.bahan[1].info, durasi: 10 })).toBeNull();
    expect(cekPengganti(p, 'b', { ...p.bahan[1].info, codecVideo: null, durasi: 30 })).toBe('File pengganti harus berisi video, sama seperti aslinya.');
  });
});

describe('simpan font teks', () => {
  it('font_proyek_dan_pilihan_teks_ikut_tersimpan_dan_terbuka', () => {
    const p: Proyek = {
      ...proyek(),
      font: [{ keluarga: 'Pop', path: 'C:\\Users\\a\\AppData\\beku\\font-Pop-x.ttf' }],
      teks: [{ id: 't1', efekId: 'bab', mulai: 0, durasi: 30, isi: 'Hai', isiKecil: '', nilai: {}, aktif: true, font: 'Pop', tebal: false, miring: true }],
    };
    const r = dariTeksProyek(keTeksProyek(p, PATH), PATH);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.proyek.font).toEqual(p.font);
      expect(r.proyek.teks[0]).toMatchObject({ font: 'Pop', tebal: false, miring: true });
    }
  });
});
