import { expect, test } from '@playwright/test';
import { proyekBaru } from './bantu';

test('ketik_lalu_enter_buat_balok', async ({ page }) => {
  await proyekBaru(page);
  await page.keyboard.press('Control+f');
  await page.keyboard.type('zoom plean'); // salah ketik tetap ketemu
  await expect(page.locator('[data-uji=saran-efek]')).toContainText('Zoom pelan');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-uji=balok-efek]')).toHaveCount(1);
  await expect(page.locator('[data-uji=pengaturan]')).toContainText('Zoom akhir');
});

test('pasang_efek_rusak_ditolak_dengan_pesan', async ({ page }) => {
  await proyekBaru(page);
  await page.evaluate(() => {
    const b = window.ARRT_UJI.backend;
    b.berkas.set('C:/Unduhan/rusak.efek', '{"format":1,');
    b.jatuhkan(['C:/Unduhan/rusak.efek']);
  });
  await expect(page.locator('[data-uji=pesan]')).toContainText('Efek tidak bisa dipasang (rusak.efek)');
  expect(await page.evaluate(() => window.ARRT_UJI.backend.efek.size)).toBe(0);
});

test('pasang_efek_sah_muncul_di_efek_saya', async ({ page }) => {
  await proyekBaru(page);
  await page.evaluate(async () => {
    const isi = await (await fetch('/tests/fixtures/efek/zoom-uji.efek')).text();
    const b = window.ARRT_UJI.backend;
    b.berkas.set('C:/Unduhan/zoom-uji.efek', isi);
    b.jatuhkan(['C:/Unduhan/zoom-uji.efek']);
  });
  await expect(page.locator('[data-uji=pesan]')).toContainText('dipasang');
  await page.getByRole('button', { name: 'Galeri efek' }).click();
  await page.getByRole('tab', { name: 'Efek saya' }).click();
  await expect(page.locator('[data-uji=kartu-efek][data-id=zoom-uji]')).toBeVisible();
});

test('favorit_naik_ke_atas', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: 'Galeri efek' }).click();
  const kartu = page.locator('[data-uji=kartu-efek]');
  await expect(kartu.first()).toBeVisible();
  const terakhir = await kartu.last().getAttribute('data-id');
  expect(await kartu.first().getAttribute('data-id')).not.toBe(terakhir);
  await kartu.last().getByRole('button', { name: /favorit/ }).click();
  await expect(kartu.first()).toHaveAttribute('data-id', terakhir!);
});

test('galeri_kartu_punya_gambar_pratinjau', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: 'Galeri efek' }).click();
  const src = await page.locator('[data-uji=kartu-efek] img').first().getAttribute('src');
  expect(src).toMatch(/^data:image\/jpeg/);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-uji=galeri]')).toHaveCount(0);
});

test('simpan_resep_muncul_di_efek_saya', async ({ page }) => {
  await proyekBaru(page);
  await page.keyboard.press('Control+f');
  await page.keyboard.type('hitam putih');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Simpan sebagai efek saya/ }).click();
  await page.getByLabel('Nama efek saya').fill('Gaya kelam');
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.locator('[data-uji=pesan]')).toContainText('Gaya kelam');
  await page.getByRole('button', { name: 'Galeri efek' }).click();
  await page.getByRole('tab', { name: 'Efek saya' }).click();
  await expect(page.locator('[data-uji=kartu-efek]')).toContainText('Gaya kelam');
});

test('masukkan_file_bisa_memasang_efek', async ({ page }) => {
  await proyekBaru(page);
  await page.evaluate(async () => {
    const isi = await (await fetch('/tests/fixtures/efek/zoom-uji.efek')).text();
    const b = window.ARRT_UJI.backend;
    b.berkas.set('C:/Unduhan/zoom-uji.efek', isi);
    b.jawabanBuka.push(['C:/Unduhan/zoom-uji.efek']);
  });
  await page.getByRole('button', { name: /Masukkan file/ }).click();
  await expect(page.locator('[data-uji=pesan]')).toContainText('dipasang');
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(0);
});
