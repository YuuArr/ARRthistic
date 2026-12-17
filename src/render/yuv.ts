// Ubah komposit RGB (float) menjadi YUV 4:2:0 BT.709 rentang TV (16–235), dikemas I420 dalam satu framebuffer RGBA8.
// Dengan begini rumus warna ditentukan sendiri (bukan tebakan encoder), lalu label BT.709 di berkas benar-benar
// sesuai isinya. Pembulatan ke 8-bit diberi dither segitiga ±1 agar gradasi halus tidak bergaris (banding).
import type { Penggambar } from './gl';

const SHADER_YUV = `#version 300 es
precision highp float;
precision highp int;
out vec4 warna;
uniform sampler2D u_sumber;
uniform ivec2 u_ukuran;
uniform uint u_seed;
uniform int u_faktor;

uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float acak(uint v) { return float(pcg(v)) / 4294967295.0; }

// Piksel keluaran (x, y) dari kiri atas; komposit tersimpan kiri bawah dan bisa u_faktor× lebih besar
// (supersampling): rata-rata u_faktor×u_faktor texel per piksel.
vec3 rgb(ivec2 p) {
  int f = u_faktor;
  ivec2 a = ivec2(p.x, u_ukuran.y - 1 - p.y) * f;
  vec3 s = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    if (j >= f) break;
    for (int i = 0; i < 4; i++) {
      if (i >= f) break;
      s += texelFetch(u_sumber, a + ivec2(i, j), 0).rgb;
    }
  }
  return s / float(f * f);
}

const vec3 KY = vec3(0.2126, 0.7152, 0.0722);

float nilai(int o) {
  int w = u_ukuran.x, h = u_ukuran.y;
  int luasY = w * h;
  if (o < luasY) return 16.0 + 219.0 * dot(clamp(rgb(ivec2(o % w, o / w)), 0.0, 1.0), KY);
  o -= luasY;
  int wc = w / 2;
  int luasC = wc * (h / 2);
  bool v = o >= luasC;
  if (v) o -= luasC;
  ivec2 p = ivec2(o % wc, o / wc) * 2;
  vec3 c = clamp((rgb(p) + rgb(p + ivec2(1, 0)) + rgb(p + ivec2(0, 1)) + rgb(p + ivec2(1, 1))) * 0.25, 0.0, 1.0);
  float y = dot(c, KY);
  return 128.0 + 224.0 * (v ? (c.r - y) / 1.5748 : (c.b - y) / 1.8556);
}

void main() {
  ivec2 f = ivec2(gl_FragCoord.xy);
  int dasar = (f.y * (u_ukuran.x / 4) + f.x) * 4;
  vec4 hasil;
  for (int i = 0; i < 4; i++) {
    uint kunci = uint(dasar + i) * 2u + u_seed * 2654435761u;
    float d = acak(kunci) + acak(kunci + 1u) - 1.0;
    hasil[i] = clamp(floor(nilai(dasar + i) + d * 0.5 + 0.5), 0.0, 255.0) / 255.0;
  }
  warna = hasil;
}`;

/** Ukuran yang bisa dikemas: lebar kelipatan 4, tinggi genap. */
export const bisaYuv = (lebar: number, tinggi: number) => lebar % 4 === 0 && tinggi % 2 === 0 && lebar > 0 && tinggi > 0;

export const WARNA_BT709: VideoColorSpaceInit = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };

export class PengubahYuv {
  private readonly fb: WebGLFramebuffer;
  private readonly tekstur: WebGLTexture;
  private readonly program: WebGLProgram;
  private readonly lokasi: Record<'sumber' | 'ukuran' | 'seed' | 'faktor', WebGLUniformLocation | null>;
  readonly data: Uint8Array;

  /** lebar×tinggi = ukuran keluaran; komposit boleh faktor× lebih besar (1–4). */
  constructor(private readonly g: Penggambar, readonly lebar: number, readonly tinggi: number, readonly faktor = 1) {
    if (!Number.isInteger(faktor) || faktor < 1 || faktor > 4) throw new Error(`Faktor supersampling ${faktor} tidak didukung.`);
    if (!bisaYuv(lebar, tinggi)) throw new Error(`Ukuran ${lebar}×${tinggi} tidak bisa dikemas I420.`);
    const gl = g.gl;
    this.tekstur = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, this.tekstur);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, lebar / 4, (tinggi * 3) / 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.fb = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tekstur, 0);
    this.program = g.program('yuv420', SHADER_YUV);
    this.lokasi = {
      sumber: gl.getUniformLocation(this.program, 'u_sumber'),
      ukuran: gl.getUniformLocation(this.program, 'u_ukuran'),
      seed: gl.getUniformLocation(this.program, 'u_seed'),
      faktor: gl.getUniformLocation(this.program, 'u_faktor'),
    };
    this.data = new Uint8Array((lebar * tinggi * 3) / 2);
  }

  /** Isi this.data dengan I420 (Y, lalu U, lalu V) dari komposit. seed berbeda tiap frame agar dither tidak diam. */
  ubah(sumber: WebGLTexture, seed: number): Uint8Array {
    const gl = this.g.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.lebar / 4, (this.tinggi * 3) / 2);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sumber);
    gl.uniform1i(this.lokasi.sumber, 0);
    gl.uniform2i(this.lokasi.ukuran, this.lebar, this.tinggi);
    gl.uniform1ui(this.lokasi.seed, seed >>> 0);
    gl.uniform1i(this.lokasi.faktor, this.faktor);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.readPixels(0, 0, this.lebar / 4, (this.tinggi * 3) / 2, gl.RGBA, gl.UNSIGNED_BYTE, this.data);
    return this.data;
  }

  hapus() {
    this.g.gl.deleteFramebuffer(this.fb);
    this.g.gl.deleteTexture(this.tekstur);
  }
}
