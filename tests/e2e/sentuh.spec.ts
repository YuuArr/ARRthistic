import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru } from './bantu';

test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });

/** Masukkan satu video lewat lembar Bahan lalu taruh di timeline dengan tombol ＋. */
async function klipLewatBahan(page: Page) {
  await page.locator('[data-uji=alat-media]').tap();
  await impor(page, ['palsu:/v/a.mp4']);
  await page.locator('[data-uji=taruh-bahan]').first().tap();
  await expect(page.locator('[data-uji=klip]')).toHaveCount(1);
  await page.getByRole('button', { name: /Tutup Bahan/ }).tap();
  await expect(page.locator('[data-uji=lembar-bahan]')).toHaveCount(0);
}

test('tata_hp_lega_dan_alat_berubah_sesuai_pilihan', async ({ page }) => {
  await proyekBaru(page, '9:16');
  await expect(page.locator('[data-uji=tata-sentuh]')).toBeVisible();
  await expect(page.locator('[data-uji=bilah-hp]')).toBeVisible();
  const prat = (await page.locator('.sentuh [data-panel=pratinjau]').boundingBox())!;
  const tl = (await page.locator('.sentuh [data-panel=timeline]').boundingBox())!;
  expect(prat.y).toBeLessThan(tl.y);
  // HP tegak: semua 7 baris bawaan tampil, tanpa geser ke samping.
  await expect(page.locator('[data-uji^=baris-]')).toHaveCount(7);
  await expect(page.locator('[data-uji=baris-video1]')).toBeVisible();
  // Timeline digeser ke samping: tombol ＋ baris tetap utuh di kiri.
  await page.locator('.gulir').evaluate((g) => (g.scrollLeft = 120));
  const tb = (await page.locator('.tambah-baris').boundingBox())!;
  expect(tb.x).toBeGreaterThanOrEqual(0);
  await page.locator('.gulir').evaluate((g) => (g.scrollLeft = 0));
  await expect(page.locator('.sentuh')).not.toContainText('(Ctrl+');

  await klipLewatBahan(page);
  // Klip dipilih: alat klip muncul.
  await page.locator('[data-uji=klip]').first().tap();
  await expect(page.locator('[data-uji=alat-potong]')).toBeVisible();
  await page.locator('[data-uji=alat-kecepatan]').tap();
  await page.locator('[data-uji=panel-kecepatan]').getByRole('button', { name: '2×' }).tap();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].kecepatan)).toBe(2);
  await page.locator('[data-uji=alat-volume]').tap();
  await expect(page.locator('[data-uji=panel-volume]')).toBeVisible();
  await page.locator('[data-uji=panel-volume]').getByRole('button', { name: /Bisukan/ }).tap();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].bisu)).toBe(true);
  await page.locator('[data-uji=alat-ukuran]').tap();
  await page.locator('[data-uji=panel-ukuran] input[type=range]').fill('150');
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].bingkai?.skala)).toBe(1.5);
  await page.locator('[data-uji=alat-selesai]').tap();
  await expect(page.locator('[data-uji=alat-media]')).toBeVisible();
  await expect(page.locator('[data-uji^=panel-]')).toHaveCount(0);

  // Teks membuka galeri langsung di tab Teks.
  await page.locator('[data-uji=alat-teks]').tap();
  await expect(page.locator('[data-uji=galeri]')).toBeVisible();
  await expect(page.locator('[data-uji=galeri] .aktif').first()).toHaveText('Teks');
  await page.locator('[data-uji=galeri]').getByRole('button', { name: /Tutup/ }).tap();
  await expect(page.locator('[data-uji=galeri]')).toHaveCount(0);

  // Lainnya: menu tambahan.
  await page.locator('[data-uji=alat-lainnya]').tap();
  await expect(page.locator('[data-uji=panel-lainnya]')).toContainText('Shotlist');

  // Tombol cukup besar untuk jari.
  const kecil = await page.locator('.sentuh .bilah-hp button, .sentuh .baris-alat button').evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 40).map((e) => e.textContent));
  expect(kecil).toEqual([]);
});

test('baris_baru_tetap_tampil_walau_kosong', async ({ page }) => {
  await proyekBaru(page, '9:16');
  await page.locator('[data-uji=tambah-baris-suara]').tap();
  await expect(page.locator('[data-uji^=baris-]')).toHaveCount(8);
});

test('cubit_zoom_dan_tekan_lama_menu', async ({ page }) => {
  await proyekBaru(page, '9:16');
  await klipLewatBahan(page);
  const klip = page.locator('[data-uji=klip]').first();
  const lebarAwal = (await klip.boundingBox())!.width;

  // Cubit: dua jari sungguhan (CDP) menjauh di area timeline.
  const g = (await page.locator('.gulir').boundingBox())!;
  const y = g.y + g.height - 30;
  const cdp = await page.context().newCDPSession(page);
  const sentuh = (type: 'touchStart' | 'touchMove' | 'touchEnd', xs: number[]) =>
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
    expect(prat.x + prat.width).toBeLessThanOrEqual(tl.x + 1);
    const v1 = (await page.locator('[data-uji=baris-video1]').boundingBox())!;
    expect(v1.height).toBeGreaterThan(20);
    expect(v1.y + v1.height).toBeLessThanOrEqual(330);
    // Mendatar: baris bawaan yang kosong disembunyikan supaya Video 1 muat.
    await expect(page.locator('[data-uji^=baris-]')).toHaveCount(1);
    // Lembar Bahan dari samping, baris alat tetap bisa diketuk.
    await page.locator('[data-uji=alat-media]').tap();
    await expect(page.locator('[data-uji=lembar-bahan]')).toBeVisible();
    await page.locator('[data-uji=alat-media]').tap();
    await expect(page.locator('[data-uji=lembar-bahan]')).toHaveCount(0);
  });
});
