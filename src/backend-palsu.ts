// Backend di memori untuk tes dan untuk menjalankan antarmuka di browser biasa (tanpa Tauri).
import type { Backend, HasilSidecar, IsiFolder } from './backend';

const FOLDER_CACHE = 'palsu:/cache/proxy';
const POLA_ID_EFEK = /^[a-z0-9-]{2,40}$/;
const UKURAN_MAKS_EFEK = 262144;

export class BackendPalsu implements Backend {
  /** Semua "berkas" disk palsu: path → isi. */
  readonly berkas = new Map<string, Uint8Array | string>();
  pemulihan: string | null = null;
  readonly efek = new Map<string, string>();
  /** Bisa diganti di tes untuk meniru ffmpeg/ffprobe. */
  sidecar: (nama: 'ffmpeg' | 'ffprobe', args: string[]) => Promise<HasilSidecar> = async () => ({
    kode: 0,
    stdout: '',
    stderr: '',
  });
  /** Bisa diganti di tes untuk meniru proses FFmpeg panjang. */
  ffmpeg: (id: string, args: string[], durasi: number, onProgres?: (persen: number) => void) => Promise<void> =
    async (_id, _args, _durasi, onProgres) => onProgres?.(100);
  readonly dibatalkan: string[] = [];
  /** Jawaban dialog berikutnya (diisi tes). Kosong → dibatalkan (null). */
  jawabanBuka: (string[] | null)[] = [];
  jawabanSimpan: (string | null)[] = [];
  ruang = 50 * 1024 ** 3;
  private penjatuh: ((paths: string[]) => void)[] = [];
  /** Tes: tiru berkas dijatuhkan dari Explorer. */
  jatuhkan(paths: string[]) {
    for (const cb of this.penjatuh) cb(paths);
  }
  async onBerkasDijatuhkan(cb: (paths: string[]) => void): Promise<() => void> {
    this.penjatuh.push(cb);
    return () => {
      this.penjatuh = this.penjatuh.filter((x) => x !== cb);
    };
  }
  /** Folder kosong yang dibuat (folder berisi tersirat dari path berkas). */
  readonly folder = new Set<string>();
  /** Waktu ubah berkas palsu (ms); bawaan 0. */
  readonly waktu = new Map<string, number>();
  perangkat = 'Laptop uji';
  async daftarFolder(path: string): Promise<IsiFolder[]> {
    const awal = path.replace(/\/+$/, '') + '/';
    const isi = new Map<string, IsiFolder>();
    for (const p of [...this.berkas.keys(), ...this.folder]) {
      if (!p.startsWith(awal)) continue;
      const sisa = p.slice(awal.length);
      if (!sisa) continue;
      const [nama, ...lagi] = sisa.split('/');
      const folder = lagi.length > 0 || this.folder.has(p);
      if (isi.get(nama)?.folder) continue;
      const b = this.berkas.get(p);
      isi.set(nama, { nama, folder, ukuran: folder || b === undefined ? 0 : typeof b === 'string' ? b.length : b.length, waktu: this.waktu.get(p) ?? 0 });
    }
    if (!isi.size && !this.folder.has(path.replace(/\/+$/, ''))) throw new Error(`Tidak bisa membuka folder ${path}`);
    return [...isi.values()].sort((a, b) => Number(b.folder) - Number(a.folder) || a.nama.toLowerCase().localeCompare(b.nama.toLowerCase()));
  }
  async pindahBerkas(dari: string, ke: string): Promise<void> {
    await this.salinBerkas(dari, ke);
    this.berkas.delete(dari);
  }
  async salinBerkas(dari: string, ke: string): Promise<void> {
    const isi = this.berkas.get(dari);
    if (isi === undefined) throw new Error(`Berkas tidak ditemukan: ${dari}`);
    if (this.berkas.has(ke)) throw new Error(`Sudah ada: ${ke}`);
    this.berkas.set(ke, isi);
  }
  async hapusBerkas(path: string): Promise<void> {
    this.berkas.delete(path);
  }
  async buatFolder(path: string): Promise<void> {
    this.folder.add(path.replace(/\/+$/, ''));
  }
  async namaPerangkat(): Promise<string> {
    return this.perangkat;
  }
  private terbuka = new Map<number, { path: string; potong: Uint8Array[] }>();
  private berikut = 0;

  jalankanSidecar(nama: 'ffmpeg' | 'ffprobe', args: string[]): Promise<HasilSidecar> {
    return this.sidecar(nama, args);
  }
  urlDari(path: string): string {
    // Berkas biner yang ditulis aplikasi (mis. PNG warna solid) disajikan sebagai blob; selain itu path apa adanya.
    const isi = this.berkas.get(path);
    if (!(isi instanceof Uint8Array) || !isi.length) return path;
    const lama = this.blob.get(path);
    if (lama?.isi === isi) return lama.url;
    if (lama) URL.revokeObjectURL(lama.url);
    const url = URL.createObjectURL(new Blob([isi.slice()]));
    this.blob.set(path, { isi, url });
    return url;
  }
  private blob = new Map<string, { isi: Uint8Array; url: string }>();
  async dialogBuka(_o: { judul: string }): Promise<string[] | null> {
    return this.jawabanBuka.shift() ?? null;
  }
  async dialogSimpan(_o: { judul: string }): Promise<string | null> {
    return this.jawabanSimpan.shift() ?? null;
  }
  jalankanFfmpeg(id: string, args: string[], durasi: number, onProgres?: (persen: number) => void): Promise<void> {
    return this.ffmpeg(id, args, durasi, onProgres);
  }
  async batalFfmpeg(id: string): Promise<void> {
    this.dibatalkan.push(id);
  }
  async simpanProyek(path: string, isi: string): Promise<void> {
    this.berkas.set(path, isi);
  }
  async bacaProyek(path: string): Promise<string> {
    const isi = this.berkas.get(path);
    if (isi === undefined) throw new Error(`Berkas tidak ditemukan: ${path}`);
    return typeof isi === 'string' ? isi : new TextDecoder().decode(isi);
  }
  bacaTeks(path: string): Promise<string> {
    return this.bacaProyek(path);
  }
  async simpanPemulihan(isi: string): Promise<void> {
    this.pemulihan = isi;
  }
  async bacaPemulihan(): Promise<string | null> {
    return this.pemulihan;
  }
  async hapusPemulihan(): Promise<void> {
    this.pemulihan = null;
  }
  async folderCache(): Promise<string> {
    return FOLDER_CACHE;
  }
  async folderBeku(): Promise<string> {
    return 'palsu:/beku';
  }
  async ukuranCache(): Promise<number> {
    let total = 0;
    for (const [p, isi] of this.berkas) if (p.startsWith(FOLDER_CACHE + '/')) total += isi.length;
    return total;
  }
  async bersihkanCache(): Promise<number> {
    const total = await this.ukuranCache();
    for (const p of [...this.berkas.keys()]) if (p.startsWith(FOLDER_CACHE + '/')) this.berkas.delete(p);
    return total;
  }
  async ruangKosong(_path: string): Promise<number> {
    return this.ruang;
  }
  async adaBerkas(paths: string[]): Promise<boolean[]> {
    return paths.map((p) => this.berkas.has(p));
  }
  async tulisMulai(path: string): Promise<number> {
    const id = ++this.berikut;
    this.terbuka.set(id, { path, potong: [] });
    this.berkas.set(path, new Uint8Array());
    return id;
  }
  async tulisTambah(id: number, data: Uint8Array): Promise<void> {
    this.ambil(id, false).potong.push(data.slice());
  }
  async tulisSelesai(id: number): Promise<void> {
    const { path, potong } = this.ambil(id, true);
    const total = potong.reduce((n, p) => n + p.length, 0);
    const isi = new Uint8Array(total);
    let i = 0;
    for (const p of potong) {
      isi.set(p, i);
      i += p.length;
    }
    this.berkas.set(path, isi);
  }
  async tulisBatal(id: number): Promise<void> {
    this.berkas.delete(this.ambil(id, true).path);
  }
  async hapusSementara(path: string): Promise<void> {
    if (!path.includes('.arrtmp.')) throw new Error('Hanya berkas sementara yang boleh dihapus.');
    this.berkas.delete(path);
  }
  async daftarEfekPengguna(): Promise<string[]> {
    return [...this.efek.keys()].sort().map((k) => this.efek.get(k) as string);
  }
  async simpanEfekPengguna(id: string, isi: string): Promise<void> {
    this.cekIdEfek(id);
    if (isi.length > UKURAN_MAKS_EFEK) throw new Error('Efek ditolak: berkas terlalu besar (maksimal 256 KB).');
    this.efek.set(id, isi);
  }
  async hapusEfekPengguna(id: string): Promise<void> {
    this.cekIdEfek(id);
    this.efek.delete(id);
  }

  static readonly FOLDER_THUMBNAIL = 'palsu:/data/thumbnail';
  async folderThumbnail(): Promise<string> {
    return BackendPalsu.FOLDER_THUMBNAIL;
  }
  async daftarThumbnail(): Promise<string[]> {
    const awal = `${BackendPalsu.FOLDER_THUMBNAIL}/`;
    return [...this.berkas.entries()]
      .filter(([p]) => p.startsWith(awal) && /^[a-z0-9-]{2,40}\/thumbnail\.json$/.test(p.slice(awal.length)))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, isi]) => (typeof isi === 'string' ? isi : new TextDecoder().decode(isi)));
  }
  async hapusThumbnail(id: string): Promise<void> {
    if (!POLA_ID_EFEK.test(id)) throw new Error(`Thumbnail ditolak: id "${id}" tidak sah.`);
    const awal = `${BackendPalsu.FOLDER_THUMBNAIL}/${id}/`;
    for (const p of [...this.berkas.keys()]) if (p.startsWith(awal)) this.berkas.delete(p);
  }

  static readonly FOLDER_MODEL = 'palsu:/data/model';
  /** Tes: tiru unduhan model. Bawaan langsung selesai dengan 3 laporan progres. */
  unduh: (nama: string, onProgres?: (byte: number) => void) => Promise<void> = async (_n, onProgres) => {
    for (const b of [1, 2, 3]) onProgres?.(b * 1048576);
  };
  private batalModel = false;
  async adaModel(nama: string): Promise<string | null> {
    const p = `${BackendPalsu.FOLDER_MODEL}/${nama}.onnx`;
    return this.berkas.has(p) ? p : null;
  }
  async unduhModel(nama: string, onProgres?: (byte: number) => void): Promise<string> {
    if (!['isnet-anime', 'isnet-general-use'].includes(nama)) throw new Error(`Model "${nama}" tidak dikenal.`);
    this.batalModel = false;
    await this.unduh(nama, onProgres);
    if (this.batalModel) throw new Error('Unduhan dibatalkan.');
    const p = `${BackendPalsu.FOLDER_MODEL}/${nama}.onnx`;
    this.berkas.set(p, new Uint8Array([1]));
    return p;
  }
  async batalUnduh(): Promise<void> {
    this.batalModel = true;
  }

  private cekIdEfek(id: string): void {
    if (!POLA_ID_EFEK.test(id)) {
      throw new Error(`Efek ditolak: nama efek "${id}" hanya boleh huruf kecil, angka, dan tanda minus (2-40 huruf).`);
    }
  }
  private ambil(id: number, tutup: boolean) {
    const t = this.terbuka.get(id);
    if (!t) throw new Error(`Berkas ${id} tidak terbuka`);
    if (tutup) this.terbuka.delete(id);
    return t;
  }
}
