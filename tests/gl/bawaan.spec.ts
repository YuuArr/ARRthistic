// Semua efek bawaan: kompilasi, render di progres 0 / 0,5 / 1 tanpa galat, hasil tidak hitam.
// Ditambah golden test per shader (lihat tests/gl/golden-efek.spec.ts).
import { expect, test } from '@playwright/test';

test('semua_efek_bawaan_render_tanpa_galat', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
  const hasil = await page.evaluate(async () => {
    const A = window.ARR;
    const keluar: { id: string; jenis: string; masalah: string[]; uji: string | null; rataLuma: number; bagianTerang: number; progres: number }[] = [];
    for (const d of A.bawaan.efek) {
      for (const progres of [0, 0.5, 1]) keluar.push({ id: d.id, jenis: d.jenis, progres, ...(await A.renderBawaan(d.id, progres)) });
    }
    return { keluar, galat: A.bawaan.galat };
  });
  expect(hasil.galat).toEqual([]);
  expect(hasil.keluar.length).toBe(hasil.keluar.filter((h) => h.progres === 0).length * 3);
  console.log(`efek diuji: ${hasil.keluar.length / 3}`);
  for (const h of hasil.keluar) {
    const nama = `${h.id} @${h.progres}`;
    expect(h.uji, nama).toBeNull();
    expect(h.masalah, nama).toEqual([]);
    // Gambar contoh terang; efek apa pun (kecuali gelap total sesaat, mis. kedip hitam) harus menyisakan gambar.
    if (!['fade-hitam', 'kartu-hitam'].includes(h.id)) expect(h.bagianTerang, nama).toBeGreaterThan(0.3);
  }
});
