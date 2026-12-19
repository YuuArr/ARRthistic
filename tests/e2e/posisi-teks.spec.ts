import { expect, test, type Page } from '@playwright/test';
import { proyekBaru } from './bantu';

const teks = (page: Page) => page.evaluate(() => {
  const t = window.ARRT_UJI.editor!.proyek.teks[0];
  return t.geser ?? null;
});

async function pasangTeksKetik(page: Page) {
  await proyekBaru(page, '16:9');
  await page.addStyleTag({ content: '[data-uji=pesan] { display: none !important; }' });
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.terapkanEfek(e.pustaka.dapat('teks-ketik')!);
  });
  await page.evaluate(() => window.ARRT_UJI.editor!.keFrame(80));
  await expect(page.locator('[data-uji=posisi-teks]')).toBeVisible();
}

test('posisi_teks_rata_angka_seret_dan_urung', async ({ page }) => {
  await pasangTeksKetik(page);
  const kotak = page.locator('[data-uji=kotak-teks]');
  await expect(kotak).toBeVisible();
  const awal = (await kotak.boundingBox())!;

  // Rata atas: teks pindah ke atas, kotak ikut.
  await page.getByRole('button', { name: 'Rata atas' }).click();
  await expect.poll(async () => (await teks(page))?.y ?? 0).toBeLessThan(-0.2);
  await expect.poll(async () => (await kotak.boundingBox())!.y).toBeLessThan(awal.y - 50);
  const kanvas = (await page.locator('[data-uji=kanvas-pratinjau]').boundingBox())!;
  const atas = (await kotak.boundingBox())!;
  expect(atas.y - kanvas.y).toBeCloseTo(kanvas.height * 0.06, -1);

  // Angka X.
  const x = page.getByLabel('Geser mendatar (%)');
  await x.fill('20');
  await x.press('Enter');
  await expect.poll(async () => (await teks(page))?.x).toBe(0.2);

  // Seret di pratinjau: satu kali seret = satu langkah urung.
  const sebelum = await teks(page);
  const b = (await kotak.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - kanvas.width * 0.1, b.y + b.height / 2 + kanvas.height * 0.2, { steps: 6 });
  await page.mouse.up();
  const sesudah = (await teks(page))!;
  expect(sesudah.x).toBeCloseTo(sebelum!.x - 0.1, 1);
  expect(sesudah.y).toBeCloseTo(sebelum!.y + 0.2, 1);
  await page.keyboard.press('Control+z');
  await expect.poll(() => teks(page)).toEqual(sebelum);

  // Reset: kembali ke letak bawaan.
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(() => teks(page)).toBeNull();
  await expect.poll(async () => Math.round((await kotak.boundingBox())!.y)).toBe(Math.round(awal.y));
});

test('klik_teks_di_pratinjau_memilihnya', async ({ page }) => {
  await pasangTeksKetik(page);
  const b = (await page.locator('[data-uji=kotak-teks]').boundingBox())!;
  await page.evaluate(() => { window.ARRT_UJI.editor!.pilihan = null; });
  await expect(page.locator('[data-uji=kotak-teks]')).toHaveCount(0);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.locator('[data-uji=posisi-teks]')).toBeVisible();
  // Klik di luar teks tidak memilih apa pun dan tidak menggeser.
  expect(await teks(page)).toBeNull();
});

test('bunyi_mesin_ketik_dipasang_di_baris_suara', async ({ page }) => {
  await pasangTeksKetik(page);
  await page.getByRole('button', { name: /Bunyi mesin ketik/ }).click();
  const s = await page.evaluate(async () => {
    const e = window.ARRT_UJI.editor!;
    for (let i = 0; i < 50 && !e.proyek.klip.length; i++) await new Promise((r) => setTimeout(r, 50));
    const t = e.proyek.teks[0];
    const k = e.proyek.klip[0];
    const b = e.proyek.bahan.find((x) => x.id === k.bahanId)!;
    const isi = window.ARRT_UJI.backend.berkas.get(b.path) as Uint8Array;
    return { jenis: b.jenis, wav: String.fromCharCode(...isi.slice(8, 12)), baris: k.baris, mulai: k.mulai, teksMulai: t.mulai, path: b.path };
  });
  expect(s).toMatchObject({ jenis: 'audio', wav: 'WAVE', mulai: s.teksMulai });
  expect(s.baris).toMatch(/^suara/);
  expect(s.path).toMatch(/\/ketik-[a-z0-9]+\.wav$/);
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(() => [window.ARRT_UJI.editor!.proyek.klip.length, window.ARRT_UJI.editor!.proyek.bahan.length])).toEqual([0, 0]);
});
