import { expect, test, type Page } from '@playwright/test';
import { proyekBaru } from './bantu';

const video1 = (page: Page, baris = 'video1') =>
  page.evaluate((baris) => {
    const p = window.ARRT_UJI.editor!.proyek;
    return p.klip
      .filter((k) => k.baris === baris)
      .sort((a, b) => a.mulai - b.mulai)
      .map((k) => ({ id: k.id, nama: p.bahan.find((b) => b.id === k.bahanId)!.path.split('/').pop(), mulai: k.mulai, durasi: k.durasi, masuk: k.masuk, volume: k.volume }));
  }, baris);

async function seret(page: Page, dari: { x: number; y: number }, ke: { x: number; y: number }, mod?: 'Alt') {
  await page.mouse.move(dari.x, dari.y);
  if (mod) await page.keyboard.down(mod);
  await page.mouse.down();
  await page.mouse.move((dari.x + ke.x) / 2, (dari.y + ke.y) / 2, { steps: 4 });
  await page.mouse.move(ke.x, ke.y, { steps: 6 });
  await page.mouse.up();
  if (mod) await page.keyboard.up(mod);
}
const tengah = async (page: Page, sel: string) => {
  const b = (await page.locator(sel).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

async function siapkan(page: Page) {
  await proyekBaru(page, '16:9');
  await page.addStyleTag({ content: '[data-uji=pesan] { display: none !important; }' });
  // Footage "panjang" 20 detik; selain itu probe palsu bawaan (video 1 detik).
  await page.evaluate(() => {
    const b = window.ARRT_UJI.backend;
    const lama = b.sidecar;
    b.sidecar = async (nama, args) => {
      const h = await lama(nama, args);
      return args[args.length - 1].includes('panjang') ? { ...h, stdout: h.stdout.replaceAll('"1.000000"', '"20.000000"') } : h;
    };
  });
  const paths = ['palsu:/beku/pengganti-shot-1-aa.png', 'palsu:/beku/pengganti-shot-2-aa.png', 'palsu:/v/panjang.mp4', 'palsu:/v/pendek.mp4', 'palsu:/m/musik.wav'];
  await page.evaluate((paths) => window.ARRT_UJI.backend.jawabanBuka.push(paths), paths);
  await page.getByRole('button', { name: /Masukkan file/ }).click();
  await expect.poll(() => page.evaluate(() => window.ARRT_UJI.editor!.proyek.bahan.length)).toBe(5);
}

test('bahan_dikelompokkan_dan_bisa_dihapus_dengan_konfirmasi', async ({ page }) => {
  await siapkan(page);
  const kel = page.locator('[data-uji=kelompok-bahan]');
  await expect(kel).toHaveCount(3 + 0); // video, suara, pengganti (tanpa gambar biasa)
  await expect(kel.nth(0).locator('.judul')).toContainText('Video (2)');
  await expect(kel.nth(1).locator('.judul')).toContainText('Suara (1)');
  await expect(kel.nth(2).locator('.judul')).toContainText('Gambar pengganti shot (2)');
  await expect(kel.nth(2).locator('[data-uji=bahan]')).toHaveCount(0); // terlipat
  await kel.nth(2).locator('.judul').click();
  await expect(kel.nth(2).locator('[data-uji=bahan]')).toHaveCount(2);
  await kel.nth(0).locator('.judul').click();
  await expect(kel.nth(0).locator('[data-uji=bahan]')).toHaveCount(0);
  await kel.nth(0).locator('.judul').click();

  // Bahan tak terpakai: langsung terhapus. Terpakai: ditanya dulu, klipnya ikut, Ctrl+Z mengembalikan.
  await page.getByRole('button', { name: 'Hapus bahan musik.wav' }).click();
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(4);
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const b = e.proyek.bahan.find((x) => x.path.endsWith('pendek.mp4'))!;
    e.tambahKeTimeline(b.id, 0, { shift: false, alt: false }, 'video1');
    e.tambahKeTimeline(b.id, 60, { shift: false, alt: false }, 'video2');
  });
  await page.getByRole('button', { name: 'Hapus bahan pendek.mp4' }).click();
  const tanya = page.getByRole('alertdialog', { name: 'Hapus bahan' });
  await expect(tanya).toContainText('Dipakai di 2 klip');
  await tanya.getByRole('button', { name: 'Hapus' }).click();
  await expect(page.locator('[data-uji=klip]')).toHaveCount(0);
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(3);
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-uji=klip]')).toHaveCount(2);
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(4);
});

test('footage_dijatuhkan_ke_gambar_pengganti_langsung_mengisi_shot', async ({ page }) => {
  await siapkan(page);
  // Dua shot gambar pengganti di Video 1: [0,90) dan [90,180).
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    for (const [n, f] of [['shot-1', 0], ['shot-2', 90]] as const) {
      const b = e.proyek.bahan.find((x) => x.path.includes(n))!;
      e.tambahKeTimeline(b.id, f, { shift: false, alt: false }, 'video1');
    }
  });
  expect((await video1(page)).map((k) => [k.mulai, k.durasi])).toEqual([[0, 90], [90, 90]]);

  // 1) Dari panel Bahan: footage 20 detik ke shot 1 → dipotong 90 frame, shot 2 tetap.
  const k1 = page.locator('[data-uji=klip][data-baris=video1]').first();
  await seret(page, await tengah(page, '[data-uji=bahan]:has-text("panjang.mp4")'), await tengah(page, `[data-uji=klip][data-id="${await k1.getAttribute('data-id')}"]`));
  let v = await video1(page);
  expect(v.map((k) => [k.nama, k.mulai, k.durasi])).toEqual([['panjang.mp4', 0, 90], ['pengganti-shot-2-aa.png', 90, 90]]);

  // 2) Alt + seret: isi footage bergeser, posisi tetap; satu seret = satu Ctrl+Z.
  const isi = `[data-uji=klip][data-id="${v[0].id}"]`;
  const a = await tengah(page, isi);
  await seret(page, a, { x: a.x - 60, y: a.y }, 'Alt');
  v = await video1(page);
  expect(v[0].mulai).toBe(0);
  expect(v[0].durasi).toBe(90);
  expect(v[0].masuk).toBeGreaterThan(0.5);
  await page.keyboard.press('Control+z');
  expect((await video1(page))[0].masuk).toBe(0);

  // 3) Dari Video 2: footage pendek (1 detik) yang sudah di sana pindah ke shot 2; sisa shot tetap pengganti.
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const b = e.proyek.bahan.find((x) => x.path.endsWith('pendek.mp4'))!;
    e.tambahKeTimeline(b.id, 300, { shift: false, alt: false }, 'video2');
  });
  const v2 = (await video1(page, 'video2'))[0];
  const sasaran = (await video1(page))[1];
  await seret(page, await tengah(page, `[data-uji=klip][data-id="${v2.id}"]`), await tengah(page, `[data-uji=klip][data-id="${sasaran.id}"]`));
  expect(await video1(page, 'video2')).toEqual([]);
  v = await video1(page);
  expect(v.map((k) => [k.nama, k.mulai, k.durasi])).toEqual([['panjang.mp4', 0, 90], ['pendek.mp4', 90, 30], ['pengganti-shot-2-aa.png', 120, 60]]);

  // 4) Salin efek dari klip 1, tempel ke klip 2.
  await page.evaluate(() => {
    const e = window.ARRT_UJI.editor!;
    const k = e.proyek.klip.find((x) => x.baris === 'video1' && x.mulai === 0)!;
    e.pilihan = { jenis: 'klip', ids: [k.id] };
    e.aturKlipTerpilih({ volume: 0.4 });
    e.terapkanEfek(e.pustaka.dapat('dingin')!);
    e.pilihan = { jenis: 'klip', ids: [k.id] };
  });
  await page.getByRole('button', { name: '📋 Salin efek' }).click();
  await page.locator(`[data-uji=klip][data-id="${v[1].id}"]`).click();
  await page.keyboard.press('Control+Shift+V');
  const hasil = await page.evaluate((id) => {
    const p = window.ARRT_UJI.editor!.proyek;
    return { volume: p.klip.find((k) => k.id === id)!.volume, efek: p.efek.map((e) => [e.efekId, e.mulai, e.durasi]) };
  }, v[1].id);
  expect(hasil.volume).toBe(0.4);
  expect(hasil.efek).toEqual([['dingin', 0, 90], ['dingin', 90, 30]]);
});
