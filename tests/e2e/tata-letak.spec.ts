import { expect, test, type Page } from '@playwright/test';
import { proyekBaru } from './bantu';

const slotPanel = (page: Page, panel: string) => page.locator(`[data-panel=${panel}]`).getAttribute('data-slot');

test('tata_letak_pindah_lewat_menu_lalu_tersimpan', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: /Tata letak/ }).click();
  await page.locator('[data-uji=posisi-timeline]').selectOption('kiri');
  expect(await slotPanel(page, 'timeline')).toBe('kiri');
  expect(await slotPanel(page, 'bahan')).toBe('bawah');
  await page.locator('[data-uji=tampil-pengaturan]').uncheck();
  await expect(page.locator('[data-panel=pengaturan]')).toHaveCount(0);

  await proyekBaru(page); // muat ulang halaman, buat proyek lagi
  expect(await slotPanel(page, 'timeline')).toBe('kiri');
  await expect(page.locator('[data-panel=pengaturan]')).toHaveCount(0);

  await page.getByRole('button', { name: /Tata letak/ }).click();
  await page.getByRole('button', { name: 'Reset tata letak' }).click();
  expect(await slotPanel(page, 'timeline')).toBe('bawah');
  await expect(page.locator('[data-panel=pengaturan]')).toHaveCount(1);
});

test('tata_letak_seret_judul_menukar_panel', async ({ page }) => {
  await proyekBaru(page);
  const judul = page.locator('[data-panel=bahan] .kepala');
  const tujuan = await page.locator('[data-panel=pengaturan]').boundingBox();
  const a = await judul.boundingBox();
  if (!a || !tujuan) throw new Error('panel tidak terlihat');
  await page.mouse.move(a.x + 10, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(tujuan.x + tujuan.width / 2, tujuan.y + tujuan.height / 2, { steps: 6 });
  await expect(page.locator('[data-panel=pengaturan]')).toHaveClass(/sasaran/);
  await page.mouse.up();
  expect(await slotPanel(page, 'bahan')).toBe('kanan');
  expect(await slotPanel(page, 'pengaturan')).toBe('kiri');
});

test('tata_letak_seret_pemisah_mengubah_lebar', async ({ page }) => {
  await proyekBaru(page);
  const sebelum = (await page.locator('[data-panel=bahan]').boundingBox())!.width;
  const p = (await page.getByRole('separator', { name: 'Ubah lebar panel kiri' }).boundingBox())!;
  await page.mouse.move(p.x + p.width / 2, p.y + 50);
  await page.mouse.down();
  await page.mouse.move(p.x + p.width / 2 + 80, p.y + 50, { steps: 4 });
  await page.mouse.up();
  const sesudah = (await page.locator('[data-panel=bahan]').boundingBox())!.width;
  expect(sesudah - sebelum).toBeGreaterThan(70);
  await page.getByRole('separator', { name: 'Ubah lebar panel kiri' }).dblclick();
  expect((await page.locator('[data-panel=bahan]').boundingBox())!.width).toBeCloseTo(sebelum, 0);
});
