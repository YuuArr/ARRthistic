// Teks → Canvas2D. Tata letak murni (diuji di Node dengan pengukur palsu), lalu digambar ke kanvas.
// Diturunkan dari Ketik Efek: ukuran gaya berlaku untuk sisi pendek 1080 px, spasi huruf digambar manual.
import type { DefTeks } from '../efek/format';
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
  ctx.translate(lebar / 2, tinggi / 2 + anim.geserY * tinggi);
  ctx.scale(anim.skala, anim.skala);
  ctx.translate(-lebar / 2, -tinggi / 2);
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
