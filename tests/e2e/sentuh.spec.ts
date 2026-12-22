import { expect, test } from '@playwright/test';
import { impor, proyekBaru } from './bantu';

test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });

test('tata_sentuh_pratinjau_atas_timeline_bawah_lembar', async ({ page }) => {
  await proyekBaru(page, '9:16');
  await expect(page.locator('[data-uji=tata-sentuh]')).toBeVisible();
  const prat = await page.locator('.sentuh [data-panel=pratinjau]').boundingBox();
  const tl = await page.locator('.sentuh [data-panel=timeline]').boundingBox();
  expect(prat && tl && prat.y < tl.y).toBe(true);
  // Bahan dan Pengaturan sebagai lembar bawah.
  await expect(page.locator('[data-uji=lembar-bahan]')).toHaveCount(0);
  await page.locator('[data-uji=tab-bahan]').tap();
  await expect(page.locator('[data-uji=lembar-bahan]')).toBeVisible();
  await page.locator('[data-uji=tab-pengaturan]').tap();
  await expect(page.locator('[data-uji=lembar-pengaturan]')).toBeVisible();
  await expect(page.locator('[data-uji=lembar-bahan]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tutup Pengaturan' }).tap();
  await expect(page.locator('[data-uji=lembar-pengaturan]')).toHaveCount(0);
  // Tombol yang terlihat cukup besar untuk jari.
  const kecil = await page.locator('.sentuh .tab-bawah button, .sentuh .bilah button').evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.textContent));
  expect(kecil).toEqual([]);
});

test('cubit_zoom_dan_tekan_lama_menu', async ({ page }) => {
  await proyekBaru(page, '9:16');
  await page.locator('[data-uji=tab-bahan]').tap();
  await impor(page, ['palsu:/v/a.mp4']);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.tambahKeTimeline(e.proyek.bahan[0].id, 0, { shift: false, alt: false }, 'video1');
  });
  await page.getByRole('button', { name: /Tutup Bahan/ }).tap();
  const klip = page.locator('[data-uji=klip]').first();
  const lebarAwal = (await klip.boundingBox())!.width;

  // Cubit: dua jari menjauh di area timeline.
  await page.evaluate(() => {
    const g = document.querySelector('.gulir')!;
    const r = g.getBoundingClientRect();
    const y = r.top + r.height - 20;
    const ev = (t: string, id: number, x: number) =>
      g.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
    ev('pointerdown', 1, 150);
    ev('pointerdown', 2, 200);
    ev('pointermove', 2, 250);
    ev('pointermove', 2, 300);
    ev('pointerup', 2, 300);
    ev('pointerup', 1, 150);
  });
  await expect.poll(async () => (await klip.boundingBox())!.width).toBeGreaterThan(lebarAwal * 2.5);

  // Tekan lama klip = menu aksi.
  await klip.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = Math.min(r.right - 10, innerWidth - 20);
    el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, pointerType: 'touch', clientX: x, clientY: r.top + r.height / 2, bubbles: true, cancelable: true, isPrimary: true, button: 0 }));
  });
  await page.waitForTimeout(650);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5, pointerType: 'touch', bubbles: true })));
  await expect(page.locator('[data-uji=menu-sentuh]')).toBeVisible();
  await page.locator('[data-uji=menu-sentuh]').getByRole('menuitem', { name: /Duplikat/ }).tap();
  await expect(page.locator('[data-uji=klip]')).toHaveCount(2);
});
