import { expect, test, type Page } from '@playwright/test';
import { proyekBaru } from './bantu';

const PATH = 'palsu:/sync/Proyek A/Proyek A.arrt';
const KUNCI = 'palsu:/sync/Proyek A/.arrthistic/terkunci.json';

async function simpanLaluTutup(page: Page) {
  await proyekBaru(page, '16:9');
  await page.evaluate((p) => window.ARRT_UJI.backend.jawabanSimpan.push(p), PATH);
  await page.evaluate(() => window.ARRT_UJI.editor!.simpan());
  await page.evaluate(() => window.ARRT_UJI.backend.folder.add('palsu:/sync/Proyek A/.arrthistic'));
  await page.getByRole('button', { name: 'Tutup proyek' }).click();
  await expect(page.getByRole('button', { name: 'Buka proyek' })).toBeVisible();
}
const buka = async (page: Page) => {
  await page.evaluate((p) => window.ARRT_UJI.backend.jawabanBuka.push([p]), PATH);
  await page.getByRole('button', { name: 'Buka proyek' }).click();
};

test('buka_proyek_terkunci_hanya_lihat', async ({ page }) => {
  await simpanLaluTutup(page);
  await page.evaluate((k) => window.ARRT_UJI.backend.berkas.set(k, JSON.stringify({ perangkat: 'HP', sejak: Date.now() - 60_000 })), KUNCI);
  await buka(page);
  await expect(page.getByRole('dialog', { name: 'Proyek sedang dibuka' })).toContainText('HP');
  await page.getByRole('button', { name: 'Buka hanya-lihat' }).click();
  await expect(page.locator('[data-uji=hanya-lihat]')).toBeVisible();
  // Simpan ditolak; kunci HP tidak ditimpa.
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.simpan())).toBe(false);
  expect(JSON.parse(await page.evaluate((k) => String(window.ARRT_UJI.backend.berkas.get(k)), KUNCI)).perangkat).toBe('HP');
  // Simpan sebagai salinan baru: tidak lagi hanya-lihat.
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('palsu:/sync/Salinan/Salinan.arrt'));
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.simpan(true))).toBe(true);
  await expect(page.locator('[data-uji=hanya-lihat]')).toHaveCount(0);
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.simpan())).toBe(true);
});

test('kunci_diambil_saat_buka_dan_dilepas_saat_tutup', async ({ page }) => {
  await simpanLaluTutup(page);
  await buka(page);
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();
  await expect.poll(() => page.evaluate((k) => window.ARRT_UJI.backend.berkas.has(k), KUNCI)).toBe(true);
  const cadangan = await page.evaluate(() => window.ARRT_UJI.backend.daftarFolder('palsu:/sync/Proyek A/.arrthistic/cadangan'));
  expect(cadangan.length).toBe(1);
  await page.getByRole('button', { name: 'Tutup proyek' }).click();
  await expect.poll(() => page.evaluate((k) => window.ARRT_UJI.backend.berkas.has(k), KUNCI)).toBe(false);
});

test('bentrok_sinkron_pilih_versi', async ({ page }) => {
  await simpanLaluTutup(page);
  const konflik = 'palsu:/sync/Proyek A/Proyek A.sync-conflict-20261222-101010-ABCDEFG.arrt';
  await page.evaluate(({ PATH, konflik }) => {
    const b = window.ARRT_UJI.backend;
    const p = JSON.parse(String(b.berkas.get(PATH)));
    b.berkas.set(konflik, JSON.stringify({ ...p, nama: 'Versi dari HP' }));
  }, { PATH, konflik });
  await buka(page);
  await expect(page.getByRole('dialog', { name: 'Ada versi proyek yang bentrok' })).toBeVisible();
  await page.getByRole('button', { name: /^Versi 2/ }).click();
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.nama)).toBe('Versi dari HP');
  expect(await page.evaluate((k) => window.ARRT_UJI.backend.berkas.has(k), konflik)).toBe(false);
});
