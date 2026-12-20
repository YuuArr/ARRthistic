// Ekspor proyek ke MP4. Video: render tiap frame dengan mesin yang sama seperti pratinjau, encode H.264
// (WebCodecs), ditulis bertahap ke disk. Suara: dicampur FFmpeg. Lalu keduanya digabung FFmpeg.
// Semua alat yang menyentuh browser/disk disuntik lewat AlatEkspor agar alur ini teruji di Node.
import type { Backend } from '../backend';
import type { Pustaka } from '../efek/pustaka';
import type { Bahan, Klip, Proyek } from '../inti/model';
import { akhirItem, akhirProyek } from '../inti/timeline';
import { argsAudio, argsMux } from '../media/ffmpeg-args';
import type { gambarFrame, Rotasi, SumberFrame } from '../render/compositor';
import type { Penggambar } from '../render/gl';
import { rencanaFrame, type SumberKlip } from '../render/rencana';
import { bisaYuv } from '../render/yuv';
import { ukuranKeluaran, type KualitasEkspor, type UkuranEkspor } from './ukuran';

export interface OpsiEkspor {
  path: string;
  /** Ukuran hasil; bawaan 1080p. Bitrate mengikuti ukuran. */
  ukuran?: UkuranEkspor;
  /** Bitrate: standar (12 Mbps di 1080p) atau tinggi (20 Mbps). Bawaan standar. */
  kualitas?: KualitasEkspor;
  /** Samakan kerasnya suara ke −14 LUFS. */
  samakanVolume?: boolean;
}

export interface FrameEkspor {
  gambar: TexImageSource;
  rotasi: Rotasi;
  tutup(): void;
}

export interface DekoderBahan {
  /** Frame terdekat ≤ detik. Permintaan selalu maju (atau sama). */
  frame(detik: number): Promise<FrameEkspor | null>;
  tutup(): void;
}

export interface EnkoderVideo {
  /** Encode isi kanvas saat ini sebagai satu frame. */
  tambah(detik: number, durasi: number): Promise<void>;
  selesai(): Promise<void>;
  batal(): Promise<void>;
  /** true bila frame diubah ke YUV dengan rumus BT.709 rentang TV (render/yuv.ts): berkas boleh diberi label itu. */
  bt709?: boolean;
}

export interface AlatEkspor {
  backend: Backend;
  buatDekoder(b: Bahan, path: string, k: Klip): DekoderBahan;
  muatFoto(b: Bahan, path: string): Promise<FrameEkspor>;
  /** lebar×tinggi = ukuran keluaran. opsi.yuv: siapkan konversi YUV untuk encoder (hanya ekspor video).
   *  opsi.faktor: penggambar dibuat faktor× lebih besar lalu diperkecil saat konversi YUV (butuh yuv). */
  buatPenggambar(lebar: number, tinggi: number, opsi?: { yuv?: boolean; faktor?: number }): { penggambar: Penggambar; kanvas: OffscreenCanvas | HTMLCanvasElement };
  buatEnkoder(o: {
    kanvas: OffscreenCanvas | HTMLCanvasElement; lebar: number; tinggi: number; fps: number; bitrate: number;
    tulis: (data: Uint8Array) => Promise<void>;
  }): Promise<EnkoderVideo>;
  gambar: typeof gambarFrame;
}

export type HasilEkspor = { ok: true; path: string } | { ok: false; pesan: string };

class Dibatalkan extends Error {}

const pathBahan = (b: Bahan) => b.pathKerja ?? b.path;
const PORSI_VIDEO = 90;
const PORSI_AUDIO = 95;

export async function eksporProyek(
  p: Proyek,
  pustaka: Pustaka,
  opsi: OpsiEkspor,
  alat: AlatEkspor,
  onProgres: (persen: number, sisaDetik: number) => void,
  batal: AbortSignal,
): Promise<HasilEkspor> {
  const { backend } = alat;
  const akhir = akhirProyek(p);
  if (akhir === 0) return { ok: false, pesan: 'Proyek masih kosong.' };
  const durasi = akhir / p.fps;
  const keluar = ukuranKeluaran(p, opsi.ukuran ?? '1080p', opsi.kualitas ?? 'standar');

  // Bahan yang benar-benar terpakai (baris yang tidak dimatikan).
  const dipakai = new Map<string, Bahan>();
  const bahan = new Map(p.bahan.map((b) => [b.id, b]));
  for (const k of p.klip) {
    const b = bahan.get(k.bahanId);
    if (b && !p.barisMati.includes(k.baris)) dipakai.set(b.id, b);
  }
  const paths = [...new Set([...dipakai.values()].map(pathBahan))];
  const ada = await backend.adaBerkas(paths);
  const hilang = paths.filter((_, i) => !ada[i]);
  if (hilang.length) return { ok: false, pesan: `File berikut tidak ditemukan: ${hilang.join(', ')}` };

  const folder = opsi.path.replace(/[\\/][^\\/]*$/, '') || opsi.path;
  const perlu = durasi * (keluar.bitrate / 8) * 1.5 + durasi * (256_000 / 8) * 3;
  if ((await backend.ruangKosong(folder)) < perlu) {
    const gb = (perlu / 1024 ** 3).toLocaleString('id-ID', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    return { ok: false, pesan: `Ruang disk kurang: butuh sekitar ${gb} GB kosong di folder tujuan.` };
  }

  const pathVideo = `${opsi.path}.arrtmp.video.mp4`;
  const pathAudio = `${opsi.path}.arrtmp.audio.m4a`;
  const dekoder = new Map<string, DekoderBahan>();
  const foto = new Map<string, FrameEkspor>();
  let idTulis: number | null = null;
  let enkoder: EnkoderVideo | null = null;
  let ffmpegJalan: string | null = null;
  const hentikanFfmpeg = () => {
    if (ffmpegJalan) void backend.batalFfmpeg(ffmpegJalan);
  };
  batal.addEventListener('abort', hentikanFfmpeg);
  const mulai = performance.now();
  let terakhir = -1;
  const lapor = (persen: number) => {
    const p = Math.max(terakhir, Math.min(100, persen));
    terakhir = p;
    const lewat = (performance.now() - mulai) / 1000;
    const sisa = p > 0 ? Math.max(0, (lewat / p) * (100 - p)) : 0;
    onProgres(p, Number.isFinite(sisa) ? sisa : 0);
  };
  const cek = () => {
    if (batal.aborted) throw new Dibatalkan();
  };

  try {
    lapor(0);
    idTulis = await backend.tulisMulai(pathVideo);
    const id = idTulis;
    const faktor = faktorSupersampel(p, pustaka, keluar.lebar, keluar.tinggi);
    const { penggambar, kanvas } = alat.buatPenggambar(keluar.lebar, keluar.tinggi, { yuv: true, faktor });
    enkoder = await alat.buatEnkoder({ kanvas, lebar: keluar.lebar, tinggi: keluar.tinggi, fps: p.fps, bitrate: keluar.bitrate, tulis: (d) => backend.tulisTambah(id, d) });

    for (let f = 0; f < akhir; f++) {
      cek();
      const frameIni = new Map<string, FrameEkspor | null>();
      const dibuka: FrameEkspor[] = [];
      try {
        for (const s of sumberDi(p, f, pustaka)) {
          const kunci = `${s.bahan.id}|${s.detik}`;
          if (frameIni.has(kunci)) continue;
          if (s.bahan.jenis === 'foto') {
            let fr = foto.get(s.bahan.id);
            if (!fr) {
              fr = await alat.muatFoto(s.bahan, pathBahan(s.bahan));
              foto.set(s.bahan.id, fr);
            }
            frameIni.set(kunci, fr);
          } else if (s.bahan.jenis === 'video') {
            let d = dekoder.get(s.klip.id);
            if (!d) {
              d = alat.buatDekoder(s.bahan, pathBahan(s.bahan), s.klip);
              dekoder.set(s.klip.id, d);
            }
            const fr = await d.frame(s.detik);
            if (fr) dibuka.push(fr);
            frameIni.set(kunci, fr);
          }
        }
        const sumber: SumberFrame = {
          frame: (b, detik) => {
            const fr = frameIni.get(`${b.id}|${detik}`);
            return fr ? { gambar: fr.gambar, rotasi: fr.rotasi } : null;
          },
        };
        alat.gambar(penggambar, p, f, sumber, pustaka, keluar.skala * faktor);
        await enkoder.tambah(f / p.fps, 1 / p.fps);
      } finally {
        for (const fr of dibuka) fr.tutup();
      }
      // Dekoder klip yang sudah lewat (termasuk jendela transisi) ditutup agar memori tetap kecil.
      for (const [klipId, d] of dekoder) {
        const k = p.klip.find((x) => x.id === klipId);
        if (!k || f > akhirItem(k) + p.fps * 2) {
          d.tutup();
          dekoder.delete(klipId);
        }
      }
      lapor(((f + 1) / akhir) * PORSI_VIDEO);
    }
    const bt709 = enkoder.bt709 === true;
    await enkoder.selesai();
    enkoder = null;
    await backend.tulisSelesai(id);
    idTulis = null;

    cek();
    ffmpegJalan = 'ekspor-audio';
    await backend.jalankanFfmpeg(ffmpegJalan, argsAudio(p, pathBahan, pathAudio, { samakanVolume: opsi.samakanVolume }), durasi, (x) => lapor(PORSI_VIDEO + (x / 100) * (PORSI_AUDIO - PORSI_VIDEO)));
    cek();
    ffmpegJalan = 'ekspor-mux';
    await backend.jalankanFfmpeg(ffmpegJalan, argsMux(pathVideo, pathAudio, opsi.path, { bt709 }), durasi, (x) => lapor(PORSI_AUDIO + (x / 100) * (100 - PORSI_AUDIO)));
    ffmpegJalan = null;
    lapor(100);
    return { ok: true, path: opsi.path };
  } catch (e) {
    if (batal.aborted || e instanceof Dibatalkan) return { ok: false, pesan: 'Ekspor dibatalkan' };
    return { ok: false, pesan: `Ekspor gagal: ${e instanceof Error ? e.message : String(e)}` };
  } finally {
    batal.removeEventListener('abort', hentikanFfmpeg);
    for (const d of dekoder.values()) d.tutup();
    for (const fr of foto.values()) fr.tutup();
    if (enkoder) await enkoder.batal().catch(() => {});
    if (idTulis !== null) await backend.tulisBatal(idTulis).catch(() => {});
    else await backend.hapusSementara(pathVideo).catch(() => {});
    await backend.hapusSementara(pathAudio).catch(() => {});
  }
}

/** Efek gerak (zoom, geser, putar) memperbesar komposit. Agar tetap setajam file aslinya, ekspor sampai 1080p
 *  dirender 2× lalu diperkecil (supersampling). 4K tidak, karena sumber jarang lebih besar dari 4K. */
export function faktorSupersampel(p: Proyek, pustaka: Pustaka, lebar: number, tinggi: number): number {
  if (lebar * tinggi > 1920 * 1080 || !bisaYuv(lebar, tinggi)) return 1;
  const gerak = (id: string, dalam = 0): boolean => {
    const def = pustaka.dapat(id);
    if (!def) return false;
    if (def.kelompok === 'gerak') return true;
    return dalam < 3 && (def.resep ?? []).some((r) => gerak(r.efekId, dalam + 1));
  };
  // Klip yang diperkecil/diperbesar lewat Ukuran & posisi juga digambar 2× agar tepinya halus.
  const bingkai = p.klip.some((k) => k.bingkai && k.bingkai.skala !== 1);
  return bingkai || p.efek.some((e) => e.aktif && gerak(e.efekId)) ? 2 : 1;
}

export function sumberDi(p: Proyek, f: number, pustaka: Pustaka): SumberKlip[] {
  const hasil: SumberKlip[] = [];
  for (const l of rencanaFrame(p, f, pustaka)) {
    if (l.jenis === 'klip') hasil.push(l);
    else if (l.jenis === 'transisi') hasil.push(l.kiri, l.kanan);
  }
  return hasil;
}
