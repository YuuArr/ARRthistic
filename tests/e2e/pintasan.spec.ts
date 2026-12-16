// Crop bebas, ganti file (replace), dan pintasan keyboard.
import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const proyek = (page: Page) => page.evaluate(() => window.ARRT_UJI.editor!.proyek);

async function satuKlip(page: Page) {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.locator('[data-uji=klip]').click();
}

test('crop_lewat_panel_dan_tombol_T', async ({ page }) => {
  await satuKlip(page);
  await page.keyboard.press('t');
  const kiri = page.locator('[data-uji=crop-kiri]');
  await expect(kiri).toBeFocused();
  await kiri.fill('20');
  await kiri.dispatchEvent('change');
  expect((await proyek(page)).klip[0].crop).toEqual({ kiri: 0.2, kanan: 0, atas: 0, bawah: 0 });
  await page.getByRole('button', { name: 'Reset crop' }).click();
  expect((await proyek(page)).klip[0].crop).toBeUndefined();
});

test('ganti_file_dengan_tombol_G_posisi_tetap', async ({ page }) => {
  await satuKlip(page);
  const lama = (await proyek(page)).klip[0];
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['C:/b.png']));
  await page.keyboard.press('g');
  await expect.poll(async () => (await proyek(page)).bahan.length).toBe(2);
  const p = await proyek(page);
  const k = p.klip[0];
  expect(p.bahan.find((b) => b.id === k.bahanId)?.path).toBe('C:/b.png');
  expect([k.id, k.mulai, k.durasi]).toEqual([lama.id, lama.mulai, lama.durasi]);
  await page.keyboard.press('Control+z');
  expect((await proyek(page)).klip[0].bahanId).toBe(lama.bahanId);
});

test('ganti_dengan_ctrl_seret_ke_klip', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png', 'C:/b.png']);
  await seretKeBaris(page, '[data-uji=bahan] >> nth=0', 'video1', 0.02);
  const k = (await page.locator('[data-uji=klip]').boundingBox())!;
  const b = (await page.locator('[data-uji=bahan]').nth(1).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.keyboard.down('Control');
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Control');
  const p = await proyek(page);
  expect(p.klip).toHaveLength(1);
  expect(p.bahan.find((x) => x.id === p.klip[0].bahanId)?.path).toBe('C:/b.png');
});

test('pintasan_bahasa_indonesia_tanpa_panah', async ({ page }) => {
  await satuKlip(page); // foto 3 detik = 90 frame
  const playhead = () => page.evaluate(() => window.ARRT_UJI.editor!.playhead);
  await page.keyboard.press(']');
  await expect.poll(playhead).toBe(90);
  await page.keyboard.press('[');
  await expect.poll(playhead).toBe(0);
  await page.keyboard.press('.');
  await expect.poll(playhead).toBe(1);
  await page.keyboard.press(',');
  await expect.poll(playhead).toBe(0);
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+.'); // 60
  await expect.poll(playhead).toBe(60);
  await page.keyboard.press('b');
  expect((await proyek(page)).klip[0].bisu).toBe(true);
  await page.keyboard.press('u'); // pangkas ujung ke playhead
  expect((await proyek(page)).klip[0].durasi).toBe(60);
  await page.keyboard.press('Shift+,'); // 30
  await page.keyboard.press('a'); // pangkas awal ke playhead
  expect((await proyek(page)).klip[0]).toMatchObject({ mulai: 30, durasi: 30 });
  await page.keyboard.press('.');
  await page.keyboard.press('p');
  expect((await proyek(page)).klip).toHaveLength(2);
  const magnet = (await proyek(page)).magnet;
  await page.keyboard.press('r');
  expect((await proyek(page)).magnet).toBe(!magnet);
  await page.locator('[data-uji=klip]').first().click();
  await page.keyboard.press('h');
  expect((await proyek(page)).klip).toHaveLength(1);
  await page.keyboard.press('Control+k');
  await expect(page.locator('[data-uji=ketik-efek]')).toBeFocused();
});

test('pintasan_zoom_galeri_ekspor_dan_daftar', async ({ page }) => {
  await satuKlip(page);
  const lebar = async () => (await page.locator('[data-uji=klip]').boundingBox())!.width;
  const awal = await lebar();
  await page.keyboard.press('=');
  await expect.poll(lebar).toBeGreaterThan(awal * 1.3);
  await page.keyboard.press('-');
  await expect.poll(lebar).toBeLessThan(awal * 1.1);
  await page.keyboard.press('Control+g');
  await expect(page.locator('[data-uji=galeri]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-uji=galeri]')).toHaveCount(0);
  await page.keyboard.press('Shift+?');
  const daftar = page.getByRole('dialog', { name: 'Pintasan keyboard' });
  await expect(daftar).toContainText('Ganti file klip');
  await expect(daftar).toContainText('Ctrl+K');
  await expect(daftar).not.toContainText('F1');
  await page.keyboard.press('Escape');
  await expect(daftar).toHaveCount(0);
  await page.getByRole('button', { name: 'Pintasan keyboard' }).click();
  await expect(daftar).toBeVisible();
  await page.getByRole('button', { name: 'Tutup daftar pintasan' }).click();
  await page.keyboard.press('Control+e');
  await expect(page.getByRole('dialog', { name: /Ekspor/ })).toBeVisible();
});
