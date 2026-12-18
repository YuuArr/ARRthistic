import { expect, test, type Page } from '@playwright/test';
import { impor, proyekBaru, seretKeBaris } from './bantu';

const isiProyek = (page: Page) => page.evaluate(() => {
  const p = window.ARRT_UJI.editor!.proyek;
  return {
    efek: p.efek.map((e) => [e.efekId, e.mulai, e.durasi]),
    teks: p.teks.map((t) => [t.isi, t.efekId, t.mulai]),
    transisi: p.transisi.map((t) => [t.efekId, t.potonganDi]),
  };
});

test('tempel_shotlist_lihat_hasil_lalu_pasang_satu_langkah_urung', async ({ page }) => {
  await proyekBaru(page);
  await page.getByRole('button', { name: /Shotlist/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Shotlist' });
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-uji=isi-shotlist]').fill(
    'No\tWaktu\tVisual\tEfek\tTeks\n1\t00:00-00:02\tWajah\tzoom pelan, warna hangat\tBab 1\n2\t00:02-00:04\tJalan\tglitch, efek ngawur xyz\t\n3\t00:04-00:05\tLangit\tvignette\t',
  );
  const hasil = dialog.locator('[data-uji=hasil-shotlist]');
  await expect(hasil.locator('tbody tr')).toHaveCount(3);
  await expect(hasil).toContainText('Zoom pelan');
  await expect(hasil).toContainText('✕ efek ngawur xyz');
  await expect(hasil).toContainText('“Bab 1”');

  // Baris 3 tidak dipakai.
  await dialog.getByRole('checkbox', { name: /00:04–00:05/ }).uncheck();
  await expect(dialog.getByRole('button', { name: 'Pasang 4 ke timeline' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Pasang 4 ke timeline' }).click();
  await expect(dialog).toBeHidden();

  const s = await isiProyek(page);
  expect(s.efek).toEqual([['zoom-pelan', 0, 60], ['hangat', 0, 60], ['glitch', 60, 60]]);
  expect(s.teks).toEqual([['Bab 1', 'teks-naik', 0]]);
  await expect(page.getByText(/Shotlist: 4 efek\/teks\/transisi dipasang/)).toBeVisible();

  await page.keyboard.press('Control+z');
  await expect.poll(() => isiProyek(page)).toEqual({ efek: [], teks: [], transisi: [] });
});

test('buka_csv_dan_transisi_di_sambungan_klip', async ({ page }) => {
  await proyekBaru(page);
  await impor(page, ['C:/a.png', 'C:/b.png']);
  await seretKeBaris(page, '[data-uji=bahan] >> nth=0', 'video1', 0.02);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const b = e.proyek.bahan[1];
    e.lakukan({ nama: 'uji', jalankan: (p) => ({ ...p, klip: [...p.klip, { ...p.klip[0], id: 'k2', bahanId: b.id, mulai: p.klip[0].durasi }] }) });
  });
  const potong = await page.evaluate(() => window.ARRT_UJI.editor!.proyek.klip[0].durasi);
  const detik = potong / 30;
  await page.evaluate((d) => {
    const b = window.ARRT_UJI.backend;
    b.berkas.set('C:/shot.csv', `Waktu;Efek;Transisi\n00:00;hitam putih;\n${d};;larut\n`);
    b.jawabanBuka.push(['C:/shot.csv']);
  }, detik);
  await page.getByRole('button', { name: /Shotlist/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Shotlist' });
  await dialog.getByRole('button', { name: /Buka file/ }).click();
  await expect(dialog.locator('[data-uji=hasil-shotlist]')).toContainText('Larut');
  await dialog.getByRole('button', { name: 'Pasang 2 ke timeline' }).click();
  const s = await isiProyek(page);
  expect(s.efek.map((e) => e[0])).toEqual(['hitam-putih']);
  expect(s.transisi).toEqual([['larut', potong]]);
});

test('buka_xlsx_gaya_premiere_langsung', async ({ page }) => {
  await proyekBaru(page);
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['/tests/fixtures/shotlist-contoh.xlsx']));
  await page.getByRole('button', { name: /Shotlist/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Shotlist' });
  await dialog.getByRole('button', { name: /Buka file/ }).click();
  await expect(dialog.locator('[data-uji=info-xlsx]')).toContainText('lembar “5. Shot List” · 4 baris');
  const hasil = dialog.locator('[data-uji=hasil-shotlist]');
  await expect(hasil).toContainText('Hangat redup');
  await expect(hasil).toContainText('BAGIAN KEDUA · “Laut”');
  await expect(hasil.locator('.cip.lewat').first()).toBeVisible();
  await dialog.getByRole('checkbox', { name: /gambar pengganti/ }).uncheck();
  // Tanpa footage: transisi dilewati (sudah diperingatkan sebelum dipasang); efek dan teks dipasang.
  await expect(dialog.locator('[data-uji=peringatan-shotlist]')).toContainText('2 transisi dilewati karena belum ada sambungan dua klip di Video 1 (00:02, 00:06)');
  await expect(dialog.locator('[data-uji=peringatan-shotlist]')).toContainText('00:00: awal video');
  await dialog.getByRole('button', { name: 'Pasang 6 ke timeline' }).click();
  const s = await isiProyek(page);
  expect(s.efek).toEqual([['hangat-redup', 0, 120], ['grain', 0, 60], ['zoom-pelan', 60, 60], ['debu-goresan', 180, 60]]);
  expect(s.teks).toEqual([['Kalimat contoh.', 'kartu-hitam', 120], ['Laut', 'bab', 180]]);
  await expect(page.getByText(/2 transisi dilewati karena belum ada sambungan/)).toBeVisible();
});
