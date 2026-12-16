import { expect, test } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const PROYEK = (nama: string, pathBahan: string) => ({
  format: 1, nama, lebar: 1080, tinggi: 1920, fps: 30, barisMati: [], magnet: true, efek: [], transisi: [], teks: [],
  bahan: [{
    id: 'b1', path: pathBahan, jenis: 'video', pathKerja: null, pathProxy: null,
    info: { durasi: 5, lebar: 1080, tinggi: 1920, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
  }],
  klip: [{ id: 'k1', bahanId: 'b1', baris: 'video1', mulai: 0, durasi: 90, masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1 }],
});

test('pemulihan_ditawarkan_lalu_dipulihkan', async ({ page }) => {
  await page.addInitScript((isi) => (window.ARRT_UJI_AWAL = { pemulihan: isi }), JSON.stringify({ pemulihan: 1, path: null, proyek: PROYEK('Video crash', 'C:/x.mp4') }));
  await page.goto('/');
  await expect(page.locator('[data-uji=pemulihan]')).toContainText('Video crash');
  await page.getByRole('button', { name: 'Pulihkan' }).click();
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
  await expect(page.locator('[data-uji=pesan]')).toContainText('dipulihkan');
});

test('bahan_hilang_ditandai_dan_ekspor_menolak', async ({ page }) => {
  await page.addInitScript((isi) => (window.ARRT_UJI_AWAL = { berkas: [['D:/Proyek/a.arrt', isi]] }), JSON.stringify(PROYEK('Hilang', 'klip/tidak-ada.mp4')));
  await page.goto('/');
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['D:/Proyek/a.arrt']));
  await page.getByRole('button', { name: 'Buka proyek' }).click();
  await expect(page.locator('[data-uji=bahan]')).toContainText('file hilang');
  await expect(page.getByRole('button', { name: 'Cari file' })).toBeVisible();
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('D:/hasil.mp4'));
  await page.getByRole('button', { name: 'Ekspor MP4' }).click();
  await page.getByRole('button', { name: 'Pilih lokasi…' }).click();
  await page.getByRole('button', { name: 'Mulai ekspor' }).click();
  await expect(page.locator('[data-uji=pesan-ekspor]')).toContainText('File berikut tidak ditemukan');
});

test('cari_file_pengganti_terlalu_pendek_ditolak', async ({ page }) => {
  await page.addInitScript((isi) => (window.ARRT_UJI_AWAL = { berkas: [['D:/Proyek/a.arrt', isi]] }), JSON.stringify(PROYEK('Hilang', 'D:/lama.mp4')));
  await page.goto('/');
  await page.evaluate(async () => {
    const b = window.ARRT_UJI.backend;
    b.jawabanBuka.push(['D:/Proyek/a.arrt']);
    const hp = await (await fetch('/tests/fixtures/probe/hp.json')).text(); // durasi 1 detik
    b.sidecar = async () => ({ kode: 0, stdout: hp, stderr: '' });
  });
  await page.getByRole('button', { name: 'Buka proyek' }).click();
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['D:/pendek.mp4']));
  await page.getByRole('button', { name: 'Cari file' }).click();
  await expect(page.locator('[data-uji=pesan]')).toContainText('terlalu pendek');
});

test('simpan_otomatis_menulis_berkas_proyek', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('D:/Proyek/baru'));
  await page.keyboard.press('Control+s');
  await expect(page.locator('[data-uji=pesan]')).toContainText('baru.arrt');
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await expect.poll(() => page.evaluate(() => String(window.ARRT_UJI.backend.berkas.get('D:/Proyek/baru.arrt'))), { timeout: 6000 })
    .toContain('"klip": [\n  {');
  expect(await page.evaluate(() => window.ARRT_UJI.backend.pemulihan)).toContain('D:/Proyek/baru.arrt');
});

test('bekukan_frame_menyisipkan_foto', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.mp4']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.evaluate(() => window.ARRT_UJI.editor!.keFrame(15));
  await page.locator('[data-uji=klip]').first().click();
  await page.getByRole('button', { name: /Bekukan frame di sini/ }).click();
  await expect(page.locator('[data-uji=klip]')).toHaveCount(3);
  await expect(page.locator('[data-uji=bahan][data-jenis=foto]')).toHaveCount(1);
});
