// Halaman uji untuk Playwright: membuka modul render di Chromium sungguhan.
import '../../src/font.css';
import { Penggambar } from '../../src/render/gl';
import { gambarFrame, SHADER_LUT, type Rotasi, type SumberFrame } from '../../src/render/compositor';
import { siapkanFont } from '../../src/render/font';
import { Pemutar } from '../../src/render/pemutar';
import { buatAlatEkspor } from '../../src/ekspor/alat-nyata';
import { eksporProyek } from '../../src/ekspor/ekspor';
import { BackendPalsu } from '../../src/backend-palsu';
import { SumberPratinjau } from '../../src/render/sumber-pratinjau';
import { Pustaka } from '../../src/efek/pustaka';
import type { DefEfek } from '../../src/efek/format';
import { buatProyek, type Bahan, type Klip, type Proyek } from '../../src/inti/model';

type Warna = [number, number, number, number];

/** Kanvas uji: daftar persegi berwarna di atas latar transparan. */
function kanvas(lebar: number, tinggi: number, isi: { x: number; y: number; l: number; t: number; w: Warna }[]): HTMLCanvasElement {
  const k = Object.assign(document.createElement('canvas'), { width: lebar, height: tinggi });
  const ctx = k.getContext('2d') as CanvasRenderingContext2D;
  for (const { x, y, l, t, w } of isi) {
    ctx.fillStyle = `rgba(${w[0]},${w[1]},${w[2]},${w[3] / 255})`;
    ctx.fillRect(x, y, l, t);
  }
  return k;
}

const bahan = (id: string, jenis: Bahan['jenis'] = 'foto'): Bahan => ({
  id, path: `${id}.png`, jenis, pathKerja: null, pathProxy: null,
  info: { durasi: 0, lebar: 0, tinggi: 0, fps: 0, rotasi: 0, codecVideo: 'png', codecAudio: null, adaAudio: false },
});

const klip = (id: string, bahanId: string, baris: Klip['baris'], ubah: Partial<Klip> = {}): Klip => ({
  id, bahanId, baris, mulai: 0, durasi: 30, masuk: 0, kecepatan: 1, volume: 1, bisu: true,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1, ...ubah,
});

const efek = (id: string, shader: string, jenis: DefEfek['jenis'] = 'efek', ubah: Partial<DefEfek> = {}): DefEfek => ({
  format: 1, id, versi: 1, nama: id, sinonim: [], kelompok: jenis === 'transisi' ? 'transisi' : 'warna', jenis,
  parameter: [], shader, resep: null, teks: null, ...ubah,
});

/** Gambar satu frame di kanvas lebar×tinggi; mengembalikan fungsi baca piksel (x,y dari kiri atas). */
function render(o: {
  lebar: number; tinggi: number; proyek: Partial<Proyek>; gambar: Record<string, { k: HTMLCanvasElement; rotasi?: Rotasi }>;
  efek?: DefEfek[]; frame?: number; skala?: number;
}) {
  const c = document.createElement('canvas');
  document.body.append(c);
  const g = new Penggambar(c, o.lebar, o.tinggi);
  const pustaka = new Pustaka();
  for (const d of o.efek ?? []) pustaka.tambah(d, 'bawaan');
  const p: Proyek = { ...buatProyek('uji', '9:16', 30), ...o.proyek };
  const sumber: SumberFrame = { frame: (b) => (o.gambar[b.id] ? { gambar: o.gambar[b.id].k, rotasi: o.gambar[b.id].rotasi ?? 0 } : null) };
  const masalah = gambarFrame(g, p, o.frame ?? 0, sumber, pustaka, o.skala ?? 1);
  return { piksel: (x: number, y: number) => Array.from(g.bacaPiksel(x, y, 1, 1)), masalah, g };
}

const ARR = { Penggambar, render, kanvas, bahan, klip, efek, SHADER_LUT, siapkanFont, Pemutar, SumberPratinjau, Pustaka, gambarFrame, buatProyek, buatAlatEkspor, eksporProyek, BackendPalsu };
declare global {
  interface Window {
    ARR: typeof ARR;
  }
}
window.ARR = ARR;
