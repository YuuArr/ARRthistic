// Pratinjau efek untuk galeri: efek diterapkan pada gambar contoh (public/contoh.png) di kanvas kecil.
import { buatProyek, type Bahan, type Klip, type Proyek } from '../inti/model';
import { gambarFrame, type SumberFrame } from '../render/compositor';
import { Penggambar } from '../render/gl';
import type { DefEfek } from './format';
import type { Pustaka } from './pustaka';

export const LEBAR_PRATINJAU = 240;
export const TINGGI_PRATINJAU = 426;
const DURASI = 90; // frame (3 detik pada 30 fps)

const foto = (id: string): Bahan => ({
  id, path: `/${id}.png`, jenis: 'foto', pathKerja: null, pathProxy: null,
  info: { durasi: 0, lebar: 1080, tinggi: 1920, fps: 0, rotasi: 0, codecVideo: 'png', codecAudio: null, adaAudio: false },
});
const klip = (id: string, bahanId: string, mulai: number, durasi: number): Klip => ({
  id, bahanId, baris: 'video1', mulai, durasi, masuk: 0, kecepatan: 1, volume: 1, bisu: false,
  fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi', campur: 'normal', opasitas: 1,
});
const nilaiBawaan = (def: DefEfek) => Object.fromEntries(def.parameter.map((p) => [p.id, p.bawaan]));

/** Proyek mini berisi gambar contoh + efek; mengembalikan juga frame untuk progres 0..1. */
export function proyekContoh(def: DefEfek, progres: number): { proyek: Proyek; frame: number } {
  const p: Proyek = { ...buatProyek('contoh', '9:16', 30), bahan: [foto('contoh'), foto('contoh-b')] };
  const t = Math.min(1, Math.max(0, progres));
  if (def.jenis === 'transisi') {
    const dur = 30;
    return {
      proyek: {
        ...p, klip: [klip('a', 'contoh', 0, 45), klip('b', 'contoh-b', 45, 45)],
        transisi: [{ id: 't', efekId: def.id, baris: 'video1', potonganDi: 45, durasi: dur, nilai: nilaiBawaan(def) }],
      },
      frame: 45 - dur / 2 + Math.min(dur - 1, Math.round(t * (dur - 1))),
    };
  }
  const frame = Math.min(DURASI - 1, Math.round(t * (DURASI - 1)));
  if (def.jenis === 'teks') {
    return {
      proyek: { ...p, klip: [klip('a', 'contoh', 0, DURASI)], teks: [{ id: 'x', efekId: def.id, mulai: 0, durasi: DURASI, isi: 'Contoh teks', isiKecil: 'BAB SATU', nilai: nilaiBawaan(def), aktif: true }] },
      frame,
    };
  }
  return {
    proyek: { ...p, klip: [klip('a', 'contoh', 0, DURASI)], efek: [{ id: 'e', efekId: def.id, versiEfek: def.versi, mulai: 0, durasi: DURASI, nilai: nilaiBawaan(def), aktif: true, seed: 7 }] },
    frame,
  };
}

async function muatGambar(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Satu penggambar WebGL kecil yang dipakai bergantian untuk semua kartu galeri. */
export class PratinjauEfek {
  readonly kanvas = Object.assign(document.createElement('canvas'), { width: LEBAR_PRATINJAU, height: TINGGI_PRATINJAU });
  private g: Penggambar;
  private gambar = new Map<string, HTMLImageElement>();
  private cache = new Map<string, string>();

  constructor(private pustaka: Pustaka) {
    this.g = new Penggambar(this.kanvas, LEBAR_PRATINJAU, TINGGI_PRATINJAU);
  }

  async siapkan(dasar = '') {
    for (const id of ['contoh', 'contoh-b']) this.gambar.set(`/${id}.png`, await muatGambar(`${dasar}/${id}.png`));
  }

  private sumber: SumberFrame = {
    frame: (b) => {
      const img = this.gambar.get(b.path);
      return img ? { gambar: img, rotasi: 0 } : null;
    },
  };

  /** Gambar efek pada progres tertentu ke kanvas internal; kembalikan masalah (kosong = lancar). */
  gambarKe(def: DefEfek, progres: number, tujuan?: CanvasRenderingContext2D): string[] {
    const { proyek, frame } = proyekContoh(def, progres);
    const masalah = gambarFrame(this.g, proyek, frame, this.sumber, this.pustaka, LEBAR_PRATINJAU / 1080);
    if (tujuan) tujuan.drawImage(this.kanvas, 0, 0, tujuan.canvas.width, tujuan.canvas.height);
    return masalah;
  }

  /** Gambar diam (progres 0,6) sebagai data URL, disimpan per versi efek. */
  gambarDiam(def: DefEfek): string {
    const kunci = `${def.id}@${def.versi}`;
    let url = this.cache.get(kunci);
    if (!url) {
      this.gambarKe(def, 0.6);
      url = this.kanvas.toDataURL('image/jpeg', 0.8);
      this.cache.set(kunci, url);
    }
    return url;
  }

  /** Uji kompilasi shader efek. Null = lolos. */
  uji(def: DefEfek): string | null {
    if (!def.shader) return null;
    try {
      this.g.program(`uji:${def.id}:${Date.now()}`, def.shader);
      return null;
    } catch (e) {
      return (e instanceof Error ? e.message : String(e)).replace(/^Shader gagal dikompilasi: /, '');
    }
  }

  hapus() {
    this.g.hapus();
  }
}
