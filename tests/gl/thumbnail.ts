// Halaman uji penggambar thumbnail: gambar dengan foto dan topeng buatan kode, kembalikan piksel.
import '../../src/font.css';
import { gambarThumbnail, muatAsetThumbnail } from '../../src/thumbnail/gambar';
import { thumbnailBaru, type Thumbnail } from '../../src/thumbnail/model';
import { tataTulisan } from '../../src/thumbnail/templat';
import { jalankanModel } from '../../src/thumbnail/ai';
import { BackendPalsu } from '../../src/backend-palsu';

function fotoUji(): OffscreenCanvas {
  // Latar biru, lingkaran merah di tengah (pengganti wajah tokoh).
  const c = new OffscreenCanvas(400, 400);
  const x = c.getContext('2d')!;
  x.fillStyle = '#0000ff';
  x.fillRect(0, 0, 400, 400);
  x.fillStyle = '#ff0000';
  x.beginPath();
  x.arc(200, 200, 120, 0, Math.PI * 2);
  x.fill();
  return c;
}
function topengUji(): OffscreenCanvas {
  const c = new OffscreenCanvas(400, 400);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(200, 200, 120, 0, Math.PI * 2);
  x.fill();
  return c;
}

declare global {
  interface Window {
    THUMB: {
      gambar(ubah: Partial<Thumbnail> & { teks?: Partial<Thumbnail['teks']> }, opsi: { foto?: boolean; topeng?: boolean }): Promise<number>;
      wilayah(i: number, x: number, y: number, l: number, t: number): { r: number; g: number; b: number; sd: number };
      sama(a: number, b: number): boolean;
      kotak(ubah: Partial<Thumbnail> & { teks?: Partial<Thumbnail['teks']> }): Promise<{ x: number; y: number; l: number; t: number }>;
      ai(): Promise<{ tengah: number; sudut: number; ms: number }>;
    };
  }
}

const buat = (ubah: Partial<Thumbnail> & { teks?: Partial<Thumbnail['teks']> }) => {
  const t = thumbnailBaru('uji-1', 1);
  return { ...t, ...ubah, teks: { ...t.teks, ...(ubah.teks ?? {}) } } as Thumbnail;
};

const hasil: Uint8ClampedArray[] = [];
window.THUMB = {
  async gambar(ubah, opsi) {
    const aset = await muatAsetThumbnail();
    const t = buat(ubah);
    const c = new OffscreenCanvas(1280, 720);
    const ctx = c.getContext('2d')!;
    gambarThumbnail(ctx, t, { foto: opsi.foto ? fotoUji() : null, lebarFoto: 400, tinggiFoto: 400, topeng: opsi.topeng ? topengUji() : null }, aset);
    hasil.push(ctx.getImageData(0, 0, 1280, 720).data);
    return hasil.length - 1;
  },
  wilayah(i, x, y, l, t) {
    const px = hasil[i];
    const n = l * t;
    const jml = [0, 0, 0];
    const nilai: number[] = [];
    for (let j = y; j < y + t; j++) for (let k0 = x; k0 < x + l; k0++) {
      const k = (j * 1280 + k0) * 4;
      for (let c = 0; c < 3; c++) jml[c] += px[k + c];
      nilai.push((px[k] + px[k + 1] + px[k + 2]) / 3);
    }
    const m = nilai.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(nilai.reduce((a, b) => a + (b - m) ** 2, 0) / n);
    return { r: jml[0] / n, g: jml[1] / n, b: jml[2] / n, sd };
  },
  sama(a, b) {
    const x = hasil[a], y = hasil[b];
    return x.length === y.length && x.every((v, i) => v === y[i]);
  },
  async kotak(ubah) {
    await muatAsetThumbnail();
    const ctx = new OffscreenCanvas(1280, 720).getContext('2d')!;
    return tataTulisan(buat(ubah), (s, f) => { ctx.font = f; ctx.letterSpacing = '0px'; return ctx.measureText(s).width; }).kotak;
  },
  async ai() {
    // Model u2netp asli (dibawa aplikasi) lewat onnxruntime-web: lingkaran di tengah harus terpilih sebagai tokoh.
    const awal = performance.now();
    const p = await jalankanModel(new BackendPalsu(), 'u2netp', fotoUji());
    const ms = performance.now() - awal;
    const rata = (x0: number, y0: number, s: number) => {
      let j = 0;
      for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) j += p[y * 320 + x];
      return j / (s * s);
    };
    return { tengah: rata(140, 140, 40), sudut: (rata(0, 0, 30) + rata(290, 290, 30)) / 2, ms };
  },
};
