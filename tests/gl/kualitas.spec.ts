import { expect, test } from '@playwright/test';

// Mutu gambar: komposit float16 (warna tidak terpotong ke 8-bit di antara efek) dan pengecilan yang
// merata-ratakan seluruh area sumber (bukan hanya 4 texel terdekat).
const KALI = (k: number) =>
  `#version 300 es\nprecision highp float;\nin vec2 v_uv; out vec4 warna;\nuniform sampler2D u_sumber;\nvoid main(){ vec4 c = texture(u_sumber, v_uv); warna = vec4(c.rgb * ${k.toFixed(3)}, c.a); }`;

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
});

test('komposit_float_menjaga_nilai_di_antara_efek', async ({ page }) => {
  const r = await page.evaluate(({ redup, terang }) => {
    const A = window.ARR;
    const hasil = A.render({
      lebar: 8, tinggi: 8,
      gambar: { m: { k: A.kanvas(8, 8, [{ x: 0, y: 0, l: 8, t: 8, w: [201, 201, 201, 255] as never }]) } },
      efek: [A.efek('redup', redup), A.efek('terang', terang)],
      proyek: {
        bahan: [A.bahan('m')],
        klip: [A.klip('k', 'm', 'video1')],
        efek: [
          { id: 'e1', efekId: 'redup', versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif: true, seed: 1 },
          { id: 'e2', efekId: 'terang', versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif: true, seed: 1 },
        ],
      },
    });
    return { px: hasil.piksel(4, 4), float: hasil.g.warnaFloat, masalah: hasil.masalah };
  }, { redup: KALI(0.1), terang: KALI(10) });
  expect(r.masalah).toEqual([]);
  expect(r.float).toBe(true);
  // 8-bit: 201 × 0,1 = 20,1 → 20, lalu × 10 = 200. Float: tetap 201.
  expect(r.px[0]).toBe(201);
});

test('pengecilan_4x_sama_dengan_rata_rata_area', async ({ page }) => {
  const r = await page.evaluate(() => {
    const A = window.ARR;
    const L = 32, T = 32, F = 4;
    // Pola acak tetap 1 piksel (detail halus seperti rambut/rumput).
    const k = Object.assign(document.createElement('canvas'), { width: L * F, height: T * F });
    const ctx = k.getContext('2d')!;
    const data = ctx.createImageData(L * F, T * F);
    let s = 7;
    for (let i = 0; i < data.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = s % 3 === 0 ? 255 : 0;
      data.data.set([v, v, v, 255], i);
    }
    ctx.putImageData(data, 0, 0);
    const hasil = A.render({
      lebar: L, tinggi: T, gambar: { m: { k } },
      proyek: { lebar: L, tinggi: T, bahan: [A.bahan('m')], klip: [A.klip('k', 'm', 'video1')] },
    });
    let maks = 0;
    for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) {
      let jumlah = 0;
      for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) jumlah += data.data[((y * F + j) * L * F + x * F + i) * 4];
      maks = Math.max(maks, Math.abs(hasil.piksel(x, y)[0] - jumlah / (F * F)));
    }
    return maks;
  });
  expect(r).toBeLessThanOrEqual(2);
});

// Garis putih tipis di-blur pada radius/panjang maksimum: hasilnya harus satu gundukan halus,
// bukan deretan salinan garis (tanda titik sampel terlalu jarang).
for (const [id, nilai] of [
  ['kabur-mendatar', { radius: 60 }],
  ['blur-gerak', { panjang: 120, sudut: 0 }],
] as const) {
  test(`blur_halus_tanpa_bayangan_${id}`, async ({ page }) => {
    const profil = await page.evaluate(({ id, nilai }) => {
      const A = window.ARR;
      const L = 1080, T = 1080;
      const a = A.kanvas(L, T, [{ x: 536, y: 0, l: 8, t: T, w: [255, 255, 255, 255] as never }]);
      const px = A.renderShader({ id, progres: 0.5, nilai: nilai as never, a, lebar: L, tinggi: T });
      return Array.from({ length: L }, (_, x) => px[(540 * L + x) * 4]);
    }, { id, nilai });
    // Berapa kali arah naik/turun berganti. Gundukan halus: 1 (naik lalu turun) atau 0 (dataran rata).
    let ganti = 0;
    let arah = 0;
    for (let x = 1; x < profil.length; x++) {
      const d = Math.sign(profil[x] - profil[x - 1]);
      if (d !== 0 && arah !== 0 && d !== arah) ganti++;
      if (d !== 0) arah = d;
    }
    expect(Math.max(...profil)).toBeGreaterThan(5);
    expect(Math.max(...profil)).toBeLessThan(200);
    expect(ganti).toBeLessThanOrEqual(1);
  });
}
