import { expect, test, type Page } from '@playwright/test';

type Px = number[];
const mirip = (a: Px, b: Px, toleransi = 3) =>
  expect(a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= toleransi), `${a} ≈ ${b}`).toBe(true);

const MERAH = [255, 0, 0, 255];
const BIRU = [0, 0, 255, 255];
const INVERT = '#version 300 es\nprecision highp float;\nin vec2 v_uv; out vec4 warna;\nuniform sampler2D u_sumber;\nvoid main(){ vec4 c = texture(u_sumber, v_uv); warna = vec4(1.0 - c.rgb, c.a); }';
const LARUT = '#version 300 es\nprecision highp float;\nin vec2 v_uv; out vec4 warna;\nuniform sampler2D u_sumber; uniform sampler2D u_tujuan; uniform float u_progres;\nvoid main(){ warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), u_progres); }';

async function buka(page: Page) {
  await page.goto('/tests/gl/halaman.html');
  await page.waitForFunction(() => !!window.ARR);
}

// Proyek dasar: video1 merah penuh; video2 biru setengah kiri (kanan transparan).
async function duaBaris(page: Page, ubah: { efek?: boolean; aktif?: boolean; barisMati?: string[] } = {}) {
  return page.evaluate(({ ubah, MERAH, BIRU, INVERT }) => {
    const A = window.ARR;
    const r = A.render({
      lebar: 36, tinggi: 64,
      gambar: { m: { k: A.kanvas(36, 64, [{ x: 0, y: 0, l: 36, t: 64, w: MERAH as never }]) }, b: { k: A.kanvas(36, 64, [{ x: 0, y: 0, l: 18, t: 64, w: BIRU as never }]) } },
      efek: [A.efek('invert', INVERT)],
      proyek: {
        bahan: [A.bahan('m'), A.bahan('b')],
        klip: [A.klip('k1', 'm', 'video1'), A.klip('k2', 'b', 'video2')],
        efek: ubah.efek ? [{ id: 'e', efekId: 'invert', versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif: ubah.aktif ?? true, seed: 1 }] : [],
        barisMati: (ubah.barisMati ?? []) as never,
      },
    });
    return { kiri: r.piksel(5, 32), kanan: r.piksel(30, 32), masalah: r.masalah };
  }, { ubah, MERAH, BIRU, INVERT });
}

test.beforeEach(async ({ page }) => buka(page));

test('golden_urutan_baris: video2 di atas video1', async ({ page }) => {
  const r = await duaBaris(page);
  mirip(r.kiri, BIRU);
  mirip(r.kanan, MERAH);
  expect(r.masalah).toEqual([]);
});

test('golden_efek_ke_komposit: efek mengenai semua baris di bawahnya (kaca)', async ({ page }) => {
  const r = await duaBaris(page, { efek: true });
  mirip(r.kiri, [255, 255, 0]);
  mirip(r.kanan, [0, 255, 255]);
});

test('golden_efek_mati dan golden_baris_mati', async ({ page }) => {
  const mati = await duaBaris(page, { efek: true, aktif: false });
  mirip(mati.kiri, BIRU);
  const tanpaEfek = await duaBaris(page, { efek: true, barisMati: ['efek'] });
  mirip(tanpaEfek.kanan, MERAH);
  const tanpaV2 = await duaBaris(page, { barisMati: ['video2'] });
  mirip(tanpaV2.kiri, MERAH);
});

test('golden_transisi_tengah: larut 50% merah→biru', async ({ page }) => {
  const px = await page.evaluate(({ MERAH, BIRU, LARUT }) => {
    const A = window.ARR;
    const gambar = { m: { k: A.kanvas(36, 64, [{ x: 0, y: 0, l: 36, t: 64, w: MERAH as never }]) }, b: { k: A.kanvas(36, 64, [{ x: 0, y: 0, l: 36, t: 64, w: BIRU as never }]) } };
    const proyek = {
      bahan: [A.bahan('m'), A.bahan('b')],
      klip: [A.klip('kiri', 'm', 'video1'), A.klip('kanan', 'b', 'video1', { mulai: 30 })],
      transisi: [{ id: 't', efekId: 'larut', baris: 'video1' as const, potonganDi: 30, durasi: 10, nilai: {} }],
    };
    const efek = [A.efek('larut', LARUT, 'transisi')];
    return [25, 30, 40].map((frame) => A.render({ lebar: 36, tinggi: 64, gambar, proyek, efek, frame }).piksel(18, 32));
  }, { MERAH, BIRU, LARUT });
  mirip(px[0], MERAH);
  mirip(px[1], [128, 0, 128]);
  mirip(px[2], BIRU);
});

test('golden_paskan: foto 16:9 di proyek 9:16', async ({ page }) => {
  const hasil = await page.evaluate(() => {
    const A = window.ARR;
    const hijau = A.kanvas(64, 36, [{ x: 0, y: 0, l: 64, t: 36, w: [0, 255, 0, 255] }]);
    return (['muat-hitam', 'isi', 'muat-blur'] as const).map((paskan) => {
      const r = A.render({
        lebar: 36, tinggi: 64, gambar: { f: { k: hijau } }, skala: 0.05,
        proyek: { bahan: [A.bahan('f')], klip: [A.klip('k', 'f', 'video1', { paskan })] },
      });
      return { atas: r.piksel(18, 2), tengah: r.piksel(18, 32) };
    });
  });
  mirip(hasil[0].atas, [0, 0, 0]);
  mirip(hasil[0].tengah, [0, 255, 0]);
  mirip(hasil[1].atas, [0, 255, 0]);
  expect(hasil[2].atas[1]).toBeGreaterThan(150); // latar blur dari foto yang sama
  mirip(hasil[2].tengah, [0, 255, 0]);
});

test('golden_crop: crop membuang sisi gambar, arah setelah rotasi', async ({ page }) => {
  const hasil = await page.evaluate(({ MERAH, BIRU }) => {
    const A = window.ARR;
    // Kiri merah, kanan biru.
    const k = A.kanvas(40, 20, [{ x: 0, y: 0, l: 20, t: 20, w: MERAH as never }, { x: 20, y: 0, l: 20, t: 20, w: BIRU as never }]);
    const satu = (crop: object, rotasi: 0 | 90 = 0) => {
      const r = A.render({
        lebar: 20, tinggi: 40, gambar: { f: { k, rotasi } },
        proyek: { bahan: [A.bahan('f')], klip: [A.klip('k', 'f', 'video1', { crop: crop as never })] },
      });
      return [r.piksel(2, 20), r.piksel(18, 20), r.piksel(10, 20), r.piksel(10, 38)];
    };
    return {
      buangKanan: satu({ kiri: 0, kanan: 0.45, atas: 0, bawah: 0 }),
      buangKiri: satu({ kiri: 0.45, kanan: 0, atas: 0, bawah: 0 }),
      // Diputar 90°: merah di atas, biru di bawah. Buang atas → tinggal biru.
      putarBuangAtas: satu({ kiri: 0, kanan: 0, atas: 0.45, bawah: 0 }, 90),
    };
  }, { MERAH, BIRU });
  for (const px of hasil.buangKanan) mirip(px, MERAH);
  for (const px of hasil.buangKiri) mirip(px, BIRU);
  for (const px of hasil.putarBuangAtas) mirip(px, BIRU);
});

test('golden_bingkai: ukuran & posisi klip, arah geser y ke bawah', async ({ page }) => {
  const hasil = await page.evaluate(({ MERAH }) => {
    const A = window.ARR;
    const k = A.kanvas(40, 40, [{ x: 0, y: 0, l: 40, t: 40, w: MERAH as never }]);
    const satu = (bingkai: object, paskan: 'isi' | 'muat-hitam' | 'muat-blur') => {
      const r = A.render({
        lebar: 40, tinggi: 40, gambar: { f: { k } },
        proyek: { bahan: [A.bahan('f')], klip: [A.klip('k', 'f', 'video1', { paskan, bingkai: bingkai as never })] },
      });
      return [r.piksel(30, 30), r.piksel(10, 10), r.piksel(30, 10), r.piksel(10, 30)];
    };
    return {
      // 50 %, digeser ke kanan-bawah: hanya kuadran kanan-bawah yang merah.
      hitam: satu({ skala: 0.5, x: 0.25, y: 0.25 }, 'muat-hitam'),
      isi: satu({ skala: 0.5, x: 0.25, y: 0.25 }, 'isi'),
      // 100 % digeser setengah layar ke kiri-atas: hanya kuadran kiri-atas.
      besar: satu({ skala: 1, x: -0.5, y: -0.5 }, 'isi'),
    };
  }, { MERAH });
  mirip(hasil.hitam[0], MERAH);
  for (const px of hasil.hitam.slice(1)) mirip(px, [0, 0, 0]);
  mirip(hasil.isi[0], MERAH);
  for (const px of hasil.isi.slice(1)) mirip(px, [0, 0, 0]); // di luar gambar: transparen di atas latar hitam
  mirip(hasil.besar[1], MERAH);
  for (const px of [hasil.besar[0], hasil.besar[2], hasil.besar[3]]) mirip(px, [0, 0, 0]);
});

test('golden_rotasi: sumber 4×2 diputar 90° dan 270°', async ({ page }) => {
  const hasil = await page.evaluate(({ MERAH, BIRU }) => {
    const A = window.ARR;
    // Kiri merah, kanan biru.
    const k = A.kanvas(4, 2, [{ x: 0, y: 0, l: 2, t: 2, w: MERAH as never }, { x: 2, y: 0, l: 2, t: 2, w: BIRU as never }]);
    return ([90, 270] as const).map((rotasi) => {
      const r = A.render({ lebar: 20, tinggi: 40, gambar: { f: { k, rotasi } }, proyek: { bahan: [A.bahan('f')], klip: [A.klip('k', 'f', 'video1')] } });
      return { atas: r.piksel(10, 5), bawah: r.piksel(10, 35) };
    });
  }, { MERAH, BIRU });
  // Diputar searah jarum jam: sisi kiri naik ke atas.
  mirip(hasil[0].atas, MERAH);
  mirip(hasil[0].bawah, BIRU);
  mirip(hasil[1].atas, BIRU);
  mirip(hasil[1].bawah, MERAH);
});

test('golden_campur_screen dan opasitas', async ({ page }) => {
  const hasil = await page.evaluate(({ MERAH }) => {
    const A = window.ARR;
    const gambar = { m: { k: A.kanvas(8, 8, [{ x: 0, y: 0, l: 8, t: 8, w: MERAH as never }]) }, a: { k: A.kanvas(8, 8, [{ x: 0, y: 0, l: 8, t: 8, w: [128, 128, 128, 255] }]) } };
    const screen = A.render({ lebar: 8, tinggi: 8, gambar, proyek: { bahan: [A.bahan('m'), A.bahan('a')], klip: [A.klip('k1', 'm', 'video1'), A.klip('k2', 'a', 'overlay', { campur: 'screen' })] } });
    const separuh = A.render({ lebar: 8, tinggi: 8, gambar, proyek: { bahan: [A.bahan('m')], klip: [A.klip('k1', 'm', 'video1', { opasitas: 0.5 })] } });
    return [screen.piksel(4, 4), separuh.piksel(4, 4)];
  }, { MERAH });
  mirip(hasil[0], [255, 128, 128]);
  mirip(hasil[1], [128, 0, 0]);
});

test('golden_lut_identitas: LUT identitas tidak mengubah warna', async ({ page }) => {
  const px = await page.evaluate(() => {
    const A = window.ARR;
    const baris: string[] = ['LUT_3D_SIZE 2'];
    for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) baris.push(`${r} ${g} ${b}`);
    const lut = A.efek('lut-uji', A.SHADER_LUT, 'efek', { lut: baris.join('\n') });
    const r = A.render({
      lebar: 8, tinggi: 8, efek: [lut],
      gambar: { m: { k: A.kanvas(8, 8, [{ x: 0, y: 0, l: 8, t: 8, w: [200, 100, 50, 255] }]) } },
      proyek: { bahan: [A.bahan('m')], klip: [A.klip('k', 'm', 'video1')], efek: [{ id: 'e', efekId: 'lut-uji', versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif: true, seed: 0 }] },
    });
    return { px: r.piksel(4, 4), masalah: r.masalah };
  });
  expect(px.masalah).toEqual([]);
  mirip(px.px, [200, 100, 50]);
});

test('shader_rusak_pesan: galat kompilasi memuat log ERROR; frame tetap tergambar', async ({ page }) => {
  const hasil = await page.evaluate(({ MERAH }) => {
    const A = window.ARR;
    const c = document.createElement('canvas');
    const g = new A.Penggambar(c, 4, 4);
    let pesan = '';
    try {
      g.program('rusak', '#version 300 es\nvoid main(){ salah }');
    } catch (e) {
      pesan = String(e);
    }
    const r = A.render({
      lebar: 8, tinggi: 8, efek: [A.efek('rusak', '#version 300 es\nvoid main(){ salah }')],
      gambar: { m: { k: A.kanvas(8, 8, [{ x: 0, y: 0, l: 8, t: 8, w: MERAH as never }]) } },
      proyek: { bahan: [A.bahan('m')], klip: [A.klip('k', 'm', 'video1')], efek: [{ id: 'e', efekId: 'rusak', versiEfek: 1, mulai: 0, durasi: 30, nilai: {}, aktif: true, seed: 0 }] },
    });
    return { pesan, masalah: r.masalah, px: r.piksel(4, 4) };
  }, { MERAH });
  expect(hasil.pesan).toContain('ERROR');
  expect(hasil.masalah).toHaveLength(1);
  mirip(hasil.px, MERAH);
});

test('teks: tergambar di tengah dengan font bawaan', async ({ page }) => {
  const hasil = await page.evaluate(async () => {
    const A = window.ARR;
    await A.siapkanFont();
    const kutipan = A.efek('kutipan', '', 'teks', {
      kelompok: 'teks', shader: null,
      teks: { tata: 'tengah', animasi: 'muncul', font: 'Cormorant Garamond', berat: 600, ukuran: 300, warna: '#ffffff', latar: null },
    });
    const r = A.render({
      lebar: 216, tinggi: 384, gambar: {}, efek: [kutipan], frame: 15,
      proyek: { teks: [{ id: 't', efekId: 'kutipan', mulai: 0, durasi: 60, isi: 'HALO', isiKecil: '', nilai: {}, aktif: true }] },
    });
    const semua = r.g.bacaPiksel(0, 0, 216, 384);
    let terang = 0;
    for (let i = 0; i < semua.length; i += 4) if (semua[i] > 200) terang++;
    return { terang, sudut: r.piksel(2, 2), fontAda: document.fonts.check('600 40px "Cormorant Garamond"') };
  });
  expect(hasil.fontAda).toBe(true);
  expect(hasil.terang).toBeGreaterThan(200);
  mirip(hasil.sudut, [0, 0, 0]);
});
