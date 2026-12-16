import { describe, expect, it } from 'vitest';
import { Pemutar } from '../../src/render/pemutar';
import { buatProyek, type Proyek } from '../../src/inti/model';

// Proyek dengan satu klip sepanjang `akhir` frame (30 fps).
const proyek = (akhir: number): Proyek => ({
  ...buatProyek('uji', '9:16', 30),
  klip: [{ id: 'k', bahanId: 'b', baris: 'video1', mulai: 0, durasi: akhir, masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1 }],
});

function siapkan(akhir = 300) {
  let waktu = 0;
  const antrean: (() => void)[] = [];
  const digambar: [number, boolean][] = [];
  const p = new Pemutar(
    () => proyek(akhir),
    async (f, berjalan) => {
      digambar.push([f, berjalan]);
    },
    () => waktu,
    (cb) => antrean.push(cb),
  );
  const maju = async (ms: number) => {
    waktu += ms;
    const cb = antrean.splice(0);
    cb.forEach((f) => f());
    await new Promise((r) => setTimeout(r, 0));
  };
  return { p, maju, digambar };
}

describe('Pemutar', () => {
  it('pemutar_maju_sesuai_jam', async () => {
    const { p, maju, digambar } = siapkan();
    const terlapor: number[] = [];
    p.onFrame = (f) => terlapor.push(f);
    p.main();
    expect(p.berjalan).toBe(true);
    await maju(500);
    expect(p.frame).toBe(15);
    await maju(500);
    expect(p.frame).toBe(30);
    expect(terlapor.at(-1)).toBe(30);
    expect(digambar.at(-1)).toEqual([30, true]);
    p.jeda();
    await maju(1000);
    expect(p.frame).toBe(30);
    expect(p.berjalan).toBe(false);
  });

  it('pemutar_berhenti_di_akhir', async () => {
    const { p, maju } = siapkan(60);
    p.main();
    await maju(5000);
    expect(p.frame).toBe(60);
    expect(p.berjalan).toBe(false);
    p.main(); // di akhir: mulai lagi dari awal
    expect(p.frame).toBe(0);
    expect(p.berjalan).toBe(true);
  });

  it('ke_frame_jepit dan menggambar dalam keadaan diam', async () => {
    const { p, digambar } = siapkan(90);
    await p.ke(-5);
    expect(p.frame).toBe(0);
    await p.ke(1000);
    expect(p.frame).toBe(90);
    await p.ke(12.6);
    expect(p.frame).toBe(13);
    expect(digambar.at(-1)).toEqual([13, false]);
  });

  it('ke() saat berjalan melanjutkan dari frame baru', async () => {
    const { p, maju } = siapkan();
    p.main();
    await maju(100);
    await p.ke(100);
    await maju(1000);
    expect(p.frame).toBe(130);
  });

  it('frame tidak digambar bersamaan (gambar lambat → frame dilewati)', async () => {
    let waktu = 0;
    const antrean: (() => void)[] = [];
    let aktif = 0;
    let maks = 0;
    let selesai!: () => void;
    const p = new Pemutar(
      () => proyek(300),
      () => new Promise<void>((r) => {
        aktif++;
        maks = Math.max(maks, aktif);
        selesai = () => {
          aktif--;
          r();
        };
      }),
      () => waktu,
      (cb) => antrean.push(cb),
    );
    p.main();
    for (let i = 0; i < 5; i++) {
      waktu += 100;
      antrean.splice(0).forEach((f) => f());
    }
    expect(maks).toBe(1);
    selesai();
  });

  it('pemutar_gambar_lama_tidak_menimpa_frame_baru', async () => {
    // Gambar frame 0 lambat (mis. gambar baru dimuat), lalu pengguna pindah ke 30.
    const tunda: (() => void)[] = [];
    const p = new Pemutar(
      () => proyek(300),
      (f) => (f === 0 ? new Promise<void>((r) => tunda.push(r)) : Promise.resolve()),
      () => 0,
      () => {},
    );
    const terlapor: number[] = [];
    p.onFrame = (f) => terlapor.push(f);
    const lama = p.ke(0);
    await p.ke(30);
    tunda.forEach((r) => r());
    await lama;
    expect(p.frame).toBe(30);
    expect(terlapor.at(-1)).toBe(30);
  });
});
