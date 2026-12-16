// Salin/tempel/duplikat, hapus+rapat, penanda, musik turun saat narasi, simpan frame, samakan volume.
import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const proyek = (page: Page) => page.evaluate(() => window.ARRT_UJI.editor!.proyek);
const playhead = (page: Page) => page.evaluate(() => window.ARRT_UJI.editor!.playhead);
const mulaiV1 = async (page: Page) => (await proyek(page)).klip.filter((k) => k.baris === 'video1').sort((a, b) => a.mulai - b.mulai).map((k) => k.mulai);

test('salin_tempel_duplikat_dan_hapus_rapat', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['/contoh.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02); // foto 3 detik = 90 frame
  await page.locator('[data-uji=klip]').click();
  await page.keyboard.press('d');
  expect(await mulaiV1(page)).toEqual([0, 90]);
  await page.keyboard.press('Control+c');
  await page.keyboard.press(']'); // ke akhir = 180
  await page.keyboard.press('Control+v');
  expect(await mulaiV1(page)).toEqual([0, 90, 180]);
  // Hapus klip tengah dengan Shift+H: celah tertutup. Magnet dimatikan dulu agar yang diuji Shift+H.
  await page.keyboard.press('r');
  await page.locator('[data-uji=klip]').nth(1).click();
  await page.keyboard.press('Shift+h');
  expect(await mulaiV1(page)).toEqual([0, 90]);
  await page.keyboard.press('Control+z');
  expect(await mulaiV1(page)).toEqual([0, 90, 180]);
});

test('penanda_pasang_lompat_hapus', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['/contoh.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1); // playhead dijepit ke akhir proyek
  await page.keyboard.press('Shift+.'); // 30
  await expect.poll(() => playhead(page)).toBe(30);
  await page.keyboard.press('n');
  await page.keyboard.press('Shift+.'); // 60
  await expect.poll(() => playhead(page)).toBe(60);
  await page.keyboard.press('n');
  expect((await proyek(page)).penanda).toEqual([30, 60]);
  await expect(page.locator('[data-uji=penanda]')).toHaveCount(2);
  await page.keyboard.press('Shift+[');
  await expect.poll(() => playhead(page)).toBe(30);
  await page.keyboard.press('Shift+]');
  await expect.poll(() => playhead(page)).toBe(60);
  await page.keyboard.press('[');
  await page.locator('[data-uji=penanda]').first().click();
  await expect.poll(() => playhead(page)).toBe(30);
  await page.keyboard.press('n');
  expect((await proyek(page)).penanda).toEqual([60]);
});

test('musik_turun_saat_narasi_dari_panel_proyek', async ({ page }) => {
  await proyekBaru(page);
  const kotak = page.locator('[data-uji=duck]');
  await kotak.check();
  expect((await proyek(page)).duck).toBe(0.25);
  const level = page.locator('[data-uji=duck-level]');
  await level.fill('40');
  await level.dispatchEvent('change');
  expect((await proyek(page)).duck).toBe(0.4);
  await kotak.uncheck();
  expect((await proyek(page)).duck).toBeUndefined();
});

test('simpan_frame_png_dengan_F', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['/contoh.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('C:/Gambar/sampul'));
  await page.keyboard.press('f');
  await expect(page.locator('[data-uji=pesan]')).toContainText('Gambar tersimpan: sampul.png');
  const kepala = await page.evaluate(() => {
    const isi = window.ARRT_UJI.backend.berkas.get('C:/Gambar/sampul.png') as Uint8Array;
    return Array.from(isi.slice(0, 4));
  });
  expect(kepala).toEqual([0x89, 0x50, 0x4e, 0x47]);
});

test('opsi_samakan_volume_bawaan_nyala', async ({ page }) => {
  await proyekBaru(page);
  await page.keyboard.press('Control+e');
  await expect(page.locator('[data-uji=samakan-volume]')).toBeChecked();
});
