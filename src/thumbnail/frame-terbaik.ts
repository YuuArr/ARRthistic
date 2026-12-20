// "Cari frame terbaik": ambil frame kecil dari video, buang yang gelap/silau/buram,
// lalu nilai ulang 12 teratas dengan AI kecil (u2netp) supaya frame yang tokohnya jelas menang.
import type { Backend } from '../backend';
import { argsFrameFoto, argsKandidat, fpsKandidat } from '../media/ffmpeg-args';
import { jalankanModel } from './ai';

/** Ketajaman (rata-rata |Laplacian| luma), terang rata-rata 0..1, dan skor gabungan. */
export function nilaiDasar(px: Uint8ClampedArray, l: number, t: number): { tajam: number; terang: number; skor: number } {
  const luma = new Float32Array(l * t);
  let jml = 0;
  for (let i = 0; i < l * t; i++) {
    const y = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    luma[i] = y;
    jml += y;
  }
  const terang = jml / (l * t);
  let ragam = 0;
  for (const y of luma) ragam += (y - terang) ** 2;
  const kontras = Math.sqrt(ragam / (l * t));
  let lap = 0;
  let n = 0;
  for (let y = 1; y < t - 1; y++) {
    for (let x = 1; x < l - 1; x++) {
      const i = y * l + x;
      lap += Math.abs(4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - l] - luma[i + l]);
      n++;
    }
  }
  const tajam = n ? lap / n : 0;
  // Gelap (fade, layar hitam) atau silau (kilat, layar putih) tidak pernah jadi thumbnail.
  const skor = terang < 0.12 || terang > 0.9 ? 0 : tajam * (0.5 + kontras);
  return { tajam, terang, skor };
}

/** Seberapa "ada tokoh" di topeng persegi sisi×sisi (peluang 0..1): luas 12–65 % dan tidak menempel di tepi. */
export function nilaiTokoh(topeng: Float32Array, sisi: number): number {
  let luas = 0;
  let sx = 0;
  let sy = 0;
  for (let y = 0; y < sisi; y++) {
    for (let x = 0; x < sisi; x++) {
      if (topeng[y * sisi + x] > 0.5) {
        luas++;
        sx += x;
        sy += y;
      }
    }
  }
  if (!luas) return 0;
  const bagian = luas / (sisi * sisi);
  const cx = sx / luas / sisi;
  const cy = sy / luas / sisi;
  const skorLuas = bagian < 0.12 ? bagian / 0.12 : bagian > 0.65 ? Math.max(0, (1 - bagian) / 0.35) : 1;
  const skorPusat = cx < 0.1 || cx > 0.9 || cy < 0.1 || cy > 0.9 ? 0.5 : 1;
  return skorLuas * skorPusat;
}

/** n kandidat dengan skor tertinggi yang saling berjarak ≥ jarak detik (urut skor). */
export function pilihTerbaik<T extends { detik: number; skor: number }>(k: T[], n: number, jarak: number): T[] {
  const hasil: T[] = [];
  for (const x of [...k].sort((a, c) => c.skor - a.skor)) {
    if (hasil.length >= n) break;
    if (x.skor <= 0) break;
    if (hasil.every((h) => Math.abs(h.detik - x.detik) >= jarak)) hasil.push(x);
  }
  return hasil;
}

const JARAK = 3;
const LEBAR_NILAI = 160;

async function muatBitmap(b: Backend, path: string): Promise<ImageBitmap> {
  const jawab = await fetch(b.urlDari(path));
  if (!jawab.ok) throw new Error(`Frame tidak bisa dibaca (${jawab.status}).`);
  return createImageBitmap(await jawab.blob());
}

function piksel(bmp: ImageBitmap, l: number): { px: Uint8ClampedArray; l: number; t: number } {
  const t = Math.max(2, Math.round((bmp.height / bmp.width) * l));
  const c = new OffscreenCanvas(l, t);
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(bmp, 0, 0, l, t);
  return { px: x.getImageData(0, 0, l, t).data, l, t };
}

function cekBatal(sinyal: AbortSignal) {
  if (sinyal.aborted) throw new DOMException('Dibatalkan.', 'AbortError');
}

/**
 * Enam frame terbaik dari video (gambar kecil lebar 320 untuk dipilih). Progres 0..1:
 * 0–0,6 mengambil frame, 0,6–0,8 menilai ketajaman, 0,8–1 menilai tokoh dengan AI.
 */
export async function cariFrameTerbaik(
  b: Backend,
  path: string,
  durasi: number,
  onProgres: (p: number) => void,
  sinyal: AbortSignal,
): Promise<{ detik: number; gambar: ImageBitmap }[]> {
  if (!(durasi > 0)) throw new Error('Durasi video tidak diketahui.');
  const run = crypto.randomUUID().slice(0, 8);
  const folder = await b.folderCache();
  const nama = (i: number) => `${folder}/frame-${run}-${String(i).padStart(4, '0')}.jpg`;
  const id = `frame-${run}`;
  const batal = () => void b.batalFfmpeg(id);
  sinyal.addEventListener('abort', batal, { once: true });
  try {
    cekBatal(sinyal);
    await b.jalankanFfmpeg(id, argsKandidat(path, `${folder}/frame-${run}-%04d.jpg`, durasi), durasi, (p) => onProgres((p / 100) * 0.6));
    cekBatal(sinyal);
    const fps = fpsKandidat(durasi);
    const jumlah = Math.floor(durasi * fps) + 2;
    const paths = Array.from({ length: jumlah }, (_, i) => nama(i + 1));
    const ada = await b.adaBerkas(paths);
    const kandidat: { detik: number; skor: number; path: string }[] = [];
    for (let i = 0; i < jumlah; i++) {
      if (!ada[i]) continue;
      cekBatal(sinyal);
      const bmp = await muatBitmap(b, paths[i]);
      const p = piksel(bmp, LEBAR_NILAI);
      bmp.close();
      kandidat.push({ detik: i / fps, skor: nilaiDasar(p.px, p.l, p.t).skor, path: paths[i] });
      onProgres(0.6 + (0.2 * (i + 1)) / jumlah);
    }
    if (!kandidat.length) throw new Error('Tidak ada frame yang bisa diambil dari video ini.');
    // Video gelap total: semua skor 0, tetap beri satu pilihan dari tengah video.
    const atas = pilihTerbaik(kandidat, 12, JARAK);
    if (!atas.length) atas.push(kandidat[Math.floor(kandidat.length / 2)]);
    const maks = Math.max(...atas.map((k) => k.skor), 1e-9);
    const dinilai: { detik: number; skor: number; gambar: ImageBitmap }[] = [];
    for (const [i, k] of atas.entries()) {
      cekBatal(sinyal);
      const gambar = await muatBitmap(b, k.path);
      const tokoh = nilaiTokoh(await jalankanModel(b, 'u2netp', gambar), 320);
      dinilai.push({ detik: k.detik, skor: (k.skor / maks) * (0.4 + 0.6 * tokoh), gambar });
      onProgres(0.8 + (0.2 * (i + 1)) / atas.length);
    }
    const terpilih = pilihTerbaik(dinilai, 6, JARAK);
    if (!terpilih.length) terpilih.push(dinilai[0]);
    for (const d of dinilai) if (!terpilih.includes(d)) d.gambar.close();
    return terpilih.map(({ detik, gambar }) => ({ detik, gambar }));
  } finally {
    sinyal.removeEventListener('abort', batal);
  }
}

/** Frame resolusi penuh pada detik itu, ditulis ke keluar (PNG). */
export async function ambilFramePenuh(b: Backend, path: string, detik: number, keluar: string): Promise<void> {
  const h = await b.jalankanSidecar('ffmpeg', argsFrameFoto(path, detik, keluar));
  if (h.kode !== 0) throw new Error('Gagal mengambil gambar dari video.');
}
