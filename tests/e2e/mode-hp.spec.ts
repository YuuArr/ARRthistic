import { expect, test, type Page } from '@playwright/test';

const HP = '/storage/emulated/0';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.ARRT_PLATFORM = 'android';
    localStorage.clear();
  });
});

async function proyekHp(page: Page) {
  await page.goto('/');
  await page.evaluate((hp) => {
    const b = window.ARRT_UJI.backend;
    b.berkas.set(`${hp}/DCIM/Camera/VID_1.mp4`, 'video');
    b.berkas.set(`${hp}/DCIM/Camera/IMG_2.jpg`, 'foto');
    b.berkas.set(`${hp}/DCIM/Camera/catatan.txt`, 'bukan media');
  }, HP);
  await page.getByRole('button', { name: 'Proyek baru' }).click();
  await page.getByRole('button', { name: /16:9/ }).click();
  await page.getByRole('button', { name: 'Buat proyek' }).click();
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();
  // Peramban uji tidak bisa memutar berkas palsu: info media dibuat langsung.
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor as unknown as { antrean: { probeTanpaFfmpeg: (p: string) => Promise<unknown> } };
    e.antrean.probeTanpaFfmpeg = async (p: string) => ({
      jenis: p.endsWith('.jpg') ? 'foto' : 'video',
      info: { durasi: p.endsWith('.jpg') ? 0 : 8, lebar: 1920, tinggi: 1080, fps: 30, rotasi: 0, codecVideo: 'h264', codecAudio: 'aac', adaAudio: true },
    });
  });
}

test('impor_hp_simpan_dulu_lalu_salin_ke_dari_hp', async ({ page }) => {
  await proyekHp(page);
  await expect(page.locator('[data-uji=tata-sentuh]')).toBeVisible();
  await page.locator('[data-uji=alat-media]').click();
  await page.getByRole('button', { name: /Masukkan file/ }).click();
  const dlg = page.locator('[data-uji=pemilih-hp]');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Kamera' }).click();
  await expect(dlg.locator('[data-uji=isi-folder]')).toHaveCount(2); // .txt disembunyikan
  await dlg.getByRole('button', { name: /VID_1\.mp4/ }).click();
  await dlg.getByRole('button', { name: /IMG_2\.jpg/ }).click();
  await dlg.locator('[data-uji=pakai-pilihan]').click();
  // Proyek belum disimpan: penjelajah lalu meminta tempat simpan.
  await expect(dlg.locator('[data-uji=nama-simpan]')).toBeVisible();
  await dlg.getByRole('button', { name: 'Memori HP' }).click();
  await dlg.locator('[data-uji=nama-simpan]').fill('Proyek A');
  await dlg.locator('[data-uji=simpan-di-sini]').click();
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(2);
  const paths = await page.evaluate(() => window.ARRT_UJI.editor!.proyek.bahan.map((b) => b.path));
  expect(paths).toEqual([`${HP}/Proyek A/dari-hp/VID_1.mp4`, `${HP}/Proyek A/dari-hp/IMG_2.jpg`]);
  expect(await page.evaluate((p) => window.ARRT_UJI.backend.berkas.get(p), paths[0])).toBe('video');
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.pathProyek)).toBe(`${HP}/Proyek A/Proyek A.arrt`);
  // Folder terakhir diingat.
  expect(await page.evaluate(() => localStorage.getItem('arrt-folder-hp'))).toBe(HP);
});

test('impor_hp_nama_kembar_tidak_menimpa', async ({ page }) => {
  await proyekHp(page);
  await page.evaluate((hp) => {
    const b = window.ARRT_UJI.backend;
    b.berkas.set(`${hp}/Proyek A/dari-hp/VID_1.mp4`, 'lama');
  }, HP);
  await page.evaluate((hp) => (window.ARRT_UJI.editor!.pathProyek = `${hp}/Proyek A/Proyek A.arrt`), HP);
  await page.evaluate((hp) => window.ARRT_UJI.editor!.impor([`${hp}/DCIM/Camera/VID_1.mp4`]), HP);
  expect(await page.evaluate(() => window.ARRT_UJI.editor!.proyek.bahan.map((b) => b.path))).toEqual([`${HP}/Proyek A/dari-hp/VID_1-2.mp4`]);
  expect(await page.evaluate((hp) => window.ARRT_UJI.backend.berkas.get(`${hp}/Proyek A/dari-hp/VID_1.mp4`), HP)).toBe('lama');
});

test('fitur_laptop_disembunyikan_di_hp', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Cek HP' })).toBeVisible();
  await expect(page.locator('[data-uji=tombol-thumbnail]')).toBeDisabled();
  await expect(page.locator('[data-uji=tombol-thumbnail]')).toContainText('Kerjakan di laptop');

  await proyekHp(page);
  // Ekspor hanya di laptop: di HP tombolnya tidak ditampilkan.
  await expect(page.getByRole('button', { name: /Ekspor/ })).toHaveCount(0);
  await expect(page.locator('[data-uji=tombol-siap-hp]')).toHaveCount(0);
  await page.keyboard.press('Control+e');
  await expect(page.getByRole('dialog', { name: 'Ekspor video' })).toHaveCount(0);

  await page.evaluate((hp) => (window.ARRT_UJI.editor!.pathProyek = `${hp}/P/P.arrt`), HP);
  await page.evaluate((hp) => window.ARRT_UJI.editor!.impor([`${hp}/DCIM/Camera/VID_1.mp4`]), HP);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    e.tambahKeTimeline(e.proyek.bahan[0].id, 0, { shift: false, alt: false }, 'video1');
    e.pilihan = { jenis: 'klip', ids: [e.proyek.klip[0].id] };
  });
  await page.locator('[data-uji=alat-pengaturan]').click();
  await expect(page.getByRole('button', { name: /Bekukan frame/ })).toBeDisabled();
  // Tidak ada FFmpeg yang dijalankan di HP.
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
