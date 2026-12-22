// Jembatan ke backend Rust (Tauri). Di luar Tauri (tes, browser biasa) dipakai backend palsu di memori.
import { Channel, convertFileSrc, invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { BackendPalsu } from './backend-palsu';

export interface HasilSidecar {
  kode: number;
  stdout: string;
  stderr: string;
}

export interface FilterBerkas {
  nama: string;
  ekstensi: string[]; // tanpa titik, mis. ['mp4']
}

export interface Backend {
  /** URL yang bisa dimuat <video>/<img>/fetch untuk berkas lokal. */
  urlDari(path: string): string;
  dialogBuka(o: { judul: string; filter: FilterBerkas[]; banyak?: boolean }): Promise<string[] | null>;
  dialogSimpan(o: { judul: string; namaBawaan: string; filter: FilterBerkas[] }): Promise<string | null>;
  jalankanSidecar(nama: 'ffmpeg' | 'ffprobe', args: string[]): Promise<HasilSidecar>;
  /** Proses FFmpeg panjang dengan progres (0–100). Gagal/dibatalkan → Promise ditolak. */
  jalankanFfmpeg(id: string, args: string[], durasi: number, onProgres?: (persen: number) => void): Promise<void>;
  batalFfmpeg(id: string): Promise<void>;
  simpanProyek(path: string, isi: string): Promise<void>;
  bacaProyek(path: string): Promise<string>;
  /** Baca berkas teks apa pun (.efek, .cube). */
  bacaTeks(path: string): Promise<string>;
  simpanPemulihan(isi: string): Promise<void>;
  bacaPemulihan(): Promise<string | null>;
  hapusPemulihan(): Promise<void>;
  folderCache(): Promise<string>;
  /** Folder gambar "bekukan frame" (tidak ikut dibersihkan bersama cache). */
  folderBeku(): Promise<string>;
  ukuranCache(): Promise<number>;
  /** Mengembalikan jumlah byte yang dihapus. */
  bersihkanCache(): Promise<number>;
  ruangKosong(path: string): Promise<number>;
  adaBerkas(paths: string[]): Promise<boolean[]>;
  tulisMulai(path: string): Promise<number>;
  tulisTambah(id: number, data: Uint8Array): Promise<void>;
  tulisSelesai(id: number): Promise<void>;
  /** Menutup dan menghapus berkas setengah jadi. */
  tulisBatal(id: number): Promise<void>;
  /** Hapus berkas sementara ekspor (hanya nama berisi ".arrtmp."). Tidak ada = sukses. */
  hapusSementara(path: string): Promise<void>;
  daftarEfekPengguna(): Promise<string[]>;
  simpanEfekPengguna(id: string, isi: string): Promise<void>;
  hapusEfekPengguna(id: string): Promise<void>;
  /** <data aplikasi>/thumbnail, dibuat bila belum ada. */
  folderThumbnail(): Promise<string>;
  /** Isi tiap <id>/thumbnail.json. */
  daftarThumbnail(): Promise<string[]>;
  /** Hapus folder <id> beserta isinya. */
  hapusThumbnail(id: string): Promise<void>;
  /** Path model AI di <data aplikasi>/model bila sudah diunduh, null bila belum. */
  adaModel(nama: string): Promise<string | null>;
  /** Unduh model AI sekali (ratusan MB). onProgres menerima byte yang sudah masuk. Mengembalikan path. */
  unduhModel(nama: string, onProgres?: (byte: number) => void): Promise<string>;
  /** Hentikan unduhan model yang sedang berjalan; unduhModel lalu gagal "Unduhan dibatalkan." */
  batalUnduh(): Promise<void>;
  /** Berkas dari Windows Explorer dijatuhkan ke jendela. Mengembalikan fungsi pelepas. */
  onBerkasDijatuhkan(cb: (paths: string[]) => void): Promise<() => void>;
  /** Isi folder (subfolder dulu, lalu nama). */
  daftarFolder(path: string): Promise<IsiFolder[]>;
  /** Pindah berkas (tujuan yang sudah ada tidak ditimpa; folder tujuan dibuat). */
  pindahBerkas(dari: string, ke: string): Promise<void>;
  salinBerkas(dari: string, ke: string): Promise<void>;
  /** Hapus satu berkas; yang tidak ada bukan galat. */
  hapusBerkas(path: string): Promise<void>;
  buatFolder(path: string): Promise<void>;
  /** Nama perangkat untuk kunci proyek ("HP" di Android, nama komputer di Windows). */
  namaPerangkat(): Promise<string>;
}

export interface IsiFolder {
  nama: string;
  folder: boolean;
  ukuran: number;
  /** Milidetik sejak 1970. */
  waktu: number;
}

const filterTauri = (f: FilterBerkas[]) => f.map((x) => ({ name: x.nama, extensions: x.ekstensi }));

export const backendTauri: Backend = {
  urlDari: (path) => convertFileSrc(path),
  async dialogBuka(o) {
    const hasil = await open({ title: o.judul, filters: filterTauri(o.filter), multiple: o.banyak ?? false, directory: false });
    if (hasil === null) return null;
    return Array.isArray(hasil) ? hasil : [hasil];
  },
  dialogSimpan: (o) => save({ title: o.judul, defaultPath: o.namaBawaan, filters: filterTauri(o.filter) }),
  jalankanSidecar: (nama, args) => invoke<HasilSidecar>('jalankan_sidecar', { nama, args }),
  async jalankanFfmpeg(id, args, durasi, onProgres) {
    const lepas = await listen<{ id: string; persen: number }>('ffmpeg://progres', (e) => {
      if (e.payload.id === id) onProgres?.(e.payload.persen);
    });
    try {
      await invoke('jalankan_ffmpeg', { id, args, durasi });
    } finally {
      lepas();
    }
  },
  batalFfmpeg: (id) => invoke('batal_ffmpeg', { id }),
  simpanProyek: (path, isi) => invoke('simpan_proyek', { path, isi }),
  bacaProyek: (path) => invoke<string>('baca_proyek', { path }),
  bacaTeks: (path) => invoke<string>('baca_proyek', { path }),
  simpanPemulihan: (isi) => invoke('simpan_pemulihan', { isi }),
  bacaPemulihan: () => invoke<string | null>('baca_pemulihan'),
  hapusPemulihan: () => invoke('hapus_pemulihan'),
  folderCache: () => invoke<string>('folder_cache'),
  folderBeku: () => invoke<string>('folder_beku'),
  ukuranCache: () => invoke<number>('ukuran_cache'),
  bersihkanCache: () => invoke<number>('bersihkan_cache'),
  ruangKosong: (path) => invoke<number>('ruang_kosong', { path }),
  adaBerkas: (paths) => invoke<boolean[]>('ada_berkas', { paths }),
  tulisMulai: (path) => invoke<number>('tulis_mulai', { path }),
  // Byte mentah, bukan JSON: jauh lebih cepat untuk data video.
  tulisTambah: (id, data) => invoke('tulis_tambah', data, { headers: { 'x-id': String(id) } }),
  tulisSelesai: (id) => invoke('tulis_selesai', { id }),
  tulisBatal: (id) => invoke('tulis_batal', { id }),
  hapusSementara: (path) => invoke('hapus_sementara', { path }),
  daftarEfekPengguna: () => invoke<string[]>('daftar_efek_pengguna'),
  simpanEfekPengguna: (id, isi) => invoke('simpan_efek_pengguna', { id, isi }),
  hapusEfekPengguna: (id) => invoke('hapus_efek_pengguna', { id }),
  folderThumbnail: () => invoke<string>('folder_thumbnail'),
  daftarThumbnail: () => invoke<string[]>('daftar_thumbnail'),
  hapusThumbnail: (id) => invoke('hapus_thumbnail', { id }),
  adaModel: (nama) => invoke<string | null>('ada_model', { nama }),
  unduhModel: (nama, onProgres) => {
    const saluran = new Channel<number>();
    saluran.onmessage = (n) => onProgres?.(n);
    return invoke<string>('unduh_model', { nama, onProgres: saluran });
  },
  batalUnduh: () => invoke('batal_unduh'),
  // Tauri menangkap seret-jatuh berkas dari OS (HTML5 drag-drop jadi mati; seret internal pakai pointer).
  daftarFolder: (path) => invoke<IsiFolder[]>('daftar_folder', { path }),
  pindahBerkas: (dari, ke) => invoke('pindah_berkas', { dari, ke }),
  salinBerkas: (dari, ke) => invoke('salin_berkas', { dari, ke }),
  hapusBerkas: (path) => invoke('hapus_berkas', { path }),
  buatFolder: (path) => invoke('buat_folder', { path }),
  namaPerangkat: () => invoke<string>('perangkat'),
  onBerkasDijatuhkan: (cb) =>
    getCurrentWebview().onDragDropEvent((e) => {
      if (e.payload.type === 'drop' && e.payload.paths.length) cb(e.payload.paths);
    }),
};

export function adaTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

let palsu: BackendPalsu | null = null;

export function dapatBackend(): Backend {
  if (adaTauri()) return backendTauri;
  palsu ??= new BackendPalsu();
  return palsu;
}
