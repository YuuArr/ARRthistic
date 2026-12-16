import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const klip0 = (page: Page) => page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0]);

async function tarik(page: Page, x0: number, y0: number, dx: number) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + dx, y0, { steps: 10 });
  await page.mouse.up();
}

test('tarik_klip_satu_undo: tarik klip = satu langkah urung', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  expect((await klip0(page)).mulai).toBe(0);
  const b = (await page.locator('[data-uji=klip]').boundingBox())!;
  await tarik(page, b.x + b.width / 2, b.y + b.height / 2, 150);
  const setelah = (await klip0(page)).mulai;
  expect(setelah).toBeGreaterThan(30);
  await page.keyboard.press('Control+z');
  expect((await klip0(page)).mulai).toBe(0);
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
});

test('trim_tepi: tarik tepi kanan memendekkan klip', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  const awal = (await klip0(page)).durasi; // foto 3 detik = 90 frame
  const b = (await page.locator('[data-uji=klip]').boundingBox())!;
  await tarik(page, b.x + b.width - 2, b.y + b.height / 2, -60);
  const d = (await klip0(page)).durasi;
  expect(d).toBeLessThan(awal - 15);
  expect((await klip0(page)).mulai).toBe(0);
});

test('zoom_ctrl_gulir: Ctrl+gulir memperbesar timeline', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  const sebelum = (await page.locator('[data-uji=klip]').boundingBox())!.width;
  const r = (await page.locator('[data-uji=baris-video1]').boundingBox())!;
  await page.mouse.move(r.x + 50, r.y + r.height / 2);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await page.locator('[data-uji=klip]').boundingBox())!.width).toBeGreaterThan(sebelum * 1.3);
});

test('mata_baris: sembunyikan baris masuk riwayat', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: 'Sembunyikan baris Video 2' }).click();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.barisMati)).toEqual(['video2']);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.barisMati)).toEqual([]);
});

test('pesan_tidak_menghalangi_timeline', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await proyekBaru(page);
  await impor(page, ['/contoh.png', '/contoh-b.png']);
  const pesan = page.locator('[data-uji=pesan]');
  await expect(pesan).toBeVisible();
  // Pesan tidak boleh menutupi timeline, dan tidak menelan klik/seret.
  const p = (await pesan.boundingBox())!;
  const t = (await page.locator('[data-uji=timeline]').boundingBox())!;
  expect(p.y + p.height <= t.y || p.y >= t.y + t.height).toBe(true);
  expect(await pesan.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  for (const x of [0.05, 0.3, 0.5, 0.7]) await seretKeBaris(page, '[data-uji=bahan] >> nth=0', 'video1', x);
  await expect(page.locator('[data-uji=klip]')).toHaveCount(4);
});
