// Halaman uji untuk Playwright: membuka modul render di Chromium sungguhan.
import '../../src/font.css';
import { Penggambar } from '../../src/render/gl';
import { gambarFrame, SHADER_LUT, uniformParameter, type Rotasi, type SumberFrame } from '../../src/render/compositor';
import { muatBawaan } from '../../src/efek/bawaan';
import { bacaCube } from '../../src/efek/cube';
import { PratinjauEfek, proyekContoh } from '../../src/efek/pratinjau-efek';
import { siapkanFont } from '../../src/render/font';
import { Pemutar } from '../../src/render/pemutar';
import { buatAlatEkspor } from '../../src/ekspor/alat-nyata';
import { gambarFramePng } from '../../src/ekspor/frame-gambar';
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

// ---- Efek bawaan ----
const bawaan = muatBawaan();
const pustakaBawaan = new Pustaka();
for (const d of bawaan.efek) pustakaBawaan.tambah(d, 'bawaan');

const BALIK = '#version 300 es\nprecision highp float;\nin vec2 v_uv; out vec4 warna;\nuniform sampler2D u_gambar;\nvoid main(){ warna = texture(u_gambar, vec2(v_uv.x, 1.0 - v_uv.y)); }';

type Masukan = HTMLCanvasElement | HTMLImageElement;

/** Jalankan shader efek bawaan langsung (progres & nilai persis). Piksel RGBA dari kiri atas. */
function renderShader(o: { id: string; progres: number; nilai?: Record<string, number | number[] | string>; a: Masukan; b?: Masukan; lebar: number; tinggi: number; waktu?: number; seed?: number }) {
  const def = pustakaBawaan.dapat(o.id);
  if (!def?.shader) throw new Error(`efek ${o.id} tanpa shader`);
  const c = document.createElement('canvas');
  const g = new Penggambar(c, o.lebar, o.tinggi);
  const masuk = (m: Masukan, k: string) => {
    const f = g.ambilFbo();
    g.gambar('balik', BALIK, { u_gambar: g.teksturDari(m, k) }, f);
    return f;
  };
  const fa = masuk(o.a, 'a');
  const fb = o.b ? masuk(o.b, 'b') : fa;
  const nilai = { ...Object.fromEntries(def.parameter.map((p) => [p.id, p.bawaan])), ...o.nilai };
  const lut = def.lut ? bacaCube(def.lut) : null;
  g.gambar(`efek:${def.id}`, def.shader, {
    ...uniformParameter(def, nilai), u_resolusi: [o.lebar, o.tinggi], u_progres: o.progres, u_waktu: o.waktu ?? o.progres * 3, u_seed: o.seed ?? 7,
    u_sumber: fa.tekstur, u_tujuan: fb.tekstur,
    u_lut: lut ? g.tekstur3d(`lut:${def.id}`, lut.ukuran, lut.data) : null, u_lutUkuran: lut?.ukuran ?? 0,
  }, null);
  const data = Array.from(g.bacaPiksel(0, 0, o.lebar, o.tinggi));
  g.hapus();
  return data;
}

let pratinjau: PratinjauEfek | null = null;
/** Render efek bawaan lewat jalur penuh (gambarFrame) pada gambar contoh 108×192. */
async function renderBawaan(id: string, progres: number) {
  if (!pratinjau) {
    pratinjau = new PratinjauEfek(pustakaBawaan);
    await pratinjau.siapkan();
    await siapkanFont();
  }
  const def = pustakaBawaan.dapat(id)!;
  const masalah = pratinjau.gambarKe(def, progres);
  const ctx = pratinjau.kanvas.getContext('webgl2')!;
  const data = new Uint8Array(pratinjau.kanvas.width * pratinjau.kanvas.height * 4);
  ctx.readPixels(0, 0, pratinjau.kanvas.width, pratinjau.kanvas.height, ctx.RGBA, ctx.UNSIGNED_BYTE, data);
  let jumlah = 0;
  let terang = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    jumlah += y;
    if (y > 8) terang++;
  }
  return { masalah, rataLuma: jumlah / (data.length / 4), bagianTerang: terang / (data.length / 4), uji: pratinjau.uji(def) };
}

async function gambarContoh(): Promise<HTMLImageElement[]> {
  return Promise.all(['/contoh.png', '/contoh-b.png'].map(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }));
}

const ARR = {
  bawaan, renderShader, renderBawaan, gambarContoh, proyekContoh, Penggambar, render, kanvas, bahan, klip, efek, SHADER_LUT, siapkanFont, Pemutar, SumberPratinjau, Pustaka, gambarFrame, buatProyek, buatAlatEkspor, eksporProyek, BackendPalsu, gambarFramePng };
declare global {
  interface Window {
    ARR: typeof ARR;
  }
}
window.ARR = ARR;
