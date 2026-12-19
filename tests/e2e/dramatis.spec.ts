import { expect, test, type Page } from '@playwright/test';
import { proyekBaru, seretKeBaris } from './bantu';

/** Rata-rata warna dan simpangan (keberagaman) kotak di pratinjau; x,y,l,t pecahan layar. */
async function wilayah(page: Page, x: number, y: number, l = 0.06, t = 0.06) {
  const png = await page.locator('[data-uji=kanvas-pratinjau]').screenshot();
  return page.evaluate(async ({ b64, x, y, l, t }) => {
    const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([data], { type: 'image/png' }));
    const k = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = k.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    const w = Math.max(1, Math.round(bmp.width * l)), h = Math.max(1, Math.round(bmp.height * t));
    const d = ctx.getImageData(Math.round(bmp.width * x - w / 2), Math.round(bmp.height * y - h / 2), w, h).data;
    const n = d.length / 4;
    const rata = [0, 1, 2].map((c) => { let s = 0; for (let i = 0; i < n; i++) s += d[i * 4 + c]; return s / n; });
    let v = 0;
    for (let i = 0; i < n; i++) v += (d[i * 4] - rata[0]) ** 2;
    return { rata: rata.map(Math.round), simpang: Math.round(Math.sqrt(v / n)) };
  }, { b64: png.toString('base64'), x, y, l, t });
}

const masalah = (page: Page) => page.locator('.masalah li').count();

async function siapkan(page: Page, warna: string) {
  await proyekBaru(page, '16:9');
  // Pesan melayang bisa menutupi pratinjau di gambar layar.
  await page.addStyleTag({ content: '[data-uji=pesan] { display: none !important; }' });
  await page.locator('[data-uji=tombol-warna-solid]').click();
  if (warna === 'Krem') await page.locator('[data-uji=pilih-warna-solid]').getByRole('button', { name: 'Krem' }).click();
  else {
    await page.locator('[data-uji=pilih-warna-solid]').getByLabel('Warna lain').fill(warna);
    await page.locator('[data-uji=pilih-warna-solid]').getByRole('button', { name: /^Tambah/ }).click();
  }
  await seretKeBaris(page, '[data-uji=bahan]', 'video1', 0.02);
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip.length)).toBe(1);
  // Foto 3 detik → 6 detik supaya balok efek cukup panjang.
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.lakukan({ nama: 'uji', jalankan: (p) => ({ ...p, klip: p.klip.map((k) => ({ ...k, durasi: 180 })) }) });
  });
}

async function pasang(page: Page, id: string, frame: number) {
  await page.evaluate(async ({ id }) => {
    const e = window.ARRT_UJI.editor!;
    e.pilihan = null;
    await e.keFrame(0);
    e.terapkanEfek(e.pustaka.dapat(id)!);
  }, { id });
  await page.evaluate((f) => window.ARRT_UJI.editor!.keFrame(f), frame);
  await page.waitForTimeout(250);
}

const lepas = (page: Page) => page.evaluate(() => window.ARRT_UJI.editor!.urungkan());

test('efek_dramatis_terlihat_di_pratinjau', async ({ page }) => {
  await siapkan(page, '#336699');
  const asli = await wilayah(page, 0.5, 0.5);
  expect(asli.rata).toEqual([51, 102, 153].map((v) => expect.closeTo(v, -1) as unknown as number));

  // Bilah sinema: atas dan bawah hitam, tengah tetap.
  await pasang(page, 'bilah-sinema', 40);
  expect((await wilayah(page, 0.5, 0.03, 0.2, 0.04)).rata.every((v) => v < 6)).toBe(true);
  expect((await wilayah(page, 0.5, 0.97, 0.2, 0.04)).rata.every((v) => v < 6)).toBe(true);
  expect((await wilayah(page, 0.5, 0.5)).rata).toEqual(asli.rata);
  expect(await masalah(page)).toBe(0);
  await lepas(page);

  // Impact frame: frame 0 kilat tinta terbalik (biru gelap → putih), lalu kembali normal.
  await pasang(page, 'impact-frame', 0);
  expect((await wilayah(page, 0.5, 0.5)).rata.every((v) => v > 240)).toBe(true);
  await page.evaluate(() => window.ARRT_UJI.editor!.keFrame(45));
  await page.waitForTimeout(200);
  const lagi = (await wilayah(page, 0.5, 0.5)).rata;
  expect(lagi.every((v, i) => Math.abs(v - asli.rata[i]) < 8)).toBe(true);
  expect(await masalah(page)).toBe(0);
  await lepas(page);

  // Garis kecepatan: tepi bergaris (beragam), tengah kosong.
  await pasang(page, 'garis-kecepatan', 20);
  expect((await wilayah(page, 0.08, 0.15, 0.12, 0.2)).simpang).toBeGreaterThan(20);
  expect((await wilayah(page, 0.5, 0.5)).rata).toEqual(asli.rata);
  await lepas(page);

  // Halftone: pola titik (beragam) di warna rata.
  await pasang(page, 'halftone', 20);
  expect((await wilayah(page, 0.5, 0.5, 0.1, 0.1)).simpang).toBeGreaterThan(20);
  await lepas(page);

  // Komik: warna dipadatkan dan lebih jenuh (tidak sama dengan asli).
  await pasang(page, 'komik', 20);
  const komik = (await wilayah(page, 0.5, 0.5)).rata;
  expect(komik.some((v, i) => Math.abs(v - asli.rata[i]) > 10)).toBe(true);
  await lepas(page);

  // Duotone merah: biru jadi merah.
  await pasang(page, 'duotone-merah', 20);
  const merah = (await wilayah(page, 0.5, 0.5)).rata;
  expect(merah[0]).toBeGreaterThan(merah[2] + 40);
  expect(await masalah(page)).toBe(0);
});
