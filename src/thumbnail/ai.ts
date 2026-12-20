// AI lokal fitur Thumbnail (onnxruntime-web, MIT): potong tokoh dari latar dan nilai frame.
// Semua jalan di komputer pengguna. Model isnet besar (±175 MB) diunduh sekali lewat backend Rust
// (rilis GitHub tidak mengizinkan unduhan langsung dari halaman). u2netp kecil dibawa aplikasi.
import type { Backend } from '../backend';

export type NamaModel = 'isnet-anime' | 'isnet-general-use' | 'u2netp';

interface InfoModel {
  /** Ukuran sisi masukan model (gambar dipaksa persegi). */
  ukuran: number;
  masuk: string;
  keluar: string;
  std: [number, number, number];
  /** Perkiraan besar berkas untuk bilah progres. */
  byte: number;
  /** true: diunduh sekali ke folder data; false: dibawa aplikasi di /model. */
  unduh: boolean;
}

const RATA = [0.485, 0.456, 0.406] as const;

export const MODEL: Record<NamaModel, InfoModel> = {
  'isnet-anime': { ukuran: 1024, masuk: 'img', keluar: 'mask', std: [1, 1, 1], byte: 176069933, unduh: true },
  'isnet-general-use': {
    ukuran: 1024,
    masuk: 'input_image',
    keluar: 'output_image',
    std: [1, 1, 1],
    byte: 178648008,
    unduh: true,
  },
  u2netp: { ukuran: 320, masuk: 'input.1', keluar: '', std: [0.229, 0.224, 0.225], byte: 4574861, unduh: false },
};

/** RGBA ukuran×ukuran → tensor NCHW float: (nilai/255 − rata) / std. */
export function keTensor(rgba: Uint8ClampedArray, ukuran: number, std: readonly [number, number, number]): Float32Array {
  const n = ukuran * ukuran;
  const hasil = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) hasil[k * n + i] = (rgba[i * 4 + k] / 255 - RATA[k]) / std[k];
  }
  return hasil;
}

/** Peluang tokoh diregangkan ke 0..1 (min-maks). Keluaran datar → semua 0. */
export function normalisasi(nilai: Float32Array): Float32Array {
  let min = Infinity;
  let maks = -Infinity;
  for (const v of nilai) {
    if (v < min) min = v;
    if (v > maks) maks = v;
  }
  const rentang = maks - min;
  const hasil = new Float32Array(nilai.length);
  if (!(rentang > 1e-6)) return hasil;
  for (let i = 0; i < nilai.length; i++) hasil[i] = (nilai[i] - min) / rentang;
  return hasil;
}

/** Peta peluang persegi → RGBA putih dengan alfa = peluang, masih di ukuran model. */
export function keRgbaTopeng(peluang: Float32Array, ukuran: number): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(ukuran * ukuran * 4);
  for (let i = 0; i < ukuran * ukuran; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = Math.round(peluang[i] * 255);
  }
  return rgba;
}

/** Sisi terpanjang topeng yang disimpan: cukup tajam untuk 1280×720, tidak membengkak untuk foto 6000 px. */
export const SISI_TOPENG_MAKS = 2048;

export function ukuranTopeng(lebar: number, tinggi: number): { lebar: number; tinggi: number } {
  const s = Math.min(1, SISI_TOPENG_MAKS / Math.max(lebar, tinggi));
  return { lebar: Math.max(1, Math.round(lebar * s)), tinggi: Math.max(1, Math.round(tinggi * s)) };
}

type Kanvas = OffscreenCanvas | HTMLCanvasElement;
function kanvas(l: number, t: number): Kanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(l, t);
  const c = document.createElement('canvas');
  c.width = l;
  c.height = t;
  return c;
}
function ctx2d(c: Kanvas) {
  return c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
}

/** Piksel gambar yang diregangkan ke persegi ukuran×ukuran (sesuai cara model dilatih). */
export function pikselPersegi(gambar: CanvasImageSource, ukuran: number): Uint8ClampedArray {
  const c = kanvas(ukuran, ukuran);
  const x = ctx2d(c);
  x.drawImage(gambar, 0, 0, ukuran, ukuran);
  return x.getImageData(0, 0, ukuran, ukuran).data;
}

/**
 * Pelari model palsu untuk tes (Playwright tanpa model 175 MB): bila diisi, dipakai alih-alih onnxruntime.
 * Menerima tensor masukan dan mengembalikan peluang mentah ukuran×ukuran.
 */
export type PelariModel = (nama: NamaModel, masuk: Float32Array, ukuran: number) => Promise<Float32Array>;
let pelariUji: PelariModel | null = null;
export function aturPelariUji(p: PelariModel | null): void {
  pelariUji = p;
}

type Ort = typeof import('onnxruntime-web');
let ort: Promise<Ort> | null = null;
function muatOrt(): Promise<Ort> {
  // Dimuat saat AI pertama dipakai, jadi layar awal dan editor tidak ikut memuat ±25 MB mesin AI.
  ort ??= import('onnxruntime-web/webgpu') as unknown as Promise<Ort>;
  return ort;
}

type Sesi = import('onnxruntime-web').InferenceSession;
const sesi = new Map<NamaModel, Promise<Sesi>>();

async function bukaSesi(b: Backend, nama: NamaModel): Promise<Sesi> {
  let url: string;
  if (MODEL[nama].unduh) {
    const path = await b.adaModel(nama);
    if (!path) throw new Error('Model AI belum diunduh.');
    url = b.urlDari(path);
  } else url = `/model/${nama}.onnx`;
  const jawab = await fetch(url);
  if (!jawab.ok) throw new Error(`Model AI tidak bisa dibaca (${jawab.status}).`);
  const data = new Uint8Array(await jawab.arrayBuffer());
  const o = await muatOrt();
  try {
    // WebGPU memakai kartu grafis (Iris Xe: beberapa detik); bila tidak ada, jatuh ke CPU (WASM).
    return await o.InferenceSession.create(data, { executionProviders: ['webgpu', 'wasm'] });
  } catch {
    return await o.InferenceSession.create(data, { executionProviders: ['wasm'] });
  }
}

/** Jalankan model pada gambar; hasil peluang tokoh 0..1 di ukuran model (persegi). */
export async function jalankanModel(b: Backend, nama: NamaModel, gambar: CanvasImageSource): Promise<Float32Array> {
  const info = MODEL[nama];
  const masuk = keTensor(pikselPersegi(gambar, info.ukuran), info.ukuran, info.std);
  let mentah: Float32Array;
  if (pelariUji) mentah = await pelariUji(nama, masuk, info.ukuran);
  else {
    let s = sesi.get(nama);
    if (!s) {
      s = bukaSesi(b, nama);
      sesi.set(nama, s);
      s.catch(() => sesi.delete(nama));
    }
    const se = await s;
    const o = await muatOrt();
    const keluar = await se.run({ [info.masuk]: new o.Tensor('float32', masuk, [1, 3, info.ukuran, info.ukuran]) });
    const t = keluar[info.keluar || se.outputNames[0]];
    mentah = (t.data as Float32Array).slice(0, info.ukuran * info.ukuran);
  }
  return normalisasi(mentah);
}

/**
 * Potong tokoh: kanvas topeng seukuran foto (sisi terpanjang ≤ 2048), putih dengan alfa = tokoh.
 * Dipakai renderer dengan 'destination-in' dan bisa dirapikan dengan kuas.
 */
export async function potongTokoh(
  b: Backend,
  nama: NamaModel,
  gambar: CanvasImageSource,
  lebar: number,
  tinggi: number,
): Promise<Kanvas> {
  const ukuran = MODEL[nama].ukuran;
  const peluang = await jalankanModel(b, nama, gambar);
  const kecil = kanvas(ukuran, ukuran);
  ctx2d(kecil).putImageData(new ImageData(keRgbaTopeng(peluang, ukuran), ukuran, ukuran), 0, 0);
  const u = ukuranTopeng(lebar, tinggi);
  const hasil = kanvas(u.lebar, u.tinggi);
  const x = ctx2d(hasil);
  x.imageSmoothingQuality = 'high';
  x.drawImage(kecil, 0, 0, u.lebar, u.tinggi);
  return hasil;
}

/** Pastikan model unduhan ada; bila belum, unduh dengan progres 0..1. */
export async function siapkanModel(b: Backend, nama: NamaModel, onProgres?: (bagian: number) => void): Promise<void> {
  const info = MODEL[nama];
  if (!info.unduh || (await b.adaModel(nama))) return;
  await b.unduhModel(nama, (byte) => onProgres?.(Math.min(1, byte / info.byte)));
}
