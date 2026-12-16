import { ACAK, angka, efek, KEPALA_TRANSISI, SKALA_PX, warna as paramWarna } from './bantu.mjs';

// Aturan semua transisi: progres 0 = klip kiri persis, progres 1 = klip kanan persis.
const K = KEPALA_TRANSISI;
const BANTU = `
float halus(float p) { p = clamp(p, 0.0, 1.0); return p * p * (3.0 - 2.0 * p); }
float puncak(float p) { p = clamp(p, 0.0, 1.0); return 4.0 * p * (1.0 - p); }
vec2 rasio() { return vec2(u_resolusi.x / min(u_resolusi.x, u_resolusi.y), u_resolusi.y / min(u_resolusi.x, u_resolusi.y)); }
`;
const t = (id, nama, sinonim, shader, parameter = []) =>
  efek({ id, nama, sinonim, kelompok: 'transisi', jenis: 'transisi', parameter, shader: `${K}${BANTU}${shader}` });

const lembut = angka('lembut', 'Kelembutan tepi', 0, 30, 5, { satuan: '%' });

// Dorong: A keluar ke arah d, B masuk dari sisi berlawanan.
const dorong = (d) => `
void main() {
  vec2 d = ${d};
  float e = halus(u_progres);
  vec2 ua = v_uv - d * e;
  bool diA = all(greaterThanEqual(ua, vec2(0.0))) && all(lessThanEqual(ua, vec2(1.0)));
  warna = diA ? texture(u_sumber, ua) : texture(u_tujuan, ua + d);
}`;

// Sapu: garis bergerak ke arah d; di belakang garis tampak B.
const sapu = (d) => `uniform float u_lembut;
void main() {
  vec2 d = normalize(${d});
  float s = dot(v_uv - 0.5, d) / dot(abs(d), vec2(1.0)) + 0.5;
  float w = max(0.0005, u_lembut / 200.0);
  float tepi = mix(-w, 1.0 + w, u_progres);
  float m = 1.0 - smoothstep(tepi - w, tepi + w, s);
  warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), m);
}`;

// Tutup geser: B meluncur masuk menutupi A yang diam.
const tutup = (d) => `
void main() {
  vec2 d = ${d};
  vec2 ub = v_uv - d * (halus(u_progres) - 1.0);
  bool diB = all(greaterThanEqual(ub, vec2(0.0))) && all(lessThanEqual(ub, vec2(1.0)));
  warna = diB ? texture(u_tujuan, ub) : texture(u_sumber, v_uv);
}`;

const celup = (warnaGlsl) => `
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  vec4 dasar = p < 0.5 ? texture(u_sumber, v_uv) : texture(u_tujuan, v_uv);
  float g = 1.0 - abs(2.0 * p - 1.0);
  warna = vec4(mix(dasar.rgb, ${warnaGlsl}, g), dasar.a);
}`;

const KABUR = `
vec4 kabur(sampler2D s, vec2 uv, float r) {
  if (r < 0.0005) return texture(s, uv);
  vec4 jumlah = texture(s, uv); float total = 1.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996;
    float j = sqrt((float(i) + 0.5) / 16.0);
    vec2 o = vec2(cos(a), sin(a)) * j * r / rasio();
    jumlah += texture(s, uv + o); total += 1.0;
  }
  return jumlah / total;
}`;

export default [
  t('larut', 'Larut (dissolve)', ['dissolve', 'cross dissolve', 'pudar silang', 'crossfade'], `
void main() { warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), u_progres); }`),
  t('kilat-putih', 'Kilat putih', ['flash', 'putih', 'kilat', 'blitz'], `
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  vec4 dasar = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), smoothstep(0.4, 0.6, p));
  float g = 1.0 - abs(2.0 * p - 1.0);
  warna = vec4(mix(dasar.rgb, vec3(1.0), g * g * (3.0 - 2.0 * g)), dasar.a);
}`),
  t('fade-hitam', 'Celup hitam', ['fade to black', 'gelap', 'dip to black', 'hitam'], celup('vec3(0.0)')),
  t('dip-warna', 'Celup warna', ['dip to color', 'fade warna', 'celup', 'warna penuh'], `uniform vec3 u_warna;${celup('u_warna')}`, [paramWarna('warna', 'Warna', '#f2e6cc')]),
  t('dorong-kiri', 'Dorong ke kiri', ['push left', 'geser kiri', 'slide left', 'dorong'], dorong('vec2(-1.0, 0.0)')),
  t('dorong-kanan', 'Dorong ke kanan', ['push right', 'geser kanan', 'slide right', 'dorong kanan'], dorong('vec2(1.0, 0.0)')),
  t('dorong-atas', 'Dorong ke atas', ['push up', 'geser atas', 'slide up', 'naik'], dorong('vec2(0.0, 1.0)')),
  t('dorong-bawah', 'Dorong ke bawah', ['push down', 'geser bawah', 'slide down', 'turun'], dorong('vec2(0.0, -1.0)')),
  t('sapu-kanan', 'Sapu ke kanan', ['wipe right', 'sapu', 'wipe', 'sapuan'], sapu('vec2(1.0, 0.0)'), [lembut]),
  t('sapu-kiri', 'Sapu ke kiri', ['wipe left', 'sapu kiri', 'hapus kiri', 'sapuan kiri'], sapu('vec2(-1.0, 0.0)'), [lembut]),
  t('sapu-atas', 'Sapu ke atas', ['wipe up', 'sapu atas', 'hapus atas', 'sapuan naik'], sapu('vec2(0.0, 1.0)'), [lembut]),
  t('sapu-bawah', 'Sapu ke bawah', ['wipe down', 'sapu bawah', 'hapus bawah', 'sapuan turun'], sapu('vec2(0.0, -1.0)'), [lembut]),
  t('sapu-diagonal', 'Sapu diagonal', ['diagonal wipe', 'miring', 'sapu miring', 'serong'], sapu('vec2(1.0, -1.0)'), [angka('lembut', 'Kelembutan tepi', 0, 30, 8, { satuan: '%' })]),
  t('tutup-geser-kiri', 'Tutup dari kanan', ['slide over', 'cover', 'masuk dari kanan', 'tutup geser'], tutup('vec2(-1.0, 0.0)')),
  t('tutup-geser-atas', 'Tutup dari bawah', ['cover up', 'masuk dari bawah', 'naik menutup', 'tutup naik'], tutup('vec2(0.0, 1.0)')),
  t('zoom-tembus', 'Zoom tembus', ['zoom through', 'zoom transisi', 'masuk zoom', 'tembus'], `
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  vec2 ua = 0.5 + (v_uv - 0.5) / (1.0 + 2.0 * halus(p));
  vec2 ub = 0.5 + (v_uv - 0.5) / (1.0 + 1.0 * (1.0 - halus(p)));
  vec4 c = mix(texture(u_sumber, ua), texture(u_tujuan, ub), smoothstep(0.35, 0.65, p));
  warna = vec4(min(c.rgb * (1.0 + 0.12 * puncak(p)), 1.0), c.a);
}`),
  t('putar', 'Putar', ['spin', 'rotasi', 'berputar', 'spin transition'], `
vec2 putarUv(vec2 uv, float a, float z) {
  vec2 r = rasio();
  vec2 q = (uv - 0.5) * r;
  q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / z;
  return q / r + 0.5;
}
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  float e = halus(p);
  float z = 1.0 + 1.6 * puncak(p);
  vec4 a = texture(u_sumber, putarUv(v_uv, e * 3.14159265, z));
  vec4 b = texture(u_tujuan, putarUv(v_uv, (e - 1.0) * 3.14159265, z));
  warna = mix(a, b, smoothstep(0.4, 0.6, p));
}`),
  t('glitch-transisi', 'Transisi glitch', ['glitch transition', 'pindah glitch', 'error transisi', 'digital'], `${ACAK}
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  float kuat = puncak(p);
  float f = floor(p * 20.0);
  float blok = floor(v_uv.y * 16.0);
  float dx = (acak3(blok, f, u_seed) - 0.5) * 0.2 * kuat;
  float pisah = 0.012 * kuat;
  vec2 uv = vec2(clamp(v_uv.x + dx, 0.0, 1.0), v_uv.y);
  float pilih = p >= 1.0 ? 1.0 : step(acak3(blok, floor(v_uv.x * 5.0), f + 9.0) * 0.5 + 0.25, p);
  vec4 a = vec4(texture(u_sumber, uv + vec2(pisah, 0.0)).r, texture(u_sumber, uv).g, texture(u_sumber, uv - vec2(pisah, 0.0)).b, 1.0);
  vec4 b = vec4(texture(u_tujuan, uv + vec2(pisah, 0.0)).r, texture(u_tujuan, uv).g, texture(u_tujuan, uv - vec2(pisah, 0.0)).b, 1.0);
  warna = mix(a, b, pilih);
}`),
  t('cahaya-bocor', 'Cahaya bocor', ['light leak transition', 'flare transisi', 'cahaya', 'sinar'], `uniform vec3 u_warna;
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  vec4 dasar = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), smoothstep(0.3, 0.7, p));
  vec2 pusat = vec2(mix(-0.2, 1.2, p), 0.6);
  vec2 d = (v_uv - pusat) * vec2(1.0, 0.5);
  vec3 l = clamp(u_warna * exp(-dot(d, d) * 5.0) * puncak(p) * 1.1, 0.0, 1.0);
  warna = vec4(1.0 - (1.0 - dasar.rgb) * (1.0 - l), dasar.a);
}`, [paramWarna('warna', 'Warna cahaya', '#ffa64d')]),
  t('kertas-sobek', 'Kertas sobek', ['paper tear', 'sobek', 'robek', 'kertas'], `${ACAK}
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  float s = 1.0 - v_uv.y;
  float tepi = mix(-0.15, 1.15, halus(p)) + (derau(vec2(v_uv.x * 18.0, 3.0)) - 0.5) * 0.12 + (derau(vec2(v_uv.x * 60.0, 7.0)) - 0.5) * 0.03;
  vec4 a = texture(u_sumber, v_uv);
  vec4 b = texture(u_tujuan, v_uv);
  if (s < tepi - 0.015) warna = b;
  else if (s < tepi) warna = vec4(vec3(0.96, 0.94, 0.88) * (0.9 + 0.1 * derau(v_uv * 200.0)), 1.0);
  else warna = a;
}`),
  t('iris-buka', 'Lingkaran membuka', ['iris open', 'lingkaran', 'buka lingkaran', 'circle'], `uniform float u_lembut;
void main() {
  float w = max(0.0005, u_lembut / 200.0);
  float d = length((v_uv - 0.5) * rasio());
  float rmax = length(rasio() * 0.5);
  float r = mix(-w, rmax + w, halus(u_progres));
  warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), 1.0 - smoothstep(r - w, r + w, d));
}`, [lembut]),
  t('iris-tutup', 'Lingkaran menutup', ['iris close', 'tutup lingkaran', 'mengecil', 'circle close'], `uniform float u_lembut;
void main() {
  float w = max(0.0005, u_lembut / 200.0);
  float d = length((v_uv - 0.5) * rasio());
  float rmax = length(rasio() * 0.5);
  float r = mix(rmax + w, -w, halus(u_progres));
  warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), smoothstep(r - w, r + w, d));
}`, [lembut]),
  t('tirai', 'Tirai', ['blinds', 'kerai', 'jalusi', 'garis-garis'], `uniform float u_jumlah;
void main() {
  float f = fract((1.0 - v_uv.y) * max(1.0, floor(u_jumlah)));
  float w = 0.04;
  float tepi = mix(-w, 1.0 + w, halus(u_progres));
  warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), 1.0 - smoothstep(tepi - w, tepi + w, f));
}`, [angka('jumlah', 'Jumlah bilah', 2, 30, 10)]),
  t('blur-silang', 'Kabur silang', ['blur transition', 'blur dissolve', 'kabur', 'buram pindah'], `${SKALA_PX}${KABUR}
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  float r = puncak(p) * 0.04;
  warna = mix(kabur(u_sumber, v_uv, r), kabur(u_tujuan, v_uv, r), halus(p));
}`),
  t('piksel-transisi', 'Pikselasi transisi', ['pixel transition', 'kotak transisi', 'mosaik pindah', 'pixelate'], `${SKALA_PX}
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  float ukuran = puncak(p) * 90.0;
  vec2 uv = v_uv;
  if (ukuran >= 1.0) { vec2 b = pxKeUv(ukuran); uv = clamp((floor(v_uv / b) + 0.5) * b, 0.0, 1.0); }
  warna = mix(texture(u_sumber, uv), texture(u_tujuan, uv), smoothstep(0.4, 0.6, p));
}`),
  t('riak', 'Riak air', ['ripple', 'gelombang', 'air', 'beriak'], `
void main() {
  float p = clamp(u_progres, 0.0, 1.0);
  vec2 q = (v_uv - 0.5) * rasio();
  float d = length(q);
  vec2 arah = d > 0.0001 ? q / d : vec2(0.0);
  vec2 uv = v_uv + arah / rasio() * sin(d * 40.0 - p * 25.0) * 0.02 * puncak(p);
  warna = mix(texture(u_sumber, uv), texture(u_tujuan, uv), halus(p));
}`),
  t('jam', 'Putaran jam', ['clock wipe', 'radial', 'jarum jam', 'putar sapu'], `uniform float u_lembut;
void main() {
  vec2 q = (v_uv - 0.5) * rasio();
  float s = fract(atan(q.x, q.y) / 6.2831853 + 1.0);
  float w = max(0.0005, u_lembut / 200.0);
  float tepi = mix(-w, 1.0 + w, u_progres);
  warna = mix(texture(u_sumber, v_uv), texture(u_tujuan, v_uv), 1.0 - smoothstep(tepi - w, tepi + w, s));
}`, [angka('lembut', 'Kelembutan tepi', 0, 30, 2, { satuan: '%' })]),
];
