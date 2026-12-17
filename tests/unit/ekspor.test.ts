import { describe, expect, it } from 'vitest';
import { BackendPalsu } from '../../src/backend-palsu';
import { eksporProyek, faktorSupersampel, type AlatEkspor } from '../../src/ekspor/ekspor';
import { Pustaka } from '../../src/efek/pustaka';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';

const bahan = (id: string, jenis: Bahan['jenis'] = 'video'): Bahan => ({
  id, path: `C:/m/${id}.mp4`, jenis, pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
});
const klip = (id: string, bahanId: string, ubah: Partial<Klip> = {}): Klip => ({
  id, bahanId, baris: 'video1', mulai: 0, durasi: 60, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});
const proyek = (ubah: Partial<Proyek> = {}): Proyek => ({
  ...buatProyek('uji', '9:16', 30), bahan: [bahan('v'), bahan('f', 'foto')], klip: [klip('k', 'v'), klip('kf', 'f', { baris: 'video2', durasi: 30 })], ...ubah,
});

function siapkan(o: { batalDi?: number; ruang?: number } = {}) {
  const b = new BackendPalsu();
  b.berkas.set('C:/m/v.mp4', new Uint8Array(1));
  b.berkas.set('C:/m/f.mp4', new Uint8Array(1));
  if (o.ruang !== undefined) b.ruang = o.ruang;
  const log = { stempel: [] as number[], dibuka: 0, ditutup: 0, digambar: 0, ffmpeg: [] as string[], dekoderDitutup: 0, permintaan: [] as number[] };
  const pengendali = new AbortController();
  b.ffmpeg = async (id, args) => {
    log.ffmpeg.push(id);
    b.berkas.set(args[args.length - 1], new Uint8Array(1));
  };
  const alat: AlatEkspor = {
    backend: b,
    buatDekoder: () => ({
      frame: async (detik) => {
        log.permintaan.push(detik);
        log.dibuka++;
        return { gambar: { close: () => log.ditutup++ } as unknown as TexImageSource, rotasi: 0, tutup: () => log.ditutup++ };
      },
      tutup: () => {
        log.dekoderDitutup++;
      },
    }),
    muatFoto: async () => ({ gambar: {} as TexImageSource, rotasi: 0, tutup: () => {} }),
    buatPenggambar: () => ({ penggambar: {} as never, kanvas: {} as never }),
    buatEnkoder: async ({ tulis }) => ({
      tambah: async (detik) => {
        log.stempel.push(Math.round(detik * 1e6));
        if (o.batalDi !== undefined && log.stempel.length === o.batalDi) pengendali.abort();
        await tulis(new Uint8Array([1, 2]));
      },
      selesai: async () => {},
      batal: async () => {},
    }),
    gambar: () => {
      log.digambar++;
      return [];
    },
  };
  return { b, alat, log, pengendali };
}

const opsi = { path: 'C:/hasil/video.mp4' };

const defMinimal = (id: string) => ({
  format: 1, id, versi: 1, nama: id, sinonim: [], jenis: 'efek', parameter: [],
  shader: '#version 300 es\nprecision highp float;\nout vec4 warna;\nvoid main(){ warna = vec4(1.0); }', resep: null, teks: null, lut: null,
});

describe('eksporProyek', () => {
  it('ekspor_jumlah_frame dan hasil akhir', async () => {
    const { b, alat, log, pengendali } = siapkan();
    const progres: number[] = [];
    const h = await eksporProyek(proyek(), new Pustaka(), opsi, alat, (p) => progres.push(p), pengendali.signal);
    expect(h).toEqual({ ok: true, path: 'C:/hasil/video.mp4' });
    expect(log.stempel).toHaveLength(60);
    expect(log.stempel[0]).toBe(0);
    expect(log.stempel[59]).toBe(Math.round((59 / 30) * 1e6));
    expect(log.digambar).toBe(60);
    expect(log.ffmpeg).toEqual(['ekspor-audio', 'ekspor-mux']);
    expect(b.berkas.has('C:/hasil/video.mp4')).toBe(true);
    // Berkas sementara dihapus.
    expect([...b.berkas.keys()].filter((k) => k.includes('.arrtmp.'))).toEqual([]);
    expect(progres.at(-1)).toBe(100);
  });

  it('ekspor_semua_frame_ditutup dan dekoder ditutup', async () => {
    const { alat, log, pengendali } = siapkan();
    await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(log.dibuka).toBe(60);
    expect(log.ditutup).toBe(log.dibuka);
    expect(log.dekoderDitutup).toBe(1);
    // Permintaan detik ke dekoder maju terus.
    expect(log.permintaan).toEqual([...log.permintaan].sort((a, b) => a - b));
  });

  it('ekspor_tolak_bahan_hilang', async () => {
    const { b, alat, pengendali } = siapkan();
    b.berkas.delete('C:/m/v.mp4');
    const h = await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h).toEqual({ ok: false, pesan: 'File berikut tidak ditemukan: C:/m/v.mp4' });
  });

  it('bahan di baris mati tidak diperiksa', async () => {
    const { b, alat, pengendali } = siapkan();
    b.berkas.delete('C:/m/f.mp4');
    const h = await eksporProyek(proyek({ barisMati: ['video2'] }), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h.ok).toBe(true);
  });

  it('ekspor_disk_penuh', async () => {
    const { alat, pengendali } = siapkan({ ruang: 1000 });
    const h = await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toMatch(/^Ruang disk kurang: butuh sekitar [\d,.]+ GB/);
  });

  it('proyek kosong ditolak', async () => {
    const { alat, pengendali } = siapkan();
    const h = await eksporProyek(proyek({ klip: [] }), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h).toEqual({ ok: false, pesan: 'Proyek masih kosong.' });
  });

  it('ekspor_batal_hapus_sisa', async () => {
    const { b, alat, log, pengendali } = siapkan({ batalDi: 20 });
    const h = await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h).toEqual({ ok: false, pesan: 'Ekspor dibatalkan' });
    expect(log.stempel.length).toBeLessThanOrEqual(21);
    expect(log.ditutup).toBe(log.dibuka);
    expect([...b.berkas.keys()].filter((k) => k.includes('.arrtmp.') || k === 'C:/hasil/video.mp4')).toEqual([]);
    expect(log.ffmpeg).toEqual([]);
  });

  it('ekspor_progres_naik_monoton', async () => {
    const { alat, pengendali } = siapkan();
    const progres: number[] = [];
    const sisa: number[] = [];
    await eksporProyek(proyek(), new Pustaka(), opsi, alat, (p, s) => {
      progres.push(p);
      sisa.push(s);
    }, pengendali.signal);
    for (let i = 1; i < progres.length; i++) expect(progres[i]).toBeGreaterThanOrEqual(progres[i - 1]);
    expect(progres[0]).toBeGreaterThanOrEqual(0);
    expect(sisa.every((s) => s >= 0 && Number.isFinite(s))).toBe(true);
  });

  it('galat ffmpeg dilaporkan dan sisa dihapus', async () => {
    const { b, alat, pengendali } = siapkan();
    b.ffmpeg = async (id) => {
      if (id === 'ekspor-mux') throw new Error('FFmpeg gagal: rusak');
    };
    const h = await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(h).toEqual({ ok: false, pesan: 'Ekspor gagal: FFmpeg gagal: rusak' });
    expect([...b.berkas.keys()].filter((k) => k.includes('.arrtmp.'))).toEqual([]);
  });

  it('ekspor_720p_memakai_ukuran_dan_skala_keluaran', async () => {
    const { alat, pengendali } = siapkan();
    const dipakai: { penggambar?: [number, number]; enkoder?: [number, number, number]; skala?: number[] } = { skala: [] };
    const asliPenggambar = alat.buatPenggambar;
    alat.buatPenggambar = (l, t) => ((dipakai.penggambar = [l, t]), asliPenggambar(l, t));
    const asliEnkoder = alat.buatEnkoder;
    alat.buatEnkoder = (o) => ((dipakai.enkoder = [o.lebar, o.tinggi, o.bitrate]), asliEnkoder(o));
    alat.gambar = (_g, _p, _f, _s, _pu, skala) => (dipakai.skala!.push(skala), []);
    const h = await eksporProyek(proyek(), new Pustaka(), { path: 'C:/hasil/v.mp4', ukuran: '720p' }, alat, () => {}, pengendali.signal);
    expect(h.ok).toBe(true);
    expect(dipakai.penggambar).toEqual([720, 1280]);
    expect(dipakai.enkoder?.slice(0, 2)).toEqual([720, 1280]);
    expect(dipakai.enkoder![2]).toBeLessThan(12_000_000);
    expect(new Set(dipakai.skala)).toEqual(new Set([2 / 3]));
  });

  it('ekspor_kualitas_tinggi_dan_label_bt709_saat_mux', async () => {
    const { b, alat, pengendali } = siapkan();
    let bitrate = 0;
    const asliEnkoder = alat.buatEnkoder;
    alat.buatEnkoder = async (o) => ((bitrate = o.bitrate), { ...(await asliEnkoder(o)), bt709: true });
    const argsMux: string[][] = [];
    const asliFf = b.ffmpeg;
    b.ffmpeg = async (id, args, d, p) => {
      if (id === 'ekspor-mux') argsMux.push(args);
      return asliFf(id, args, d, p);
    };
    const h = await eksporProyek(proyek(), new Pustaka(), { path: 'C:/hasil/v.mp4', kualitas: 'tinggi' }, alat, () => {}, pengendali.signal);
    expect(h.ok).toBe(true);
    expect(bitrate).toBe(20_000_000);
    expect(argsMux[0]).toContain('-bsf:v');
  });

  it('ekspor_tanpa_bt709_tidak_memberi_label', async () => {
    const { b, alat, pengendali } = siapkan();
    const argsMux: string[][] = [];
    const asliFf = b.ffmpeg;
    b.ffmpeg = async (id, args, d, p) => {
      if (id === 'ekspor-mux') argsMux.push(args);
      return asliFf(id, args, d, p);
    };
    await eksporProyek(proyek(), new Pustaka(), opsi, alat, () => {}, pengendali.signal);
    expect(argsMux[0]).not.toContain('-bsf:v');
  });

  it('ekspor_dengan_efek_gerak_dirender_2x_lalu_diperkecil', async () => {
    const { alat, pengendali } = siapkan();
    const pustaka = new Pustaka();
    pustaka.tambah({ ...defMinimal('zoom'), kelompok: 'gerak' } as never, 'bawaan');
    pustaka.tambah({ ...defMinimal('warna'), kelompok: 'warna' } as never, 'bawaan');
    const opsiPenggambar: unknown[] = [];
    const skala: number[] = [];
    const asli = alat.buatPenggambar;
    alat.buatPenggambar = (l, t, o) => (opsiPenggambar.push([l, t, o]), asli(l, t, o));
    alat.gambar = (_g, _p, _f, _s, _pu, sk) => (skala.push(sk), []);
    const balok = (efekId: string, aktif = true) => ({ id: efekId, efekId, versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif, seed: 1 });
    const p = { ...proyek(), efek: [balok('zoom')] };
    expect((await eksporProyek(p, pustaka, opsi, alat, () => {}, pengendali.signal)).ok).toBe(true);
    expect(opsiPenggambar[0]).toEqual([1080, 1920, { yuv: true, faktor: 2 }]);
    expect(new Set(skala)).toEqual(new Set([2]));
    expect(faktorSupersampel({ ...p, efek: [balok('warna')] }, pustaka, 1080, 1920)).toBe(1);
    expect(faktorSupersampel({ ...p, efek: [balok('zoom', false)] }, pustaka, 1080, 1920)).toBe(1);
    expect(faktorSupersampel(p, pustaka, 2160, 3840)).toBe(1);
  });
});
