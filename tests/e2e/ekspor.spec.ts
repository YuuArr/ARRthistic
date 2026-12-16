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

test('ekspor_pilih_ukuran_hasil', async ({ page }) => {
  await proyekBaru(page);
  await page.keyboard.press('Control+e');
  const dialog = page.getByRole('dialog', { name: 'Ekspor video' });
  await expect(dialog).toContainText('1080×1920');
  await expect(page.locator('[data-uji=ukuran-1080p]')).toBeChecked();
  await page.locator('[data-uji=ukuran-720p]').check();
  await expect(dialog).toContainText('720×1280');
  // 4K bergantung encoder; di peramban uji cukup dipastikan tidak macet di "memeriksa".
  await expect(dialog).not.toContainText('memeriksa laptop…');
});
