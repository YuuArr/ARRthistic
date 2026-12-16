import { expect, test } from '@playwright/test';

const PROYEK = (nama: string) => ({
  format: 1, nama, lebar: 1920, tinggi: 1080, fps: 30, barisMati: [], magnet: true, efek: [], transisi: [], teks: [], bahan: [], klip: [],
});

test('beranda_logo_dan_tiga_aksi', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Logo ARRthistic' })).toBeVisible();
  for (const n of ['Proyek baru', 'Buka proyek', 'Cek laptop']) await expect(page.getByRole('button', { name: n })).toBeVisible();
  await expect(page.getByText('Belum ada proyek.')).toBeVisible();
});

test('proyek_terakhir_muncul_lalu_dibuka_dari_daftar', async ({ page }) => {
  await page.addInitScript((isi) => (window.ARRT_UJI_AWAL = { berkas: [['D:/Proyek/tur.arrt', isi]] }), JSON.stringify(PROYEK('Tur kampus')));
  await page.goto('/');
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['D:/Proyek/tur.arrt']));
  await page.getByRole('button', { name: 'Buka proyek' }).click();
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();

  await page.reload();
  const daftar = page.locator('[data-uji=terakhir]');
  await expect(daftar).toContainText('Tur kampus');
  await expect(daftar).toContainText('16:9');
  await daftar.getByRole('button', { name: /Tur kampus/ }).first().click();
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();
});

test('proyek_terakhir_bisa_dilepas_dari_daftar', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('arrthistic.terakhir'))
      localStorage.setItem('arrthistic.terakhir', JSON.stringify([{ path: 'D:/a.arrt', nama: 'Satu', rasio: '9:16', waktu: Date.now() }]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Hapus Satu dari daftar' }).click();
  await expect(page.locator('[data-uji=terakhir]')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Belum ada proyek.')).toBeVisible();
});

test('proyek_baru_pilih_bentuk_mendatar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proyek baru' }).click();
  await page.getByRole('button', { name: /Mendatar 16:9/ }).click();
  await expect(page.getByRole('button', { name: /Mendatar 16:9/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/1920 × 1080, 30 fps/)).toBeVisible();
  await page.getByRole('button', { name: '← Kembali' }).click();
  await expect(page.getByRole('button', { name: 'Cek laptop' })).toBeVisible();
});
