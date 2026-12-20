import { expect, test, type Page } from '@playwright/test';

const keadaan = (page: Page) =>
  page.evaluate(async () => {
    const b = window.ARRT_UJI.backend;
    const isi = await b.daftarThumbnail();
    return isi.map((x) => JSON.parse(x));
  });

/** Foto buatan kode (latar biru, lingkaran merah) ditaruh di disk palsu. */
async function siapkanFoto(page: Page, path: string) {
  await page.evaluate(async (path) => {
    const c = new OffscreenCanvas(800, 600);
    const x = c.getContext('2d')!;
    x.fillStyle = '#2040c0';
    x.fillRect(0, 0, 800, 600);
    x.fillStyle = '#e03020';
    x.beginPath();
    x.arc(400, 300, 180, 0, Math.PI * 2);
    x.fill();
    const data = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
    window.ARRT_UJI.backend.berkas.set(path, data);
  }, path);
}

/** Model AI palsu: lingkaran di tengah = tokoh. */
async function aiPalsu(page: Page) {
  await page.evaluate(() =>
    window.ARRT_UJI.aturPelariAi(async (_nama, _masuk, ukuran) => {
      const p = new Float32Array(ukuran * ukuran);
      for (let y = 0; y < ukuran; y++) for (let x = 0; x < ukuran; x++) {
        p[y * ukuran + x] = (x - ukuran / 2) ** 2 + (y - ukuran / 2) ** 2 < (ukuran * 0.3) ** 2 ? 1 : 0;
      }
      return p;
    }),
  );
}

async function bukaBaru(page: Page) {
  await page.goto('/');
  await page.locator('[data-uji=tombol-thumbnail]').click();
  await expect(page.locator('[data-uji=kanvas-thumbnail]')).toBeVisible();
}

test('thumbnail_buat_ubah_urung_potong_simpan_dan_buka_lagi', async ({ page }) => {
  await bukaBaru(page);

  // Judul ditulis sendiri.
  await page.getByLabel('Baris 1').fill('AKU BUKAN');
  await page.getByLabel('Baris 2 (merah)').fill('PAHLAWAN');
  await page.getByLabel('Nama thumbnail').fill('Episode uji');

  // Ganti templat.
  await page.locator('[data-uji=pilih-templat] button').nth(1).click();
  await expect.poll(async () => (await keadaan(page))[0]?.templat).toBe('sinema');

  // Seret tulisan lalu urungkan dengan Ctrl+Z.
  const kotak = page.locator('[data-uji=kotak-tulisan]');
  const k = (await kotak.boundingBox())!;
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await page.mouse.down();
  await page.mouse.move(k.x + k.width / 2 + 120, k.y + k.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await keadaan(page))[0]?.tulisan.x).toBeGreaterThan(50);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await keadaan(page))[0]?.tulisan.x).toBe(0);
  expect((await keadaan(page))[0].teks.baris1).toBe('AKU BUKAN');

  // Rata kanan dan perbesar tulisan.
  await page.getByRole('button', { name: 'Rata kanan' }).click();
  await page.getByRole('button', { name: 'Perbesar tulisan' }).click();
  await expect(page.locator('[data-uji=skala-tulisan]')).toHaveText('110%');

  // Masukkan gambar buatan kode, potong tokoh dengan model palsu (unduh model palsu memberi progres).
  await siapkanFoto(page, 'palsu:/foto/tokoh.png');
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['palsu:/foto/tokoh.png']));
  await page.getByRole('button', { name: 'Masukkan gambar' }).click();
  await expect.poll(async () => (await keadaan(page))[0]?.foto.berkas).toMatch(/^foto-.*\.png$/);
  await aiPalsu(page);
  await page.locator('[data-uji=potong-tokoh]').click();
  await page.getByRole('button', { name: 'Film / foto asli' }).click();
  await expect(page.locator('[data-uji=pesan-thumbnail]')).toContainText('Tokoh terpotong');
  await expect.poll(async () => (await keadaan(page))[0]?.topeng).toBe('topeng.png');
  expect(await page.evaluate(() => window.ARRT_UJI.backend.adaModel('isnet-general-use'))).not.toBeNull();

  // Kuas: satu sapuan = satu langkah urung.
  await page.getByRole('button', { name: '🖌 Kuas' }).click();
  const kanvas = (await page.locator('[data-uji=kanvas-thumbnail]').boundingBox())!;
  await page.mouse.move(kanvas.x + kanvas.width * 0.75, kanvas.y + kanvas.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(kanvas.x + kanvas.width * 0.8, kanvas.y + kanvas.height * 0.55, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await keadaan(page))[0]?.topeng).toBe('topeng.png');

  // Simpan gambar: PNG 1280×720 ditulis.
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanSimpan.push('palsu:/hasil/thumb.png'));
  await page.locator('[data-uji=simpan-thumbnail]').click();
  await expect(page.locator('[data-uji=pesan-thumbnail]')).toContainText('Tersimpan');
  const ukuran = await page.evaluate(async () => {
    const isi = window.ARRT_UJI.backend.berkas.get('palsu:/hasil/thumb.png') as Uint8Array<ArrayBuffer>;
    const b = await createImageBitmap(new Blob([isi]));
    return [b.width, b.height, isi[1], isi[2], isi[3]];
  });
  expect(ukuran).toEqual([1280, 720, 0x50, 0x4e, 0x47]); // "PNG"

  // Kembali: muncul di daftar; buka lagi: isian sama.
  await page.getByRole('button', { name: '← Kembali' }).click();
  const daftar = page.locator('[data-uji=daftar-thumbnail]');
  await expect(daftar).toBeVisible();
  await expect(daftar.locator('img')).toHaveCount(1);
  await daftar.getByRole('button', { name: 'Buka thumbnail Episode uji' }).click();
  await expect(page.getByLabel('Baris 1')).toHaveValue('AKU BUKAN');
  await expect(page.getByLabel('Nama thumbnail')).toHaveValue('Episode uji');
  await expect(page.getByRole('button', { name: 'Rata kanan' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-uji=skala-tulisan]')).toHaveText('110%');
  await expect(page.getByRole('button', { name: '🖌 Kuas' })).toBeVisible(); // topeng dimuat lagi

  // Hapus dari layar awal dengan konfirmasi.
  await page.getByRole('button', { name: '← Kembali' }).click();
  await page.getByRole('button', { name: 'Hapus thumbnail Episode uji' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(daftar).toHaveCount(0);
  expect(await keadaan(page)).toEqual([]);
});

test('thumbnail_unduh_model_progres_dan_galat_jaringan', async ({ page }) => {
  await bukaBaru(page);
  await siapkanFoto(page, 'palsu:/foto/a.png');
  await page.evaluate(() => window.ARRT_UJI.backend.jawabanBuka.push(['palsu:/foto/a.png']));
  await page.getByRole('button', { name: 'Masukkan gambar' }).click();
  await expect(page.locator('[data-uji=potong-tokoh]')).toBeEnabled();
  await aiPalsu(page);
  // Unduhan palsu: progres setengah, lalu jaringan putus.
  await page.evaluate(() => {
    const b = window.ARRT_UJI.backend;
    b.unduh = async (_n, onProgres) => {
      onProgres?.(88_000_000);
      await new Promise((r) => setTimeout(r, 600));
      throw new Error('Unduhan terputus: connection reset. Periksa internet lalu coba lagi.');
    };
  });
  await page.locator('[data-uji=potong-tokoh]').click();
  await page.getByRole('button', { name: 'Anime / kartun' }).click();
  await expect(page.locator('[data-uji=sibuk]')).toContainText('Mengunduh model AI');
  await expect(page.locator('[data-uji=sibuk] progress')).toBeVisible();
  await expect(page.locator('[data-uji=pesan-thumbnail]')).toContainText('Periksa internet');
  await expect(page.locator('[data-uji=sibuk]')).toHaveCount(0);
  expect(await page.evaluate(() => window.ARRT_UJI.backend.adaModel('isnet-anime'))).toBeNull();
  expect((await keadaan(page))[0]?.topeng ?? null).toBeNull();
});
