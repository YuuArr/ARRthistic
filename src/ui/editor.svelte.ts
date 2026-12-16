// Keadaan editor yang dibagi semua panel: proyek (lewat riwayat), pilihan, playhead, status bahan, pesan.
/* eslint-disable svelte/prefer-svelte-reactivity -- Set di sini hanya lokal sementara dalam fungsi, bukan keadaan tampilan. */
import type { Backend } from '../backend';
import type { Kemampuan } from '../cek/cek';
import type { DefEfek } from '../efek/format';
import type { Pustaka } from '../efek/pustaka';
import type { Bahan, Baris, Proyek } from '../inti/model';
import { validasiEfek } from '../efek/format';
import { buatResep, pasangBerkas, type UjiShader } from '../efek/pasang';
import { keTeksProyek } from '../inti/simpan';
import {
  aturBalok, aturKlip, gabung, hapus, potongDi, Riwayat, tambahBahan, tambahEfek, tambahKlip, tambahTeks, tambahTransisi, type Perintah,
} from '../inti/perintah';
import { akhirItem, akhirProyek, klipBaris } from '../inti/timeline';
import { argsGelombang } from '../media/ffmpeg-args';
import { AntreanImpor } from '../media/impor';
import type { Pemutar } from '../render/pemutar';
import { barisTransisi, barisUntukBahan, sasaranEfek, type Pilihan } from './aturan';
import { catatPakai } from './simpanan-lokal';
import { FILTER_MEDIA, FILTER_PROYEK, T } from './teks-ui';

export type StatusBahan = { tahap: 'menormalisasi' | 'menyiapkan' | 'siap'; persen: number };

export class Editor {
  proyek = $state.raw<Proyek>(null as unknown as Proyek);
  pilihan = $state.raw<Pilihan | null>(null);
  playhead = $state(0);
  pathProyek = $state<string | null>(null);
  status = $state.raw<Record<string, StatusBahan>>({});
  pesan = $state.raw<{ teks: string; galat: boolean; id: number } | null>(null);
  /** Bahan yang sedang diseret ke timeline. */
  seret = $state.raw<{ bahanId: string; x: number; y: number } | null>(null);
  pemutar = $state.raw<Pemutar | undefined>(undefined);
  /** Gambar gelombang suara per bahan (path PNG di cache); tidak disimpan di proyek. */
  gelombang = $state.raw<Record<string, string>>({});
  /** Naik tiap kali isi pustaka efek berubah (pasang, simpan resep, hapus). */
  versiPustaka = $state(0);
  /** Uji kompilasi shader (diisi App bila WebGL tersedia). */
  ujiShader: UjiShader = () => null;
  /** Naik tiap kali proyek berubah lewat riwayat (untuk simpan otomatis & tombol urung). */
  versi = $state(0);
  tersimpanDiVersi = $state(0);
  readonly riwayat: Riwayat;
  readonly antrean: AntreanImpor;
  private nomorPesan = 0;

  constructor(
    readonly backend: Backend,
    readonly pustaka: Pustaka,
    kemampuan: Kemampuan,
    awal: Proyek,
    path: string | null = null,
  ) {
    this.proyek = awal;
    this.pathProyek = path;
    this.riwayat = new Riwayat(awal);
    this.riwayat.berubah = (p) => {
      this.proyek = p;
      this.versi++;
    };
    this.antrean = new AntreanImpor(backend, kemampuan);
    this.antrean.onBahanSiap = (b) => this.perbaruiBahan(b);
    this.antrean.onGagal = (path, pesan) => this.beritahu(`${namaBerkas(path)}: ${pesan}`, true);
    this.antrean.onProgres = (id, langkah, persen) =>
      this.aturStatus(id, { tahap: langkah === 'normalisasi' ? 'menormalisasi' : 'menyiapkan', persen });
  }

  get bisaUrungkan() {
    void this.versi;
    return this.riwayat.bisaUrungkan;
  }
  get bisaUlangi() {
    void this.versi;
    return this.riwayat.bisaUlangi;
  }

  beritahu(teks: string, galat = false) {
    this.pesan = { teks, galat, id: ++this.nomorPesan };
  }

  /** Jalankan perintah; galat ditampilkan sebagai pesan, proyek tidak berubah. */
  lakukan(c: Perintah): boolean {
    try {
      this.riwayat.lakukan(c);
      this.rapikanPilihan();
      return true;
    } catch (e) {
      this.beritahu(e instanceof Error ? e.message : String(e), true);
      return false;
    }
  }

  urungkan() {
    if (this.riwayat.urungkan()) this.rapikanPilihan();
  }
  ulangi() {
    if (this.riwayat.ulangi()) this.rapikanPilihan();
  }

  async keFrame(f: number) {
    const akhir = akhirProyek(this.proyek);
    const frame = Math.min(akhir, Math.max(0, Math.round(f)));
    this.playhead = frame;
    await this.pemutar?.ke(frame);
  }

  mainJeda() {
    const p = this.pemutar;
    if (!p) return;
    if (p.berjalan) p.jeda();
    else p.main();
  }

  async pilihDanImpor() {
    const paths = await this.backend.dialogBuka({ judul: 'Masukkan file', filter: FILTER_MEDIA, banyak: true });
    if (paths?.length) await this.impor(paths);
  }

  async impor(paths: string[]) {
    const bahan = await this.antrean.impor(paths);
    for (const b of bahan) {
      this.lakukan(tambahBahan(b));
      this.aturStatus(b.id, { tahap: b.jenis === 'video' ? 'menyiapkan' : 'siap', persen: 0 });
    }
    if (bahan.length) this.beritahu(`${bahan.length} file dimasukkan.`);
    for (const b of bahan) void this.buatGelombang(b);
  }

  /** Gelombang suara untuk balok timeline. Gagal = balok tanpa gelombang (tidak mengganggu). */
  async buatGelombang(b: Bahan) {
    if (b.jenis === 'foto' || !b.info.adaAudio || this.gelombang[b.id]) return;
    try {
      const keluar = `${await this.backend.folderCache()}/${b.id}-gelombang.png`;
      const h = await this.backend.jalankanSidecar('ffmpeg', argsGelombang(b.path, keluar));
      if (h.kode === 0) this.gelombang = { ...this.gelombang, [b.id]: keluar };
    } catch {
      /* tanpa gelombang */
    }
  }

  /** Bahan dijatuhkan di timeline pada frame (dan baris bila tepat di atas baris). */
  tambahKeTimeline(bahanId: string, frame: number, mod: { shift: boolean; alt: boolean }, baris?: Baris) {
    const b = this.proyek.bahan.find((x) => x.id === bahanId);
    if (!b) return;
    const tujuan = barisUntukBahan(this.proyek, b, frame, mod, baris);
    // Rapat (magnet) aktif: klip baru di Video 1 menempel ke ujung klip terakhir, tanpa celah.
    if (tujuan === 'video1' && this.proyek.magnet) {
      const ujung = Math.max(0, ...klipBaris(this.proyek, 'video1').map(akhirItem));
      if (frame > ujung) frame = ujung;
    }
    const sebelum = new Set(this.proyek.klip.map((k) => k.id));
    if (this.lakukan(tambahKlip(bahanId, tujuan, frame))) {
      const baru = this.proyek.klip.find((k) => !sebelum.has(k.id));
      if (baru) this.pilihan = { jenis: 'klip', ids: [baru.id] };
    }
  }

  potong() {
    const pil = this.pilihan;
    const baris = pil?.jenis === 'klip' ? [...new Set(this.proyek.klip.filter((k) => pil.ids.includes(k.id)).map((k) => k.baris))] : 'semua';
    const sebelum = this.proyek.klip.length;
    this.lakukan(potongDi(this.playhead, baris));
    if (this.proyek.klip.length === sebelum) this.beritahu('Tidak ada klip di bawah playhead untuk dipotong.');
  }

  hapusPilihan() {
    if (!this.pilihan) return;
    this.lakukan(hapus(this.pilihan.ids));
    this.pilihan = null;
  }

  /** Terapkan efek/transisi/teks sesuai aturan: rentang klip terpilih atau 3 detik dari playhead. */
  terapkanEfek(def: DefEfek) {
    const p = this.proyek;
    const lama = new Set([...p.efek, ...p.teks, ...p.transisi].map((x) => x.id));
    let ok: boolean;
    if (def.jenis === 'transisi') ok = this.lakukan(tambahTransisi(def, barisTransisi(p, this.pilihan), this.playhead));
    else {
      const { mulai, durasi } = sasaranEfek(p, this.pilihan, this.playhead);
      ok = this.lakukan(def.jenis === 'teks' ? tambahTeks(def, mulai, durasi, T.teksBawaan, '') : tambahEfek(def, mulai, durasi));
    }
    if (!ok) return;
    const q = this.proyek;
    const baru = [...q.efek.map((x) => ['efek', x.id]), ...q.teks.map((x) => ['teks', x.id]), ...q.transisi.map((x) => ['transisi', x.id])]
      .find(([, id]) => !lama.has(id));
    if (baru) this.pilihan = { jenis: baru[0] as Pilihan['jenis'], ids: [baru[1]] };
    catatPakai(def.id);
  }

  /** Ubah properti semua klip terpilih sebagai satu langkah urung. */
  aturKlipTerpilih(ubah: Parameters<typeof aturKlip>[1]) {
    const pil = this.pilihan;
    if (pil?.jenis !== 'klip') return;
    this.lakukan(gabung('Ubah klip', pil.ids.map((id) => aturKlip(id, ubah))));
  }

  aturBalokTerpilih(ubah: Parameters<typeof aturBalok>[1]) {
    const pil = this.pilihan;
    if (!pil || pil.jenis === 'klip') return;
    this.lakukan(gabung('Ubah efek', pil.ids.map((id) => aturBalok(id, ubah))));
  }

  /** Pasang berkas .efek / .cube (dari dialog atau dijatuhkan dari Explorer). */
  async pasang(paths: string[]) {
    for (const path of paths) {
      const h = await pasangBerkas(path, this.backend, this.pustaka, this.ujiShader);
      if (h.ok) this.beritahu(`Efek "${h.def.nama}" dipasang. Ada di Galeri → Efek saya.`);
      else this.beritahu(h.pesan, true);
    }
    this.versiPustaka++;
  }

  /** Simpan balok efek terpilih sebagai resep "Efek saya". */
  async simpanResep(nama: string): Promise<boolean> {
    const pil = this.pilihan;
    if (pil?.jenis !== 'efek') return false;
    const balok = this.proyek.efek.filter((e) => pil.ids.includes(e.id));
    if (!balok.length) return false;
    const def = buatResep(nama, balok, this.pustaka);
    const isi = JSON.stringify(def, null, 2);
    const h = validasiEfek(isi);
    if (!h.ok) {
      this.beritahu(h.pesan, true);
      return false;
    }
    try {
      await this.backend.simpanEfekPengguna(def.id, isi);
    } catch (e) {
      this.beritahu(`Gagal menyimpan efek: ${e instanceof Error ? e.message : String(e)}`, true);
      return false;
    }
    this.pustaka.ganti(def, 'pengguna');
    this.versiPustaka++;
    this.beritahu(`"${def.nama}" disimpan di Galeri → Efek saya.`);
    return true;
  }

  async hapusEfekSaya(id: string) {
    if (this.pustaka.sumber(id) !== 'pengguna') return;
    try {
      await this.backend.hapusEfekPengguna(id);
      this.pustaka.hapus(id);
      this.versiPustaka++;
    } catch (e) {
      this.beritahu(`Gagal menghapus efek: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  }

  /** Simpan ke .arrt. Belum punya path (atau "simpan sebagai") → tanya lokasi. */
  async simpan(sebagai = false): Promise<boolean> {
    let path = sebagai ? null : this.pathProyek;
    if (!path) {
      const pilih = await this.backend.dialogSimpan({ judul: 'Simpan proyek', namaBawaan: `${this.proyek.nama || 'proyek'}.arrt`, filter: FILTER_PROYEK });
      if (!pilih) return false;
      path = pilih.toLowerCase().endsWith('.arrt') ? pilih : `${pilih}.arrt`;
    }
    try {
      await this.backend.simpanProyek(path, keTeksProyek(this.proyek, path));
      this.pathProyek = path;
      this.tersimpanDiVersi = this.versi;
      this.beritahu(`Proyek disimpan: ${namaBerkas(path)}`);
      return true;
    } catch (e) {
      this.beritahu(`Gagal menyimpan: ${e instanceof Error ? e.message : String(e)}`, true);
      return false;
    }
  }

  get adaPerubahan() {
    return this.versi !== this.tersimpanDiVersi;
  }

  /** Bahan diperbarui di luar riwayat (salinan kecil / format baru siap). */
  perbaruiBahan(b: Bahan) {
    this.riwayat.perbaruiSemua((p) => ({
      ...p,
      bahan: p.bahan.map((x) => (x.id === b.id ? { ...x, pathKerja: b.pathKerja, pathProxy: b.pathProxy, info: b.info, hilang: b.hilang } : x)),
    }));
    if (b.pathProxy) this.aturStatus(b.id, { tahap: 'siap', persen: 100 });
  }

  private aturStatus(id: string, s: StatusBahan) {
    this.status = { ...this.status, [id]: s };
  }

  private rapikanPilihan() {
    const pil = this.pilihan;
    if (!pil) return;
    const p = this.proyek;
    const ada = new Set([...p.klip, ...p.efek, ...p.teks, ...p.transisi].map((x) => x.id));
    const ids = pil.ids.filter((id) => ada.has(id));
    this.pilihan = ids.length ? { ...pil, ids } : null;
  }
}

export const namaBerkas = (path: string) => path.split(/[\\/]/).pop() ?? path;
