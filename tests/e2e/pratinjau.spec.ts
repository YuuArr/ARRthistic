import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
});

test('pratinjau_tampil_frame lalu diputar dengan suara', async ({ page }) => {
  const hasil = await page.evaluate(async () => {
    const A = window.ARR;
    const c = document.createElement('canvas');
    document.body.append(c);
    const g = new A.Penggambar(c, 180, 320);
    const pustaka = new A.Pustaka();
    const sumber = new A.SumberPratinjau((p) => p, pustaka);
    const info = { durasi: 2, lebar: 320, tinggi: 180, fps: 30, rotasi: 0 as const, codecVideo: 'vp9', codecAudio: 'opus', adaAudio: true };
    const proyek = {
      ...A.buatProyek('uji', '9:16', 30),
      bahan: [
        { ...A.bahan('v', 'video'), path: '/tests/fixtures/media/uji.webm', info: { ...info, adaAudio: false } },
        { ...A.bahan('n', 'audio'), path: '/tests/fixtures/media/nada.webm', info },
      ],
      klip: [A.klip('k', 'v', 'video1', { durasi: 60 }), A.klip('s', 'n', 'narasi', { durasi: 60, bisu: false })],
    };
    const pemutar = new A.Pemutar(() => proyek, async (f, jalan) => {
      if (jalan) sumber.sinkron(proyek, f);
      else await sumber.siapkan(proyek, f);
      A.gambarFrame(g, proyek, f, sumber, pustaka, 0.5);
    });
    await pemutar.ke(15);
    const px = g.bacaPiksel(0, 0, 180, 320);
    let terang = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 60) terang++;
    pemutar.main();
    await new Promise((r) => setTimeout(r, 600));
    const sesudah = { frame: pemutar.frame, suara: sumber.suaraAktif };
    pemutar.jeda();
    sumber.hentikan();
    return { terang, total: 180 * 320, ...sesudah, suaraSetelahJeda: sumber.suaraAktif };
  });
  expect(hasil.terang).toBeGreaterThan(hasil.total / 2);
  expect(hasil.frame).toBeGreaterThan(20);
  expect(hasil.suara).toBe(1);
  expect(hasil.suaraSetelahJeda).toBe(0);
});
