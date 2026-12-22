// "📱 Siapkan untuk HP": semua bahan, salinan kerja, dan proxy masuk ke folder proyek,
// supaya satu folder (disinkron Syncthing) cukup untuk membuka proyek di HP.
import { folderDari, type Bahan, type Proyek } from './model';

/** Folder data aplikasi di dalam folder proyek (proxy, gelombang, cadangan, kunci). */
export const FOLDER_DATA = '.arrthistic';
export const FOLDER_BAHAN = 'bahan';
export const FOLDER_DARI_HP = 'dari-hp';

const pemisah = (folder: string) => (folder.includes('\\') || /^[A-Za-z]:/.test(folder) ? '\\' : '/');

export function gabungPath(folder: string, ...bagian: string[]): string {
  const s = pemisah(folder);
  return [folder.replace(/[\\/]+$/, ''), ...bagian].join(s);
}

const namaBerkas = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** Path ada di dalam folder (huruf besar/kecil diabaikan untuk path Windows). */
export function diDalam(folder: string, path: string): boolean {
  const s = pemisah(folder);
  const f = folder.replace(/[\\/]+$/, '') + s;
  const norm = (x: string) => (s === '\\' ? x.replace(/\//g, '\\').toLowerCase() : x);
  return norm(path).startsWith(norm(f));
}

/** Nama yang belum dipakai: a.mp4, a-2.mp4, a-3.mp4 … (dipakai = huruf kecil). */
export function namaUnik(nama: string, dipakai: Set<string>): string {
  const titik = nama.lastIndexOf('.');
  const dasar = titik > 0 ? nama.slice(0, titik) : nama;
  const ekor = titik > 0 ? nama.slice(titik) : '';
  let calon = nama;
  for (let n = 2; dipakai.has(calon.toLowerCase()); n++) calon = `${dasar}-${n}${ekor}`;
  dipakai.add(calon.toLowerCase());
  return calon;
}

export interface LangkahSiap {
  dari: string;
  ke: string;
  /** bahan: footage/foto/suara pemilik (dipindah atau disalin sesuai pilihan); data: salinan kerja/proxy (selalu dipindah). */
  jenis: 'bahan' | 'data';
}

/**
 * Rencana memindahkan isi proyek ke folder proyek. Tidak menyentuh disk.
 * namaAda: nama berkas yang sudah ada di folder bahan/ (huruf kecil).
 */
export function rencanaSiapHp(p: Proyek, pathProyek: string, namaAda: Set<string>): { langkah: LangkahSiap[]; proyek: Proyek } {
  const folder = folderDari(pathProyek);
  const dipakai = new Set([...namaAda].map((x) => x.toLowerCase()));
  const langkah: LangkahSiap[] = [];
  const bahan = p.bahan.map((b): Bahan => {
    let baru = b;
    if (!diDalam(folder, b.path)) {
      const ke = gabungPath(folder, FOLDER_BAHAN, namaUnik(namaBerkas(b.path), dipakai));
      langkah.push({ dari: b.path, ke, jenis: 'bahan' });
      baru = { ...baru, path: ke };
    }
    if (b.pathKerja && !diDalam(folder, b.pathKerja)) {
      const ke = gabungPath(folder, FOLDER_DATA, 'kerja', `${b.id}-kerja.mp4`);
      langkah.push({ dari: b.pathKerja, ke, jenis: 'data' });
      baru = { ...baru, pathKerja: ke };
    }
    if (b.pathProxy && !diDalam(folder, b.pathProxy)) {
      const ke = gabungPath(folder, FOLDER_DATA, 'proxy', `${b.id}-proxy.mp4`);
      langkah.push({ dari: b.pathProxy, ke, jenis: 'data' });
      baru = { ...baru, pathProxy: ke };
    }
    return baru;
  });
  return { langkah, proyek: { ...p, bahan } };
}
