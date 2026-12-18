// Golden test per shader efek bawaan: render shader langsung dengan progres & nilai persis.
import { expect, test, type Page } from '@playwright/test';

const L = 108;
const T = 192;

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
});

type Opsi = { id: string; progres: number; nilai?: Record<string, unknown>; masukan?: 'gradasi' | 'bingkai' | 'abu' | 'kiri' | 'kanan'; waktu?: number; seed?: number };

/** Render shader efek; kembalikan piksel keluaran dan piksel masukan (RGBA, kiri atas). */
async function jalankan(page: Page, o: Opsi) {
  return page.evaluate(({ o, L, T }) => {
    const buat = (jenis: string) => {
      const k = Object.assign(document.createElement('canvas'), { width: L, height: T });
      const c = k.getContext('2d')!;
      if (jenis === 'gradasi' || jenis === 'kiri' || jenis === 'kanan') {
        const img = c.createImageData(L, T);
        for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) {
          const i = (y * L + x) * 4;
          img.data[i] = Math.round((x / (L - 1)) * 255);
          img.data[i + 1] = Math.round((y / (T - 1)) * 255);
          img.data[i + 2] = jenis === 'kiri' ? 40 : jenis === 'kanan' ? 220 : 128;
          img.data[i + 3] = 255;
        }
        c.putImageData(img, 0, 0);
      } else if (jenis === 'bingkai') {
        c.fillStyle = 'rgb(255,0,0)';
        c.fillRect(0, 0, L, T);
        c.fillStyle = 'rgb(0,0,255)';
        c.fillRect(2, 2, L - 4, T - 4);
      } else {
        c.fillStyle = 'rgb(128,128,128)';
        c.fillRect(0, 0, L, T);
      }
      return k;
    };
    const a = buat(o.masukan === 'kanan' ? 'kiri' : (o.masukan ?? 'gradasi'));
    const b = buat(o.masukan === 'kiri' || o.masukan === 'kanan' ? 'kanan' : (o.masukan ?? 'gradasi'));
    const keluar = window.ARR.renderShader({ id: o.id, progres: o.progres, nilai: o.nilai as never, a, b, lebar: L, tinggi: T, waktu: o.waktu, seed: o.seed });
    const baca = (k: HTMLCanvasElement) => Array.from(k.getContext('2d')!.getImageData(0, 0, L, T).data);
    return { keluar, a: baca(a), b: baca(b) };
  }, { o, L, T });
}

const px = (d: number[], x: number, y: number) => d.slice((y * L + x) * 4, (y * L + x) * 4 + 3);
const selisihMaks = (a: number[], b: number[]) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) if (i % 4 !== 3) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};
const rataLuma = (d: number[]) => {
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return s / (d.length / 4);
};

test('golden_zoom_tengah_tetap', async ({ page }) => {
  for (const id of ['zoom-ke-titik', 'zoom-pelan', 'punch-in', 'zoom-pantul']) {
    const r = await jalankan(page, { id, progres: 1, nilai: { titik: [0.5, 0.5] } });
    const pusat = px(r.keluar, L / 2, T / 2);
    const asal = px(r.a, L / 2, T / 2);
    pusat.forEach((v, i) => expect(Math.abs(v - asal[i]), `${id} kanal ${i}`).toBeLessThanOrEqual(4));
    // Bukan identitas: tepi berubah karena zoom.
    expect(selisihMaks(r.keluar, r.a), id).toBeGreaterThan(2);
  }
});

test('golden_guncangan_akhir_tengah', async ({ page }) => {
  for (const id of ['guncangan', 'guncangan-kuat']) {
    const tengah = await jalankan(page, { id, progres: 0.3, waktu: 0.4 });
    expect(selisihMaks(tengah.keluar, tengah.a), `${id} bergerak`).toBeGreaterThan(2);
    const akhir = await jalankan(page, { id, progres: 1, waktu: 3 });
    expect(selisihMaks(akhir.keluar, akhir.a), `${id} akhir = asli`).toBeLessThanOrEqual(1);
  }
});

test('golden_tepi_tanpa_hitam', async ({ page }) => {
  const kasus: Opsi[] = [
    { id: 'zoom-ke-titik', progres: 1, nilai: { titik: [0, 0] } },
    { id: 'zoom-ke-titik', progres: 1, nilai: { titik: [1, 1] } },
    { id: 'ken-burns-kiri', progres: 1, nilai: { geserX: -50 } },
    { id: 'ken-burns-atas', progres: 1, nilai: { geserY: 50 } },
    { id: 'putar-pelan', progres: 1, nilai: { putar: 30 } },
    { id: 'guncangan-kuat', progres: 0, waktu: 0.2 },
    { id: 'genggam', progres: 0.5, waktu: 2.3 },
    { id: 'goyang', progres: 0.5, waktu: 0.5, nilai: { sudut: 15 } },
  ];
  for (const k of kasus) {
    const r = await jalankan(page, { ...k, masukan: 'bingkai' });
    // Bingkai merah asli 2 px; zoom ≤ 140 % → pita merah paling tebal ~3 px. Sampel di luar gambar
    // (tepi direntangkan) akan membuat pita jauh lebih tebal.
    const merah = (x: number, y: number) => { const p = px(r.keluar, x, y); return p[0] > 128 && p[2] < 128; };
    const pita = (langkah: (i: number) => [number, number]) => { let n = 0; while (n < 40 && merah(...langkah(n))) n++; return n; };
    const tebal = Math.max(
      pita((i) => [i, T / 2]), pita((i) => [L - 1 - i, T / 2]), pita((i) => [L / 2, i]), pita((i) => [L / 2, T - 1 - i]),
    );
    expect(tebal, `${k.id} ${JSON.stringify(k.nilai ?? {})}`).toBeLessThanOrEqual(3);
  }
});

test('golden_kabur_menjaga_rata_rata_dan_menghaluskan', async ({ page }) => {
  for (const id of ['kabur-mendatar', 'kabur-tegak', 'blur-gerak']) {
    const r = await jalankan(page, { id, progres: 0.5 });
    expect(Math.abs(rataLuma(r.keluar) - rataLuma(r.a)), id).toBeLessThan(3);
  }
  const nol = await jalankan(page, { id: 'kabur-mendatar', progres: 0, nilai: { radius: 0 } });
  expect(selisihMaks(nol.keluar, nol.a)).toBeLessThanOrEqual(1);
});

test('golden_vignette_tengah_terang_tepi_gelap', async ({ page }) => {
  const r = await jalankan(page, { id: 'vignette-kuat', progres: 0, masukan: 'abu' });
  expect(px(r.keluar, L / 2, T / 2)[0]).toBeGreaterThanOrEqual(126);
  expect(px(r.keluar, 0, 0)[0]).toBeLessThan(80);
});

test('golden_intensitas_nol_identitas', async ({ page }) => {
  test.setTimeout(240_000); // ±33 efek × 2 render di swiftshader
  const ids = await page.evaluate(() => window.ARR.bawaan.efek.filter((e) => e.kelompok === 'warna' && e.parameter.some((p) => p.id === 'intensitas')).map((e) => e.id));
  expect(ids.length).toBeGreaterThanOrEqual(25);
  for (const id of ids) {
    const r = await jalankan(page, { id, progres: 0, nilai: { intensitas: 0 } });
    expect(selisihMaks(r.keluar, r.a), id).toBeLessThanOrEqual(2);
    const penuh = await jalankan(page, { id, progres: 0, nilai: { intensitas: 100 } });
    expect(selisihMaks(penuh.keluar, penuh.a), `${id} mengubah warna`).toBeGreaterThan(8);
  }
});

test('golden_hitam_putih_rgb_sama', async ({ page }) => {
  const r = await jalankan(page, { id: 'hitam-putih', progres: 0 });
  for (let i = 0; i < r.keluar.length; i += 4) {
    expect(Math.abs(r.keluar[i] - r.keluar[i + 1])).toBeLessThanOrEqual(1);
    expect(Math.abs(r.keluar[i + 1] - r.keluar[i + 2])).toBeLessThanOrEqual(1);
  }
});

test('golden_koreksi_netral_identitas', async ({ page }) => {
  const r = await jalankan(page, { id: 'koreksi-warna', progres: 0 });
  expect(selisihMaks(r.keluar, r.a)).toBeLessThanOrEqual(2);
});

const lumaPx = (d: number[], x: number, y: number) => {
  const [r, g, b] = px(d, x, y);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Titik pada masukan gradasi: gelap (luma ±23), tengah (±128), terang (±230).
const GELAP: [number, number] = [10, 10];
const TENGAH: [number, number] = [54, 96];
const TERANG: [number, number] = [100, 180];
const geser = (r: { keluar: number[]; a: number[] }, [x, y]: [number, number]) => lumaPx(r.keluar, x, y) - lumaPx(r.a, x, y);

test('golden_koreksi_bayangan_dan_sorotan', async ({ page }) => {
  const bayangan = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai: { bayangan: 100 } });
  expect(geser(bayangan, GELAP), 'bayangan + mengangkat gelap').toBeGreaterThanOrEqual(8);
  expect(Math.abs(geser(bayangan, TERANG)), 'bayangan tidak menyentuh terang').toBeLessThanOrEqual(3);
  const sorotan = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai: { sorotan: -100 } });
  expect(geser(sorotan, TERANG), 'sorotan − menurunkan terang').toBeLessThanOrEqual(-8);
  expect(Math.abs(geser(sorotan, GELAP)), 'sorotan tidak menyentuh gelap').toBeLessThanOrEqual(3);
});

test('golden_koreksi_putih_dan_hitam', async ({ page }) => {
  const putih = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai: { putih: -100 } });
  expect(geser(putih, TERANG), 'putih − menurunkan terang').toBeLessThanOrEqual(-10);
  expect(Math.abs(geser(putih, GELAP))).toBeLessThanOrEqual(2);
  const hitam = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai: { hitam: 100 } });
  expect(geser(hitam, GELAP), 'hitam + mengangkat gelap').toBeGreaterThanOrEqual(10);
  expect(Math.abs(geser(hitam, TERANG))).toBeLessThanOrEqual(2);
  // Monoton: urutan gelap < tengah < terang tetap pada nilai ekstrem.
  for (const nilai of [{ bayangan: -100 }, { sorotan: 100 }, { putih: 100 }, { hitam: -100 }, { bayangan: 100, sorotan: -100 }]) {
    const r = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai });
    const [g, m, k] = [GELAP, TENGAH, TERANG].map(([x, y]) => lumaPx(r.keluar, x, y));
    expect(g, JSON.stringify(nilai)).toBeLessThan(m);
    expect(m, JSON.stringify(nilai)).toBeLessThan(k);
  }
});

test('golden_koreksi_vibrance_lindungi_warna_jenuh', async ({ page }) => {
  const kroma = (d: number[], x: number, y: number) => Math.max(...px(d, x, y)) - Math.min(...px(d, x, y));
  const r = await jalankan(page, { id: 'koreksi-warna', progres: 0, nilai: { vibrance: 100 } });
  // Piksel (70,60) ≈ (165,80,128): agak jenuh, jadi naik.
  expect(kroma(r.keluar, 70, 60)).toBeGreaterThan(kroma(r.a, 70, 60) * 1.15);
  // Merah penuh pada bingkai tidak berubah.
  const b = await jalankan(page, { id: 'koreksi-warna', progres: 0, masukan: 'bingkai', nilai: { vibrance: 100 } });
  expect(selisihMaks(px(b.keluar, 0, 0), px(b.a, 0, 0))).toBeLessThanOrEqual(2);
});

test('golden_grain_rata_rata_terjaga', async ({ page }) => {
  for (const id of ['grain', 'grain-warna', 'grain-kasar', 'noise-tv']) {
    const r = await jalankan(page, { id, progres: 0.5, masukan: 'abu', waktu: 1.3 });
    expect(Math.abs(rataLuma(r.keluar) - rataLuma(r.a)), `${id} rata-rata`).toBeLessThanOrEqual(2);
    expect(selisihMaks(r.keluar, r.a), `${id} berbutir`).toBeGreaterThan(4);
  }
});

test('golden_deterministik', async ({ page }) => {
  for (const id of ['grain', 'glitch', 'debu-goresan', 'vhs']) {
    const o = { id, progres: 0.4, waktu: 0.75, seed: 7 };
    const a = await jalankan(page, o);
    const b = await jalankan(page, o);
    expect(selisihMaks(a.keluar, b.keluar), `${id} sama persis`).toBe(0);
  }
  const satu = await jalankan(page, { id: 'grain', progres: 0.4, waktu: 0.75, seed: 7 });
  const lain = await jalankan(page, { id: 'grain', progres: 0.4, waktu: 0.80, seed: 7 });
  expect(selisihMaks(satu.keluar, lain.keluar), 'grain berubah tiap frame').toBeGreaterThan(4);
});

test('golden_transisi_ujung', async ({ page }) => {
  test.setTimeout(240_000);
  const ids = await page.evaluate(() => window.ARR.bawaan.efek.filter((e) => e.jenis === 'transisi').map((e) => e.id));
  expect(ids.length).toBeGreaterThanOrEqual(25);
  for (const id of ids) {
    const awal = await jalankan(page, { id, progres: 0, masukan: 'kiri', waktu: 0.5 });
    expect(selisihMaks(awal.keluar, awal.a), `${id} progres 0 = klip kiri`).toBeLessThanOrEqual(2);
    const akhir = await jalankan(page, { id, progres: 1, masukan: 'kiri', waktu: 0.5 });
    expect(selisihMaks(akhir.keluar, akhir.b), `${id} progres 1 = klip kanan`).toBeLessThanOrEqual(2);
    const tengah = await jalankan(page, { id, progres: 0.5, masukan: 'kiri', waktu: 0.5 });
    expect(selisihMaks(tengah.keluar, tengah.a), `${id} tengah berubah`).toBeGreaterThan(8);
  }
});
