import { describe, expect, it } from 'vitest';
import { rencanaFrame } from '../../src/render/rencana';
import { buatProyek, type Bahan, type BalokEfek, type Klip, type Proyek } from '../../src/inti/model';
import { Pustaka } from '../../src/efek/pustaka';
import type { DefEfek } from '../../src/efek/format';

const def = (id: string, jenis: DefEfek['jenis'] = 'efek', ubah: Partial<DefEfek> = {}): DefEfek => ({
  format: 1, id, versi: 1, nama: id, sinonim: [], kelompok: jenis === 'transisi' ? 'transisi' : jenis === 'teks' ? 'teks' : 'warna', jenis,
  parameter: [{ id: 'kuat', label: 'Kuat', tipe: 'angka', min: 0, maks: 1, bawaan: 0.5 }],
  shader: jenis === 'teks' ? null : '#version 300 es\nvoid main(){}', resep: null,
  teks: jenis === 'teks' ? { tata: 'tengah', animasi: 'muncul', font: 'Inter', berat: 600, ukuran: 80, warna: '#ffffff', latar: null } : null,
  ...ubah,
});
const pustaka = new Pustaka();
for (const d of [def('a'), def('b'), def('larut', 'transisi'), def('kutipan', 'teks'), def('racik', 'efek', { shader: null, resep: [{ efekId: 'a', nilai: { kuat: 0.9 } }, { efekId: 'b', nilai: {} }] })]) {
  pustaka.tambah(d, 'bawaan');
}
const bahan: Bahan = { id: 'v', path: 'v.mp4', jenis: 'video', pathKerja: null, pathProxy: null, info: { durasi: 100, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: null, adaAudio: false } };
const klip = (id: string, baris: Klip['baris'], mulai: number, durasi: number, ubah: Partial<Klip> = {}): Klip => ({
  id, bahanId: 'v', baris, mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0,
  paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});
const balok = (id: string, efekId: string, mulai: number, durasi: number, ubah: Partial<BalokEfek> = {}): BalokEfek => ({
  id, efekId, versiEfek: 1, mulai, durasi, nilai: {}, aktif: true, seed: 7, ...ubah,
});
const proyek = (ubah: Partial<Proyek>): Proyek => ({ ...buatProyek('uji', '9:16', 30), bahan: [bahan], ...ubah });
const jenis = (p: Proyek, f: number) => rencanaFrame(p, f, pustaka).map((l) => (l.jenis === 'klip' ? `klip:${l.klip.id}` : `${l.jenis}`));

describe('rencanaFrame', () => {
  it('baris_tambahan_ikut_urutan_dan_efek_hanya_kena_bawahnya', () => {
    const p = proyek({
      baris: ['teks', 'efek', 'overlay', 'video3', 'efek2', 'video2', 'video1', 'musik', 'narasi'],
      klip: [klip('o', 'overlay', 0, 30), klip('v1', 'video1', 0, 30), klip('v2', 'video2', 0, 30), klip('v3', 'video3', 0, 30)],
      efek: [balok('utama', 'a', 0, 30), balok('bawah', 'b', 0, 30, { baris: 'efek2' })],
    });
    const urut = rencanaFrame(p, 10, pustaka).map((l) => (l.jenis === 'klip' ? l.klip.id : l.jenis === 'efek' ? l.balok.id : l.jenis));
    expect(urut).toEqual(['v1', 'v2', 'bawah', 'v3', 'o', 'utama']);
    expect(rencanaFrame({ ...p, barisMati: ['efek2'] }, 10, pustaka).map((l) => (l.jenis === 'efek' ? l.balok.id : l.jenis)))
      .toEqual(['klip', 'klip', 'klip', 'klip', 'utama']);
  });

  it('urutan baris bawah ke atas: video1, video2, overlay, efek, teks', () => {
    const p = proyek({
      klip: [klip('o', 'overlay', 0, 30), klip('v1', 'video1', 0, 30), klip('v2', 'video2', 0, 30), klip('m', 'musik', 0, 30)],
      efek: [balok('e', 'a', 0, 30)],
      teks: [{ id: 't', efekId: 'kutipan', mulai: 0, durasi: 30, isi: 'Halo', isiKecil: '', nilai: {}, aktif: true }],
    });
    expect(jenis(p, 10)).toEqual(['klip:v1', 'klip:v2', 'klip:o', 'efek', 'teks']);
    expect(jenis({ ...p, barisMati: ['video2', 'efek'] }, 10)).toEqual(['klip:v1', 'klip:o', 'teks']);
    expect(jenis(p, 30)).toEqual([]);
  });

  it('detik sumber, fade dan opasitas', () => {
    const p = proyek({ klip: [klip('v1', 'video1', 30, 60, { masuk: 2, kecepatan: 2, fadeMasuk: 10, opasitas: 0.5 })] });
    const [l] = rencanaFrame(p, 35, pustaka);
    expect(l).toMatchObject({ jenis: 'klip', detik: 2 + (5 / 30) * 2, alfa: 0.5 * 0.5 });
    const fadeKeluar = proyek({ klip: [klip('v1', 'video1', 0, 30, { fadeKeluar: 10 })] });
    expect(rencanaFrame(fadeKeluar, 29, pustaka)[0]).toMatchObject({ alfa: 0.1 });
  });

  it('efek mati dilewati; efek diurut mulai lalu urutan buat; resep dijabarkan', () => {
    const p = proyek({
      efek: [balok('e2', 'b', 5, 30), balok('e1', 'a', 0, 30, { nilai: { kuat: 0.2 } }), balok('mati', 'a', 0, 30, { aktif: false }), balok('r', 'racik', 5, 30), balok('hilang', 'tidak-ada', 0, 30)],
    });
    const efek = rencanaFrame(p, 10, pustaka).filter((l) => l.jenis === 'efek');
    expect(efek.map((l) => l.jenis === 'efek' && l.balok.id)).toEqual(['e1', 'e2', 'r']);
    const [e1, , r] = efek;
    expect(e1.jenis === 'efek' && e1.langkah).toEqual([{ def: pustaka.dapat('a'), nilai: { kuat: 0.2 } }]);
    expect(r.jenis === 'efek' && r.langkah.map((x) => [x.def.id, x.nilai])).toEqual([['a', { kuat: 0.9 }], ['b', {}]]);
    // Frame terakhir balok = progres 1 (efek berakhir tepat di nilai akhirnya).
    expect(e1).toMatchObject({ progres: 10 / 29, waktu: 10 / 30 });
    const akhir = rencanaFrame(p, 29, pustaka).find((l) => l.jenis === 'efek' && l.balok.id === 'e1');
    expect(akhir).toMatchObject({ progres: 1 });
  });

  it('transisi: jendela di tengah potongan, sumber kiri dibekukan', () => {
    const p = proyek({
      klip: [klip('kiri', 'video1', 0, 30), klip('kanan', 'video1', 30, 30, { masuk: 5 })],
      transisi: [{ id: 'tr', efekId: 'larut', baris: 'video1', potonganDi: 30, durasi: 10, nilai: {} }],
    });
    expect(jenis(p, 24)).toEqual(['klip:kiri']);
    expect(jenis(p, 35)).toEqual(['klip:kanan']);
    const [t] = rencanaFrame(p, 30, pustaka);
    expect(t).toMatchObject({ jenis: 'transisi', progres: 0.5 });
    if (t.jenis !== 'transisi') throw new Error();
    expect(t.kiri.detik).toBeCloseTo(29 / 30);
    expect(t.kanan.detik).toBe(5);
    const [awal] = rencanaFrame(p, 25, pustaka);
    if (awal.jenis !== 'transisi') throw new Error();
    expect(awal.progres).toBe(0);
    expect(awal.kanan.detik).toBe(5);
  });
});
