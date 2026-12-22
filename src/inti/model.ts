// Model data proyek ARRthistic. Murni: tanpa DOM, tanpa Tauri.

export type BarisTetap = 'teks' | 'efek' | 'overlay' | 'video2' | 'video1' | 'musik' | 'narasi';
// Baris tambahan seperti track Premiere: video3…, suara1…, efek2…
export type Baris = BarisTetap | `video${number}` | `suara${number}` | `efek${number}`;
export const URUTAN_BARIS: BarisTetap[] = ['teks', 'efek', 'overlay', 'video2', 'video1', 'musik', 'narasi']; // atas→bawah
export const POLA_BARIS = /^(teks|efek|overlay|musik|narasi|video[1-9]|suara[1-9]|efek[2-9])$/;
export type JenisBahan = 'video' | 'audio' | 'foto';

export interface InfoMedia {
  durasi: number;
  lebar: number;
  tinggi: number;
  fps: number;
  rotasi: 0 | 90 | 180 | 270;
  codecVideo: string | null;
  codecAudio: string | null;
  adaAudio: boolean;
  /** Video HDR (PQ/HLG), misalnya dari HP; diubah ke SDR BT.709 saat impor. */
  hdr?: boolean;
}

export interface Bahan {
  id: string;
  path: string;
  jenis: JenisBahan;
  info: InfoMedia;
  pathKerja: string | null; // hasil normalisasi
  pathProxy: string | null;
  /** Salinan suara yang sudah dibersihkan (untuk pratinjau), per tingkat. Dibuat ulang bila hilang. */
  pathBersih?: Partial<Record<TingkatBersih, string>>;
  hilang?: boolean;
}

/** Tingkat pengurangan desis/bising suara klip. */
export type TingkatBersih = 'ringan' | 'kuat';

export type Paskan = 'isi' | 'muat-blur' | 'muat-hitam';
export type Campur = 'normal' | 'screen' | 'overlay' | 'multiply' | 'tambah';

export interface Klip {
  id: string;
  bahanId: string;
  baris: Baris;
  mulai: number; // frame
  durasi: number; // frame
  masuk: number; // detik sumber
  kecepatan: number;
  volume: number;
  bisu: boolean;
  fadeMasuk: number; // frame
  fadeKeluar: number; // frame
  paskan: Paskan;
  campur: Campur;
  opasitas: number;
  /** Bagian gambar yang dibuang dari tiap sisi (0–0,45), arah tampilan setelah rotasi. Kosong = tanpa crop. */
  crop?: Crop;
  /** Ukuran & posisi gambar klip (seperti Scale/Position di Premiere). Kosong = 100 %, di tengah. */
  bingkai?: Bingkai;
  /** Bersihkan suara (kurangi desis/bising). Kosong = mati. */
  bersih?: TingkatBersih;
}

/** skala 1 = ukuran sesuai mode paskan; x, y = geser pusat gambar dalam pecahan lebar/tinggi layar (kanan/bawah positif). */
export interface Bingkai {
  skala: number;
  x: number;
  y: number;
}
export const SKALA_BINGKAI_MIN = 0.1;
export const SKALA_BINGKAI_MAKS = 4;
export const GESER_BINGKAI_MAKS = 2;

export interface Crop {
  kiri: number;
  kanan: number;
  atas: number;
  bawah: number;
}
/** Tiap sisi paling banyak 45 %, jadi selalu tersisa minimal 10 % gambar. */
export const CROP_MAKS_SISI = 0.45;

export type Easing = 'linear' | 'halus' | 'masuk' | 'keluar';
export type NilaiParam = number | number[] | string | { awal: number; akhir: number; easing: Easing };

export interface BalokEfek {
  id: string;
  efekId: string;
  versiEfek: number;
  mulai: number;
  durasi: number;
  nilai: Record<string, NilaiParam>;
  aktif: boolean;
  seed: number;
  baris?: Baris; // baris efek; kosong = baris Efek utama
}

export interface Transisi {
  id: string;
  efekId: string;
  baris: Baris; // baris video
  potonganDi: number;
  durasi: number;
  nilai: Record<string, NilaiParam>;
}

export interface BalokTeks {
  id: string;
  efekId: string;
  mulai: number;
  durasi: number;
  isi: string;
  isiKecil: string;
  nilai: Record<string, NilaiParam>;
  aktif: boolean;
  /** Keluarga font pilihan; kosong = ikut gaya teks. */
  font?: string;
  /** Kosong = ketebalan ikut gaya teks. */
  tebal?: boolean;
  miring?: boolean;
  /** Geser dari letak bawaan gaya, pecahan lebar (x) dan tinggi (y) layar; kosong = di letak bawaan. */
  geser?: { x: number; y: number };
}

/** Font yang dimasukkan pengguna (salinan di folder data aplikasi). */
export interface FontProyek {
  keluarga: string;
  path: string;
}

export interface Proyek {
  format: 1;
  nama: string;
  lebar: number;
  tinggi: number;
  fps: 24 | 25 | 30;
  bahan: Bahan[];
  klip: Klip[];
  efek: BalokEfek[];
  transisi: Transisi[];
  teks: BalokTeks[];
  barisMati: Baris[];
  magnet: boolean;
  baris?: Baris[]; // urutan semua baris atas→bawah; kosong = URUTAN_BARIS
  /** Volume Musik saat ada narasi (0,05–0,9). Kosong = musik tidak diturunkan. */
  duck?: number;
  /** Penanda di timeline (frame, urut naik). */
  penanda?: number[];
  font?: FontProyek[];
}

export const EKSTENSI_PROYEK = '.arrt';

export function buatProyek(nama: string, rasio: '9:16' | '16:9', fps: 24 | 25 | 30): Proyek {
  const tegak = rasio === '9:16';
  return {
    format: 1, nama, lebar: tegak ? 1080 : 1920, tinggi: tegak ? 1920 : 1080, fps,
    bahan: [], klip: [], efek: [], transisi: [], teks: [], barisMati: [], magnet: true,
  };
}

// ---- Validasi berkas proyek ----

type Hasil = { ok: true; proyek: Proyek } | { ok: false; pesan: string };

class GalatValidasi extends Error {}
const gagal = (pesan: string): never => {
  throw new GalatValidasi(pesan);
};

const objek = (x: unknown, nama: string): Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : gagal(`${nama} bukan objek`);
const daftar = (x: unknown, nama: string): unknown[] => (Array.isArray(x) ? x : gagal(`${nama} bukan daftar`));
const teks = (x: unknown, nama: string): string => (typeof x === 'string' ? x : gagal(`${nama} bukan teks`));
const benar = (x: unknown, nama: string): boolean => (typeof x === 'boolean' ? x : gagal(`${nama} bukan ya/tidak`));
function angka(x: unknown, nama: string, min = -Infinity, maks = Infinity): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return gagal(`${nama} bukan angka`);
  if (x < min || x > maks) return gagal(`${nama} di luar batas (${min}–${maks})`);
  return x;
}
const bulat = (x: unknown, nama: string, min = 0) => {
  const n = angka(x, nama, min);
  return Number.isInteger(n) ? n : gagal(`${nama} harus bilangan bulat`);
};
function salahSatu<T extends string | number>(x: unknown, pilihan: readonly T[], nama: string): T {
  return pilihan.includes(x as T) ? (x as T) : gagal(`${nama} tidak dikenal: ${String(x)}`);
}
const tunggal = (ids: string[], nama: string) => {
  if (new Set(ids).size !== ids.length) gagal(`id ${nama} ganda`);
};

function cekRentang(o: Record<string, unknown>, nama: string) {
  bulat(o.mulai, `${nama}.mulai`, 0);
  bulat(o.durasi, `${nama}.durasi`, 1);
}

function cekNilai(x: unknown, nama: string) {
  for (const [k, v] of Object.entries(objek(x, nama))) {
    if (typeof v === 'number' || typeof v === 'string') continue;
    if (Array.isArray(v) && v.every((n) => typeof n === 'number')) continue;
    const a = objek(v, `${nama}.${k}`);
    angka(a.awal, `${nama}.${k}.awal`);
    angka(a.akhir, `${nama}.${k}.akhir`);
    salahSatu(a.easing, ['linear', 'halus', 'masuk', 'keluar'] as const, `${nama}.${k}.easing`);
  }
}

// Jenis baris (salinan kecil dari inti/baris agar model tidak bergantung ke sana).
const jenisDari = (b: Baris) => (b === 'teks' ? 'teks' : b.startsWith('efek') ? 'efek' : b === 'musik' || b === 'narasi' || b.startsWith('suara') ? 'suara' : 'video');

function cekDaftarBaris(x: unknown): Baris[] {
  if (x === undefined) return URUTAN_BARIS;
  const d = daftar(x, 'baris').map((b, i) => {
    const t = teks(b, `baris[${i}]`);
    return POLA_BARIS.test(t) ? (t as Baris) : gagal(`baris[${i}] tidak dikenal: ${t}`);
  });
  if (new Set(d).size !== d.length) gagal('baris ganda');
  for (const b of URUTAN_BARIS) if (!d.includes(b)) gagal(`baris ${b} tidak ada`);
  for (const j of ['video', 'suara', 'efek']) {
    if (d.filter((b) => jenisDari(b) === j && !(URUTAN_BARIS as string[]).includes(b)).length > 6) gagal(`baris ${j} tambahan lebih dari 6`);
  }
  return d;
}

function cekProyek(x: unknown): Proyek {
  const p = objek(x, 'proyek');
  if (p.format !== 1) gagal(`Berkas proyek versi ${String(p.format)} tidak didukung versi aplikasi ini`);
  teks(p.nama, 'nama');
  bulat(p.lebar, 'lebar', 16);
  bulat(p.tinggi, 'tinggi', 16);
  salahSatu(p.fps, [24, 25, 30] as const, 'fps');
  benar(p.magnet, 'magnet');
  if (p.duck !== undefined) angka(p.duck, 'duck', 0.05, 0.9);
  if (p.penanda !== undefined) daftar(p.penanda, 'penanda').forEach((f, i) => bulat(f, `penanda[${i}]`));
  const semuaBaris = cekDaftarBaris(p.baris);
  daftar(p.barisMati, 'barisMati').forEach((b, i) => salahSatu(b, semuaBaris, `barisMati[${i}]`));
  const barisJenis = (x: unknown, jenis: string, nama: string) => {
    const b = salahSatu(x, semuaBaris, nama);
    if (jenisDari(b) !== jenis) gagal(`${nama} bukan baris ${jenis}: ${b}`);
  };

  const bahan = daftar(p.bahan, 'bahan').map((b, i) => {
    const o = objek(b, `bahan[${i}]`);
    teks(o.id, `bahan[${i}].id`);
    teks(o.path, `bahan[${i}].path`);
    salahSatu(o.jenis, ['video', 'audio', 'foto'] as const, `bahan[${i}].jenis`);
    if (o.pathKerja !== null) teks(o.pathKerja, `bahan[${i}].pathKerja`);
    if (o.pathProxy !== null) teks(o.pathProxy, `bahan[${i}].pathProxy`);
    if (o.pathBersih !== undefined) {
      const pb = objek(o.pathBersih, `bahan[${i}].pathBersih`);
      for (const [t, v] of Object.entries(pb)) {
        salahSatu(t, ['ringan', 'kuat'] as const, `bahan[${i}].pathBersih`);
        teks(v, `bahan[${i}].pathBersih.${t}`);
      }
    }
    const info = objek(o.info, `bahan[${i}].info`);
    angka(info.durasi, `bahan[${i}].info.durasi`, 0);
    bulat(info.lebar, `bahan[${i}].info.lebar`);
    bulat(info.tinggi, `bahan[${i}].info.tinggi`);
    angka(info.fps, `bahan[${i}].info.fps`, 0);
    salahSatu(info.rotasi, [0, 90, 180, 270] as const, `bahan[${i}].info.rotasi`);
    benar(info.adaAudio, `bahan[${i}].info.adaAudio`);
    if (info.hdr !== undefined) benar(info.hdr, `bahan[${i}].info.hdr`);
    return o.id as string;
  });
  tunggal(bahan, 'bahan');

  const klip = daftar(p.klip, 'klip').map((k, i) => {
    const n = `klip[${i}]`;
    const o = objek(k, n);
    teks(o.id, `${n}.id`);
    if (!bahan.includes(teks(o.bahanId, `${n}.bahanId`))) gagal(`${n} memakai bahan yang tidak ada`);
    const jb = jenisDari(salahSatu(o.baris, semuaBaris, `${n}.baris`));
    if (jb !== 'video' && jb !== 'suara') gagal(`${n}.baris harus baris video atau suara`);
    cekRentang(o, n);
    angka(o.masuk, `${n}.masuk`, 0);
    angka(o.kecepatan, `${n}.kecepatan`, 0.25, 4);
    angka(o.volume, `${n}.volume`, 0, 2);
    benar(o.bisu, `${n}.bisu`);
    bulat(o.fadeMasuk, `${n}.fadeMasuk`);
    bulat(o.fadeKeluar, `${n}.fadeKeluar`);
    salahSatu(o.paskan, ['isi', 'muat-blur', 'muat-hitam'] as const, `${n}.paskan`);
    salahSatu(o.campur, ['normal', 'screen', 'overlay', 'multiply', 'tambah'] as const, `${n}.campur`);
    angka(o.opasitas, `${n}.opasitas`, 0, 1);
    if (o.crop !== undefined) {
      const c = objek(o.crop, `${n}.crop`);
      for (const s of ['kiri', 'kanan', 'atas', 'bawah']) angka(c[s], `${n}.crop.${s}`, 0, CROP_MAKS_SISI);
    }
    if (o.bingkai !== undefined) {
      const c = objek(o.bingkai, `${n}.bingkai`);
      angka(c.skala, `${n}.bingkai.skala`, SKALA_BINGKAI_MIN, SKALA_BINGKAI_MAKS);
      angka(c.x, `${n}.bingkai.x`, -GESER_BINGKAI_MAKS, GESER_BINGKAI_MAKS);
      angka(c.y, `${n}.bingkai.y`, -GESER_BINGKAI_MAKS, GESER_BINGKAI_MAKS);
    }
    if (o.bersih !== undefined) salahSatu(o.bersih, ['ringan', 'kuat'] as const, `${n}.bersih`);
    return o.id as string;
  });

  const efek = daftar(p.efek, 'efek').map((e, i) => {
    const n = `efek[${i}]`;
    const o = objek(e, n);
    teks(o.efekId, `${n}.efekId`);
    bulat(o.versiEfek, `${n}.versiEfek`, 1);
    cekRentang(o, n);
    cekNilai(o.nilai, `${n}.nilai`);
    benar(o.aktif, `${n}.aktif`);
    angka(o.seed, `${n}.seed`);
    if (o.baris !== undefined) barisJenis(o.baris, 'efek', `${n}.baris`);
    return teks(o.id, `${n}.id`);
  });

  const transisi = daftar(p.transisi, 'transisi').map((t, i) => {
    const n = `transisi[${i}]`;
    const o = objek(t, n);
    teks(o.efekId, `${n}.efekId`);
    barisJenis(o.baris, 'video', `${n}.baris`);
    bulat(o.potonganDi, `${n}.potonganDi`);
    bulat(o.durasi, `${n}.durasi`, 1);
    cekNilai(o.nilai, `${n}.nilai`);
    return teks(o.id, `${n}.id`);
  });

  const teksBalok = daftar(p.teks, 'teks').map((t, i) => {
    const n = `teks[${i}]`;
    const o = objek(t, n);
    teks(o.efekId, `${n}.efekId`);
    cekRentang(o, n);
    teks(o.isi, `${n}.isi`);
    teks(o.isiKecil, `${n}.isiKecil`);
    cekNilai(o.nilai, `${n}.nilai`);
    benar(o.aktif, `${n}.aktif`);
    if (o.font !== undefined) teks(o.font, `${n}.font`);
    if (o.tebal !== undefined) benar(o.tebal, `${n}.tebal`);
    if (o.miring !== undefined) benar(o.miring, `${n}.miring`);
    if (o.geser !== undefined) {
      const g = objek(o.geser, `${n}.geser`);
      angka(g.x, `${n}.geser.x`, -1, 1);
      angka(g.y, `${n}.geser.y`, -1, 1);
    }
    return teks(o.id, `${n}.id`);
  });
  if (p.font !== undefined) {
    const keluarga = daftar(p.font, 'font').map((f, i) => {
      const o = objek(f, `font[${i}]`);
      teks(o.path, `font[${i}].path`);
      return teks(o.keluarga, `font[${i}].keluarga`).trim() || gagal(`font[${i}].keluarga kosong`);
    });
    tunggal(keluarga, 'font');
  }

  tunggal([...klip, ...efek, ...transisi, ...teksBalok], 'item');
  return p as unknown as Proyek;
}

export function validasiProyek(x: unknown): Hasil {
  try {
    return { ok: true, proyek: cekProyek(x) };
  } catch (e) {
    if (e instanceof GalatValidasi) return { ok: false, pesan: `Berkas proyek rusak: ${e.message}` };
    throw e;
  }
}

// ---- Path relatif terhadap folder proyek (Windows) ----

export const folderDari = (path: string) => path.slice(0, Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')));

// Bahan di dalam folder proyek (atau subfoldernya) disimpan relatif dengan '/', selain itu absolut.
// Path Windows (D:\…) memakai '\'; path HP/Android (/storage/…) memakai '/'.
const gayaWindows = (p: string) => /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\') || p.includes('\\');
export function pathRelatif(pathProyek: string, pathBahan: string): string {
  if (!gayaWindows(pathProyek)) {
    const folder = `${folderDari(pathProyek)}/`;
    return pathBahan.startsWith(folder) ? pathBahan.slice(folder.length) : pathBahan;
  }
  const folder = `${folderDari(pathProyek).replace(/\//g, '\\')}\\`;
  const bahan = pathBahan.replace(/\//g, '\\');
  if (bahan.toLowerCase().startsWith(folder.toLowerCase())) return bahan.slice(folder.length).replace(/\\/g, '/');
  return pathBahan;
}

const absolut = (p: string) => /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\') || p.startsWith('/');

export function pathAbsolut(pathProyek: string, simpanan: string): string {
  if (absolut(simpanan)) return simpanan;
  if (!gayaWindows(pathProyek)) return `${folderDari(pathProyek)}/${simpanan}`;
  return `${folderDari(pathProyek).replace(/\//g, '\\')}\\${simpanan.replace(/\//g, '\\')}`;
}
