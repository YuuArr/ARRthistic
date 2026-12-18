import { describe, expect, it } from 'vitest';
import { barisUntukBahan, barisUntukSuaraEfek, bolehDiBaris, barisTransisi, sasaranEfek } from '../../src/ui/aturan';
import { buatProyek, URUTAN_BARIS, type Bahan, type Klip, type Proyek } from '../../src/inti/model';
import { Riwayat } from '../../src/inti/perintah';

const bahan = (id: string, jenis: Bahan['jenis']): Bahan => ({
  id, path: id, jenis, pathKerja: null, pathProxy: null,
  info: { durasi: 10, lebar: 1, tinggi: 1, fps: 30, rotasi: 0, codecVideo: null, codecAudio: 'aac', adaAudio: true },
});
const klip = (id: string, baris: Klip['baris'], mulai: number, durasi: number): Klip => ({
  id, bahanId: 'a', baris, mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0,
  paskan: 'isi', campur: 'normal', opasitas: 1,
});
const proyek = (klip: Klip[] = []): Proyek => ({ ...buatProyek('u', '9:16', 30), klip });
const tanpa = { shift: false, alt: false };

describe('aturan UI', () => {
  it('audio ke narasi bila kosong, selain itu musik', () => {
    expect(barisUntukBahan(proyek(), bahan('a', 'audio'), 0, tanpa)).toBe('narasi');
    expect(barisUntukBahan(proyek([klip('n', 'narasi', 0, 300)]), bahan('a', 'audio'), 30, tanpa)).toBe('musik');
  });

  it('video/foto ke Video 1; Shift → Video 2; Alt → Overlay', () => {
    expect(barisUntukBahan(proyek(), bahan('v', 'video'), 0, tanpa)).toBe('video1');
    expect(barisUntukBahan(proyek(), bahan('f', 'foto'), 0, { shift: true, alt: false })).toBe('video2');
    expect(barisUntukBahan(proyek(), bahan('f', 'foto'), 0, { shift: false, alt: true })).toBe('overlay');
  });

  it('seret langsung ke baris yang cocok; baris tidak cocok memakai aturan bawaan', () => {
    expect(barisUntukBahan(proyek(), bahan('v', 'video'), 0, tanpa, 'overlay')).toBe('overlay');
    expect(barisUntukBahan(proyek(), bahan('a', 'audio'), 0, tanpa, 'musik')).toBe('musik');
    expect(barisUntukBahan(proyek(), bahan('a', 'audio'), 0, tanpa, 'video1')).toBe('narasi');
    expect(barisUntukBahan(proyek(), bahan('v', 'video'), 0, tanpa, 'teks')).toBe('video1');
    // Shift/Alt yang ditahan menang atas baris tempat dilepas.
    expect(barisUntukBahan(proyek(), bahan('f', 'foto'), 0, { shift: true, alt: false }, 'video1')).toBe('video2');
    expect(barisUntukBahan(proyek(), bahan('v', 'video'), 0, { shift: false, alt: true }, 'video1')).toBe('overlay');
    expect(bolehDiBaris('foto', 'video2')).toBe(true);
    expect(bolehDiBaris('audio', 'overlay')).toBe(false);
  });

  it('sasaran efek: rentang klip terpilih, atau 3 dtk dari playhead', () => {
    const p = proyek([klip('a', 'video1', 30, 60), klip('b', 'video1', 90, 30)]);
    expect(sasaranEfek(p, { jenis: 'klip', ids: ['a', 'b'] }, 0)).toEqual({ mulai: 30, durasi: 90 });
    expect(sasaranEfek(p, null, 45)).toEqual({ mulai: 45, durasi: 90 });
    expect(sasaranEfek(p, { jenis: 'efek', ids: ['x'] }, 10)).toEqual({ mulai: 10, durasi: 90 });
  });

  it('baris transisi mengikuti klip terpilih di Video 2', () => {
    const p = proyek([klip('a', 'video2', 0, 30)]);
    expect(barisTransisi(p, { jenis: 'klip', ids: ['a'] })).toBe('video2');
    expect(barisTransisi(p, null)).toBe('video1');
  });

  it('baris transisi tanpa pilihan: baris video dengan sambungan terdekat', () => {
    const p = proyek([klip('a', 'video2', 0, 30), klip('b', 'video2', 30, 30), klip('c', 'video1', 0, 300), klip('d', 'video1', 300, 30)]);
    expect(barisTransisi(p, null, 40)).toBe('video2');
    expect(barisTransisi(p, null, 250)).toBe('video1');
    expect(barisTransisi(proyek([klip('e', 'overlay', 0, 30), klip('f', 'overlay', 30, 30)]), null, 30)).toBe('video1');
  });

  it('Riwayat.perbaruiSemua mengubah semua langkah tanpa menambah riwayat', () => {
    const awal = { ...proyek(), bahan: [bahan('v', 'video')] };
    const r = new Riwayat(awal);
    r.lakukan({ nama: 'x', jalankan: (p) => ({ ...p, nama: 'baru' }) });
    r.perbaruiSemua((p) => ({ ...p, bahan: p.bahan.map((b) => ({ ...b, pathProxy: 'proxy.mp4' })) }));
    expect(r.sekarang.bahan[0].pathProxy).toBe('proxy.mp4');
    r.urungkan();
    expect(r.sekarang.nama).toBe('u');
    expect(r.sekarang.bahan[0].pathProxy).toBe('proxy.mp4');
    r.ulangi();
    expect(r.sekarang.bahan[0].pathProxy).toBe('proxy.mp4');
    expect(r.bisaUlangi).toBe(false);
  });

  it('suara_efek_ke_baris_suara_tambahan_yang_kosong', () => {
    // Belum ada baris Suara tambahan: buat Suara 1.
    expect(barisUntukSuaraEfek(proyek(), 30, 15)).toEqual({ baris: 'suara1', baru: true });
    const denganBaris = (klip: Klip[], n = 1): Proyek => {
      const p = proyek(klip);
      const tambahan = Array.from({ length: n }, (_, i) => `suara${i + 1}` as Klip['baris']);
      return { ...p, baris: [...(p.baris ?? URUTAN_BARIS), ...tambahan] };
    };
    // Suara 1 ada dan kosong di titik itu: pakai.
    expect(barisUntukSuaraEfek(denganBaris([klip('x', 'suara1', 100, 10)]), 30, 15)).toEqual({ baris: 'suara1', baru: false });
    // Suara 1 terisi di titik itu: buat Suara 2. Narasi/Musik tidak dipakai agar ducking tidak terpicu.
    expect(barisUntukSuaraEfek(denganBaris([klip('x', 'suara1', 20, 30)]), 30, 15)).toEqual({ baris: 'suara2', baru: true });
    // Enam baris penuh: tidak ada tempat.
    const penuh = Array.from({ length: 6 }, (_, i) => klip(`k${i}`, `suara${i + 1}` as Klip['baris'], 0, 100));
    expect(barisUntukSuaraEfek(denganBaris(penuh, 6), 30, 15)).toBeNull();
  });
});
