// Bantuan e2e: buka aplikasi di browser (backend palsu), buat proyek baru, siapkan jawaban ffprobe.
import { expect, type Page } from '@playwright/test';

export async function proyekBaru(page: Page, rasio: '9:16' | '16:9' = '9:16') {
  await page.goto('/');
  await page.getByRole('button', { name: 'Proyek baru' }).click();
  if (rasio === '16:9') await page.getByRole('button', { name: /16:9/ }).click();
  await page.getByRole('button', { name: 'Buat proyek' }).click();
  await expect(page.locator('[data-uji=timeline]')).toBeVisible();
  // ffprobe palsu: jawaban dari fixture sesuai ekstensi.
  await page.evaluate(async () => {
    const ambil = async (n: string) => (await fetch(`/tests/fixtures/probe/${n}`)).text();
    const hp = await ambil('hp.json');
    const foto = await ambil('foto.json');
    const wav = await ambil('wav.json');
    const b = window.ARRT_UJI.backend;
    b.sidecar = async (_nama, args) => {
      const path = args[args.length - 1];
      const stdout = /\.(png|jpe?g)$/i.test(path) ? foto : /\.(wav|mp3)$/i.test(path) ? wav : hp;
      return { kode: 0, stdout, stderr: '' };
    };
  });
}

export async function impor(page: Page, paths: string[]) {
  await page.evaluate((paths) => window.ARRT_UJI.backend.jawabanBuka.push(paths), paths);
  await page.getByRole('button', { name: /Masukkan file/ }).click();
  await expect(page.locator('[data-uji=bahan]')).toHaveCount(paths.length);
}

/** Seret elemen ke titik (x pecahan lebar) di baris timeline. */
export async function seretKeBaris(page: Page, dari: string, baris: string, x: number, mod?: 'Shift' | 'Alt') {
  const a = await page.locator(dari).first().boundingBox();
  const r = await page.locator(`[data-uji=baris-${baris}]`).boundingBox();
  if (!a || !r) throw new Error('elemen tidak terlihat');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  if (mod) await page.keyboard.down(mod);
  await page.mouse.move(r.x + r.width * x, r.y + r.height / 2, { steps: 8 });
  await page.mouse.up();
  if (mod) await page.keyboard.up(mod);
}
