// Sesi proyek siap HP: kunci "sedang dibuka di …", cadangan berkala, dan berkas bentrok dari Syncthing.
// Proyek biasa (tanpa folder .arrthistic) tidak disentuh.
import type { Backend } from '../backend';
import { cariKonflik, cekKunci, FOLDER_CADANGAN, isiKunci, NAMA_KUNCI, namaCadangan, pangkasCadangan, PERBARUI_KUNCI_MS, type StatusKunci } from '../inti/kunci';
import { folderDari } from '../inti/model';
import { FOLDER_DATA, gabungPath } from '../inti/siap-hp';

/** Cadangan saat simpan otomatis paling sering tiap 10 menit. */
export const JEDA_CADANGAN_MS = 600_000;

const namaDari = (path: string) => path.split(/[\\/]/).pop() ?? path;

export interface PeriksaSesi {
  siapHp: boolean;
  kunci: StatusKunci;
  /** Berkas bentrok (nama + waktu ubah ms), terbaru dulu. */
  konflik: { nama: string; waktu: number }[];
  /** Waktu ubah berkas proyek utama. */
  waktuUtama: number;
}

export class SesiProyek {
  private pewaktu: ReturnType<typeof setInterval> | null = null;
  private cadanganTerakhir = 0;
  private perangkat = '';
  siapHp = false;
  memegangKunci = false;

  constructor(
    private readonly backend: Backend,
    readonly pathProyek: string,
    private readonly sekarang: () => number = Date.now,
  ) {}

  get folder() {
    return folderDari(this.pathProyek);
  }
  get folderData() {
    return gabungPath(this.folder, FOLDER_DATA);
  }
  get pathKunci() {
    return gabungPath(this.folderData, NAMA_KUNCI);
  }

  async namaPerangkat() {
    this.perangkat ||= await this.backend.namaPerangkat().catch(() => 'Perangkat ini');
    return this.perangkat;
  }

  async periksa(): Promise<PeriksaSesi> {
    const isi = await this.backend.daftarFolder(this.folder).catch(() => []);
    this.siapHp = isi.some((x) => x.folder && x.nama === FOLDER_DATA);
    const nama = namaDari(this.pathProyek);
    const waktuUtama = isi.find((x) => x.nama === nama)?.waktu ?? 0;
    if (!this.siapHp) return { siapHp: false, kunci: { status: 'bebas' }, konflik: [], waktuUtama };
    const konflik = cariKonflik(nama, isi.map((x) => x.nama))
      .map((n) => ({ nama: n, waktu: isi.find((x) => x.nama === n)?.waktu ?? 0 }))
      .sort((a, b) => b.waktu - a.waktu);
    let teks: string | null = null;
    try {
      teks = await this.backend.bacaTeks(this.pathKunci);
    } catch {
      teks = null;
    }
    return { siapHp: true, kunci: cekKunci(teks, this.sekarang(), await this.namaPerangkat()), konflik, waktuUtama };
  }

  /** Tulis kunci milik perangkat ini dan perbarui tiap menit. */
  async ambilKunci() {
    if (!this.siapHp) return;
    const tulis = async () => {
      try {
        await this.backend.simpanProyek(this.pathKunci, isiKunci(await this.namaPerangkat(), this.sekarang()));
      } catch {
        /* folder tidak bisa ditulis: lanjut tanpa kunci */
      }
    };
    await tulis();
    this.memegangKunci = true;
    this.pewaktu ??= setInterval(tulis, PERBARUI_KUNCI_MS);
  }

  /** Hapus kunci (hanya bila milik perangkat ini). */
  async lepas() {
    if (this.pewaktu) clearInterval(this.pewaktu);
    this.pewaktu = null;
    if (!this.memegangKunci) return;
    this.memegangKunci = false;
    await this.backend.hapusBerkas(this.pathKunci).catch(() => {});
  }

  /** Salin berkas proyek saat ini ke .arrthistic/cadangan (paling sering tiap 10 menit kecuali paksa), lalu pangkas ke 20. */
  async cadangkan(paksa = false) {
    if (!this.siapHp) return;
    const t = this.sekarang();
    if (!paksa && t - this.cadanganTerakhir < JEDA_CADANGAN_MS) return;
    this.cadanganTerakhir = t;
    await this.simpanKeCadangan(this.pathProyek, namaCadangan(namaDari(this.pathProyek), t));
  }

  private async simpanKeCadangan(asal: string, nama: string, pindah = false) {
    const folder = gabungPath(this.folderData, FOLDER_CADANGAN);
    try {
      await this.backend.buatFolder(folder);
      const ke = gabungPath(folder, nama);
      if (pindah) await this.backend.pindahBerkas(asal, ke);
      else await this.backend.salinBerkas(asal, ke);
      const ada = (await this.backend.daftarFolder(folder)).map((x) => x.nama);
      for (const n of pangkasCadangan(namaDari(this.pathProyek), ada)) await this.backend.hapusBerkas(gabungPath(folder, n));
    } catch {
      /* cadangan gagal tidak boleh menghentikan pekerjaan */
    }
  }

  /**
   * Selesaikan bentrok: pilih versi yang dipakai (null = berkas utama). Versi lain dipindah ke cadangan
   * dengan nama aslinya, jadi tidak ada yang hilang.
   */
  async selesaikanKonflik(konflik: string[], pakai: string | null) {
    if (pakai) {
      await this.simpanKeCadangan(this.pathProyek, namaCadangan(namaDari(this.pathProyek), this.sekarang()));
      const isi = await this.backend.bacaTeks(gabungPath(this.folder, pakai));
      await this.backend.simpanProyek(this.pathProyek, isi);
    }
    for (const n of konflik) await this.simpanKeCadangan(gabungPath(this.folder, n), n, true);
  }
}
