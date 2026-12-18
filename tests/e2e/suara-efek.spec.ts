import { expect, test } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const keadaan = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const e = window.ARRT_UJI.editor!;
  const suara = e.proyek.klip.filter((k) => k.baris.startsWith('suara'));
  return {
    bahan: e.proyek.bahan.map((b) => b.path).filter((p) => p.endsWith('.ogg')),
    klip: suara.map((k) => ({ baris: k.baris, mulai: k.mulai })),
    baris: e.proyek.baris ?? [],
  };
});

test('suara_efek_dari_galeri_masuk_ke_baris_suara_di_playhead', async ({ page }) => {
  await proyekBaru(page);
  // Satu foto 3 detik di Video 1 agar playhead bisa diletakkan di frame 45.
  await impor(page, ['C:/a.png']);
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await page.evaluate(async () => {
    const b = window.ARRT_UJI.backend;
    const wav = await (await fetch('/tests/fixtures/probe/wav.json')).text();
    const lama = b.sidecar;
    b.sidecar = async (nama, args) => (/\.ogg$/i.test(args[args.length - 1]) ? { kode: 0, stdout: wav, stderr: '' } : lama(nama, args));
    await window.ARRT_UJI.editor!.keFrame(45);
  });
  await page.getByRole('button', { name: /Galeri/ }).click();
  await page.getByRole('tab', { name: 'Suara' }).click();
  const kartu = page.locator('[data-uji=kartu-suara][data-id=wus-naik-1]');
  await expect(kartu).toBeVisible();
  await kartu.click();
  await expect.poll(async () => (await keadaan(page)).klip.length).toBe(1);
  let s = await keadaan(page);
  expect(s.bahan).toHaveLength(1);
  expect(s.bahan[0]).toMatch(/sfx-wus-naik-1\.ogg$/);
  expect(s.klip[0]).toEqual({ baris: 'suara1', mulai: 45 });
  expect(await page.evaluate((p) => window.ARRT_UJI.backend.berkas.has(p), s.bahan[0])).toBe(true);

  // Dipasang lagi di titik yang sama: bahan dipakai ulang, klip ke baris Suara 2 karena Suara 1 terisi.
  await kartu.click();
  await expect.poll(async () => (await keadaan(page)).klip.length).toBe(2);
  s = await keadaan(page);
  expect(s.bahan).toHaveLength(1);
  expect(s.klip[1]).toEqual({ baris: 'suara2', mulai: 45 });

  // Satu Ctrl+Z menghapus klip dan baris barunya sekaligus.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  s = await keadaan(page);
  expect(s.klip).toHaveLength(1);
  expect(s.baris).not.toContain('suara2');
});

test('cari_suara_di_galeri', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: /Galeri/ }).click();
  await page.getByRole('tab', { name: 'Suara' }).click();
  await page.getByRole('searchbox').fill('whoosh');
  await expect(page.locator('[data-uji=kartu-suara][data-id=wus-naik-1]')).toBeVisible();
  await expect(page.locator('[data-uji=kartu-suara][data-id=dentum-1]')).toHaveCount(0);
});
