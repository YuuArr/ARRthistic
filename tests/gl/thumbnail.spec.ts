import { expect, test, type Page } from '@playwright/test';

type Isi = Record<string, unknown>;
const wilayah = (page: Page, i: number, x: number, y: number, l: number, t: number) =>
  page.evaluate((a) => window.THUMB.wilayah(...a), [i, x, y, l, t] as [number, number, number, number, number]);
async function buka(page: Page) {
  await page.goto('/tests/gl/thumbnail.html');
  await page.waitForFunction(() => !!window.THUMB);
}
const gambar = (page: Page, ubah: Isi, opsi: { foto?: boolean; topeng?: boolean }) =>
  page.evaluate(([u, o]) => window.THUMB.gambar(u as never, o), [ubah, opsi] as const);

test('thumbnail_tiap_templat_menggambar_tulisan_dan_foto', async ({ page }) => {
  await buka(page);
  for (const templat of ['esai', 'sinema', 'terang', 'dibalik', 'satu-kata', 'kutipan']) {
    const px = await gambar(page, { templat, tulisan: { x: 0, y: 0, skala: 1, rata: templat === 'dibalik' ? 'kanan' : 'kiri' } }, { foto: true });
    const kotak = await page.evaluate((templat) => window.THUMB.kotak({ templat, tulisan: { x: 0, y: 0, skala: 1, rata: templat === 'dibalik' ? 'kanan' : 'kiri' } } as never), templat);
    // Ada tulisan: wilayah kotak tulisan bertekstur (bukan latar polos).
    const w = await wilayah(page, px, Math.round(kotak.x), Math.round(kotak.y), Math.round(Math.min(kotak.l, 400)), Math.round(Math.min(kotak.t, 200)));
    expect(w.sd, templat).toBeGreaterThan(20);
    // Foto ada di sisi yang benar: tengah lingkaran merah (setelah filter tetap lebih merah dari biru di kanan/kiri).
    const pusat = templat === 'dibalik' ? 350 : 930;
    const f = await wilayah(page, px, pusat - 20, 340, 40, 40);
    const sisiLain = await wilayah(page, px, templat === 'dibalik' ? 1200 : 40, 650, 40, 40);
    expect(Math.abs(f.r - sisiLain.r) + Math.abs(f.b - sisiLain.b), templat).toBeGreaterThan(15);
  }
});

test('thumbnail_topeng_membuang_latar_foto', async ({ page }) => {
  await buka(page);
  const tanpa = await gambar(page, { templat: 'sinema', teks: { baris1: '', baris2: '', label: '', sub: '' } }, { foto: true });
  const dengan = await gambar(page, { templat: 'sinema', teks: { baris1: '', baris2: '', label: '', sub: '' } }, { foto: true, topeng: true });
  // Pojok kanan atas: foto biru (sudah dikelamkan) tanpa topeng, kolase gelap dengan topeng.
  const a = await wilayah(page, tanpa, 1180, 20, 60, 60);
  const b = await wilayah(page, dengan, 1180, 20, 60, 60);
  expect(a.b).toBeGreaterThan(b.b + 10);
  // Tengah tokoh tetap ada.
  const c = await wilayah(page, dengan, 910, 340, 40, 40);
  expect(c.r).toBeGreaterThan(40);
});

test('thumbnail_judul_panjang_tetap_di_dalam_gambar', async ({ page }) => {
  await buka(page);
  const k = await page.evaluate(() => window.THUMB.kotak({ templat: 'sinema', teks: { baris1: 'INI JUDUL YANG SANGAT PANJANG SEKALI SAMPAI MELEWATI LEBAR GAMBAR' } } as never));
  expect(k.x).toBeGreaterThanOrEqual(50);
  expect(k.x + k.l).toBeLessThanOrEqual(1280 - 50);
});

test('thumbnail_sama_tiap_digambar_ulang', async ({ page }) => {
  await buka(page);
  const a = await gambar(page, { templat: 'esai', teks: { catatan: 'catatan satu\ncatatan dua' } }, { foto: true });
  const b = await gambar(page, { templat: 'esai', teks: { catatan: 'catatan satu\ncatatan dua' } }, { foto: true });
  expect(await page.evaluate(([a, b]) => window.THUMB.sama(a, b), [a, b])).toBe(true);
});

test('thumbnail_ai_u2netp_asli_memilih_tokoh', async ({ page }) => {
  test.setTimeout(90_000);
  await buka(page);
  const h = await page.evaluate(() => window.THUMB.ai());
  expect(h.tengah).toBeGreaterThan(0.8);
  expect(h.sudut).toBeLessThan(0.2);
});

test('thumbnail_frame_terbaik_memilih_tokoh_tajam_dan_bisa_dibatalkan', async ({ page }) => {
  test.setTimeout(90_000);
  await buka(page);
  const h = await page.evaluate(() => window.THUMB.frame(false));
  expect(h.galat).toBe('');
  expect(h.detik[0]).toBe(5);
  expect(h.detik).toContain(9);
  expect(h.detik.length).toBeLessThanOrEqual(6);
  expect(h.detik.every((d) => d >= 4)).toBe(true); // frame hitam tidak pernah dipilih
  for (const a of h.detik) for (const c of h.detik) if (a !== c) expect(Math.abs(a - c)).toBeGreaterThanOrEqual(3);
  expect(h.lebar.every((l) => l === 320)).toBe(true);
  const batal = await page.evaluate(() => window.THUMB.frame(true));
  expect(batal.galat).toBe('AbortError');
});
