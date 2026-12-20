import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const bingkai = (page: Page, i = 0) => page.evaluate((i) => {
  const k = [...window.ARRT_UJI.editor!.proyek.klip].sort((a, b) => a.mulai - b.mulai)[i];
  return k.bingkai ?? null;
}, i);

async function siapkan(page: Page) {
  await proyekBaru(page, '16:9');
  await page.addStyleTag({ content: '[data-uji=pesan] { display: none !important; }' });
  await impor(page, ['palsu:/v/a.mp4', 'palsu:/v/b.mp4']);
  await seretKeBaris(page, '[data-uji=bahan] >> nth=0', 'video1', 0.02);
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip.length)).toBe(1);
  await seretKeBaris(page, '[data-uji=bahan] >> nth=1', 'video1', 0.9);
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip.length)).toBe(2);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const k = [...e.proyek.klip].sort((a, b) => a.mulai - b.mulai)[0];
    e.pilihan = { jenis: 'klip', ids: [k.id] };
    e.keFrame(5);
  });
}

test('bingkai_seret_zoom_angka_urung_dan_salin', async ({ page }) => {
  await siapkan(page);
  const kotak = page.locator('[data-uji=kotak-klip]');
  await expect(kotak).toBeVisible();
  const kanvas = (await page.locator('[data-uji=kanvas-pratinjau]').boundingBox())!;
  const cx = kanvas.x + kanvas.width / 2;
  const cy = kanvas.y + kanvas.height / 2;

  // Seret gambar: satu seret = satu langkah urung.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + kanvas.width * 0.2, cy - kanvas.height * 0.1, { steps: 6 });
  await page.mouse.up();
  const sesudah = (await bingkai(page))!;
  expect(sesudah.x).toBeCloseTo(0.2, 1);
  expect(sesudah.y).toBeCloseTo(-0.1, 1);
  expect(sesudah.skala).toBe(1);
  await page.keyboard.press('Control+z');
  await expect.poll(() => bingkai(page)).toBeNull();

  // Ctrl+roda di tengah: zoom masuk, titik tengah tetap di tengah.
  const lebarAwal = (await kotak.boundingBox())!.width;
  await page.mouse.move(cx, cy);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await expect.poll(async () => (await bingkai(page))?.skala ?? 1).toBeGreaterThan(1.3);
  const z = (await bingkai(page))!;
  expect(Math.abs(z.x)).toBeLessThan(0.01);
  await expect.poll(async () => (await kotak.boundingBox())!.width).toBeGreaterThan(lebarAwal * 1.3);

  // Angka di panel.
  const zoom = page.locator('[data-uji=bingkai-skala]');
  await zoom.fill('150');
  await zoom.press('Enter');
  await expect.poll(async () => (await bingkai(page))?.skala).toBe(1.5);
  const y = page.locator('[data-uji=bingkai-y]');
  await y.fill('-10');
  await y.press('Enter');
  await expect.poll(async () => (await bingkai(page))?.y).toBe(-0.1);

  // Salin efek dari klip ini lalu tempel ke klip kedua: ukuran & posisi ikut.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+Shift+c');
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const k = [...e.proyek.klip].sort((a, b) => a.mulai - b.mulai)[1];
    e.pilihan = { jenis: 'klip', ids: [k.id] };
  });
  await page.keyboard.press('Control+Shift+v');
  await expect.poll(() => bingkai(page, 1)).toEqual({ skala: 1.5, x: z.x, y: -0.1 });

  // Reset di klip pertama.
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const k = [...e.proyek.klip].sort((a, b) => a.mulai - b.mulai)[0];
    e.pilihan = { jenis: 'klip', ids: [k.id] };
  });
  await page.locator('[data-uji=bingkai-reset]').click();
  await expect.poll(() => bingkai(page)).toBeNull();
});

test('klik_pratinjau_memilih_klip_tanpa_menggeser', async ({ page }) => {
  await siapkan(page);
  await page.evaluate(() => { window.ARRT_UJI.editor!.pilihan = null; });
  await expect(page.locator('[data-uji=kotak-klip]')).toHaveCount(0);
  const kanvas = (await page.locator('[data-uji=kanvas-pratinjau]').boundingBox())!;
  await page.mouse.move(kanvas.x + kanvas.width / 2, kanvas.y + kanvas.height / 2);
  await page.mouse.down();
  await page.mouse.move(kanvas.x + kanvas.width * 0.7, kanvas.y + kanvas.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('[data-uji=kotak-klip]')).toBeVisible();
  expect(await bingkai(page)).toBeNull();
});
