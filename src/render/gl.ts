// Pembungkus WebGL2 kecil: program (dengan cache), tekstur, framebuffer, dan satu segitiga layar penuh.
// Konvensi: v_uv (0,0) = kiri bawah, seperti GLSL biasa. Gambar luar (video/foto) diunggah apa adanya
// (baris 0 = atas) dan hanya shader "lapisan" yang membaliknya; framebuffer antara selalu kiri-bawah.

export const SHADER_VERTEX = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

export interface Fbo {
  fb: WebGLFramebuffer;
  tekstur: WebGLTexture;
}

/** Bungkus shader agar keluarannya dijepit 0–1. Framebuffer antara memakai float16, jadi tanpa jepit nilai di luar
 *  rentang (yang dulu terpotong otomatis di 8-bit) akan terbawa ke efek berikutnya dan mengubah hasilnya. */
export function denganJepit(frag: string): string {
  const keluar = /\bout\s+(?:(?:highp|mediump|lowp)\s+)?vec4\s+(\w+)\s*;/.exec(frag);
  const utama = /\bvoid\s+main\s*\(\s*(?:void\s*)?\)/.exec(frag);
  if (!keluar || !utama) return frag;
  const nama = keluar[1];
  return `${frag.slice(0, utama.index)}void arrt_utama()${frag.slice(utama.index + utama[0].length)}
void main() { arrt_utama(); ${nama} = clamp(${nama}, 0.0, 1.0); }`;
}

export type NilaiUniform = number | number[] | WebGLTexture | null;

interface InfoProgram {
  program: WebGLProgram;
  uniform: Map<string, { lokasi: WebGLUniformLocation; tipe: number }>;
}

export class Penggambar {
  readonly gl: WebGL2RenderingContext;
  lebar: number;
  tinggi: number;
  private program_ = new Map<string, InfoProgram>();
  private tekstur_ = new Map<string, { tekstur: WebGLTexture; sumber: unknown }>();
  private fboBebas: Fbo[] = [];
  private fboSemua: Fbo[] = [];
  private vs: WebGLShader;
  /** Framebuffer antara memakai float16 (gradasi halus tanpa garis bertingkat); false bila GPU tidak mendukung. */
  readonly warnaFloat: boolean;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, lebar: number, tinggi: number) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true,
    }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 tidak tersedia di komputer ini.');
    this.gl = gl;
    this.lebar = lebar;
    this.tinggi = tinggi;
    canvas.width = lebar;
    canvas.height = tinggi;
    this.vs = this.kompilasi(gl.VERTEX_SHADER, SHADER_VERTEX);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.warnaFloat = !!gl.getExtension('EXT_color_buffer_float') && this.cobaFbo(gl.RGBA16F, gl.HALF_FLOAT);
  }

  private cobaFbo(format: number, tipe: number): boolean {
    const gl = this.gl;
    const t = gl.createTexture();
    const fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, 4, 4, 0, gl.RGBA, tipe, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(t);
    return ok;
  }

  ubahUkuran(lebar: number, tinggi: number) {
    if (lebar === this.lebar && tinggi === this.tinggi) return;
    this.lebar = lebar;
    this.tinggi = tinggi;
    (this.gl.canvas as HTMLCanvasElement).width = lebar;
    (this.gl.canvas as HTMLCanvasElement).height = tinggi;
    for (const f of this.fboSemua) {
      this.gl.deleteFramebuffer(f.fb);
      this.gl.deleteTexture(f.tekstur);
    }
    this.fboSemua = [];
    this.fboBebas = [];
  }

  private kompilasi(jenis: number, sumber: string): WebGLShader {
    const gl = this.gl;
    const s = gl.createShader(jenis) as WebGLShader;
    gl.shaderSource(s, sumber);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) ?? '';
      gl.deleteShader(s);
      throw new Error(`Shader gagal dikompilasi: ${log.trim()}`);
    }
    return s;
  }

  /** Program dengan cache per kunci. Galat kompilasi dilempar berisi log dari GPU. */
  program(kunci: string, frag: string): WebGLProgram {
    return this.info(kunci, frag).program;
  }

  private info(kunci: string, frag: string): InfoProgram {
    const ada = this.program_.get(kunci);
    if (ada) return ada;
    const gl = this.gl;
    const fs = this.kompilasi(gl.FRAGMENT_SHADER, denganJepit(frag));
    const program = gl.createProgram() as WebGLProgram;
    gl.attachShader(program, this.vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'a_pos');
    gl.linkProgram(program);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) ?? '';
      gl.deleteProgram(program);
      throw new Error(`Shader gagal dikompilasi: ${log.trim()}`);
    }
    const uniform = new Map<string, { lokasi: WebGLUniformLocation; tipe: number }>();
    const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(program, i);
      const lokasi = u && gl.getUniformLocation(program, u.name);
      if (u && lokasi) uniform.set(u.name.replace(/\[0\]$/, ''), { lokasi, tipe: u.type });
    }
    const info = { program, uniform };
    this.program_.set(kunci, info);
    return info;
  }

  private teksturBaru(): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Unggah gambar ke tekstur berkunci. unggahUlang=false melewati unggah bila sumbernya sama (foto). */
  teksturDari(sumber: TexImageSource, kunci: string, unggahUlang = true): WebGLTexture {
    const gl = this.gl;
    let t = this.tekstur_.get(kunci);
    if (t && !unggahUlang && t.sumber === sumber) return t.tekstur;
    if (!t) {
      t = { tekstur: this.teksturBaru(), sumber };
      this.tekstur_.set(kunci, t);
    }
    t.sumber = sumber;
    gl.bindTexture(gl.TEXTURE_2D, t.tekstur);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
    return t.tekstur;
  }

  /** Tekstur 3D untuk LUT (RGB, merah berubah paling cepat). */
  tekstur3d(kunci: string, ukuran: number, data: Float32Array): WebGLTexture {
    const ada = this.tekstur_.get(kunci);
    if (ada) return ada.tekstur;
    const gl = this.gl;
    const t = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, ukuran, ukuran, ukuran, 0, gl.RGB, gl.FLOAT, data);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
    this.tekstur_.set(kunci, { tekstur: t, sumber: data });
    return t;
  }

  lupakanTekstur(kunci: string) {
    const t = this.tekstur_.get(kunci);
    if (!t) return;
    this.gl.deleteTexture(t.tekstur);
    this.tekstur_.delete(kunci);
  }

  /** Framebuffer seukuran kanvas dari kolam; kembalikan dengan lepas(). */
  ambilFbo(): Fbo {
    const bebas = this.fboBebas.pop();
    if (bebas) return bebas;
    const gl = this.gl;
    const tekstur = this.teksturBaru();
    if (this.warnaFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.lebar, this.tinggi, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.lebar, this.tinggi, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tekstur, 0);
    const f = { fb, tekstur };
    this.fboSemua.push(f);
    return f;
  }

  lepas(...f: Fbo[]) {
    this.fboBebas.push(...f);
  }

  bersihkan(target: Fbo | null, r: number, g: number, b: number, a: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, this.lebar, this.tinggi);
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Jalankan program sekali ke seluruh target. Uniform yang tidak ada di shader diabaikan. */
  gambar(kunci: string, frag: string, nilai: Record<string, NilaiUniform>, target: Fbo | null) {
    const gl = this.gl;
    const info = this.info(kunci, frag);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, this.lebar, this.tinggi);
    gl.useProgram(info.program);
    let unit = 0;
    for (const [nama, u] of info.uniform) {
      const v = nilai[nama];
      if (v === undefined) continue;
      switch (u.tipe) {
        case gl.SAMPLER_2D:
        case gl.SAMPLER_3D:
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(u.tipe === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_3D, v as WebGLTexture | null);
          gl.uniform1i(u.lokasi, unit++);
          break;
        case gl.INT:
        case gl.BOOL:
          gl.uniform1i(u.lokasi, Math.round(v as number));
          break;
        case gl.FLOAT:
          gl.uniform1f(u.lokasi, v as number);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.lokasi, v as number[]);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.lokasi, v as number[]);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.lokasi, v as number[]);
          break;
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Baca piksel kanvas; x,y dari kiri atas. Hasil RGBA baris demi baris dari atas. */
  bacaPiksel(x: number, y: number, l: number, t: number): Uint8Array {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const mentah = new Uint8Array(l * t * 4);
    gl.readPixels(x, this.tinggi - y - t, l, t, gl.RGBA, gl.UNSIGNED_BYTE, mentah);
    const hasil = new Uint8Array(mentah.length);
    const baris = l * 4;
    for (let i = 0; i < t; i++) hasil.set(mentah.subarray((t - 1 - i) * baris, (t - i) * baris), i * baris);
    return hasil;
  }

  hapus() {
    const gl = this.gl;
    for (const p of this.program_.values()) gl.deleteProgram(p.program);
    for (const t of this.tekstur_.values()) gl.deleteTexture(t.tekstur);
    for (const f of this.fboSemua) {
      gl.deleteFramebuffer(f.fb);
      gl.deleteTexture(f.tekstur);
    }
    this.program_.clear();
    this.tekstur_.clear();
    this.fboSemua = [];
    this.fboBebas = [];
  }
}

/** Ukuran tampil sebuah sumber gambar. */
export function ukuranGambar(g: TexImageSource): [number, number] {
  if (typeof HTMLVideoElement !== 'undefined' && g instanceof HTMLVideoElement) return [g.videoWidth, g.videoHeight];
  if (typeof HTMLImageElement !== 'undefined' && g instanceof HTMLImageElement) return [g.naturalWidth, g.naturalHeight];
  if (typeof VideoFrame !== 'undefined' && g instanceof VideoFrame) return [g.displayWidth, g.displayHeight];
  const x = g as { width: number; height: number };
  return [x.width, x.height];
}
