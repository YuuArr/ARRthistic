import { beforeEach, describe, expect, test } from 'vitest';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';
import {
  adalahPengganti, aturKlip, aturMasuk, aturPembuatId, hapusBahan, isiPengganti, salinEfekKlip, tambahBahan,
  tambahEfek, tambahKlip, tambahTransisi, tempelEfekKlip, trim, type DefEfekMinimal, type Perintah,
} from '../../src/inti/perintah';

const info = (durasi: number) => ({
  durasi, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0 as const, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true,
});
const bahan = (id: string, jenis: Bahan['jenis'], durasi: number, path = `C:/v/${id}.mp4`): Bahan => ({
  id, path, jenis, info: info(durasi), pathKerja: null, pathProxy: null,
});
const PANJANG = bahan('panjang', 'video', 20); // 600 frame
const PENDEK = bahan('pendek', 'video', 2); // 60 frame
const P1 = bahan('p1', 'foto', 0, 'C:/data/beku/pengganti-shot-1-abcd1234.png');
const P2 = bahan('p2', 'foto', 0, 'C:/data/beku/pengganti-shot-2-abcd1234.png');
const MUSIK = bahan('musik', 'audio', 30);
const WARM: DefEfekMinimal = { id: 'hangat', versi: 1, parameter: [{ id: 'kuat', bawaan: 50 }] };
const DISSOLVE: DefEfekMinimal = { id: 'dissolve', versi: 1, parameter: [] };

let n = 0;
beforeEach(() => {
  n = 0;
  aturPembuatId(() => `id${++n}`);
});
const jalankan = (p: Proyek, ...cs: Perintah[]) => cs.reduce((q, c) => c.jalankan(q), p);
const baris = (p: Proyek, b = 'video1') => p.klip.filter((k) => k.baris === b).sort((a, c) => a.mulai - c.mulai);
const ringkas = (k: Klip) => [k.bahanId, k.mulai, k.durasi, Math.round(k.masuk * 100) / 100];

/** Shot 1 [0,150) dan shot 2 [150,300) sebagai gambar pengganti di Video 1, dissolve di sambungan. */
function proyekShot() {
  let p = jalankan(buatProyek('uji', '16:9', 30), ...[PANJANG, PENDEK, P1, P2, MUSIK].map(tambahBahan));
  p = jalankan(p, tambahKlip('p1', 'video1', 0), trim('id1', 'akhir', 150), tambahKlip('p2', 'video1', 150), trim('id2', 'akhir', 300));
  return jalankan(p, tambahTransisi(DISSOLVE, 'video1', 150));
}

describe('gambar pengganti', () => {
  test('dikenali dari nama berkas', () => {
    expect(adalahPengganti(P1)).toBe(true);
    expect(adalahPengganti(PANJANG)).toBe(false);
    expect(adalahPengganti({ jenis: 'foto', path: 'C:/foto/liburan.png' })).toBe(false);
  });

  test('footage panjang dari panel dipotong sepanjang shot, transisi tetap', () => {
    const p = jalankan(proyekShot(), isiPengganti('id1', { bahanId: 'panjang' }));
    expect(baris(p).map(ringkas)).toEqual([['panjang', 0, 150, 0], ['p2', 150, 150, 0]]);
    expect(p.transisi).toHaveLength(1);
  });

  test('footage pendek mengisi awal shot, sisanya tetap pengganti untuk footage kedua', () => {
    let p = jalankan(proyekShot(), isiPengganti('id2', { bahanId: 'pendek' }));
    expect(baris(p).map(ringkas)).toEqual([['p1', 0, 150, 0], ['pendek', 150, 60, 0], ['p2', 210, 90, 0]]);
    const sisa = baris(p)[2].id;
    p = jalankan(p, isiPengganti(sisa, { bahanId: 'panjang' }));
    expect(baris(p).map(ringkas)).toEqual([['p1', 0, 150, 0], ['pendek', 150, 60, 0], ['panjang', 210, 90, 0]]);
    expect(p.transisi.map((t) => t.potonganDi)).toEqual([150]);
  });

  test('klip dari Video 2 yang sudah dipotong pindah ke shot memakai bagian potongannya', () => {
    let p = proyekShot();
    // Video 2: footage panjang, dipangkas jadi detik 4–8 (120 frame).
    p = jalankan(p, tambahKlip('panjang', 'video2', 400), trim('id4', 'awal', 520), trim('id4', 'akhir', 640));
    const v2 = baris(p, 'video2')[0];
    expect(ringkas(v2)).toEqual(['panjang', 520, 120, 4]);
    p = jalankan(p, aturKlip(v2.id, { volume: 0.5 }), isiPengganti('id1', { klipId: v2.id }));
    expect(baris(p, 'video2')).toEqual([]); // pindah, tidak tertinggal
    const [isi, sisa] = baris(p);
    expect(ringkas(isi)).toEqual(['panjang', 0, 120, 4]);
    expect(isi.volume).toBe(0.5);
    expect(ringkas(sisa)).toEqual(['p1', 120, 30, 0]);
  });

  test('klip lebih panjang dari shot dipotong sepanjang shot', () => {
    let p = jalankan(proyekShot(), tambahKlip('panjang', 'video2', 400)); // 600 frame
    p = jalankan(p, isiPengganti('id2', { klipId: 'id4' }));
    expect(baris(p).map(ringkas)).toEqual([['p1', 0, 150, 0], ['panjang', 150, 150, 0]]);
  });

  test('suara dan klip bukan pengganti ditolak', () => {
    const p = proyekShot();
    expect(() => isiPengganti('id1', { bahanId: 'musik' }).jalankan(p)).toThrow('video atau foto');
    const q = jalankan(p, isiPengganti('id1', { bahanId: 'panjang' }));
    const isi = baris(q)[0].id;
    expect(() => isiPengganti(isi, { bahanId: 'pendek' }).jalankan(q)).toThrow('bukan gambar pengganti');
  });
});

describe('geser isi klip', () => {
  test('masuk berubah, posisi dan panjang tetap, dijepit ke panjang footage', () => {
    let p = jalankan(proyekShot(), isiPengganti('id1', { bahanId: 'panjang' }));
    const id = baris(p)[0].id;
    p = jalankan(p, aturMasuk(id, 5));
    expect(ringkas(baris(p)[0])).toEqual(['panjang', 0, 150, 5]);
    p = jalankan(p, aturMasuk(id, 99));
    expect(ringkas(baris(p)[0])).toEqual(['panjang', 0, 150, 15]); // 20 dtk − 5 dtk dipakai
    p = jalankan(p, aturMasuk(id, -3));
    expect(baris(p)[0].masuk).toBe(0);
  });
});

describe('hapus bahan', () => {
  test('bahan dan semua klipnya hilang, transisi di ujungnya ikut', () => {
    let p = jalankan(proyekShot(), tambahKlip('panjang', 'video2', 400));
    p = jalankan(p, hapusBahan('p2'));
    expect(p.bahan.map((b) => b.id)).not.toContain('p2');
    expect(baris(p).map((k) => k.bahanId)).toEqual(['p1']);
    expect(p.transisi).toEqual([]);
    p = jalankan(p, hapusBahan('pendek')); // tidak dipakai
    expect(p.bahan.map((b) => b.id)).toEqual(['panjang', 'p1', 'musik']);
  });
});

describe('salin dan tempel efek klip', () => {
  test('pengaturan dan balok efek pindah, panjang balok menyesuaikan klip tujuan', () => {
    let p = jalankan(proyekShot(), isiPengganti('id1', { bahanId: 'panjang' }), isiPengganti('id2', { bahanId: 'pendek' }));
    const [a, b] = baris(p);
    p = jalankan(p, aturKlip(a.id, { crop: { kiri: 0.1, kanan: 0, atas: 0, bawah: 0.2 }, volume: 0.3, paskan: 'muat-hitam' }));
    p = jalankan(p, tambahEfek(WARM, 30, 120)); // 20 %–100 % klip a
    const s = salinEfekKlip(p, a.id);
    expect(s.balok).toHaveLength(1);
    p = jalankan(p, tempelEfekKlip(s, [b.id]));
    const kb = p.klip.find((k) => k.id === b.id)!;
    expect(kb.crop).toEqual({ kiri: 0.1, kanan: 0, atas: 0, bawah: 0.2 });
    expect([kb.volume, kb.paskan, kb.mulai, kb.durasi]).toEqual([0.3, 'muat-hitam', 150, 60]);
    const baru = p.efek.filter((e) => e.mulai >= 150);
    expect(baru.map((e) => [e.efekId, e.mulai, e.durasi])).toEqual([['hangat', 162, 48]]);
  });

  test('efek yang sama yang sudah menutupi tujuan tidak digandakan (2 footage dalam 1 shot)', () => {
    let p = jalankan(proyekShot(), isiPengganti('id1', { bahanId: 'pendek' }));
    const [a, sisa] = baris(p);
    p = jalankan(p, isiPengganti(sisa.id, { bahanId: 'panjang' }), tambahEfek(WARM, 0, 150)); // efek per shot
    const b = baris(p)[1];
    p = jalankan(p, tempelEfekKlip(salinEfekKlip(p, a.id), [b.id]));
    expect(p.efek).toHaveLength(1);
  });

  test('crop kosong di sumber mematikan crop tujuan', () => {
    let p = jalankan(proyekShot(), isiPengganti('id1', { bahanId: 'panjang' }), isiPengganti('id2', { bahanId: 'pendek' }));
    const [a, b] = baris(p);
    p = jalankan(p, aturKlip(b.id, { crop: { kiri: 0.2, kanan: 0, atas: 0, bawah: 0 } }));
    p = jalankan(p, tempelEfekKlip(salinEfekKlip(p, a.id), [b.id]));
    expect(p.klip.find((k) => k.id === b.id)!.crop).toBeUndefined();
  });
});
