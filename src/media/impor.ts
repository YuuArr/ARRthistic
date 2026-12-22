// Antrean impor: probe segera (bahan langsung bisa dipakai), lalu di latar satu per satu:
// normalisasi bila format tak bisa diputar, kemudian salinan kecil (proxy) untuk pratinjau.
// Normalisasi dan proxy disimpan di folder cache; bila cache dibersihkan, keduanya dibuat ulang saat dibuka.
import type { Backend } from '../backend';
import { pilihEncoderFfmpeg, type Kemampuan } from '../cek/cek';
import type { Bahan } from '../inti/model';
import { argsNormalisasi, argsProbe, argsProxy } from './ffmpeg-args';
import { bacaProbe, perluNormalisasi } from './probe';

// Build FFmpeg LGPL tidak punya libx264; openh264 dipakai bila encoder hardware tidak ada.
const ENCODER_CADANGAN = 'libopenh264';
const BYTE_PER_DETIK = { normalisasi: (12e6 + 192e3) / 8, proxy: 2e6 / 8 };

export type LangkahImpor = 'normalisasi' | 'proxy';

export class AntreanImpor {
  onBahanSiap: (b: Bahan) => void = () => {};
  onGagal: (path: string, pesan: string) => void = () => {};
  onProgres: (bahanId: string, langkah: LangkahImpor, persen: number) => void = () => {};
  private rantai: Promise<void> = Promise.resolve();
  /** Folder keluaran normalisasi/proxy. Proyek siap HP: <proyek>/.arrthistic/{kerja,proxy}; selain itu cache. */
  folderKeluaran: (langkah: LangkahImpor) => Promise<string> = () => this.backend.folderCache();
  /** HP (tanpa FFmpeg): baca info lewat peramban, tanpa normalisasi/proxy. */
  probeTanpaFfmpeg: ((path: string) => Promise<{ jenis: Bahan['jenis']; info: Bahan['info'] }>) | null = null;
  private readonly enc: string;

  constructor(
    private readonly backend: Backend,
    private readonly kemampuan: Kemampuan,
    private readonly buatId: () => string = () => crypto.randomUUID(),
  ) {
    this.enc = pilihEncoderFfmpeg(kemampuan) ?? ENCODER_CADANGAN;
  }

  /** Mengembalikan bahan yang berhasil dibaca; yang gagal dilaporkan lewat onGagal. */
  async impor(paths: string[]): Promise<Bahan[]> {
    const hasil: Bahan[] = [];
    for (const path of paths) {
      try {
        const { jenis, info } = await this.probe(path);
        const b: Bahan = { id: this.buatId(), path, jenis, info, pathKerja: null, pathProxy: null };
        hasil.push(b);
        if (jenis === 'video' && !this.probeTanpaFfmpeg) this.antrekan(b);
      } catch (e) {
        this.onGagal(path, pesanDari(e));
      }
    }
    return hasil;
  }

  /** Buat ulang format kerja/salinan kecil untuk bahan video (mis. cache dibersihkan). */
  siapkanUlang(b: Bahan) {
    if (b.jenis === 'video' && !this.probeTanpaFfmpeg) this.antrekan({ ...b, pathKerja: null, pathProxy: null });
  }

  /** Baca jenis & info berkas tanpa mengantre apa pun (untuk mengganti berkas hilang). */
  periksa(path: string) {
    return this.probe(path);
  }

  /** Selesai saat semua normalisasi/proxy yang sudah diantrekan beres. */
  selesai(): Promise<void> {
    return this.rantai;
  }

  private antrekan(b: Bahan) {
    this.rantai = this.rantai.then(() => this.proses(b));
  }

  private async proses(awal: Bahan): Promise<void> {
    let b = awal;
    if (perluNormalisasi(b.info, b.path, this.kemampuan)) {
      const folder = await this.folderKeluaran('normalisasi');
      const keluar = `${folder}/${b.id}-kerja.mp4`;
      try {
        try {
          await this.jalankan(b, 'normalisasi', argsNormalisasi(b.path, keluar, this.enc, { hdr: b.info.hdr }), folder);
        } catch (e) {
          // Build FFmpeg tanpa zscale: tetap ubah format tanpa pemetaan HDR (warna lebih kalem, tapi bisa dipakai).
          if (!b.info.hdr) throw e;
          await this.jalankan(b, 'normalisasi', argsNormalisasi(b.path, keluar, this.enc), folder);
        }
        const { info } = await this.probe(keluar);
        b = { ...b, pathKerja: keluar, info };
        this.onBahanSiap(b);
      } catch (e) {
        this.onGagal(b.path, `Gagal mengubah format video: ${pesanDari(e)}`);
      }
    }
    const folder = await this.folderKeluaran('proxy');
    const keluar = `${folder}/${b.id}-proxy.mp4`;
    try {
      await this.jalankan(b, 'proxy', argsProxy(b.pathKerja ?? b.path, keluar, this.enc), folder);
      b = { ...b, pathProxy: keluar };
      this.onBahanSiap(b);
    } catch (e) {
      this.onGagal(b.path, `Gagal membuat salinan kecil (video tetap bisa dipakai): ${pesanDari(e)}`);
    }
  }

  private async jalankan(b: Bahan, langkah: LangkahImpor, args: string[], folder: string) {
    const perlu = b.info.durasi * BYTE_PER_DETIK[langkah] * 1.2;
    if ((await this.backend.ruangKosong(folder)) < perlu) {
      throw new Error(`Ruang disk tidak cukup (butuh sekitar ${Math.ceil(perlu / 1e6)} MB).`);
    }
    await this.backend.jalankanFfmpeg(`${b.id}-${langkah}`, args, b.info.durasi, (persen) =>
      this.onProgres(b.id, langkah, persen),
    );
  }

  private async probe(path: string) {
    if (this.probeTanpaFfmpeg) return this.probeTanpaFfmpeg(path);
    const r = await this.backend.jalankanSidecar('ffprobe', argsProbe(path));
    if (r.kode !== 0) throw new Error(`Berkas tidak bisa dibaca: ${path}`);
    return bacaProbe(r.stdout, path);
  }
}

const pesanDari = (e: unknown) => (e instanceof Error ? e.message : String(e));
