import { expect, test } from '@playwright/test';
import { impor, proyekBaru } from './bantu';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.ARRT_PLATFORM = 'android'; });
});

test('fitur_laptop_disembunyikan_di_hp', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Cek HP' })).toBeVisible();
  await expect(page.locator('[data-uji=tombol-thumbnail]')).toBeDisabled();
  await expect(page.locator('[data-uji=tombol-thumbnail]')).toContainText('Kerjakan di laptop');

  await proyekBaru(page, '16:9');
  await expect(page.locator('[data-uji=ekspor-laptop]')).toBeDisabled();
  await expect(page.locator('[data-uji=tombol-siap-hp]')).toHaveCount(0);
  await page.keyboard.press('Control+e');
  await expect(page.getByRole('dialog', { name: 'Ekspor video' })).toHaveCount(0);

  // Edit tetap jalan: impor (berkas sudah ada di HP), klip, efek, simpan.
  await impor(page, ['palsu:/v/a.mp4']);
  const n = await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.tambahKeTimeline(e.proyek.bahan[0].id, 0, { shift: false, alt: false }, 'video1');
    e.pilihan = { jenis: 'klip', ids: [e.proyek.klip[0].id] };
    return e.proyek.klip.length;
  });
  expect(n).toBe(1);
  await expect(page.getByRole('button', { name: /Bekukan frame/ })).toBeDisabled();
  // Tidak ada FFmpeg yang dijalankan di HP (proxy/gelombang dibuat laptop).
  const dipanggil = await page.evaluate(async () => {
    const b = window.ARRT_UJI.backend;
    let x = 0;
    b.ffmpeg = async () => { x++; };
    b.sidecar = async () => { x++; return { kode: 0, stdout: '', stderr: '' }; };
    await window.ARRT_UJI.editor!.siapkanSetelahBuka();
    return x;
  });
  expect(dipanggil).toBe(0);
});
