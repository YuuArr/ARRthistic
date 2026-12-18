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

test('tambah_baris_video_lalu_hapus_bisa_diurungkan', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: '＋ Baris ▾' }).click();
  await page.getByRole('menuitem', { name: '＋ Baris video' }).click();
  await expect(page.locator('[data-uji=baris-video3]')).toBeVisible();
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video3', 0.02);
  expect((await klip0(page)).baris).toBe('video3');
  await page.getByRole('button', { name: 'Hapus baris Video 3' }).click();
  await expect(page.locator('[data-uji=baris-video3]')).toHaveCount(0);
  await expect(page.locator('[data-uji=klip]')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-uji=klip][data-baris=video3]')).toHaveCount(1);
});

async function tambahEfekLewatKetik(page: Page) {
  await page.keyboard.press('Control+f');
  await page.keyboard.type('zoom pelan');
  await expect(page.locator('[data-uji=saran-efek]')).toContainText('Zoom pelan');
  await page.keyboard.press('Enter');
}

test('balok_efek_bertumpuk_terlihat_dan_bisa_dipindah_ke_baris_efek_lain', async ({ page }) => {
  await proyekBaru(page);
  await tambahEfekLewatKetik(page);
  await tambahEfekLewatKetik(page);
  const balok = page.locator('[data-uji=balok-efek]');
  await expect(balok).toHaveCount(2);
  const [a, b] = [(await balok.nth(0).boundingBox())!, (await balok.nth(1).boundingBox())!];
  expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(a.height); // tidak saling menutupi
  const id2 = await balok.nth(1).getAttribute('data-id');
  await balok.nth(1).click();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.pilihan?.ids)).toEqual([id2]);

  await page.getByRole('button', { name: '＋ Baris ▾' }).click();
  await page.getByRole('menuitem', { name: '＋ Baris efek' }).click();
  const sasaran = (await page.locator('[data-uji=baris-efek2]').boundingBox())!;
  const asal = (await balok.nth(1).boundingBox())!;
  await page.mouse.move(asal.x + asal.width / 2, asal.y + asal.height / 2);
  await page.mouse.down();
  await page.mouse.move(asal.x + asal.width / 2 + 5, sasaran.y + sasaran.height / 2, { steps: 10 });
  await page.mouse.up();
  const baris = await page.evaluate((id) => window.ARRT_UJI.editor!.proyek.efek.find((e) => e.id === id)?.baris, id2);
  expect(baris).toBe('efek2');
  await expect(page.locator('[data-uji=baris-efek2] [data-uji=balok-efek]')).toHaveCount(1);
});

test('penggaris_sejajar_dengan_lajur_dan_menu_baris_menutup', async ({ page }) => {
  await proyekBaru(page);
  const penggaris = (await page.locator('.penggaris').boundingBox())!;
  const lajur = (await page.locator('[data-uji=baris-video1]').boundingBox())!;
  expect(Math.abs(penggaris.x - lajur.x)).toBeLessThan(1);
  await page.getByRole('button', { name: '＋ Baris ▾' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.locator('[data-uji=baris-video1]').click();
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('klik_klip_memilih_dan_memindah_playhead', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  const ed = () => page.evaluate(() => ({ playhead: window.ARRT_UJI.editor!.playhead, pilihan: window.ARRT_UJI.editor!.pilihan }));
  const awal = await ed();
  const b = (await page.locator('[data-uji=klip]').boundingBox())!;
  // Klik di 3/4 klip (foto 3 detik = 90 frame): playhead pindah ke sekitar frame 67, klip terpilih, posisi klip tetap.
  await page.mouse.click(b.x + b.width * 0.75, b.y + b.height / 2);
  const s = await ed();
  expect(s.pilihan?.ids).toHaveLength(1);
  expect(s.playhead).not.toBe(awal.playhead);
  expect(Math.abs(s.playhead - 67)).toBeLessThanOrEqual(4);
  expect((await klip0(page)).mulai).toBe(0);
});
