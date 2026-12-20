// Penyusun argumen FFmpeg. Selalu array (tanpa shell), jadi path berspasi/beraksara aman.
import { ekspresiDuck } from '../inti/suara';
import type { Bahan, Klip, Proyek, TingkatBersih } from '../inti/model';
import { akhirItem, akhirProyek } from '../inti/timeline';

const AUDIO_KELUAR = ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'];

// Angka ringkas tanpa ekor nol: 2 → "2", 0.25 → "0.25".
const n = (x: number): string => String(+x.toFixed(6));

export const argsProbe = (path: string): string[] => [
  '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path,
];

/** HDR → SDR: linearkan, petakan nada (mobius: nada tengah tetap terang) di BT.709, lalu kembali ke BT.709 rentang TV 8-bit. */
export const FILTER_HDR_KE_SDR =
  'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';

const TANDA_BT709 = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];

export const argsNormalisasi = (masuk: string, keluar: string, enc: string, opsi: { hdr?: boolean } = {}): string[] => [
  '-y', '-i', masuk, '-map', '0:v:0', '-map', '0:a:0?',
  ...(opsi.hdr ? ['-vf', FILTER_HDR_KE_SDR, ...TANDA_BT709] : []),
  '-c:v', enc, '-b:v', '12M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', keluar,
];

export const argsProxy = (masuk: string, keluar: string, enc: string): string[] => [
  '-y', '-i', masuk, '-map', '0:v:0',
  '-vf', "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)'",
  '-c:v', enc, '-b:v', '2M', '-g', '15', '-an', keluar,
];

/** Bersihkan suara: buang dengung rendah lalu kurangi desis/bising yang terus-menerus (afftdn melacak bisingnya). */
export const FILTER_BERSIH: Record<TingkatBersih, string> = {
  ringan: 'highpass=f=80,afftdn=nr=12:nf=-40:tn=1',
  kuat: 'highpass=f=100,afftdn=nr=24:nf=-35:tn=1,lowpass=f=12000',
};

/** Salinan suara bersih untuk pratinjau (ekspor memakai filter yang sama langsung di grafnya). */
export const argsBersih = (masuk: string, keluar: string, tingkat: TingkatBersih): string[] => [
  '-y', '-i', masuk, '-map', '0:a:0', '-vn', '-af', FILTER_BERSIH[tingkat], '-c:a', 'aac', '-b:a', '192k', keluar,
];

export const argsFrameFoto = (masuk: string, detik: number, keluar: string): string[] => [
  '-y', '-ss', n(detik), '-i', masuk, '-frames:v', '1', keluar,
];

/** Frame kandidat thumbnail: kecil (lebar 320) dan jarang (detik ke-(i−1)/fps untuk berkas ke-i). */
export const fpsKandidat = (durasi: number): number => (durasi <= 600 ? 1 : Math.min(0.5, 900 / durasi));
export const argsKandidat = (masuk: string, keluarPola: string, durasi: number): string[] => [
  '-y', '-i', masuk, '-an', '-sn', '-vf', `fps=${n(fpsKandidat(durasi))},scale=320:-2`, '-q:v', '4', keluarPola,
];

// Gambar gelombang suara untuk balok timeline (dibentangkan selebar seluruh bahan).
export const argsGelombang = (masuk: string, keluarPng: string): string[] => [
  '-y', '-i', masuk, '-filter_complex', 'aformat=channel_layouts=mono,showwavespic=s=2000x40:colors=#d8ccff',
  '-frames:v', '1', keluarPng,
];

/** Gabung video + suara tanpa encode ulang. bt709: tulis label warna BT.709 rentang TV ke dalam stream H.264
 *  (hanya bila video memang diubah ke YUV dengan rumus BT.709, lihat render/yuv.ts). */
export const argsMux = (video: string, audio: string, keluar: string, opsi: { bt709?: boolean } = {}): string[] => [
  '-y', '-i', video, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy',
  ...(opsi.bt709 ? ['-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0'] : []),
  '-shortest', '-movflags', '+faststart', keluar,
];

// atempo hanya menerima 0,5–2 per tahap; kecepatan di luar itu dirantai.
function rantaiTempo(k: number): string[] {
  const tahap: string[] = [];
  while (k < 0.5) {
    tahap.push('atempo=0.5');
    k /= 0.5;
  }
  while (k > 2) {
    tahap.push('atempo=2');
    k /= 2;
  }
  if (Math.abs(k - 1) > 1e-9) tahap.push(`atempo=${n(k)}`);
  return tahap;
}

function filterKlip(i: number, k: Klip, fps: number, duck: string | null): string {
  const awal = k.masuk;
  const akhir = k.masuk + (k.durasi / fps) * k.kecepatan;
  const langkah = [
    `atrim=start=${n(awal)}:end=${n(akhir)}`,
    'asetpts=PTS-STARTPTS',
    'aresample=48000',
    ...(k.bersih ? [FILTER_BERSIH[k.bersih]] : []),
    ...rantaiTempo(k.kecepatan),
    `volume=${n(k.volume)}`,
  ];
  if (k.fadeMasuk > 0) langkah.push(`afade=t=in:st=0:d=${n(k.fadeMasuk / fps)}`);
  if (k.fadeKeluar > 0) langkah.push(`afade=t=out:st=${n((k.durasi - k.fadeKeluar) / fps)}:d=${n(k.fadeKeluar / fps)}`);
  const ms = Math.round((k.mulai / fps) * 1000);
  langkah.push(`adelay=${ms}|${ms}`);
  // Sesudah adelay, t = detik keluaran: sama dengan faktorDuck di pratinjau.
  if (duck && k.baris === 'musik') langkah.push(`volume='${duck}':eval=frame`);
  return `[${i}:a]${langkah.join(',')}[a${i}]`;
}

/** Samakan volume: target −14 LUFS (standar YouTube/TikTok), puncak −1,5 dBTP. */
const LOUDNORM = 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000';

export function argsAudio(p: Proyek, pathBahan: (b: Bahan) => string, keluar: string, opsi: { samakanVolume?: boolean } = {}): string[] {
  const bahan = new Map(p.bahan.map((b) => [b.id, b]));
  const total = n(akhirProyek(p) / p.fps);
  const bersuara = p.klip
    .filter((k) => !k.bisu && !p.barisMati.includes(k.baris) && k.volume > 0)
    .map((k) => ({ k, b: bahan.get(k.bahanId) }))
    .filter((x): x is { k: Klip; b: Bahan } => !!x.b && x.b.jenis !== 'foto' && x.b.info.adaAudio)
    .sort((x, y) => x.k.mulai - y.k.mulai || akhirItem(x.k) - akhirItem(y.k));

  if (bersuara.length === 0) {
    return ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', total, ...AUDIO_KELUAR, keluar];
  }
  const masukan = bersuara.flatMap(({ b }) => ['-i', pathBahan(b)]);
  const duck = ekspresiDuck(p);
  const filter = bersuara.map(({ k }, i) => filterKlip(i, k, p.fps, duck));
  const label = bersuara.map((_, i) => `[a${i}]`).join('');
  filter.push(
    `${label}amix=inputs=${bersuara.length}:normalize=0:dropout_transition=0,${opsi.samakanVolume ? `${LOUDNORM},` : ''}apad=whole_dur=${total},atrim=end=${total}[keluar]`,
  );
  return ['-y', ...masukan, '-filter_complex', filter.join(';'), '-map', '[keluar]', ...AUDIO_KELUAR, keluar];
}
