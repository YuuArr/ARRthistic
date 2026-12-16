// Jam pemutar pratinjau. Waktu diambil dari jam nyata (bukan menghitung frame), jadi bila laptop
// lambat, frame dilewati tetapi gambar tetap sinkron dengan suara.
import type { Proyek } from '../inti/model';
import { akhirProyek } from '../inti/timeline';

export type FungsiGambar = (frame: number, berjalan: boolean) => Promise<void>;

export class Pemutar {
  onFrame: (frame: number) => void = () => {};
  onBerhenti: () => void = () => {};
  /** Frame yang benar-benar tergambar per detik selama diputar (untuk mode cek). */
  fpsTerukur = 0;
  private _frame = 0;
  private _berjalan = false;
  private t0 = 0;
  private f0 = 0;
  private menggambar = false;
  private hitung: number[] = [];

  constructor(
    private readonly proyek: () => Proyek,
    private readonly gambar: FungsiGambar,
    private readonly jam: () => number = () => performance.now(),
    private readonly jadwal: (cb: () => void) => void = (cb) => requestAnimationFrame(() => cb()),
  ) {}

  get frame() {
    return this._frame;
  }
  get berjalan() {
    return this._berjalan;
  }

  main() {
    if (this._berjalan) return;
    const akhir = akhirProyek(this.proyek());
    if (akhir === 0) return;
    if (this._frame >= akhir) this._frame = 0;
    this._berjalan = true;
    this.t0 = this.jam();
    this.f0 = this._frame;
    this.hitung = [];
    this.jadwal(() => this.detak());
  }

  jeda() {
    if (!this._berjalan) return;
    this._berjalan = false;
    this.onBerhenti();
    void this.tampilkan(this._frame);
  }

  /** Pindah ke frame (dijepit 0..akhir proyek) dan gambar. */
  async ke(frame: number): Promise<void> {
    const akhir = akhirProyek(this.proyek());
    const f = Math.min(akhir, Math.max(0, Math.round(frame)));
    this._frame = f;
    if (this._berjalan) {
      this.t0 = this.jam();
      this.f0 = f;
    }
    await this.tampilkan(f);
  }

  private detak() {
    if (!this._berjalan) return;
    const p = this.proyek();
    const akhir = akhirProyek(p);
    let f = this.f0 + Math.floor(((this.jam() - this.t0) / 1000) * p.fps);
    if (f >= akhir) {
      f = akhir;
      this._frame = f;
      this._berjalan = false;
      this.onBerhenti();
      void this.tampilkan(f);
      return;
    }
    if (f !== this._frame && !this.menggambar) {
      this._frame = f;
      void this.tampilkan(f);
    }
    this.jadwal(() => this.detak());
  }

  private async tampilkan(f: number) {
    this.menggambar = true;
    try {
      await this.gambar(f, this._berjalan);
    } finally {
      this.menggambar = false;
    }
    const sekarang = this.jam();
    this.hitung = [...this.hitung.filter((t) => sekarang - t < 1000), sekarang];
    this.fpsTerukur = this.hitung.length;
    // Gambar lama yang selesai belakangan tidak boleh menimpa posisi baru.
    if (f === this._frame) this.onFrame(f);
  }
}
