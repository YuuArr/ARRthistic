// Bantuan penulisan efek bawaan: kepala shader, parameter umum.
export const KEPALA = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 warna;
uniform sampler2D u_sumber;
uniform vec2 u_resolusi;
uniform float u_progres;
uniform float u_waktu;
uniform float u_seed;
`;

export const KEPALA_TRANSISI = `${KEPALA}uniform sampler2D u_tujuan;
`;

export const efek = (o) => ({
  format: 1, versi: 1, jenis: 'efek', parameter: [], shader: null, resep: null, teks: null, ...o,
});

export const angka = (id, label, min, maks, bawaan, lain = {}) => ({ id, label, tipe: 'angka', min, maks, bawaan, ...lain });
export const pilihan = (id, label, daftar, bawaan) => ({ id, label, tipe: 'pilihan', pilihan: daftar, bawaan: bawaan ?? daftar[0] });
export const titik = (id, label, bawaan = [0.5, 0.5]) => ({ id, label, tipe: 'titik', bawaan });
export const warna = (id, label, bawaan) => ({ id, label, tipe: 'warna', bawaan });

// Acak deterministik (sama untuk pratinjau dan ekspor): hash PCG dari bilangan bulat.
export const ACAK = `
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float acak3(float a, float b, float c) { return float(pcg(uint(int(a) + 4096) ^ pcg(uint(int(b) + 4096) ^ pcg(uint(int(c) + 4096))))) / 4294967295.0; }
float acak2(vec2 p) { return acak3(p.x, p.y, u_seed); }
float derau(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acak2(i), acak2(i + vec2(1, 0)), f.x), mix(acak2(i + vec2(0, 1)), acak2(i + vec2(1, 1)), f.x), f.y);
}
`;

// Skala piksel: parameter ditulis dalam piksel pada sisi pendek 1080; pratinjau 540 → separuh.
export const SKALA_PX = `float skalaPx() { return min(u_resolusi.x, u_resolusi.y) / 1080.0; }
vec2 pxKeUv(float px) { return vec2(px * skalaPx()) / u_resolusi; }
`;

export const luma = `float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/** Beberapa varian berbagi satu shader: daftar [id, nama, sinonim, nilai bawaan]. */
export const varian = (dasar, daftar) =>
  daftar.map(([id, nama, sinonim, bawaan]) =>
    efek({ ...dasar, id, nama, sinonim, parameter: dasar.parameter.map((p) => (p.id in (bawaan ?? {}) ? { ...p, bawaan: bawaan[p.id] } : p)) }));
