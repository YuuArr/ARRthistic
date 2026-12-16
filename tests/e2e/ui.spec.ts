import { expect, test } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

test('proyek_baru_lalu_impor: 3 berkas → 3 bahan dengan jenisnya', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/Video/klip satu.mp4', 'C:/Foto/foto.png', 'C:/Suara/narasi.wav']);
  await expect(page.locator('[data-uji=bahan][data-jenis=video]')).toHaveCount(1);
  await expect(page.locator('[data-uji=bahan][data-jenis=foto]')).toHaveCount(1);
  await expect(page.locator('[data-uji=bahan][data-jenis=audio]')).toHaveCount(1);
  await expect(page.locator('[data-uji=bahan]').first()).toContainText('klip satu.mp4');
});

test('seret_bahan_ke_timeline: video ke Video 1, Shift ke Video 2, suara ke Narasi', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.mp4', 'C:/b.png', 'C:/c.wav']);
  await seretKeBaris(page, '[data-uji=bahan][data-jenis=video]', 'video1', 0.05);
  await expect(page.locator('[data-uji=klip][data-baris=video1]')).toHaveCount(1);
  await seretKeBaris(page, '[data-uji=bahan][data-jenis=foto]', 'video1', 0.05, 'Shift');
  await expect(page.locator('[data-uji=klip][data-baris=video2]')).toHaveCount(1);
  await seretKeBaris(page, '[data-uji=bahan][data-jenis=audio]', 'video1', 0.05);
  await expect(page.locator('[data-uji=klip][data-baris=narasi]')).toHaveCount(1);
});

test('pintasan_potong_dan_urung: S memotong, Ctrl+Z mengembalikan', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.mp4']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
  // Playhead ke tengah klip (klip 1 detik).
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    return e.keFrame(e.proyek.klip[0].mulai + 15);
  });
  await page.keyboard.press('s');
  await expect(page.locator('[data-uji=klip]')).toHaveCount(2);
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
  await page.keyboard.press('Control+y');
  await expect(page.locator('[data-uji=klip]')).toHaveCount(2);
  // Pilih satu klip lalu hapus.
  await page.locator('[data-uji=klip]').first().click();
  await expect(page.locator('[data-uji=pengaturan]')).toContainText('Kecepatan');
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
});

test('pengaturan klip: ubah volume masuk riwayat', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.mp4']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.locator('[data-uji=klip]').first().click();
  await page.getByLabel('Bisu', { exact: true }).check();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].bisu)).toBe(true);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].bisu)).toBe(false);
});

test('semua_label_bahasa_indonesia', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.mp4', 'C:/c.wav']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.locator('[data-uji=klip]').first().click();
  const teks = await page.evaluate(() => {
    const atribut = [...document.querySelectorAll('[title],[aria-label],[placeholder]')].map((e) =>
      ['title', 'aria-label', 'placeholder'].map((a) => e.getAttribute(a) ?? '').join(' '));
    return `${document.body.innerText} ${atribut.join(' ')}`;
  });
  for (const kata of ['Export', 'Delete', 'Undo', 'Redo', 'Settings', 'Import', 'Cancel', 'Save']) {
    expect(teks, `kata "${kata}"`).not.toMatch(new RegExp(`\\b${kata}\\b`));
  }
});

test('berkas_dijatuhkan_dari_explorer_masuk_bahan', async ({ page }) => {
  await proyekBaru(page);
  await page.evaluate(() => window.ARRT_UJI.backend.jatuhkan(['C:/Video/x.mp4', 'C:/Efek/rusak.efek']));
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(1);
});
