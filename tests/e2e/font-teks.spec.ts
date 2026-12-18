import { expect, test, type Page } from '@playwright/test';
import { proyekBaru } from './bantu';

const teks = (page: Page) => page.evaluate(() => {
  const e = window.ARRT_UJI.editor!;
  const t = e.proyek.teks[0];
  return { font: t?.font, tebal: t?.tebal, miring: t?.miring, daftar: (e.proyek.font ?? []).map((f) => f.keluarga) };
});

async function pasangTeks(page: Page) {
  await proyekBaru(page);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.terapkanEfek(e.pustaka.dapat('bab-naik')!);
  });
  // Tengah balok: animasi masuk sudah selesai, teks terlihat penuh.
  await page.evaluate(() => window.ARRT_UJI.editor!.keFrame(45));
  await expect(page.locator('[data-uji=pengaturan]')).toContainText('Font');
}

const gambarPratinjau = (page: Page) => page.locator('[data-uji=kanvas-pratinjau]').screenshot();

test('ganti_font_tebal_miring_teks_lewat_panel', async ({ page }) => {
  await pasangTeks(page);
  const pilih = page.locator('[data-uji=pilih-font]');
  await expect(pilih).toHaveValue('');
  await expect(pilih.locator('option')).toHaveText(['Ikuti gaya (Inter)', 'Inter', 'Cormorant Garamond']);
  await page.waitForTimeout(300);
  const awal = await gambarPratinjau(page);

  await pilih.selectOption('Cormorant Garamond');
  await expect.poll(async () => (await teks(page)).font).toBe('Cormorant Garamond');
  await expect.poll(async () => (await gambarPratinjau(page)).equals(awal)).toBe(false);

  // Gaya "Bab modern" berat 600 → Tebal menyala; diklik → tidak tebal.
  const tebal = page.getByRole('button', { name: /Tebal/ });
  await expect(tebal).toHaveAttribute('aria-pressed', 'true');
  await tebal.click();
  await page.getByRole('button', { name: /Miring/ }).click();
  await expect.poll(() => teks(page)).toMatchObject({ tebal: false, miring: true });
  await expect(page.getByRole('button', { name: /Miring/ })).toHaveAttribute('aria-pressed', 'true');

  await pilih.selectOption('');
  await expect.poll(async () => (await teks(page)).font).toBeUndefined();

  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await teks(page)).font).toBe('Cormorant Garamond');
});

test('masukkan_font_sendiri_dipakai_teks_terpilih_dan_disalin', async ({ page }) => {
  await pasangTeks(page);
  // Berkas palsu yang bukan font → ditolak dengan pesan.
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['/contoh.png']));
  await page.getByRole('button', { name: /Masukkan font/ }).click();
  await expect(page.getByText(/gagal dimasukkan: bukan berkas font/)).toBeVisible();
  expect((await teks(page)).daftar).toEqual([]);

  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['/font/cormorant-garamond-600.woff2']));
  await page.getByRole('button', { name: /Masukkan font/ }).click();
  await expect.poll(() => teks(page)).toMatchObject({ font: 'cormorant-garamond-600', daftar: ['cormorant-garamond-600'] });
  await expect(page.locator('[data-uji=pilih-font] option')).toHaveCount(4);
  const path = await page.evaluate(() => window.ARRT_UJI.editor!.proyek.font![0].path);
  expect(path).toMatch(/^palsu:\/beku\/font-cormorant-garamond-600-[a-z0-9]+\.woff2$/);
  expect(await page.evaluate((p) => (window.ARRT_UJI.backend.berkas.get(p)?.length ?? 0) > 1000, path)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('600 40px "cormorant-garamond-600"'))).toBe(true);

  // Font + pemakaiannya satu langkah urung.
  await page.keyboard.press('Control+z');
  await expect.poll(() => teks(page)).toMatchObject({ font: undefined, daftar: [] });
});
