// Golden test gaya teks bawaan: posisi tata letak dan animasi ketik.
import { expect, test, type Page } from '@playwright/test';

const L = 432;
const T = 768;

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
});

/** Render satu balok teks bawaan di atas hitam; kembalikan jumlah piksel terang dan titik beratnya (0..1, kiri atas). */
async function teks(page: Page, efekId: string, isi: string, frame: number, isiKecil = '') {
  return page.evaluate(async ({ efekId, isi, frame, isiKecil, L, T }) => {
    const A = window.ARR;
    await A.siapkanFont();
    const r = A.render({
      lebar: L, tinggi: T, gambar: {}, efek: A.bawaan.efek, frame,
      proyek: { teks: [{ id: 't', efekId, mulai: 0, durasi: 60, isi, isiKecil, nilai: {}, aktif: true }] },
    });
    const d = r.g.bacaPiksel(0, 0, L, T);
    let n = 0; let sx = 0; let sy = 0;
    for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) {
      const i = (y * L + x) * 4;
      if (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] > 100) { n++; sx += x; sy += y; }
    }
    return { n, x: n ? sx / n / L : 0, y: n ? sy / n / T : 0, masalah: r.masalah };
  }, { efekId, isi, frame, isiKecil, L, T });
}

test('golden_teks_tengah', async ({ page }) => {
  const r = await teks(page, 'teks-dramatis', 'HALO', 30);
  expect(r.masalah).toEqual([]);
  expect(r.n).toBeGreaterThan(100);
  expect(Math.abs(r.x - 0.5)).toBeLessThan(0.06);
  expect(Math.abs(r.y - 0.5)).toBeLessThan(0.06);
});

test('golden_ketik_separuh', async ({ page }) => {
  // Durasi 2 detik @30 fps: ketik selesai di 1,2 detik. Frame 15 = 0,5 detik ≈ 42 % huruf.
  const separuh = await teks(page, 'teks-ketik', 'HALO DUNIA', 15);
  const penuh = await teks(page, 'teks-ketik', 'HALO DUNIA', 45);
  expect(penuh.n).toBeGreaterThan(100);
  expect(separuh.n / penuh.n).toBeGreaterThan(0.15);
  expect(separuh.n / penuh.n).toBeLessThan(0.75);
  // Huruf yang sudah tampil ada di sisi kiri teks.
  expect(separuh.x).toBeLessThan(penuh.x);
});

test('golden_lower_third_kiri_bawah', async ({ page }) => {
  const r = await teks(page, 'lower-third', 'Nama Orang', 30, 'Jabatan');
  expect(r.n).toBeGreaterThan(50);
  expect(r.x).toBeLessThan(0.45);
  expect(r.y).toBeGreaterThan(0.6);
});
