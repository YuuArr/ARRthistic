// Bantuan layar Thumbnail: kuas perapi topeng (hapus / kembalikan) dan riwayat urung sendiri.
import { letakFoto } from '../thumbnail/gambar';
import type { Thumbnail } from '../thumbnail/model';

export type ModeKuas = 'hapus' | 'kembalikan';
export const KUAS_MIN = 10;
export const KUAS_MAKS = 120;

/** Titik di kanvas 1280×720 → titik di topeng (lebarT×tinggiT), ikut geser, perbesar, dan balik foto. */
export function keTopeng(
  t: Thumbnail, lebarFoto: number, tinggiFoto: number, lebarT: number, tinggiT: number, x: number, y: number,
): { x: number; y: number; skala: number } {
  const k = letakFoto(t, lebarFoto, tinggiFoto);
  let u = (x - k.x) / k.l;
  if (t.foto.balik) u = 1 - u;
  const v = (y - k.y) / k.t;
  return { x: u * lebarT, y: v * tinggiT, skala: lebarT / k.l };
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Satu sapuan kuas di topeng dari titik a ke b (koordinat topeng), jari-jari dalam piksel topeng. */
export function sapu(ctx: Ctx, mode: ModeKuas, a: { x: number; y: number }, b: { x: number; y: number }, jari: number) {
  ctx.save();
  ctx.globalCompositeOperation = mode === 'hapus' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = jari * 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.x, b.y, jari, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface Keadaan<T> {
  t: Thumbnail;
  /** Isi topeng saat itu (dibagi antar-langkah bila tidak berubah). null = tanpa topeng. */
  topeng: T | null;
}

/**
 * Urung/ulang untuk satu thumbnail. catat() dipanggil SEBELUM perubahan; perubahan beruntun dengan kunci sama
 * (mis. mengetik di satu kolom) dalam 1,5 detik digabung jadi satu langkah.
 */
export class RiwayatThumbnail<T> {
  private lalu: Keadaan<T>[] = [];
  private nanti: Keadaan<T>[] = [];
  private kunciAkhir = '';
  private waktuAkhir = 0;
  constructor(private readonly batas = 50) {}

  catat(k: Keadaan<T>, kunci = '', sekarang = Date.now()) {
    if (kunci && kunci === this.kunciAkhir && sekarang - this.waktuAkhir < 1500) {
      this.waktuAkhir = sekarang;
      return;
    }
    this.kunciAkhir = kunci;
    this.waktuAkhir = sekarang;
    this.lalu.push(k);
    if (this.lalu.length > this.batas) this.lalu.shift();
    this.nanti = [];
  }
  /** Langkah urung terakhir dibuang (perubahan ternyata tidak terjadi, mis. klik tanpa seret). */
  batalCatat() {
    this.lalu.pop();
    this.kunciAkhir = '';
  }
  urung(kini: Keadaan<T>): Keadaan<T> | null {
    const k = this.lalu.pop();
    if (!k) return null;
    this.nanti.push(kini);
    this.kunciAkhir = '';
    return k;
  }
  ulang(kini: Keadaan<T>): Keadaan<T> | null {
    const k = this.nanti.pop();
    if (!k) return null;
    this.lalu.push(kini);
    this.kunciAkhir = '';
    return k;
  }
  get bisaUrung() {
    return this.lalu.length > 0;
  }
  get bisaUlang() {
    return this.nanti.length > 0;
  }
}
