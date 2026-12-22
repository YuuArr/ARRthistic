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
    els.filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 40).map((e) => e.textContent));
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

  // Cubit: dua jari sungguhan (CDP) menjauh di area timeline.
  const g = (await page.locator('.gulir').boundingBox())!;
  const y = g.y + g.height - 30;
  const cdp = await page.context().newCDPSession(page);
  const sentuh = (type: string, xs: number[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y, id })) });
  await sentuh('touchStart', [g.x + 150, g.x + 200]);
  for (const d of [70, 100, 130, 150]) await sentuh('touchMove', [g.x + 150, g.x + 150 + d]);
  await sentuh('touchEnd', []);
  // Halaman tidak ikut diperbesar.
  expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);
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

test.describe('HP diputar mendatar', () => {
  test.use({ viewport: { width: 780, height: 330 }, hasTouch: true, isMobile: true });
  test('tata_datar_timeline_tetap_terlihat', async ({ page }) => {
    await page.addInitScript(() => { window.ARRT_PLATFORM = 'android'; });
    await proyekBaru(page, '16:9');
    await expect(page.locator('.sentuh.datar')).toBeVisible();
    const prat = (await page.locator('.datar [data-panel=pratinjau]').boundingBox())!;
    const tl = (await page.locator('.datar [data-panel=timeline]').boundingBox())!;
    expect(prat.x + prat.width).toBeLessThanOrEqual(tl.x + 1); // pratinjau di kiri timeline
    // Lajur Video 1 benar-benar kelihatan (dulu tingginya 0).
    const v1 = (await page.locator('[data-uji=baris-video1]').boundingBox())!;
    expect(v1.height).toBeGreaterThan(20);
    expect(v1.y + v1.height).toBeLessThanOrEqual(330);
    // Petunjuk pintasan keyboard tidak tampil di HP.
    await expect(page.locator('.datar')).not.toContainText('(Ctrl+');
    // Lembar terbuka dari samping, rel tab tetap bisa diketuk.
    await page.locator('[data-uji=tab-bahan]').tap();
    await expect(page.locator('[data-uji=lembar-bahan]')).toBeVisible();
    await page.locator('[data-uji=tab-pengaturan]').tap();
    await expect(page.locator('[data-uji=lembar-pengaturan]')).toBeVisible();
    await page.getByRole('button', { name: 'Tutup Pengaturan' }).tap();
    await expect(page.locator('[data-uji=lembar-pengaturan]')).toHaveCount(0);
  });
});
