// Cek kemampuan laptop: menentukan jalur ekspor dan encoder FFmpeg yang dipakai.
import type { Backend } from '../backend';

export interface Kemampuan {
  webgl2: boolean;
  h264Decode: boolean;
  h264EncodeHw: boolean;
  h264Encode: boolean;
  hevcDecode: boolean;
  fpsEncode1080: number;
  fpsPratinjau540: number;
  ffmpegQsv: boolean;
  ffmpegMf: boolean;
  versiWebView: string;
}

export const KUNCI_KEMAMPUAN = 'arrthistic.kemampuan';
const CODEC_H264 = 'avc1.640028';
const CODEC_HEVC = 'hvc1.1.6.L120.90';

export function pilihJalurEkspor(k: Kemampuan): 'webcodecs' | 'pipa-ffmpeg' {
  return k.h264Decode && k.h264Encode ? 'webcodecs' : 'pipa-ffmpeg';
}

export function pilihEncoderFfmpeg(k: Kemampuan): 'h264_qsv' | 'h264_mf' | null {
  if (k.ffmpegQsv) return 'h264_qsv';
  if (k.ffmpegMf) return 'h264_mf';
  return null;
}

const yaTidak = (b: boolean) => (b ? 'ya' : 'tidak');

export function ringkasKemampuan(k: Kemampuan): string {
  return [
    '=== Cek kemampuan ARRthistic ===',
    `Versi WebView2: ${k.versiWebView}`,
    `WebGL2: ${yaTidak(k.webgl2)}`,
    `Decode H.264: ${yaTidak(k.h264Decode)}`,
    `Decode HEVC (video HP): ${yaTidak(k.hevcDecode)}`,
    `Encode H.264: ${yaTidak(k.h264Encode)}`,
    `Encode H.264 (hardware): ${yaTidak(k.h264EncodeHw)}`,
    `fps encode 1080x1920: ${Math.round(k.fpsEncode1080)}`,
    `fps pratinjau 540p: ${Math.round(k.fpsPratinjau540)}`,
    `FFmpeg h264_qsv (Intel): ${yaTidak(k.ffmpegQsv)}`,
    `FFmpeg h264_mf (Windows): ${yaTidak(k.ffmpegMf)}`,
    `Jalur ekspor: ${pilihJalurEkspor(k)}`,
    `Encoder FFmpeg: ${pilihEncoderFfmpeg(k) ?? 'tidak ada'}`,
  ].join('\n');
}

async function dukungDecode(codec: string): Promise<boolean> {
  if (typeof VideoDecoder === 'undefined') return false;
  try {
    return (await VideoDecoder.isConfigSupported({ codec })).supported === true;
  } catch {
    return false;
  }
}

function configEncode(hw: boolean): VideoEncoderConfig {
  return {
    codec: CODEC_H264, width: 1080, height: 1920, bitrate: 12_000_000, framerate: 30,
    ...(hw ? { hardwareAcceleration: 'prefer-hardware' as const } : {}),
  };
}

/** Apakah laptop bisa meng-encode H.264 4K (level 5.1) untuk ukuran ini. */
export async function dukungEnkode4k(lebar: number, tinggi: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  try {
    const c: VideoEncoderConfig = { codec: 'avc1.640033', width: lebar, height: tinggi, bitrate: 80_000_000, framerate: 30 };
    return (await VideoEncoder.isConfigSupported(c)).supported === true;
  } catch {
    return false;
  }
}

async function dukungEncode(hw: boolean): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  try {
    return (await VideoEncoder.isConfigSupported(configEncode(hw))).supported === true;
  } catch {
    return false;
  }
}

// Encode 60 frame 1080x1920 sungguhan dan ukur kecepatannya.
async function ukurEncode(hw: boolean): Promise<number> {
  const kanvas = new OffscreenCanvas(1080, 1920);
  const ctx = kanvas.getContext('2d');
  if (!ctx) return 0;
  let galat: unknown = null;
  const enc = new VideoEncoder({ output: () => {}, error: (e) => { galat = e; } });
  enc.configure(configEncode(hw));
  const mulai = performance.now();
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `hsl(${i * 6}, 70%, 50%)`;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = '#fff';
    ctx.fillRect((i * 17) % 1000, (i * 29) % 1800, 80, 120);
    const frame = new VideoFrame(kanvas, { timestamp: Math.round((i * 1e6) / 30) });
    enc.encode(frame, { keyFrame: i % 60 === 0 });
    frame.close();
  }
  await enc.flush();
  enc.close();
  if (galat) return 0;
  return 60 / ((performance.now() - mulai) / 1000);
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 v_uv;
void main() { v_uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMEN = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 warna;
uniform sampler2D u_sumber; uniform float u_waktu;
void main() {
  vec2 uv = (v_uv - 0.5) / (1.0 + 0.05 * sin(u_waktu)) + 0.5;
  vec4 c = vec4(0.0);
  for (int i = -4; i <= 4; i++) c += texture(u_sumber, uv + vec2(float(i) / 540.0, 0.0));
  warna = c / 9.0;
}`;

// Tiga pass shader berturut-turut pada 540x960, seperti 3 efek aktif.
function ukurWebgl(): { ada: boolean; fps: number } {
  const kanvas = document.createElement('canvas');
  kanvas.width = 540;
  kanvas.height = 960;
  const gl = kanvas.getContext('webgl2');
  if (!gl) return { ada: false, fps: 0 };
  const buatShader = (jenis: number, src: string) => {
    const s = gl.createShader(jenis)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, buatShader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(prog, buatShader(gl.FRAGMENT_SHADER, FRAGMEN));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tekstur = [0, 1].map(() => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 540, 960, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  });
  const fbo = tekstur.map((t) => {
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  });
  const uWaktu = gl.getUniformLocation(prog, 'u_waktu');
  const mulai = performance.now();
  let frame = 0;
  while (performance.now() - mulai < 2000) {
    for (let pass = 0; pass < 3; pass++) {
      gl.bindTexture(gl.TEXTURE_2D, tekstur[pass % 2]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pass === 2 ? null : fbo[(pass + 1) % 2]);
      gl.uniform1f(uWaktu, frame / 30);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.finish();
    frame++;
  }
  return { ada: true, fps: frame / ((performance.now() - mulai) / 1000) };
}

// Encoder FFmpeg dianggap ada hanya bila encode uji 2 detik benar-benar berhasil.
async function cobaEncoderFfmpeg(backend: Backend, encoder: string): Promise<boolean> {
  try {
    const r = await backend.jalankanSidecar('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30',
      '-t', '2', '-c:v', encoder, '-f', 'null', '-',
    ]);
    return r.kode === 0;
  } catch {
    return false;
  }
}

export async function cekKemampuan(backend: Backend, lapor: (langkah: string) => void = () => {}): Promise<Kemampuan> {
  lapor('Memeriksa decoder video…');
  const h264Decode = await dukungDecode(CODEC_H264);
  const hevcDecode = await dukungDecode(CODEC_HEVC);
  lapor('Memeriksa encoder video…');
  const h264EncodeHw = await dukungEncode(true);
  const h264Encode = h264EncodeHw || (await dukungEncode(false));
  lapor('Mengukur kecepatan encode (beberapa detik)…');
  const fpsEncode1080 = h264Encode ? await ukurEncode(h264EncodeHw) : 0;
  lapor('Mengukur kecepatan pratinjau (2 detik)…');
  const gl = ukurWebgl();
  lapor('Mencoba encoder FFmpeg Intel…');
  const ffmpegQsv = await cobaEncoderFfmpeg(backend, 'h264_qsv');
  lapor('Mencoba encoder FFmpeg Windows…');
  const ffmpegMf = await cobaEncoderFfmpeg(backend, 'h264_mf');
  const versi = /Chrome\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? 'tidak diketahui';
  const k: Kemampuan = {
    webgl2: gl.ada, h264Decode, h264EncodeHw, h264Encode, hevcDecode, fpsEncode1080,
    fpsPratinjau540: gl.fps, ffmpegQsv, ffmpegMf, versiWebView: versi,
  };
  localStorage.setItem(KUNCI_KEMAMPUAN, JSON.stringify(k));
  return k;
}
