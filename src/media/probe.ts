// Membaca keluaran ffprobe (JSON) menjadi info bahan, dan memutuskan perlu tidaknya normalisasi.
import type { Kemampuan } from '../cek/cek';
import type { InfoMedia, JenisBahan } from '../inti/model';

export const EKSTENSI_FOTO = ['.jpg', '.jpeg', '.png', '.webp', '.bmp'];
const EKSTENSI_VIDEO_AMAN = ['.mp4', '.mov', '.m4v'];

export const ekstensi = (path: string): string => {
  const m = /\.[^./\\]+$/.exec(path);
  return m ? m[0].toLowerCase() : '';
};

interface Stream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  color_transfer?: string;
  duration?: string;
  tags?: Record<string, string>;
  side_data_list?: { rotation?: number }[];
  disposition?: { attached_pic?: number };
}

// PQ (HDR10/HDR10+) dan HLG.
const TRANSFER_HDR = ['smpte2084', 'arib-std-b67'];

function pecahan(s: string | undefined): number {
  if (!s) return 0;
  const [a, b] = s.split('/').map(Number);
  const n = b === undefined ? a : b ? a / b : 0;
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : 0;
}

function rotasiDari(s: Stream): InfoMedia['rotasi'] {
  const sd = s.side_data_list?.find((x) => typeof x.rotation === 'number')?.rotation;
  // Display matrix ffprobe berlawanan arah jarum jam; tags.rotate (format lama) searah jarum jam.
  const derajat = sd !== undefined ? -sd : Number(s.tags?.rotate ?? 0);
  const r = ((Math.round(derajat / 90) * 90) % 360 + 360) % 360;
  return r as InfoMedia['rotasi'];
}

export function bacaProbe(json: string, path: string): { jenis: JenisBahan; info: InfoMedia } {
  const tolak = (): never => {
    throw new Error(`Berkas tidak bisa dipakai (bukan video, foto, atau suara yang dikenali): ${path}`);
  };
  let data: { streams?: Stream[]; format?: { duration?: string } };
  try {
    data = JSON.parse(json);
  } catch {
    return tolak();
  }
  const streams = data.streams ?? [];
  const video = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find((s) => s.codec_type === 'audio');
  const foto = EKSTENSI_FOTO.includes(ekstensi(path));
  if (!video && !audio) return tolak();
  if (foto && !video) return tolak();

  const jenis: JenisBahan = foto ? 'foto' : video ? 'video' : 'audio';
  const rotasi = video && !foto ? rotasiDari(video) : 0;
  const tukar = rotasi === 90 || rotasi === 270;
  const w = video?.width ?? 0;
  const h = video?.height ?? 0;
  const durasi = jenis === 'foto' ? 0 : Number(data.format?.duration ?? video?.duration ?? audio?.duration ?? 0) || 0;
  return {
    jenis,
    info: {
      durasi,
      lebar: tukar ? h : w,
      tinggi: tukar ? w : h,
      fps: jenis === 'video' && video ? pecahan(video.avg_frame_rate) || pecahan(video.r_frame_rate) : 0,
      rotasi,
      codecVideo: video?.codec_name ?? null,
      codecAudio: jenis === 'foto' ? null : (audio?.codec_name ?? null),
      adaAudio: jenis !== 'foto' && !!audio,
      ...(jenis === 'video' && TRANSFER_HDR.includes(video?.color_transfer ?? '') ? { hdr: true } : {}),
    },
  };
}

export function perluNormalisasi(info: InfoMedia, path: string, k: Kemampuan): boolean {
  const ext = ekstensi(path);
  if (info.codecVideo === null || EKSTENSI_FOTO.includes(ext)) return false;
  if (!EKSTENSI_VIDEO_AMAN.includes(ext) || info.hdr) return true;
  if (info.codecVideo === 'h264') return false;
  if (info.codecVideo === 'hevc' && k.hevcDecode) return false;
  return true;
}
