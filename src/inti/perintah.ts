// Perintah murni atas proyek + riwayat urungkan/ulangi.
// Aturan: klip di baris yang sama tidak boleh bertumpuk; balok efek dan teks boleh bertumpuk.
import { CROP_MAKS_SISI, type Bahan, type BalokEfek, type BalokTeks, type Baris, type Crop, type FontProyek, type Klip, type NilaiParam, type Proyek, type Transisi } from './model';
import { BATAS_BARIS_TAMBAHAN, barisTambahan, jenisBaris, labelBaris, namaBarisBaru, urutanBaris } from './baris';
import { akhirItem, daftarPotongan, klipBaris, potonganTerdekat, tetangga } from './timeline';
import { keFrame } from './waktu';
import { rapikanBingkai } from './bingkai';

export interface Perintah {
  nama: string;
  jalankan(p: Proyek): Proyek;
}

// Bagian DefEfek (Tugas 4) yang dibutuhkan perintah.
export interface DefEfekMinimal {
  id: string;
  versi: number;
  parameter: { id: string; bawaan: number | number[] | string }[];
}

let pembuatId: () => string = () => crypto.randomUUID();
let acak: () => number = () => Math.random();
export function aturPembuatId(fn: () => string, fnAcak: () => number = () => 0.5) {
  pembuatId = fn;
  acak = fnAcak;
}

export class Riwayat {
  private lalu: Proyek[] = [];
  private nanti: Proyek[] = [];
  private _sekarang: Proyek;
  berubah: (p: Proyek) => void = () => {};

  constructor(awal: Proyek) {
    this._sekarang = awal;
  }

  get sekarang() {
    return this._sekarang;
  }
  get bisaUrungkan() {
    return this.lalu.length > 0;
  }
  get bisaUlangi() {
    return this.nanti.length > 0;
  }

  private kunciTerakhir: string | null = null;

  // Bila perintah melempar galat, proyek tidak berubah dan galat diteruskan ke pemanggil.
  // kunciGabung: perintah berturut-turut dengan kunci sama (mis. satu kali seret) jadi satu langkah urung.
  lakukan(c: Perintah, kunciGabung?: string) {
    const baru = c.jalankan(this._sekarang);
    if (!(kunciGabung && kunciGabung === this.kunciTerakhir && this.lalu.length)) this.lalu.push(this._sekarang);
    this.kunciTerakhir = kunciGabung ?? null;
    this.nanti = [];
    this.ganti(baru);
  }

  urungkan(): boolean {
    this.kunciTerakhir = null;
    const p = this.lalu.pop();
    if (!p) return false;
    this.nanti.push(this._sekarang);
    this.ganti(p);
    return true;
  }

  ulangi(): boolean {
    this.kunciTerakhir = null;
    const p = this.nanti.pop();
    if (!p) return false;
    this.lalu.push(this._sekarang);
    this.ganti(p);
    return true;
  }

  /** Ubahan di luar riwayat (mis. salinan kecil selesai dibuat): diterapkan ke semua langkah. */
  perbaruiSemua(fn: (p: Proyek) => Proyek) {
    this.lalu = this.lalu.map(fn);
    this.nanti = this.nanti.map(fn);
    this.ganti(fn(this._sekarang));
  }

  private ganti(p: Proyek) {
    this._sekarang = p;
    this.berubah(p);
  }
}

// ---- Bantuan ----

const perintah = (nama: string, jalankan: (p: Proyek) => Proyek): Perintah => ({ nama, jalankan });

function cariKlip(p: Proyek, id: string): Klip {
  const k = p.klip.find((x) => x.id === id);
  if (!k) throw new Error('Klip tidak ditemukan');
  return k;
}

const bahanDari = (p: Proyek, k: Klip): Bahan => {
  const b = p.bahan.find((x) => x.id === k.bahanId);
  if (!b) throw new Error('Bahan klip tidak ditemukan');
  return b;
};

// Frame timeline maksimum yang bisa dipakai klip dari posisi masuknya (foto: tak terbatas).
function durasiMaks(p: Proyek, k: Klip): number {
  const b = bahanDari(p, k);
  if (b.jenis === 'foto') return Infinity;
  return Math.floor(((b.info.durasi - k.masuk) / k.kecepatan) * p.fps + 1e-6);
}

const nilaiBawaan = (def: DefEfekMinimal): Record<string, NilaiParam> =>
  Object.fromEntries(def.parameter.map((par) => [par.id, Array.isArray(par.bawaan) ? [...par.bawaan] : par.bawaan]));

const tumpuk = (a: { mulai: number; durasi: number }, b: { mulai: number; durasi: number }) =>
  a.mulai < akhirItem(b) && b.mulai < akhirItem(a);

// Posisi bebas terdekat dari `ingin` untuk item sepanjang `durasi` di baris (tanpa item `kecuali`).
function posisiBebas(p: Proyek, baris: Baris, ingin: number, durasi: number, kecuali: string): number | null {
  const lain = klipBaris(p, baris).filter((k) => k.id !== kecuali);
  const muat = (m: number) => m >= 0 && !lain.some((k) => tumpuk(k, { mulai: m, durasi }));
  if (muat(ingin)) return ingin;
  const calon = lain.flatMap((k) => [akhirItem(k), k.mulai - durasi]).filter(muat);
  if (!calon.length) return null;
  return calon.reduce((a, b) => (Math.abs(b - ingin) < Math.abs(a - ingin) ? b : a));
}

// Geser klip di baris (dan transisinya) yang mulai pada/sesudah `dari` sebanyak `geser` frame.
function dorong(p: Proyek, baris: Baris, dari: number, geser: number, kecuali: string[] = []): Proyek {
  if (geser === 0) return p;
  return {
    ...p,
    klip: p.klip.map((k) => (k.baris === baris && k.mulai >= dari && !kecuali.includes(k.id) ? { ...k, mulai: k.mulai + geser } : k)),
    transisi: p.transisi.map((t) => (t.baris === baris && t.potonganDi >= dari ? { ...t, potonganDi: t.potonganDi + geser } : t)),
  };
}

// Buang transisi yang potongannya sudah tidak ada.
function rapikanTransisi(p: Proyek): Proyek {
  const ada = new Map<Baris, number[]>();
  const potongan = (b: Baris) => ada.get(b) ?? ada.set(b, daftarPotongan(p, b)).get(b)!;
  const transisi = p.transisi.filter((t) => potongan(t.baris).includes(t.potonganDi));
  return transisi.length === p.transisi.length ? p : { ...p, transisi };
}

const gantiKlip = (p: Proyek, k: Klip): Proyek => ({ ...p, klip: p.klip.map((x) => (x.id === k.id ? k : x)) });

// ---- Perintah ----

export const tambahBahan = (b: Bahan) => perintah('Tambah bahan', (p) => ({ ...p, bahan: [...p.bahan, b] }));

export const tambahKlip = (bahanId: string, baris: Baris, mulai: number) =>
  perintah('Tambah klip', (p) => {
    const b = p.bahan.find((x) => x.id === bahanId);
    if (!b) throw new Error('Bahan tidak ditemukan');
    const durasi = b.jenis === 'foto' ? keFrame(3, p.fps) : Math.max(1, keFrame(b.info.durasi, p.fps));
    const lain = klipBaris(p, baris);
    const terisi = lain.some((k) => tumpuk(k, { mulai, durasi }));
    const klip: Klip = {
      id: pembuatId(), bahanId, baris, mulai: terisi ? Math.max(...lain.map(akhirItem)) : Math.max(0, mulai), durasi,
      masuk: 0, kecepatan: 1, volume: 1, bisu: false, fadeMasuk: 0, fadeKeluar: 0, paskan: 'isi',
      campur: baris === 'overlay' ? 'screen' : 'normal', opasitas: 1,
    };
    return { ...p, klip: [...p.klip, klip] };
  });

function belah(p: Proyek, k: Klip, frame: number): [Klip, Klip] {
  const kiri = { ...k, durasi: frame - k.mulai, fadeKeluar: 0 };
  const kanan = {
    ...k, id: pembuatId(), mulai: frame, durasi: akhirItem(k) - frame, fadeMasuk: 0,
    masuk: k.masuk + ((frame - k.mulai) / p.fps) * k.kecepatan,
  };
  return [kiri, kanan];
}

// Potong klip di baris yang dipilih (balok efek/teks tidak ikut dipotong).
export const potongDi = (frame: number, baris: Baris[] | 'semua') =>
  perintah('Potong', (p) => {
    const klip: Klip[] = [];
    for (const k of p.klip) {
      if ((baris === 'semua' || baris.includes(k.baris)) && frame > k.mulai && frame < akhirItem(k)) klip.push(...belah(p, k, frame));
      else klip.push(k);
    }
    return { ...p, klip };
  });

export const hapus = (ids: string[]) =>
  perintah('Hapus', (p) => {
    const dihapus = p.klip.filter((k) => ids.includes(k.id));
    let q: Proyek = {
      ...p,
      klip: p.klip.filter((k) => !ids.includes(k.id)),
      efek: p.efek.filter((e) => !ids.includes(e.id)),
      teks: p.teks.filter((t) => !ids.includes(t.id)),
      transisi: p.transisi.filter((t) => !ids.includes(t.id)
        && !dihapus.some((k) => k.baris === t.baris && (t.potonganDi === k.mulai || t.potonganDi === akhirItem(k)))),
    };
    // Magnet: tutup celah di Video 1, dari klip paling kanan supaya posisi tidak saling ganggu.
    if (p.magnet) {
      for (const k of dihapus.filter((x) => x.baris === 'video1').sort((a, b) => b.mulai - a.mulai)) {
        q = dorong(q, 'video1', akhirItem(k), -k.durasi);
      }
    }
    return rapikanTransisi(q);
  });

export const geser = (id: string, mulaiBaru: number, barisBaru?: Baris) =>
  perintah('Geser', (p) => {
    const efek = p.efek.find((e) => e.id === id);
    if (efek) {
      const pindah = barisBaru && jenisBaris(barisBaru) === 'efek' && urutanBaris(p).includes(barisBaru);
      const baris = pindah ? (barisBaru === 'efek' ? undefined : barisBaru) : efek.baris;
      return { ...p, efek: p.efek.map((e) => (e.id === id ? { ...e, mulai: Math.max(0, mulaiBaru), baris } : e)) };
    }
    const teks = p.teks.find((t) => t.id === id);
    if (teks) return { ...p, teks: p.teks.map((t) => (t.id === id ? { ...t, mulai: Math.max(0, mulaiBaru) } : t)) };
    const k = cariKlip(p, id);
    const baris = barisBaru ?? k.baris;
    const mulai = posisiBebas(p, baris, Math.max(0, mulaiBaru), k.durasi, id);
    if (mulai === null) return p;
    return rapikanTransisi(gantiKlip(p, { ...k, baris, mulai }));
  });

type Rentang = { id: string; mulai: number; durasi: number };

// Tarik ujung klip/balok. Klip dijepit oleh batas bahan dan tetangga; foto, efek, teks bebas.
export const trim = (id: string, sisi: 'awal' | 'akhir', frameBaru: number) =>
  perintah('Pangkas', (p) => {
    const balok: Rentang | undefined = p.efek.find((e) => e.id === id) ?? p.teks.find((t) => t.id === id);
    if (balok) {
      const akhir = akhirItem(balok);
      const ubah = sisi === 'awal'
        ? { mulai: Math.min(Math.max(0, frameBaru), akhir - 1), durasi: akhir - Math.min(Math.max(0, frameBaru), akhir - 1) }
        : { durasi: Math.max(1, frameBaru - balok.mulai) };
      return {
        ...p,
        efek: p.efek.map((e) => (e.id === id ? { ...e, ...ubah } : e)),
        teks: p.teks.map((t) => (t.id === id ? { ...t, ...ubah } : t)),
      };
    }
    const k = cariKlip(p, id);
    const { kiri, kanan } = tetangga(p, k.id);
    if (sisi === 'akhir') {
      const batas = Math.min(k.mulai + durasiMaks(p, k), kanan ? kanan.mulai : Infinity);
      const akhir = Math.max(k.mulai + 1, Math.min(frameBaru, batas));
      return rapikanTransisi(gantiKlip(p, { ...k, durasi: akhir - k.mulai }));
    }
    const b = bahanDari(p, k);
    const akhir = akhirItem(k);
    const batasBahan = b.jenis === 'foto' ? -Infinity : k.mulai - Math.floor((k.masuk / k.kecepatan) * p.fps + 1e-6);
    const mulai = Math.min(akhir - 1, Math.max(frameBaru, batasBahan, kiri ? akhirItem(kiri) : 0));
    const masuk = b.jenis === 'foto' ? 0 : Math.max(0, k.masuk + ((mulai - k.mulai) / p.fps) * k.kecepatan);
    return rapikanTransisi(gantiKlip(p, { ...k, mulai, durasi: akhir - mulai, masuk }));
  });

// Ubah properti klip. Kecepatan mengubah durasi (rentang sumber tetap); bila jadi menumpuk,
// Video 1 dengan magnet mendorong klip berikutnya, baris lain dipendekkan sampai tetangga.
/** Jepit crop ke batas; crop nol semua = tanpa crop. */
export function rapikanCrop(c: Crop | undefined): Crop | undefined {
  if (!c) return undefined;
  const sisi = (x: number) => Math.min(CROP_MAKS_SISI, Math.max(0, Number.isFinite(x) ? x : 0));
  const [kiri, kanan, atas, bawah] = [sisi(c.kiri), sisi(c.kanan), sisi(c.atas), sisi(c.bawah)];
  return kiri || kanan || atas || bawah ? { kiri, kanan, atas, bawah } : undefined;
}

export const aturKlip = (id: string, ubah: Partial<Omit<Klip, 'id' | 'bahanId' | 'baris' | 'mulai'>>) =>
  perintah('Ubah klip', (p) => {
    const k = cariKlip(p, id);
    let baru: Klip = { ...k, ...ubah };
    if ('crop' in ubah) {
      const crop = rapikanCrop(ubah.crop);
      const { crop: _lama, ...tanpa } = baru;
      void _lama;
      baru = crop ? { ...tanpa, crop } : tanpa;
    }
    if ('bingkai' in ubah) {
      const bingkai = rapikanBingkai(ubah.bingkai);
      const { bingkai: _bk, ...tanpa } = baru;
      void _bk;
      baru = bingkai ? { ...tanpa, bingkai } : tanpa;
    }
    if ('bersih' in ubah && !ubah.bersih) {
      const { bersih: _b, ...tanpa } = baru;
      void _b;
      baru = tanpa;
    }
    let q = p;
    if (ubah.kecepatan !== undefined && ubah.kecepatan !== k.kecepatan) {
      const durasi = Math.max(1, Math.round((k.durasi * k.kecepatan) / ubah.kecepatan));
      baru = { ...baru, durasi };
      const { kanan } = tetangga(p, k.id);
      if (kanan && k.mulai + durasi > kanan.mulai) {
        if (k.baris === 'video1' && p.magnet) q = dorong(p, 'video1', akhirItem(k), k.mulai + durasi - kanan.mulai, [k.id]);
        else baru = { ...baru, durasi: kanan.mulai - k.mulai };
      }
    }
    return rapikanTransisi(gantiKlip(q, baru));
  });

/** Ganti bahan sebuah klip (replace): posisi, panjang, dan pengaturan tetap; sumber mulai dari awal. */
export const gantiBahan = (id: string, bahanId: string) =>
  perintah('Ganti bahan', (p) => {
    const k = cariKlip(p, id);
    const b = p.bahan.find((x) => x.id === bahanId);
    if (!b) throw new Error('Bahan tidak ditemukan');
    const lama = bahanDari(p, k);
    if (lama.jenis === 'audio' && b.jenis !== 'audio') throw new Error('Klip suara hanya bisa diganti file suara.');
    if (lama.jenis !== 'audio' && b.jenis === 'audio') throw new Error('Klip video hanya bisa diganti video atau foto.');
    const { crop: _crop, ...tanpaCrop } = k;
    void _crop;
    const baru: Klip = { ...tanpaCrop, bahanId, masuk: 0, kecepatan: b.jenis === 'foto' ? 1 : k.kecepatan };
    return rapikanTransisi(gantiKlip(p, { ...baru, durasi: Math.max(1, Math.min(k.durasi, durasiMaks(p, baru))) }));
  });

export const tambahEfek = (def: DefEfekMinimal, mulai: number, durasi: number) =>
  perintah('Tambah efek', (p) => {
    const balok: BalokEfek = {
      id: pembuatId(), efekId: def.id, versiEfek: def.versi, mulai: Math.max(0, mulai), durasi: Math.max(1, durasi),
      nilai: nilaiBawaan(def), aktif: true, seed: Math.floor(acak() * 1e6),
    };
    return { ...p, efek: [...p.efek, balok] };
  });

export const tambahTeks = (def: DefEfekMinimal, mulai: number, durasi: number, isi: string, isiKecil: string) =>
  perintah('Tambah teks', (p) => {
    const balok: BalokTeks = {
      id: pembuatId(), efekId: def.id, mulai: Math.max(0, mulai), durasi: Math.max(1, durasi), isi, isiKecil,
      nilai: nilaiBawaan(def), aktif: true,
    };
    return { ...p, teks: [...p.teks, balok] };
  });

// Ubah nilai/aktif balok efek, balok teks, atau transisi.
export const aturBalok = (
  id: string,
  ubah: {
    nilai?: Record<string, NilaiParam>; aktif?: boolean; durasi?: number; isi?: string; isiKecil?: string;
    font?: string; tebal?: boolean; miring?: boolean; geser?: { x: number; y: number };
  },
) =>
  perintah('Ubah efek', (p) => ({
    ...p,
    efek: p.efek.map((e) => {
      if (e.id !== id) return e;
      const { geser: _g, ...tanpaGeser } = ubah;
      void _g;
      return { ...e, ...tanpaGeser, nilai: { ...e.nilai, ...ubah.nilai } };
    }),
    teks: p.teks.map((t) => (t.id === id ? rapikanGeser({ ...t, ...ubah, nilai: { ...t.nilai, ...ubah.nilai } }) : t)),
    transisi: p.transisi.map((t) => (t.id === id ? { ...t, nilai: { ...t.nilai, ...ubah.nilai }, durasi: ubah.durasi ?? t.durasi } : t)),
  }));

/** Geser teks dijepit ke ±1 layar dan dibulatkan; (0,0) dibuang supaya proyek tetap rapi. */
function rapikanGeser(t: BalokTeks): BalokTeks {
  if (!t.geser) return t;
  const bulat = (v: number) => Math.round(Math.min(1, Math.max(-1, v)) * 10000) / 10000;
  const x = bulat(t.geser.x);
  const y = bulat(t.geser.y);
  if (!x && !y) {
    const { geser: _g, ...tanpa } = t;
    void _g;
    return tanpa;
  }
  return { ...t, geser: { x, y } };
}

export const tambahFont = (f: FontProyek) =>
  perintah('Masukkan font', (p) => ({ ...p, font: [...(p.font ?? []).filter((x) => x.keluarga !== f.keluarga), f] }));

// Transisi dipasang di potongan (dua klip bersentuhan) terdekat dari frame pada baris itu.
export const tambahTransisi = (def: DefEfekMinimal, baris: Baris, frame: number) =>
  perintah('Tambah transisi', (p) => {
    const cut = potonganTerdekat(p, baris, frame, Infinity);
    if (cut === null) throw new Error(alasanTanpaPotongan(p, baris));
    const kiri = klipBaris(p, baris).find((k) => akhirItem(k) === cut)!;
    const kanan = klipBaris(p, baris).find((k) => k.mulai === cut)!;
    const durasi = Math.max(1, Math.min(keFrame(0.5, p.fps), kiri.durasi, kanan.durasi));
    const t: Transisi = { id: pembuatId(), efekId: def.id, baris, potonganDi: cut, durasi, nilai: nilaiBawaan(def) };
    return { ...p, transisi: [...p.transisi.filter((x) => !(x.baris === baris && x.potonganDi === cut)), t] };
  });

function alasanTanpaPotongan(p: Proyek, baris: Baris): string {
  const nama = labelBaris(baris);
  const n = klipBaris(p, baris).length;
  if (n === 0) return `Baris ${nama} belum ada klip. Transisi butuh dua klip yang menempel.`;
  if (n === 1) return `Baris ${nama} baru ada 1 klip. Belah klip (P) atau taruh klip kedua tepat di ujungnya, lalu pasang transisi.`;
  return `Klip di baris ${nama} masih ada celah, belum menempel. Geser klip sampai menempel, lalu pasang transisi.`;
}

// Bekukan frame: belah klip, sisipkan foto 3 detik, dorong sisa baris ke kanan.
export const bekukanFrame = (klipId: string, frame: number, bahanFoto: Bahan) =>
  perintah('Bekukan frame', (p) => {
    const k = cariKlip(p, klipId);
    if (frame <= k.mulai || frame >= akhirItem(k)) throw new Error('Letakkan playhead di dalam klip yang dipilih.');
    const durasi = keFrame(3, p.fps);
    const [kiri, kanan] = belah(p, k, frame);
    let q: Proyek = { ...p, bahan: [...p.bahan, bahanFoto], klip: p.klip.filter((x) => x.id !== k.id) };
    q = dorong(q, k.baris, frame, durasi);
    const foto: Klip = { ...kiri, id: pembuatId(), bahanId: bahanFoto.id, mulai: frame, durasi, masuk: 0, kecepatan: 1, fadeMasuk: 0, fadeKeluar: 0 };
    return { ...q, klip: [...q.klip, kiri, foto, { ...kanan, mulai: frame + durasi }] };
  });

export const aturBaris = (baris: Baris, mati: boolean) =>
  perintah(mati ? 'Matikan baris' : 'Nyalakan baris', (p) => ({
    ...p, barisMati: mati ? [...new Set([...p.barisMati, baris])] : p.barisMati.filter((b) => b !== baris),
  }));

// ---- Musik turun saat narasi, penanda ----

export const aturDuck = (level: number | undefined) =>
  perintah('Musik turun saat narasi', (p) => {
    const { duck: _lama, ...tanpa } = p;
    void _lama;
    return level === undefined ? tanpa : { ...tanpa, duck: Math.min(0.9, Math.max(0.05, level)) };
  });

/** Tambah penanda di frame; bila sudah ada, hapus. */
export const aturPenanda = (frame: number) =>
  perintah('Penanda', (p) => {
    const f = Math.max(0, Math.round(frame));
    const lama = p.penanda ?? [];
    const baru = lama.includes(f) ? lama.filter((x) => x !== f) : [...lama, f].sort((a, b) => a - b);
    const { penanda: _lama, ...tanpa } = p;
    void _lama;
    return baru.length ? { ...tanpa, penanda: baru } : tanpa;
  });

// ---- Salin, tempel, duplikat, hapus sambil merapatkan ----

/** Isi papan salin: salinan klip/efek/teks beserta posisi aslinya. */
export interface Salinan {
  mulai: number;
  klip: Klip[];
  efek: BalokEfek[];
  teks: BalokTeks[];
}

export function salinItem(p: Proyek, ids: string[]): Salinan {
  const klip = p.klip.filter((k) => ids.includes(k.id));
  const efek = p.efek.filter((e) => ids.includes(e.id));
  const teks = p.teks.filter((t) => ids.includes(t.id));
  const semua = [...klip, ...efek, ...teks];
  return { mulai: semua.length ? Math.min(...semua.map((x) => x.mulai)) : 0, klip, efek, teks };
}

/**
 * Tempel salinan mulai di frame. Klip disisipkan di barisnya: klip yang ada di titik sisip atau sesudahnya
 * didorong ke kanan bila bertabrakan. Titik sisip di tengah klip ditolak. Efek dan teks boleh bertumpuk.
 */
export const tempel = (s: Salinan, frame: number) =>
  perintah('Tempel', (p) => {
    const geser = Math.max(0, Math.round(frame)) - s.mulai;
    const urut = urutanBaris(p);
    let q = p;
    const klipBaru: Klip[] = [];
    for (const baris of [...new Set(s.klip.map((k) => k.baris))]) {
      if (!urut.includes(baris)) throw new Error(`Baris ${baris} sudah tidak ada.`);
      const isi = s.klip.filter((k) => k.baris === baris).map((k) => ({ ...k, id: pembuatId(), mulai: k.mulai + geser }));
      const awal = Math.min(...isi.map((k) => k.mulai));
      const akhir = Math.max(...isi.map(akhirItem));
      const ada = klipBaris(q, baris);
      if (ada.some((k) => k.mulai < awal && akhirItem(k) > awal)) {
        throw new Error('Playhead ada di tengah klip. Pindahkan playhead ke ujung klip atau ke bagian kosong.');
      }
      if (ada.some((k) => k.mulai < akhir && akhirItem(k) > awal)) q = dorong(q, baris, awal, akhir - awal);
      klipBaru.push(...isi);
    }
    const efek = s.efek.map((e) => {
      const b: BalokEfek = { ...e, id: pembuatId(), mulai: e.mulai + geser };
      if (b.baris && !urut.includes(b.baris)) delete b.baris;
      return b;
    });
    const teks = s.teks.map((t) => ({ ...t, id: pembuatId(), mulai: t.mulai + geser }));
    return { ...q, klip: [...q.klip, ...klipBaru], efek: [...q.efek, ...efek], teks: [...q.teks, ...teks] };
  });

/** Duplikat: tempel salinan tepat sesudah ujung yang dipilih. */
export const duplikat = (ids: string[]) =>
  perintah('Duplikat', (p) => {
    const s = salinItem(p, ids);
    const semua = [...s.klip, ...s.efek, ...s.teks];
    if (!semua.length) return p;
    return tempel(s, Math.max(...semua.map(akhirItem))).jalankan(p);
  });

/** Hapus lalu geser klip sesudahnya di baris yang sama untuk menutup celah. */
export const hapusRapat = (ids: string[]) =>
  perintah('Hapus dan rapatkan', (p) => {
    const dihapus = p.klip.filter((k) => ids.includes(k.id)).sort((a, b) => b.mulai - a.mulai);
    let q = hapus(ids).jalankan(p);
    for (const k of dihapus) {
      if (k.baris === 'video1' && p.magnet) continue; // sudah dirapatkan oleh magnet
      q = dorong(q, k.baris, akhirItem(k), -k.durasi);
    }
    return rapikanTransisi(q);
  });

// ---- Baris tambahan (seperti track Premiere) ----

export const tambahBaris = (jenis: 'video' | 'suara' | 'efek') =>
  perintah(`Tambah baris ${jenis}`, (p) => {
    const urut = [...urutanBaris(p)];
    const baru = namaBarisBaru(p, jenis);
    if (!baru) throw new Error(`Baris ${jenis} tambahan paling banyak ${BATAS_BARIS_TAMBAHAN}.`);
    if (jenis === 'video') {
      // Di atas baris video tertinggi (Overlay tetap paling atas).
      urut.splice(urut.findIndex((b) => /^video\d+$/.test(b)), 0, baru);
    } else if (jenis === 'suara') {
      const akhir = urut.reduce((i, b, j) => (jenisBaris(b) === 'suara' ? j : i), -1);
      urut.splice(akhir + 1, 0, baru);
    } else {
      urut.splice(urut.indexOf('overlay') + 1, 0, baru);
    }
    return { ...p, baris: urut };
  });

export const hapusBaris = (baris: Baris) =>
  perintah('Hapus baris', (p) => {
    if (!barisTambahan(baris) || !urutanBaris(p).includes(baris)) throw new Error('Hanya baris tambahan yang bisa dihapus.');
    return {
      ...p,
      baris: urutanBaris(p).filter((b) => b !== baris),
      klip: p.klip.filter((k) => k.baris !== baris),
      efek: p.efek.filter((e) => e.baris !== baris),
      transisi: p.transisi.filter((t) => t.baris !== baris),
      barisMati: p.barisMati.filter((b) => b !== baris),
    };
  });

/** Pindahkan baris efek tambahan naik (−1) atau turun (+1): tetap di bawah Efek utama dan di atas Video 1. */
export const pindahBaris = (baris: Baris, arah: -1 | 1) =>
  perintah('Pindah baris', (p) => {
    if (jenisBaris(baris) !== 'efek' || !barisTambahan(baris)) throw new Error('Hanya baris efek tambahan yang bisa dipindah.');
    const urut = [...urutanBaris(p)];
    const i = urut.indexOf(baris);
    const j = i + arah;
    if (i < 0 || j <= urut.indexOf('efek') || j >= urut.indexOf('video1')) return p;
    [urut[i], urut[j]] = [urut[j], urut[i]];
    return { ...p, baris: urut };
  });

/** Beberapa perintah sebagai satu langkah riwayat. */
export const gabung = (nama: string, daftar: Perintah[]): Perintah => ({
  nama,
  jalankan: (p) => daftar.reduce((q, c) => c.jalankan(q), p),
});

export const aturMagnet = (aktif: boolean) => perintah('Magnet', (p) => ({ ...p, magnet: aktif }));

// ---- Bahan: hapus, isi gambar pengganti, geser isi klip, salin efek klip ----

/** Gambar pengganti shotlist dibuat aplikasi dengan nama berkas "pengganti-…png". */
export const adalahPengganti = (b: Pick<Bahan, 'path' | 'jenis'> | undefined): boolean =>
  !!b && b.jenis === 'foto' && /(^|[\\/])pengganti-[^\\/]*\.png$/i.test(b.path);

/** Hapus bahan dari daftar beserta semua klip yang memakainya (satu langkah urung). */
export const hapusBahan = (bahanId: string) =>
  perintah('Hapus bahan', (p) => {
    if (!p.bahan.some((b) => b.id === bahanId)) throw new Error('Bahan tidak ditemukan');
    const ids = p.klip.filter((k) => k.bahanId === bahanId).map((k) => k.id);
    const q = ids.length ? hapus(ids).jalankan(p) : p;
    return { ...q, bahan: q.bahan.filter((b) => b.id !== bahanId) };
  });

/** Pengaturan klip yang ikut disalin "Salin efek". */
export const SETELAN_KLIP = ['kecepatan', 'volume', 'bisu', 'fadeMasuk', 'fadeKeluar', 'paskan', 'campur', 'opasitas', 'crop', 'bingkai', 'bersih'] as const;
export type SetelanKlip = Partial<Pick<Klip, (typeof SETELAN_KLIP)[number]>>;

/**
 * Isi gambar pengganti dengan footage. Sumber: bahan dari panel (mulai dari awal footage) atau klip yang
 * diseret dari baris lain (bagian yang sudah dipotong itu yang dipakai, klip asalnya pindah).
 * Footage lebih panjang dari shot dipotong sepanjang shot; lebih pendek: sisa shot tetap gambar pengganti,
 * jadi footage kedua bisa dijatuhkan ke sisanya.
 */
export const isiPengganti = (penggantiId: string, sumber: { bahanId: string } | { klipId: string }) =>
  perintah('Isi gambar pengganti', (p) => {
    const k = cariKlip(p, penggantiId);
    if (!adalahPengganti(bahanDari(p, k))) throw new Error('Klip tujuan bukan gambar pengganti.');
    const asal = 'klipId' in sumber ? cariKlip(p, sumber.klipId) : null;
    const bahanId = asal ? asal.bahanId : (sumber as { bahanId: string }).bahanId;
    const b = p.bahan.find((x) => x.id === bahanId);
    if (!b) throw new Error('Bahan tidak ditemukan');
    if (b.jenis === 'audio') throw new Error('Gambar pengganti hanya bisa diisi video atau foto.');
    const dasar: Klip = asal
      ? { ...asal, id: pembuatId(), baris: k.baris, mulai: k.mulai }
      : { ...k, id: pembuatId(), bahanId, masuk: 0, kecepatan: 1 };
    const panjangSumber = asal ? asal.durasi : durasiMaks(p, dasar);
    const durasi = Math.max(1, Math.min(k.durasi, panjangSumber));
    const baru: Klip = { ...dasar, durasi, fadeMasuk: Math.min(dasar.fadeMasuk, durasi), fadeKeluar: Math.min(dasar.fadeKeluar, durasi) };
    let klip = p.klip.filter((x) => x.id !== k.id && x.id !== asal?.id);
    if (durasi < k.durasi) klip = [...klip, { ...k, mulai: k.mulai + durasi, durasi: k.durasi - durasi }];
    // Transisi di ujung klip asal ikut hilang bersama klipnya.
    const transisi = asal
      ? p.transisi.filter((t) => !(t.baris === asal.baris && asal.baris !== k.baris && (t.potonganDi === asal.mulai || t.potonganDi === akhirItem(asal))))
      : p.transisi;
    return rapikanTransisi({ ...p, klip: [...klip, baru], transisi });
  });

/** Geser isi klip (slip): posisi dan panjang di timeline tetap, bagian footage yang tampil berubah. */
export const aturMasuk = (id: string, masukBaru: number) =>
  perintah('Geser isi klip', (p) => {
    const k = cariKlip(p, id);
    const b = bahanDari(p, k);
    if (b.jenis === 'foto') return p;
    const pakai = (k.durasi / p.fps) * k.kecepatan;
    const masuk = Math.min(Math.max(0, b.info.durasi - pakai), Math.max(0, masukBaru));
    return masuk === k.masuk ? p : gantiKlip(p, { ...k, masuk });
  });

/** Isi "Salin efek": pengaturan klip + balok efek di atasnya (posisi relatif 0–1 terhadap klip). */
export interface SalinanEfekKlip {
  setelan: SetelanKlip;
  balok: { efek: BalokEfek; awal: number; akhir: number }[];
}

export function salinEfekKlip(p: Proyek, klipId: string): SalinanEfekKlip {
  const k = cariKlip(p, klipId);
  const setelan: SetelanKlip = {};
  for (const kunci of SETELAN_KLIP) if (k[kunci] !== undefined) (setelan as Record<string, unknown>)[kunci] = k[kunci];
  const balok = p.efek
    .filter((e) => tumpuk(e, k))
    .map((e) => ({
      efek: e,
      awal: (Math.max(e.mulai, k.mulai) - k.mulai) / k.durasi,
      akhir: (Math.min(akhirItem(e), akhirItem(k)) - k.mulai) / k.durasi,
    }));
  return { setelan, balok };
}

const samaNilai = (a: BalokEfek, b: BalokEfek) =>
  a.efekId === b.efekId && (a.baris ?? 'efek') === (b.baris ?? 'efek') && JSON.stringify(a.nilai) === JSON.stringify(b.nilai);

/**
 * Tempel efek ke klip tujuan: pengaturan dipasang, balok efek ditaruh di atas klip dengan panjang menyesuaikan.
 * Balok yang sama persis (efek dan nilai sama) yang sudah menutupi bagian itu tidak digandakan.
 */
export const tempelEfekKlip = (s: SalinanEfekKlip, tujuanIds: string[]) =>
  perintah('Tempel efek', (p) => {
    let q = p;
    for (const id of tujuanIds) {
      // crop, bingkai, dan bersih selalu ikut dikirim: kosong di sumber berarti dimatikan juga di tujuan.
      // Klip suara tidak punya gambar, jadi crop dan bingkai tidak dipasang ke sana.
      const suara = bahanDari(q, cariKlip(q, id)).jenis === 'audio';
      const setelan: SetelanKlip = suara
        ? { ...s.setelan, bersih: s.setelan.bersih }
        : { ...s.setelan, crop: s.setelan.crop, bingkai: s.setelan.bingkai, bersih: s.setelan.bersih };
      if (suara) {
        delete setelan.crop;
        delete setelan.bingkai;
      }
      q = aturKlip(id, setelan).jalankan(q);
      const k = cariKlip(q, id); // durasi bisa berubah karena kecepatan
      const urut = urutanBaris(q);
      const efek: BalokEfek[] = [];
      for (const x of s.balok) {
        const mulai = k.mulai + Math.round(x.awal * k.durasi);
        const durasi = Math.max(1, k.mulai + Math.round(x.akhir * k.durasi) - mulai);
        const b: BalokEfek = { ...x.efek, id: pembuatId(), mulai, durasi };
        if (b.baris && !urut.includes(b.baris)) delete b.baris;
        const sudah = q.efek.some((e) => samaNilai(e, b) && e.mulai <= mulai && akhirItem(e) >= mulai + durasi);
        if (!sudah) efek.push(b);
      }
      q = { ...q, efek: [...q.efek, ...efek] };
    }
    return q;
  });
