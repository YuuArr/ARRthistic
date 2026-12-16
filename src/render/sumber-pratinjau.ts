// Sumber gambar & suara pratinjau: <video> salinan kecil (proxy), <img> foto, <audio> berkas asli (atau salinan suara bersih).
// Saat diam: seek lalu tunggu 'seeked' agar frame tepat. Saat diputar: video diputar sendiri dan
// hanya dikoreksi bila meleset lebih dari 2 frame.
import { pathSuaraPratinjau } from '../media/suara-bersih';
import { faktorDuck } from '../inti/suara';
import type { Pustaka } from '../efek/pustaka';
import type { Bahan, Klip, Proyek } from '../inti/model';
import { akhirItem } from '../inti/timeline';
import { detikSumber } from '../inti/waktu';
import type { Rotasi, SumberFrame } from './compositor';
import { rencanaFrame, type SumberKlip } from './rencana';

// Cukup untuk 9 baris video (3 tetap + 6 tambahan) plus beberapa transisi di frame yang sama.
const MAKS_VIDEO = 12;
const BATAS_TUNGGU_MS = 3000;

function tunggu(el: HTMLMediaElement, acara: string): Promise<void> {
  return new Promise((selesai) => {
    const t = setTimeout(selesai, BATAS_TUNGGU_MS);
    el.addEventListener(acara, () => { clearTimeout(t); selesai(); }, { once: true });
  });
}

export class SumberPratinjau implements SumberFrame {
  private video = new Map<string, HTMLVideoElement>(); // bahanId → elemen (urutan = LRU)
  private foto = new Map<string, HTMLImageElement>();
  private audio = new Map<string, HTMLAudioElement>(); // klipId → elemen

  constructor(
    private readonly urlDari: (path: string) => string,
    private readonly pustaka: Pustaka,
  ) {}

  /** Siapkan frame untuk gambar diam (seek tepat). */
  async siapkan(p: Proyek, frame: number): Promise<void> {
    this.hentikanAudio();
    const tugas: Promise<void>[] = [];
    for (const s of this.sumberAktif(p, frame)) {
      if (s.bahan.jenis === 'foto') {
        const img = this.elemenFoto(s.bahan);
        if (!img.complete || !img.naturalWidth) tugas.push(img.decode().catch(() => {}));
      } else if (s.bahan.jenis === 'video') {
        const el = this.elemenVideo(s.bahan);
        if (!el.paused) el.pause();
        const target = this.jepitDurasi(el, s.detik);
        if (el.readyState < 2 || Math.abs(el.currentTime - target) > 1 / 120) {
          el.currentTime = target;
          tugas.push(el.readyState === 0 ? tunggu(el, 'loadeddata').then(() => this.seek(el, s.detik)) : tunggu(el, 'seeked'));
        }
      }
    }
    await Promise.all(tugas);
  }

  /** Dipanggil tiap frame saat diputar; tidak menunggu. */
  sinkron(p: Proyek, frame: number) {
    const batas = 2 / p.fps;
    for (const s of this.sumberAktif(p, frame)) {
      if (s.bahan.jenis === 'foto') this.elemenFoto(s.bahan);
      if (s.bahan.jenis !== 'video') continue;
      const el = this.elemenVideo(s.bahan);
      el.playbackRate = s.klip.kecepatan;
      if (el.paused) {
        el.currentTime = this.jepitDurasi(el, s.detik);
        void el.play().catch(() => {});
      } else if (Math.abs(el.currentTime - s.detik) > batas) {
        el.currentTime = this.jepitDurasi(el, s.detik);
      }
    }
    this.sinkronAudio(p, frame);
  }

  frame(b: Bahan, _detik: number): { gambar: TexImageSource; rotasi: Rotasi } | null {
    // <video>/<img> sudah memutar gambar sesuai metadata, jadi rotasi 0.
    if (b.jenis === 'foto') {
      const img = this.foto.get(b.id);
      return img?.complete && img.naturalWidth ? { gambar: img, rotasi: 0 } : null;
    }
    const el = this.video.get(b.id);
    return el && el.readyState >= 2 ? { gambar: el, rotasi: 0 } : null;
  }

  /** Jumlah suara yang sedang berbunyi (untuk uji dan indikator). */
  get suaraAktif(): number {
    return [...this.audio.values()].filter((a) => !a.paused).length;
  }

  hentikan() {
    for (const el of this.video.values()) el.pause();
    this.hentikanAudio();
  }

  hapus() {
    for (const el of [...this.video.values(), ...this.audio.values()]) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    this.video.clear();
    this.audio.clear();
    this.foto.clear();
  }

  private async seek(el: HTMLVideoElement, detik: number) {
    el.currentTime = this.jepitDurasi(el, detik);
    await tunggu(el, 'seeked');
  }

  private jepitDurasi(el: HTMLMediaElement, detik: number) {
    const d = Number.isFinite(el.duration) ? el.duration : Infinity;
    return Math.min(Math.max(0, detik), Math.max(0, d - 0.001));
  }

  private sumberAktif(p: Proyek, frame: number): SumberKlip[] {
    const hasil: SumberKlip[] = [];
    for (const l of rencanaFrame(p, frame, this.pustaka)) {
      if (l.jenis === 'klip') hasil.push(l);
      else if (l.jenis === 'transisi') hasil.push(l.kiri, l.kanan);
    }
    return hasil;
  }

  private elemenVideo(b: Bahan): HTMLVideoElement {
    const url = this.urlDari(b.pathProxy ?? b.pathKerja ?? b.path);
    let el = this.video.get(b.id);
    if (el) {
      this.video.delete(b.id); // pindah ke ujung LRU
    } else {
      el = document.createElement('video');
      el.muted = true;
      el.preload = 'auto';
      el.playsInline = true;
      el.crossOrigin = 'anonymous';
    }
    if (el.dataset.url !== url) {
      el.dataset.url = url;
      el.src = url;
    }
    this.video.set(b.id, el);
    while (this.video.size > MAKS_VIDEO) {
      const [id, lama] = this.video.entries().next().value as [string, HTMLVideoElement];
      lama.pause();
      lama.removeAttribute('src');
      lama.load();
      this.video.delete(id);
    }
    return el;
  }

  private elemenFoto(b: Bahan): HTMLImageElement {
    let img = this.foto.get(b.id);
    const url = this.urlDari(b.pathKerja ?? b.path);
    if (!img || img.dataset.url !== url) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.dataset.url = url;
      img.src = url;
      this.foto.set(b.id, img);
    }
    return img;
  }

  private sinkronAudio(p: Proyek, frame: number) {
    const bahan = new Map(p.bahan.map((b) => [b.id, b]));
    const aktif = new Set<string>();
    for (const k of p.klip) {
      const b = bahan.get(k.bahanId);
      if (!b || !this.bersuara(p, k, b) || frame < k.mulai || frame >= akhirItem(k)) continue;
      aktif.add(k.id);
      const url = this.urlDari(pathSuaraPratinjau(b, k));
      let el = this.audio.get(k.id);
      if (!el || el.dataset.url !== url) {
        el?.pause();
        el = new Audio(url);
        el.dataset.url = url;
        el.preload = 'auto';
        this.audio.set(k.id, el);
      }
      // Volume elemen HTML maksimal 100 %; di atas itu hanya terdengar di hasil ekspor.
      el.volume = Math.min(1, k.volume * (k.baris === 'musik' ? faktorDuck(p, frame) : 1));
      el.playbackRate = k.kecepatan;
      const detik = detikSumber(k, frame, p.fps);
      if (el.paused) {
        el.currentTime = detik;
        void el.play().catch(() => {});
      } else if (Math.abs(el.currentTime - detik) > 0.15) {
        el.currentTime = detik;
      }
    }
    for (const [id, el] of this.audio) {
      if (!aktif.has(id)) {
        el.pause();
        if (!p.klip.some((k) => k.id === id)) this.audio.delete(id);
      }
    }
  }

  private bersuara(p: Proyek, k: Klip, b: Bahan) {
    return !k.bisu && k.volume > 0 && !p.barisMati.includes(k.baris) && b.jenis !== 'foto' && b.info.adaAudio;
  }

  private hentikanAudio() {
    for (const el of this.audio.values()) el.pause();
  }
}
