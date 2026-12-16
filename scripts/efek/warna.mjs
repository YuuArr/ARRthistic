import { angka, efek, KEPALA, luma, warna as paramWarna } from './bantu.mjs';

// ---- LUT dari operasi warna (17³, cukup halus dengan interpolasi trilinear) ----
const UKURAN = 17;
const jepit = (x) => Math.min(1, Math.max(0, x));
const Y = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const op = {
  eksposur: (s) => (c) => c.map((v) => v * 2 ** s),
  kontras: (k) => (c) => c.map((v) => { const s = v * v * (3 - 2 * v); return v + (s - v) * k * 2 + (v - 0.5) * k * 0.3; }),
  saturasi: (s) => (c) => { const y = Y(c); return c.map((v) => y + (v - y) * s); },
  suhu: (t) => ([r, g, b]) => [r + 0.08 * t, g + 0.01 * t, b - 0.08 * t],
  tint: (m) => ([r, g, b]) => [r + 0.03 * m, g - 0.06 * m, b + 0.03 * m],
  pudar: (f) => (c) => c.map((v) => f * 0.12 + v * (1 - f * 0.2)),
  gamma: (gr, gg = gr, gb = gr) => ([r, g, b]) => [jepit(r) ** gr, jepit(g) ** gg, jepit(b) ** gb],
  kali: (kr, kg, kb) => ([r, g, b]) => [r * kr, g * kg, b * kb],
  tambah: (ar, ag, ab) => ([r, g, b]) => [r + ar, g + ag, b + ab],
  // Warna bayangan dan sorotan terpisah (split toning).
  pisah: (bayangan, sorotan, kuat = 1) => (c) => {
    const y = Y(c);
    const wb = (1 - y) ** 2 * kuat;
    const ws = y ** 2 * kuat;
    return c.map((v, i) => v + (bayangan[i] - 0.5) * 0.35 * wb + (sorotan[i] - 0.5) * 0.35 * ws);
  },
  duotone: (gelap, terang) => (c) => { const y = Y(c); return gelap.map((v, i) => v + (terang[i] - v) * y); },
  campur: (lain, t) => (c) => { const d = lain(c); return c.map((v, i) => v + (d[i] - v) * t); },
  silang: () => ([r, g, b]) => [jepit(r) ** 0.85 * 1.05, jepit(g) ** 1.1, jepit(b) ** 1.4 * 0.9 + 0.08],
};
const rantai = (...f) => (c) => f.reduce((x, fn) => fn(x).map((v) => (Number.isFinite(v) ? v : 0)), c);

function tulisLut(fn) {
  const baris = [`LUT_3D_SIZE ${UKURAN}`];
  const n = UKURAN - 1;
  for (let b = 0; b < UKURAN; b++) for (let g = 0; g < UKURAN; g++) for (let r = 0; r < UKURAN; r++) {
    const k = fn([r / n, g / n, b / n]).map((v) => String(+jepit(v).toFixed(4)));
    baris.push(k.join(' '));
  }
  return `${baris.join('\n')}\n`;
}

const SHADER_LUT = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 v_uv;
out vec4 warna;
uniform sampler2D u_sumber; uniform sampler3D u_lut; uniform float u_lutUkuran; uniform float u_intensitas;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec3 k = clamp(c.rgb, 0.0, 1.0) * (u_lutUkuran - 1.0) / u_lutUkuran + 0.5 / u_lutUkuran;
  warna = vec4(mix(c.rgb, texture(u_lut, k).rgb, u_intensitas / 100.0), c.a);
}`;

const intensitas = angka('intensitas', 'Kekuatan', 0, 100, 100, { satuan: '%', animasi: true });
const lut = (id, nama, sinonim, fn) => efek({ id, nama, sinonim, kelompok: 'warna', parameter: [intensitas], shader: SHADER_LUT, lut: tulisLut(fn) });
const { eksposur, kontras, saturasi, suhu, tint, pudar, gamma, kali, tambah, pisah, duotone, campur, silang } = op;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const LUT = [
  // Port nilai Lumetri "Ketik Efek": suhu +15, eksposur −0,3, kontras +10, saturasi 85 %.
  lut('hangat-redup', 'Hangat redup', ['warm moody', 'hangat gelap', 'sinematik hangat', 'cerita malam'], rantai(suhu(0.6), eksposur(-0.3), kontras(0.1), saturasi(0.85))),
  lut('hangat', 'Hangat', ['warm', 'kuning hangat', 'sore', 'cozy'], rantai(suhu(0.8), saturasi(1.05))),
  lut('dingin', 'Dingin', ['cool', 'biru dingin', 'sejuk', 'pagi'], rantai(suhu(-0.8), saturasi(0.95))),
  lut('teal-oranye', 'Teal oranye', ['teal orange', 'blockbuster', 'film hollywood', 'sinematik'], rantai(pisah(hex('#1f8a8a'), hex('#ff9a3c'), 1.6), kontras(0.15), saturasi(1.1))),
  lut('sepia', 'Sepia', ['coklat tua', 'foto lama', 'antik', 'vintage coklat'], rantai(saturasi(0), duotone(hex('#2b1a0e'), hex('#f2dcb3')))),
  lut('film-lawas', 'Film lawas', ['old film', 'retro', 'vintage', 'jadul'], rantai(pudar(0.6), saturasi(0.75), suhu(0.4), tint(-0.3), kontras(-0.05))),
  lut('pudar', 'Pudar', ['faded', 'kusam lembut', 'matte pudar', 'pastel pudar'], rantai(pudar(1), saturasi(0.8), kontras(-0.1))),
  lut('kontras-tinggi', 'Kontras tinggi', ['high contrast', 'tegas', 'punchy', 'dramatis'], rantai(kontras(0.45), saturasi(1.1))),
  lut('malam', 'Malam', ['night', 'day for night', 'gelap biru', 'bulan'], rantai(eksposur(-0.9), suhu(-1), saturasi(0.6), kontras(0.1))),
  lut('horor-hijau', 'Horor hijau', ['horror', 'seram', 'hijau gelap', 'mencekam'], rantai(eksposur(-0.4), tint(-1.2), saturasi(0.55), kontras(0.25), pisah(hex('#1d4a2a'), hex('#b5c98a'), 1.2))),
  lut('senja', 'Senja', ['sunset', 'golden hour', 'magrib', 'jingga'], rantai(pisah(hex('#5a2a6a'), hex('#ffb060'), 1.5), suhu(0.5), saturasi(1.15))),
  lut('pastel', 'Pastel', ['soft', 'lembut', 'manis', 'cerah lembut'], rantai(pudar(0.7), saturasi(0.7), eksposur(0.2), tint(0.3))),
  lut('cerah-hidup', 'Cerah hidup', ['vivid', 'cerah', 'segar', 'warna-warni'], rantai(saturasi(1.4), kontras(0.15), eksposur(0.1))),
  lut('matte', 'Matte', ['matte', 'flat', 'lembut gelap', 'hitam terangkat'], rantai(pudar(1.2), kontras(-0.15), saturasi(0.9))),
  lut('emas', 'Emas', ['gold', 'keemasan', 'mewah', 'kuning emas'], rantai(pisah(hex('#6b4a1a'), hex('#ffd27a'), 1.4), suhu(0.5), saturasi(0.9))),
  lut('sinema-biru', 'Sinema biru', ['blue cinema', 'biru film', 'thriller', 'misteri'], rantai(pisah(hex('#123a6a'), hex('#c8d8ff'), 1.5), kontras(0.15), saturasi(0.8))),
  lut('merah-dramatis', 'Merah dramatis', ['red drama', 'merah', 'marah', 'bahaya'], rantai(kali(1.12, 0.92, 0.9), kontras(0.25), saturasi(1.1))),
  lut('kusam', 'Kusam', ['desaturated', 'pucat', 'muram', 'abu-abu'], rantai(saturasi(0.4), kontras(-0.05))),
  lut('krem', 'Krem', ['cream', 'hangat lembut', 'susu', 'beige'], rantai(duotone(hex('#3a2e25'), hex('#fff1d8')), campur((c) => c, 0.45))),
  lut('film-hangat', 'Film hangat', ['warm film', 'kodak', 'film analog', 'nostalgia'], rantai(gamma(0.95, 1, 1.1), suhu(0.5), kontras(0.12), saturasi(1.05), pudar(0.3))),
  lut('film-hijau', 'Film hijau', ['green film', 'fuji', 'analog hijau', 'hutan'], rantai(tint(-0.6), gamma(1.05, 0.95, 1), kontras(0.1), pudar(0.3))),
  lut('proses-silang', 'Proses silang', ['cross process', 'silang', 'lomo', 'eksperimental'], rantai(silang(), saturasi(1.2))),
  lut('ungu-mimpi', 'Ungu mimpi', ['purple', 'duotone ungu', 'mimpi', 'fantasi'], rantai(duotone(hex('#1b0b3a'), hex('#ffb3e6')), campur((c) => c, 0.25))),
  lut('retro-70', 'Retro 70-an', ['70s', 'tujuh puluhan', 'disko', 'oranye pudar'], rantai(suhu(0.7), tint(0.4), pudar(0.8), saturasi(0.85), kontras(-0.05))),
  lut('bleach-bypass', 'Bleach bypass', ['bleach', 'perak', 'perang', 'keras'], rantai(campur(saturasi(0), 0.6), kontras(0.4))),
  lut('musim-gugur', 'Musim gugur', ['autumn', 'gugur', 'oranye coklat', 'daun'], rantai(pisah(hex('#4a2a1a'), hex('#ffb347'), 1.3), saturasi(1.1), tint(0.2))),
  lut('musim-dingin', 'Musim dingin', ['winter', 'salju', 'beku', 'es'], rantai(suhu(-0.9), saturasi(0.6), eksposur(0.15), pudar(0.4))),
  lut('neon', 'Neon', ['cyberpunk', 'malam kota', 'magenta biru', 'futuristik'], rantai(pisah(hex('#2030ff'), hex('#ff40c0'), 1.8), saturasi(1.3), kontras(0.2))),
  lut('terang-lembut', 'Terang lembut', ['bright', 'airy', 'putih bersih', 'terang'], rantai(eksposur(0.35), kontras(-0.1), saturasi(0.9), tambah(0.02, 0.02, 0.03))),
];

const KOREKSI = `${KEPALA}${luma}uniform float u_eksposur; uniform float u_kontras; uniform float u_saturasi; uniform float u_suhu; uniform float u_tint;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec3 w = c.rgb * exp2(u_eksposur);
  w = (w - 0.5) * (1.0 + u_kontras / 100.0) + 0.5;
  w += vec3(0.08, 0.01, -0.08) * (u_suhu / 100.0) + vec3(0.03, -0.06, 0.03) * (u_tint / 100.0);
  float y = luma(w);
  w = y + (w - y) * (u_saturasi / 100.0);
  warna = vec4(clamp(w, 0.0, 1.0), c.a);
}`;

const HITAM_PUTIH = `${KEPALA}${luma}uniform float u_intensitas; uniform float u_kontras;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float y = clamp((luma(c.rgb) - 0.5) * (1.0 + u_kontras / 100.0) + 0.5, 0.0, 1.0);
  warna = vec4(mix(c.rgb, vec3(y), u_intensitas / 100.0), c.a);
}`;

const NEGATIF = `${KEPALA}uniform float u_intensitas;
void main() { vec4 c = texture(u_sumber, v_uv); warna = vec4(mix(c.rgb, 1.0 - c.rgb, u_intensitas / 100.0), c.a); }`;

// Sorot satu warna: warna terpilih tetap, sisanya hitam putih.
const SOROT_WARNA = `${KEPALA}${luma}uniform vec3 u_pilih; uniform float u_toleransi; uniform float u_intensitas;
vec3 keHsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec3 a = keHsv(c.rgb); vec3 b = keHsv(u_pilih);
  float jarak = min(abs(a.x - b.x), 1.0 - abs(a.x - b.x));
  float jaga = (1.0 - smoothstep(u_toleransi / 200.0, u_toleransi / 200.0 + 0.05, jarak)) * smoothstep(0.1, 0.25, a.y);
  float abu = mix(1.0, 1.0 - jaga, u_intensitas / 100.0);
  warna = vec4(mix(c.rgb, vec3(luma(c.rgb)), abu * (u_intensitas / 100.0)), c.a);
}`;

export default [
  ...LUT,
  efek({
    id: 'koreksi-warna', nama: 'Koreksi warna', kelompok: 'warna', sinonim: ['color correction', 'atur warna', 'kecerahan', 'saturasi', 'brightness'],
    parameter: [
      angka('eksposur', 'Kecerahan', -2, 2, 0, { langkah: 0.05, satuan: 'stop' }), angka('kontras', 'Kontras', -50, 100, 0, { satuan: '%' }),
      angka('saturasi', 'Saturasi', 0, 200, 100, { satuan: '%' }), angka('suhu', 'Suhu (dingin–hangat)', -100, 100, 0),
      angka('tint', 'Tint (hijau–magenta)', -100, 100, 0),
    ],
    shader: KOREKSI,
  }),
  efek({
    id: 'hitam-putih', nama: 'Hitam putih', kelompok: 'warna', sinonim: ['bw', 'grayscale', 'monokrom', 'black white'],
    parameter: [intensitas, angka('kontras', 'Kontras', -50, 100, 10, { satuan: '%' })],
    shader: HITAM_PUTIH,
  }),
  efek({ id: 'negatif', nama: 'Negatif', kelompok: 'warna', sinonim: ['invert', 'kebalikan', 'klise', 'negative'], parameter: [intensitas], shader: NEGATIF }),
  efek({
    id: 'sorot-warna', nama: 'Sorot satu warna', kelompok: 'warna', sinonim: ['color pop', 'satu warna', 'selective color', 'warna pilihan'],
    parameter: [paramWarna('pilih', 'Warna yang dipertahankan', '#d03030'), angka('toleransi', 'Jangkauan warna', 2, 60, 15, { satuan: '%' }), intensitas],
    shader: SOROT_WARNA,
  }),
];
