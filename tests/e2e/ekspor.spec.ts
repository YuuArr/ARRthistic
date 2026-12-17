import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { proyekBaru } from './bantu';

test('ekspor sungguhan: dekode WebM, render, encode, tulis MP4 bertahap', async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
  const hasil = await page.evaluate(async () => {
    const A = window.ARR;
    // Chromium uji tidak punya H.264; WebView2 memakai 'avc'.
    const codec = (await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 360, height: 640 })).supported ? 'avc' : 'vp9';
    const b = new A.BackendPalsu();
    const path = '/tests/fixtures/media/uji.webm';
    b.berkas.set(path, new Uint8Array(1));
    let videoSementara: Uint8Array | null = null;
    b.ffmpeg = async (id, args) => {
      if (id === 'ekspor-mux') videoSementara = b.berkas.get(args[2]) as Uint8Array;
      b.berkas.set(args[args.length - 1], new Uint8Array(1));
    };
    const info = { durasi: 2, lebar: 320, tinggi: 180, fps: 30, rotasi: 0 as const, codecVideo: 'vp9', codecAudio: null, adaAudio: false };
    const proyek = {
      ...A.buatProyek('uji', '9:16', 30), lebar: 360, tinggi: 640,
      bahan: [{ ...A.bahan('v', 'video'), path, info }],
      klip: [A.klip('k', 'v', 'video1', { durasi: 30, masuk: 0.5, paskan: 'muat-blur' })],
    };
    const progres: number[] = [];
    const h = await A.eksporProyek(proyek, new A.Pustaka(), { path: '/keluar/hasil.mp4' },
      A.buatAlatEkspor(b, (p) => p, codec), (p) => progres.push(p), new AbortController().signal);
    const v = videoSementara as Uint8Array | null;
    const teks = v ? new TextDecoder('latin1').decode(v) : '';
    return { h, bita: v ? Array.from(v) : [], ukuran: v?.length ?? 0, ftyp: teks.includes('ftyp'), moof: (teks.match(/moof/g) ?? []).length, akhir: progres.at(-1), codec };
  });
  expect(hasil.h).toEqual({ ok: true, path: '/keluar/hasil.mp4' });
  expect(hasil.ftyp).toBe(true);
  expect(hasil.moof).toBeGreaterThanOrEqual(1);
  expect(hasil.ukuran).toBeGreaterThan(2000);
  expect(hasil.akhir).toBe(100);
  // Bila ffprobe ada: berkas harus berisi 30 frame 360×640.
  let ffprobe = true;
  try {
    execFileSync('ffprobe', ['-version']);
  } catch {
    ffprobe = false;
  }
  if (ffprobe) {
    const berkas = join(mkdtempSync(join(tmpdir(), 'ekspor-')), 'video.mp4');
    writeFileSync(berkas, Buffer.from(hasil.bita));
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-print_format', 'json', '-show_streams', berkas]).toString());
    expect(info.streams[0]).toMatchObject({ width: 360, height: 640, nb_read_frames: '30' });
  }
});

test('ekspor_warna_bt709_tepat_dan_berlabel', async ({ page }) => {
  let ffmpegAda = true;
  try {
    execFileSync('ffmpeg', ['-version']);
  } catch {
    ffmpegAda = false;
  }
  test.skip(!ffmpegAda, 'butuh ffmpeg');
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
  const bita = await page.evaluate(async () => {
    const A = window.ARR;
    const codec = (await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 360, height: 640 })).supported ? 'avc' : 'vp9';
    const b = new A.BackendPalsu();
    // Foto warna padat (200, 50, 30).
    const k = A.kanvas(360, 640, [{ x: 0, y: 0, l: 360, t: 640, w: [200, 50, 30, 255] as never }]);
    const path = k.toDataURL('image/png');
    b.berkas.set(path, new Uint8Array(1));
    let video: Uint8Array | null = null;
    b.ffmpeg = async (id, args) => {
      if (id === 'ekspor-mux') video = b.berkas.get(args[2]) as Uint8Array;
      b.berkas.set(args[args.length - 1], new Uint8Array(1));
    };
    const proyek = {
      ...A.buatProyek('uji', '9:16', 30), lebar: 360, tinggi: 640,
      bahan: [{ ...A.bahan('f', 'foto'), path }],
      klip: [A.klip('k', 'f', 'video1', { durasi: 10 })],
    };
    const h = await A.eksporProyek(proyek, new A.Pustaka(), { path: '/keluar/w.mp4' }, A.buatAlatEkspor(b, (p) => p, codec), () => {}, new AbortController().signal);
    if (!h.ok) throw new Error(h.pesan);
    return Array.from(video as unknown as Uint8Array);
  });
  const berkas = join(mkdtempSync(join(tmpdir(), 'warna-')), 'w.mp4');
  writeFileSync(berkas, Buffer.from(bita));
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=color_primaries,color_transfer,color_space', '-of', 'json', berkas]).toString()).streams[0];
  expect(info).toMatchObject({ color_primaries: 'bt709', color_transfer: 'bt709', color_space: 'bt709' });
  // Ambil Y, U, V di tengah frame pertama, tanpa konversi apa pun.
  const yuv = execFileSync('ffmpeg', ['-v', 'error', '-i', berkas, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-']);
  const L = 360, T = 640;
  const y = yuv[(T / 2) * L + L / 2];
  const u = yuv[L * T + (T / 4) * (L / 2) + L / 4];
  const v = yuv[L * T + (L / 2) * (T / 2) + (T / 4) * (L / 2) + L / 4];
  // BT.709 rentang TV untuk (200, 50, 30): Y 85,1 · Cb 104,1 · Cr 194,7.
  expect(Math.abs(y - 85.1)).toBeLessThanOrEqual(2);
  expect(Math.abs(u - 104.1)).toBeLessThanOrEqual(2);
  expect(Math.abs(v - 194.7)).toBeLessThanOrEqual(2);
});

test('simpan_frame_png_berisi_gambar', async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
  const px = await page.evaluate(async () => {
    const A = window.ARR;
    const b = new A.BackendPalsu();
    const k = A.kanvas(360, 640, [{ x: 0, y: 0, l: 360, t: 640, w: [200, 50, 30, 255] as never }]);
    const path = k.toDataURL('image/png');
    const proyek = {
      ...A.buatProyek('uji', '9:16', 30), lebar: 360, tinggi: 640,
      bahan: [{ ...A.bahan('f', 'foto'), path }],
      klip: [A.klip('k', 'f', 'video1', { durasi: 10 })],
    };
    const png = await A.gambarFramePng(proyek, new A.Pustaka(), 0, A.buatAlatEkspor(b, (p) => p, 'vp9'));
    const bmp = await createImageBitmap(new Blob([png as BlobPart], { type: 'image/png' }));
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    return Array.from(ctx.getImageData(180, 320, 1, 1).data);
  });
  expect(px.slice(0, 3)).toEqual([200, 50, 30]);
});

test('ekspor_zoom_tetap_tajam_dari_sumber_besar', async ({ page }) => {
  let ffmpegAda = true;
  try {
    execFileSync('ffmpeg', ['-version']);
  } catch {
    ffmpegAda = false;
  }
  test.skip(!ffmpegAda, 'butuh ffmpeg');
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
  const bita = await page.evaluate(async () => {
    const A = window.ARR;
    const b = new A.BackendPalsu();
    // Foto 720×1280 (2× hasil) berpola papan catur 1 piksel: detail yang hanya terlihat bila dibaca dari sumber penuh.
    const k = document.createElement('canvas');
    k.width = 720;
    k.height = 1280;
    const ctx = k.getContext('2d')!;
    const img = ctx.createImageData(720, 1280);
    for (let y = 0; y < 1280; y++) for (let x = 0; x < 720; x++) {
      const v = (x + y) % 2 ? 230 : 25;
      img.data.set([v, v, v, 255], (y * 720 + x) * 4);
    }
    ctx.putImageData(img, 0, 0);
    const path = k.toDataURL('image/png');
    b.berkas.set(path, new Uint8Array(1));
    let video: Uint8Array | null = null;
    b.ffmpeg = async (id, args) => {
      if (id === 'ekspor-mux') video = b.berkas.get(args[2]) as Uint8Array;
      b.berkas.set(args[args.length - 1], new Uint8Array(1));
    };
    const pustaka = new A.Pustaka();
    for (const d of A.bawaan.efek) pustaka.tambah(d, 'bawaan');
    const proyek = {
      ...A.buatProyek('uji', '9:16', 30), lebar: 360, tinggi: 640,
      bahan: [{ ...A.bahan('f', 'foto'), path }],
      klip: [A.klip('k', 'f', 'video1', { durasi: 3 })],
      efek: [{ id: 'e', efekId: 'ken-burns-kiri', versiEfek: 1, mulai: 0, durasi: 3, aktif: true, seed: 1,
        nilai: { zoomAwal: 200, zoomAkhir: 200, geserX: 0, geserY: 0, putar: 0 } }],
    };
    const h = await A.eksporProyek(proyek, pustaka, { path: '/keluar/z.mp4', kualitas: 'tinggi' }, A.buatAlatEkspor(b, (p) => p, 'vp9'), () => {}, new AbortController().signal);
    if (!h.ok) throw new Error(h.pesan);
    return Array.from(video as unknown as Uint8Array);
  });
  const berkas = join(mkdtempSync(join(tmpdir(), 'zoom-')), 'z.mp4');
  writeFileSync(berkas, Buffer.from(bita));
  const y = execFileSync('ffmpeg', ['-v', 'error', '-i', berkas, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
  // Simpangan baku terang di tengah: tanpa supersampling pola hilang (0); dengan supersampling ≈ 25 (sisa kompresi).
  const nilai: number[] = [];
  for (let r = 270; r < 370; r++) for (let c = 130; c < 230; c++) nilai.push(y[r * 360 + c]);
  const rata = nilai.reduce((a, b) => a + b, 0) / nilai.length;
  const sb = Math.sqrt(nilai.reduce((a, b) => a + (b - rata) ** 2, 0) / nilai.length);
  expect(sb).toBeGreaterThan(15);
});

test('ekspor_pilih_ukuran_hasil', async ({ page }) => {
  await proyekBaru(page);
  await page.keyboard.press('Control+e');
  const dialog = page.getByRole('dialog', { name: 'Ekspor video' });
  await expect(dialog).toContainText('1080×1920');
  await expect(page.locator('[data-uji=ukuran-1080p]')).toBeChecked();
  await page.locator('[data-uji=ukuran-720p]').check();
  await expect(dialog).toContainText('720×1280');
  await expect(page.locator('[data-uji=kualitas-tinggi]')).toBeChecked();
  await page.locator('[data-uji=ukuran-1080p]').check();
  await expect(dialog).toContainText('20 Mbps');
  await page.locator('[data-uji=kualitas-standar]').check();
  await expect(dialog.locator('.info')).toContainText('12 Mbps');
  // 4K bergantung encoder; di peramban uji cukup dipastikan tidak macet di "memeriksa".
  await expect(dialog).not.toContainText('memeriksa laptop…');
});
