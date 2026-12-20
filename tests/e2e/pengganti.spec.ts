import { expect, test, type Page } from '@playwright/test';
import { proyekBaru, seretKeBaris } from './bantu';

/** Warna rata-rata kotak kecil di tengah (x,y pecahan) sebuah PNG; dibaca di halaman. */
const warnaDi = (page: Page, png: Buffer | { path: string }, x: number, y: number) =>
  page.evaluate(async ({ b64, path, x, y }) => {
    const data = path ? (window.ARRT_UJI.backend.berkas.get(path) as Uint8Array) : Uint8Array.from(atob(b64!), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([data.slice()], { type: 'image/png' }));
    const k = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = k.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(Math.floor(bmp.width * x) - 2, Math.floor(bmp.height * y) - 2, 4, 4).data;
    const rata = [0, 1, 2].map((c) => Math.round([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].reduce((n, i) => n + d[i * 4 + c], 0) / 16));
    return { rata, lebar: bmp.width, tinggi: bmp.height };
  }, Buffer.isBuffer(png) ? { b64: png.toString('base64'), path: null, x, y } : { b64: null, path: png.path, x, y });

const dekat = (a: number[], b: number[], toleransi = 8) => a.every((v, i) => Math.abs(v - b[i]) <= toleransi);

test('warna_solid_dari_panel_bahan_dipakai_ulang_dan_tampil_di_pratinjau', async ({ page }) => {
  await proyekBaru(page, '16:9');
  await page.locator('[data-uji=tombol-warna-solid]').click();
  const pilih = page.locator('[data-uji=pilih-warna-solid]');
  await pilih.getByRole('button', { name: 'Hitam' }).click();
  await expect(pilih).toBeHidden();
  const bahan = page.locator('[data-uji=bahan]');
  await expect(bahan).toHaveCount(1);
  await expect(bahan.first()).toHaveAttribute('data-jenis', 'foto');
  await expect(bahan.first()).toContainText('warna-hitam-1920x1080.png');
  const path = await page.evaluate(() => window.ARRT_UJI.editor!.proyek.bahan[0].path);
  expect(await warnaDi(page, { path }, 0.5, 0.5)).toEqual({ rata: [0, 0, 0], lebar: 1920, tinggi: 1080 });

  // Warna yang sama tidak dibuat dua kali.
  await page.locator('[data-uji=tombol-warna-solid]').click();
  await pilih.getByRole('button', { name: 'Hitam' }).click();
  await expect(page.getByText(/Warna Hitam sudah ada di Bahan/)).toBeVisible();
  await expect(bahan).toHaveCount(1);

  // Krem dan warna bebas.
  await page.locator('[data-uji=tombol-warna-solid]').click();
  await pilih.getByRole('button', { name: 'Krem' }).click();
  await page.locator('[data-uji=tombol-warna-solid]').click();
  await pilih.getByLabel('Warna lain').fill('#22aa44');
  await pilih.getByRole('button', { name: 'Tambah #22AA44' }).click();
  await expect(bahan).toHaveCount(3);
  await expect(bahan.nth(2)).toContainText('warna-22aa44-1920x1080.png');

  // Seret krem ke Video 1: pratinjau berwarna krem.
  await seretKeBaris(page, '[data-uji=bahan] >> nth=1', 'video1', 0.02);
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip.length)).toBe(1);
  await page.evaluate(() => window.ARRT_UJI.editor!.keFrame(10));
  await expect.poll(async () => dekat((await warnaDi(page, await page.locator('[data-uji=kanvas-pratinjau]').screenshot(), 0.5, 0.5)).rata, [243, 227, 195])).toBe(true);
});

test('shotlist_tanpa_footage_diisi_gambar_pengganti_transisi_ikut_terpasang', async ({ page }) => {
  await proyekBaru(page, '16:9');
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['/tests/fixtures/shotlist-contoh.xlsx']));
  await page.getByRole('button', { name: /Shotlist/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Shotlist' });
  await dialog.getByRole('button', { name: /Buka file/ }).click();
  const centang = dialog.getByRole('checkbox', { name: /Isi Video 1 dengan gambar pengganti \(4 shot\)/ });
  await expect(centang).toBeChecked();
  // Dengan pengganti hanya transisi di 00:00 yang dilewati (tidak ada klip sebelumnya).
  await expect(dialog.locator('[data-uji=peringatan-shotlist]')).toHaveText(/^ℹ 00:00: awal video/);
  await dialog.getByRole('button', { name: 'Pasang 8 ke timeline' }).click();
  await expect(dialog).toBeHidden();

  const s = await page.evaluate(() => {
    const p = window.ARRT_UJI.editor!.proyek;
    return {
      klip: p.klip.map((k) => [k.baris, k.mulai, k.durasi]),
      bahan: p.bahan.map((b) => [b.jenis, b.info.lebar, b.info.tinggi]),
      path: p.bahan.map((b) => b.path),
      transisi: p.transisi.map((t) => [t.efekId, t.potonganDi]),
    };
  });
  expect(s.klip).toEqual([['video1', 0, 60], ['video1', 60, 60], ['video1', 120, 60], ['video1', 180, 60]]);
  expect(s.bahan).toEqual(Array(4).fill(['foto', 1920, 1080]));
  expect(s.transisi.map((t) => t[1])).toEqual([60, 180]); // baris 00:04 = Cut
  await expect(page.getByText(/4 gambar pengganti di Video 1/)).toBeVisible();
  // Gambar pengganti punya kelompok sendiri di panel Bahan, terlipat; buka dulu.
  await page.locator('[data-uji=kelompok-bahan][data-kelompok=pengganti] .judul').click();
  await expect(page.locator('[data-kelompok=pengganti] [data-uji=bahan]').first()).toContainText('pengganti-shot-1-x-01-');
  // Pesan bukan galat (tidak merah).
  await expect(page.locator('[data-uji=pesan]')).not.toHaveClass(/galat/);

  // Gambar uji: langit biru di atas, rumput hijau, tangga abu-abu hitam→putih di bawah.
  const langit = await warnaDi(page, { path: s.path[0] }, 0.5, 0.5);
  expect(langit.lebar).toBe(1920);
  const atas = (await warnaDi(page, { path: s.path[0] }, 0.6, 0.35)).rata;
  const rumput = (await warnaDi(page, { path: s.path[0] }, 0.1, 0.75)).rata;
  const gelap = (await warnaDi(page, { path: s.path[0] }, 0.03, 0.95)).rata;
  const terang = (await warnaDi(page, { path: s.path[0] }, 0.97, 0.95)).rata;
  expect(atas[2]).toBeGreaterThan(atas[0] + 30);
  expect(rumput[1]).toBeGreaterThan(rumput[0] + 20);
  expect(gelap.every((v) => v < 10)).toBe(true);
  expect(terang.every((v) => v > 245)).toBe(true);

  // Satu langkah urung: klip pengganti, efek, dan transisi hilang bersama.
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => {
    const p = window.ARRT_UJI.editor!.proyek;
    return [p.klip.length, p.bahan.length, p.efek.length, p.transisi.length];
  })).toEqual([0, 0, 0, 0]);
});
