// Teks → Canvas2D. Tata letak murni (diuji di Node dengan pengukur palsu), lalu digambar ke kanvas.
// Diturunkan dari Ketik Efek: ukuran gaya berlaku untuk sisi pendek 1080 px, spasi huruf digambar manual.
import type { DefEfek, DefTeks } from '../efek/format';
import type { BalokTeks } from '../inti/model';
import { nilaiPada } from '../inti/interpolasi';
import type { KeadaanAnimasi } from './animasi-teks';

const ACUAN = 1080;
const TINGGI_BARIS = 1.25;
const LEBAR_MAKS = 0.8;
const MARGIN = 0.06;
const FONT_KECIL = 'Inter';

export type Pengukur = (teks: string, ukuran: number, spasiEm: number, font: string) => number;

export interface BarisTeks {
  teks: string;
  font: string;
  ukuran: number;
  spasi: number; // em
  rata: 'center' | 'left';
  warna: string;
  x: number;
  y: number; // tengah baris
  penuh?: string; // animasi ketik: teks lengkap baris ini, untuk posisi huruf
}

export interface TataHasil {
  baris: BarisTeks[];
  latar: string | null; // warna latar penuh layar
  kotak: { x: number; y: number; l: number; t: number; warna: string } | null; // kotak di belakang teks
}

export function bungkus(teks: string, maks: number, ukur: (t: string) => number): string[] {
  const hasil: string[] = [];
  for (const paragraf of teks.split(/\r?\n/)) {
    let baris = '';
    for (const kata of paragraf.split(/\s+/).filter(Boolean)) {
      const coba = baris ? `${baris} ${kata}` : kata;
      if (baris && ukur(coba) > maks) {
        hasil.push(baris);
        baris = kata;
      } else baris = coba;
    }
    if (baris) hasil.push(baris);
  }
  return hasil;
}

export const fontCss = (berat: number, ukuran: number, keluarga: string, miring = false) =>
  `${miring ? 'italic ' : ''}${berat} ${ukuran}px "${keluarga}"`;

/** Pilihan font per balok teks menimpa gaya bawaan efek; yang kosong ikut gaya. */
export function gayaBalok(gaya: DefTeks, b: { font?: string; tebal?: boolean; miring?: boolean }): DefTeks {
  const hasil = { ...gaya };
  if (b.font) hasil.font = b.font;
  if (b.tebal !== undefined) hasil.berat = b.tebal ? 700 : 400;
  if (b.miring !== undefined) hasil.miring = b.miring;
  return hasil;
}

export function tataTeks(o: { isi: string; isiKecil: string; lebar: number; tinggi: number; gaya: DefTeks; ukur: Pengukur }): TataHasil {
  const { lebar, tinggi, gaya, ukur } = o;
  const skala = Math.min(lebar, tinggi) / ACUAN;
  const maks = lebar * LEBAR_MAKS;
  const blok = (teks: string, keluarga: string, berat: number, ukuranGaya: number, spasi: number, rata: BarisTeks['rata']): BarisTeks[] => {
    const ukuran = Math.round(ukuranGaya * skala * 100) / 100;
    const font = fontCss(berat, ukuran, keluarga, gaya.miring);
    return bungkus(teks, maks, (t) => ukur(t, ukuran, spasi, font)).map((t) => ({
      teks: t, font, ukuran, spasi, rata, warna: gaya.warna, x: 0, y: 0,
    }));
  };
  const kecil = (teks: string, rata: BarisTeks['rata'], faktor: number, spasi: number) =>
    blok(teks, FONT_KECIL, 400, gaya.ukuran * faktor, spasi, rata);

  let baris: BarisTeks[];
  let kiri = false;
  switch (gaya.tata) {
    case 'bab':
      baris = [...kecil(o.isiKecil.toUpperCase(), 'center', 0.4, 0.3), ...blok(o.isi, gaya.font, gaya.berat, gaya.ukuran, 0, 'center')];
      break;
    case 'judul':
      baris = blok(o.isi, gaya.font, gaya.berat, gaya.ukuran * 1.5, 0, 'center');
      break;
    case 'bawah-kiri':
      kiri = true;
      baris = blok(o.isi, gaya.font, gaya.berat, gaya.ukuran * 0.6, 0, 'left');
      break;
    case 'lower-third':
      kiri = true;
      baris = [...blok(o.isi, gaya.font, gaya.berat, gaya.ukuran * 0.6, 0, 'left'), ...kecil(o.isiKecil, 'left', 0.3, 0.05)];
      break;
    default:
      baris = blok(o.isi, gaya.font, gaya.berat, gaya.ukuran, 0, 'center');
  }

  const tinggiBaris = baris.map((b) => b.ukuran * TINGGI_BARIS);
  const total = tinggiBaris.reduce((a, b) => a + b, 0);
  const bawah = gaya.tata === 'lower-third' ? tinggi * 0.82 : tinggi * (1 - MARGIN);
  let y = kiri ? bawah - total : tinggi / 2 - total / 2;
  const atas = y;
  baris.forEach((b, i) => {
    b.y = y + tinggiBaris[i] / 2;
    b.x = kiri ? lebar * MARGIN : lebar / 2;
    y += tinggiBaris[i];
  });

  let kotak: TataHasil['kotak'] = null;
  if (gaya.tata === 'lower-third' && baris.length) {
    const pad = baris[0].ukuran * 0.4;
    const lebarIsi = Math.max(...baris.map((b) => ukur(b.teks, b.ukuran, b.spasi, b.font)));
    kotak = { x: lebar * MARGIN - pad, y: atas - pad, l: lebarIsi + pad * 2, t: total + pad * 2, warna: gaya.latar ?? 'rgba(0,0,0,0.55)' };
  }
  return { baris, latar: kiri ? null : gaya.latar, kotak };
}

// ---- Posisi teks ----

export interface Batas {
  x: number;
  y: number;
  l: number;
  t: number;
}

/** Kotak yang memuat semua baris (dan kotak latar lower-third), dalam piksel layar. */
export function batasTata(tata: TataHasil, ukur: Pengukur): Batas | null {
  const isi = tata.baris.filter((b) => (b.penuh ?? b.teks).trim());
  if (!isi.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of isi) {
    const l = ukur(b.penuh ?? b.teks, b.ukuran, b.spasi, b.font);
    const kiri = b.rata === 'center' ? b.x - l / 2 : b.x;
    const tb = b.ukuran * TINGGI_BARIS;
    x0 = Math.min(x0, kiri); x1 = Math.max(x1, kiri + l);
    y0 = Math.min(y0, b.y - tb / 2); y1 = Math.max(y1, b.y + tb / 2);
  }
  if (tata.kotak) {
    x0 = Math.min(x0, tata.kotak.x); y0 = Math.min(y0, tata.kotak.y);
    x1 = Math.max(x1, tata.kotak.x + tata.kotak.l); y1 = Math.max(y1, tata.kotak.y + tata.kotak.t);
  }
  return { x: x0, y: y0, l: x1 - x0, t: y1 - y0 };
}

/** Pindahkan baris dan kotak sejauh (dx, dy) piksel. Latar penuh layar tetap. */
export function geserTata(tata: TataHasil, dx: number, dy: number): TataHasil {
  if (!dx && !dy) return tata;
  return {
    ...tata,
    baris: tata.baris.map((b) => ({ ...b, x: b.x + dx, y: b.y + dy })),
    kotak: tata.kotak ? { ...tata.kotak, x: tata.kotak.x + dx, y: tata.kotak.y + dy } : null,
  };
}

export type ArahRata = 'kiri' | 'tengah-mendatar' | 'kanan' | 'atas' | 'tengah-tegak' | 'bawah';
export const MARGIN_RATA = MARGIN;

/**
 * Geser baru supaya teks rata ke tepi/tengah layar (jarak tepi 6 %). batas = kotak teks di letak bawaan (tanpa geser);
 * sumbu yang tidak diubah memakai geser lama.
 */
export function geserUntukRata(batas: Batas, lebar: number, tinggi: number, arah: ArahRata, lama: { x: number; y: number } = { x: 0, y: 0 }) {
  const mendatar = (tujuanKiri: number) => (tujuanKiri - batas.x) / lebar;
  const tegak = (tujuanAtas: number) => (tujuanAtas - batas.y) / tinggi;
  switch (arah) {
    case 'kiri': return { x: mendatar(lebar * MARGIN), y: lama.y };
    case 'tengah-mendatar': return { x: mendatar((lebar - batas.l) / 2), y: lama.y };
    case 'kanan': return { x: mendatar(lebar * (1 - MARGIN) - batas.l), y: lama.y };
    case 'atas': return { x: lama.x, y: tegak(tinggi * MARGIN) };
    case 'tengah-tegak': return { x: lama.x, y: tegak((tinggi - batas.t) / 2) };
    case 'bawah': return { x: lama.x, y: tegak(tinggi * (1 - MARGIN) - batas.t) };
  }
}

/** Nilai warna/ukuran/latar dari parameter efek teks. */
export function pilihGaya(nilai: Record<string, number | number[] | string>) {
  const gaya: { warna?: string; ukuran?: number; latar?: string } = {};
  if (typeof nilai.warna === 'string') gaya.warna = nilai.warna;
  if (typeof nilai.ukuran === 'number') gaya.ukuran = nilai.ukuran;
  if (typeof nilai.latar === 'string') gaya.latar = nilai.latar;
  return gaya;
}

/** Gaya akhir sebuah balok teks pada progres tertentu (nilai parameter + pilihan font). */
export function gayaBalokPada(def: DefEfek, balok: BalokTeks, progres: number): DefTeks {
  return gayaBalok({ ...def.teks!, ...pilihGaya(nilaiPada(def, balok.nilai, progres)) }, balok);
}

/** Tata balok teks di layar lebar×tinggi, sudah termasuk geser balok. */
export function tataBalok(o: { balok: BalokTeks; gaya: DefTeks; lebar: number; tinggi: number; ukur: Pengukur }): TataHasil {
  const tata = tataTeks({ isi: o.balok.isi, isiKecil: o.balok.isiKecil, lebar: o.lebar, tinggi: o.tinggi, gaya: o.gaya, ukur: o.ukur });
  const g = o.balok.geser;
  return g ? geserTata(tata, g.x * o.lebar, g.y * o.tinggi) : tata;
}

/** Untuk animasi ketik: hanya sebagian huruf (berurutan antarbaris) yang tampil. */
export function potongHuruf(t: TataHasil, pecahan: number): TataHasil {
  const total = t.baris.reduce((n, b) => n + b.teks.length, 0);
  let sisa = Math.round(total * pecahan);
  return {
    ...t,
    baris: t.baris.map((b) => {
      const ambil = Math.min(b.teks.length, Math.max(0, sisa));
      sisa -= ambil;
      return { ...b, teks: b.teks.slice(0, ambil), penuh: b.teks };
    }),
  };
}

type Konteks2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function pengukurKanvas(ctx: Konteks2D): Pengukur {
  return (teks, ukuran, spasiEm, font) => {
    ctx.font = font;
    return ctx.measureText(teks).width + teks.length * ukuran * spasiEm;
  };
}

function gambarBaris(ctx: Konteks2D, b: BarisTeks) {
  ctx.font = b.font;
  ctx.fillStyle = b.warna;
  ctx.textBaseline = 'middle';
  if (!b.spasi && b.penuh === undefined) {
    ctx.textAlign = b.rata;
    ctx.fillText(b.teks, b.x, b.y);
    return;
  }
  // Posisi dihitung dari teks penuh: saat diketik, huruf yang sudah ada tidak bergeser.
  const acuan = b.penuh ?? b.teks;
  const tambahan = b.spasi * b.ukuran;
  const lebar = ctx.measureText(acuan).width + tambahan * Math.max(0, acuan.length - 1);
  let x = b.rata === 'center' ? b.x - lebar / 2 : b.x;
  ctx.textAlign = 'left';
  if (!b.spasi) {
    ctx.fillText(b.teks, x, b.y);
    return;
  }
  for (const huruf of b.teks) {
    ctx.fillText(huruf, x, b.y);
    x += ctx.measureText(huruf).width + tambahan;
  }
}

/** Menggambar tata teks ke kanvas transparan seukuran layar, dengan keadaan animasi. */
export function gambarTeks(ctx: Konteks2D, tata: TataHasil, anim: KeadaanAnimasi, lebar: number, tinggi: number) {
  ctx.clearRect(0, 0, lebar, tinggi);
  if (anim.alfa <= 0) return;
  ctx.save();
  ctx.globalAlpha = anim.alfa;
  if (tata.latar) {
    ctx.fillStyle = tata.latar;
    ctx.fillRect(0, 0, lebar, tinggi);
  }
  const isi = anim.huruf < 1 ? potongHuruf(tata, anim.huruf) : tata;
  // Poros skala di tengah teks (teks yang digeser membesar di tempatnya sendiri).
  const b = anim.skala !== 1 ? batasTata(tata, pengukurKanvas(ctx)) : null;
  const px = b ? b.x + b.l / 2 : lebar / 2;
  const py = b ? b.y + b.t / 2 : tinggi / 2;
  ctx.translate(px, py + anim.geserY * tinggi);
  ctx.scale(anim.skala, anim.skala);
  ctx.translate(-px, -py);
  if (tata.kotak) {
    ctx.fillStyle = tata.kotak.warna;
    ctx.fillRect(tata.kotak.x, tata.kotak.y, tata.kotak.l, tata.kotak.t);
  }
  if (!tata.latar) {
    // Tanpa latar: bayangan lembut supaya terbaca di atas video.
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = Math.round(Math.min(lebar, tinggi) / 90);
  }
  for (const b of isi.baris) if (b.teks) gambarBaris(ctx, b);
  ctx.restore();
}
