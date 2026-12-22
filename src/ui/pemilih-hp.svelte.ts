// Di HP tidak ada jendela "Buka/Simpan" Windows: dialog berkas diganti penjelajah folder di dalam aplikasi
// (membaca folder lewat Rust; butuh izin "Akses semua file").
import type { Backend } from '../backend';
import { FOLDER_AWAL_HP } from '../platform';

export interface PermintaanPilih {
  mode: 'buka' | 'simpan';
  judul: string;
  /** Ekstensi tanpa titik, huruf kecil. Kosong = semua. */
  ekstensi: string[];
  banyak: boolean;
  namaBawaan: string;
  jawab: (paths: string[] | null) => void;
}

export const pemilih = $state<{ minta: PermintaanPilih | null }>({ minta: null });

const KUNCI_FOLDER = 'arrt-folder-hp';
export const folderTerakhir = () => {
  try {
    return localStorage.getItem(KUNCI_FOLDER) || FOLDER_AWAL_HP;
  } catch {
    return FOLDER_AWAL_HP;
  }
};
export const ingatFolder = (f: string) => {
  try {
    localStorage.setItem(KUNCI_FOLDER, f);
  } catch {
    /* tidak apa */
  }
};

const minta = (m: Omit<PermintaanPilih, 'jawab'>) =>
  new Promise<string[] | null>((jawab) => {
    pemilih.minta?.jawab(null);
    pemilih.minta = { ...m, jawab: (x) => { pemilih.minta = null; jawab(x); } };
  });

/** Ganti dialog berkas backend dengan penjelajah folder di aplikasi. */
export function pasangPemilihHp(backend: Backend) {
  backend.dialogBuka = (o) =>
    minta({ mode: 'buka', judul: o.judul, ekstensi: o.filter.flatMap((f) => f.ekstensi.map((e) => e.toLowerCase())), banyak: !!o.banyak, namaBawaan: '' });
  backend.dialogSimpan = async (o) =>
    (await minta({ mode: 'simpan', judul: o.judul, ekstensi: o.filter.flatMap((f) => f.ekstensi), banyak: false, namaBawaan: o.namaBawaan }))?.[0] ?? null;
}
