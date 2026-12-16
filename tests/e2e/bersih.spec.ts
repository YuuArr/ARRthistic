import { expect, test } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

test('bersihkan_suara_klip_membuat_salinan_lalu_siap', async ({ page }) => {
  await proyekBaru(page);
  // Catat perintah ffmpeg pembersih; jawab seperti biasa.
  await page.evaluate(() => {
    const b = window.ARRT_UJI.backend;
    const asli = b.sidecar;
    (window as unknown as { bersih: string[][] }).bersih = [];
    b.sidecar = async (nama, args) => {
      if (args.includes('-af')) (window as unknown as { bersih: string[][] }).bersih.push(args);
      return asli(nama, args);
    };
  });
  await impor(page, ['C:/rekam/hp.mp4']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.locator('[data-uji=klip]').first().click();
  await page.locator('[data-uji=bersih]').selectOption('kuat');
  await expect(page.locator('[data-uji=status-bersih]')).toContainText('Siap');
  const args = await page.evaluate(() => (window as unknown as { bersih: string[][] }).bersih);
  expect(args).toHaveLength(1);
  expect(args[0].join(' ')).toContain('afftdn');
  expect(args[0].at(-1)).toMatch(/-bersih-kuat\.m4a$/);
  const p = await page.evaluate(() => window.ARRT_UJI.editor!.proyek);
  expect(p.klip[0].bersih).toBe('kuat');
  expect(Object.keys(p.bahan[0].pathBersih ?? {})).toEqual(['kuat']);

  // Mati lagi: bidang hilang dari klip, salinan tetap tersimpan untuk dipakai nanti.
  await page.locator('[data-uji=bersih]').selectOption('mati');
  await expect(page.locator('[data-uji=status-bersih]')).toHaveCount(0);
  expect((await page.evaluate(() => window.ARRT_UJI.editor!.proyek)).klip[0].bersih).toBeUndefined();
});
