import { angka, efek, KEPALA, luma, SKALA_PX, titik, varian } from './bantu.mjs';

// Kabur satu arah, 13 titik Gauss. Kabur penuh = resep mendatar + tegak (dua lintasan, cepat).
const kaburArah = (arah) => `${KEPALA}${SKALA_PX}uniform float u_radius;
void main() {
  vec2 langkah = ${arah} * pxKeUv(u_radius) / 6.0;
  vec4 jumlah = vec4(0.0); float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float w = exp(-float(i * i) / 18.0);
    jumlah += texture(u_sumber, v_uv + langkah * float(i)) * w;
    total += w;
  }
  warna = jumlah / total;
}`;

const radius = (bawaan) => angka('radius', 'Kekuatan kabur', 0, 60, bawaan, { satuan: 'px', animasi: true });

const VIGNETTE = `${KEPALA}uniform float u_kuat; uniform float u_ukuran; uniform float u_halus;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 d = (v_uv - 0.5) * vec2(u_resolusi.x / min(u_resolusi.x, u_resolusi.y), u_resolusi.y / min(u_resolusi.x, u_resolusi.y));
  float r = length(d) / 0.7071;
  float v = smoothstep(u_ukuran / 100.0, u_ukuran / 100.0 + max(0.01, u_halus / 100.0), r);
  warna = vec4(c.rgb * (1.0 - v * u_kuat / 100.0), c.a);
}`;

const SOROTAN = `${KEPALA}uniform vec2 u_titik; uniform float u_ukuran; uniform float u_gelap;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 d = (v_uv - u_titik) * vec2(u_resolusi.x / u_resolusi.y, 1.0);
  float v = smoothstep(u_ukuran / 100.0, u_ukuran / 100.0 * 1.6, length(d));
  warna = vec4(c.rgb * (1.0 - v * u_gelap / 100.0), c.a);
}`;

// Kabur dua dimensi satu lintasan (cakram 24 titik), dipakai efek yang kekuatannya berubah per piksel.
const CAKRAM = `
vec4 kaburCakram(vec2 uv, float r) {
  if (r < 0.0005) return texture(u_sumber, uv);
  vec4 jumlah = texture(u_sumber, uv); float total = 1.0;
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.39996;
    float d = sqrt(float(i) + 0.5) / sqrt(24.0);
    vec2 o = vec2(cos(a), sin(a)) * d * r * vec2(u_resolusi.y / u_resolusi.x, 1.0);
    jumlah += texture(u_sumber, uv + o); total += 1.0;
  }
  return jumlah / total;
}`;

const TILT = `${KEPALA}${SKALA_PX}${CAKRAM}uniform float u_posisi; uniform float u_lebar; uniform float u_radius;
void main() {
  float jarak = abs((1.0 - v_uv.y) - u_posisi / 100.0);
  float k = smoothstep(u_lebar / 200.0, u_lebar / 200.0 + 0.2, jarak);
  warna = kaburCakram(v_uv, k * u_radius * skalaPx() / u_resolusi.y);
}`;

const FOKUS_TENGAH = `${KEPALA}${SKALA_PX}${CAKRAM}uniform vec2 u_titik; uniform float u_ukuran; uniform float u_radius;
void main() {
  vec2 d = (v_uv - u_titik) * vec2(u_resolusi.x / u_resolusi.y, 1.0);
  float k = smoothstep(u_ukuran / 100.0, u_ukuran / 100.0 + 0.3, length(d));
  warna = kaburCakram(v_uv, k * u_radius * skalaPx() / u_resolusi.y);
}`;

const GERAK = `${KEPALA}${SKALA_PX}uniform float u_panjang; uniform float u_sudut;
void main() {
  float a = radians(u_sudut);
  vec2 arah = vec2(cos(a), sin(a)) * pxKeUv(u_panjang) / 7.0;
  vec4 jumlah = vec4(0.0);
  for (int i = -7; i <= 7; i++) jumlah += texture(u_sumber, v_uv + arah * float(i));
  warna = jumlah / 15.0;
}`;

const ZOOM = `${KEPALA}uniform vec2 u_titik; uniform float u_kuat;
void main() {
  vec2 d = v_uv - u_titik;
  vec4 jumlah = vec4(0.0);
  for (int i = 0; i < 16; i++) jumlah += texture(u_sumber, u_titik + d * (1.0 - u_kuat / 100.0 * float(i) / 15.0));
  warna = jumlah / 16.0;
}`;

const TAJAM = `${KEPALA}${SKALA_PX}${luma}uniform float u_kuat;
void main() {
  vec2 p = pxKeUv(1.5);
  vec4 c = texture(u_sumber, v_uv);
  vec4 rata = (texture(u_sumber, v_uv + vec2(p.x, 0.0)) + texture(u_sumber, v_uv - vec2(p.x, 0.0))
    + texture(u_sumber, v_uv + vec2(0.0, p.y)) + texture(u_sumber, v_uv - vec2(0.0, p.y))) * 0.25;
  warna = vec4(clamp(c.rgb + (c.rgb - rata.rgb) * u_kuat / 25.0, 0.0, 1.0), c.a);
}`;

export default [
  efek({ id: 'kabur-mendatar', nama: 'Kabur mendatar', kelompok: 'fokus', sinonim: ['blur horizontal', 'blur h', 'kabur samping'], parameter: [radius(12)], shader: kaburArah('vec2(1.0, 0.0)') }),
  efek({ id: 'kabur-tegak', nama: 'Kabur tegak', kelompok: 'fokus', sinonim: ['blur vertikal', 'blur v', 'kabur atas bawah'], parameter: [radius(12)], shader: kaburArah('vec2(0.0, 1.0)') }),
  efek({
    id: 'kabur', nama: 'Kabur', kelompok: 'fokus', sinonim: ['blur', 'buram', 'gaussian blur', 'samar'],
    resep: [{ efekId: 'kabur-mendatar', nilai: { radius: 14 } }, { efekId: 'kabur-tegak', nilai: { radius: 14 } }],
  }),
  efek({
    id: 'kabur-bertahap', nama: 'Kabur bertahap', kelompok: 'fokus', sinonim: ['blur bertahap', 'makin buram', 'blur out', 'kabur keluar'],
    resep: [
      { efekId: 'kabur-mendatar', nilai: { radius: { awal: 0, akhir: 15, easing: 'masuk' } } },
      { efekId: 'kabur-tegak', nilai: { radius: { awal: 0, akhir: 15, easing: 'masuk' } } },
    ],
  }),
  ...varian({
    kelompok: 'fokus', shader: VIGNETTE,
    parameter: [angka('kuat', 'Kegelapan', 0, 100, 35, { satuan: '%' }), angka('ukuran', 'Ukuran terang', 0, 100, 55, { satuan: '%' }), angka('halus', 'Kelembutan', 1, 100, 60, { satuan: '%' })],
  }, [
    ['vignette', 'Vignette', ['vinyet', 'tepi gelap', 'bingkai gelap', 'vignet'], {}],
    ['vignette-kuat', 'Vignette kuat', ['vinyet kuat', 'tepi sangat gelap', 'terowongan'], { kuat: 75, ukuran: 35, halus: 50 }],
  ]),
  efek({
    id: 'sorotan', nama: 'Sorotan', kelompok: 'fokus', sinonim: ['spotlight', 'lampu sorot', 'fokus cahaya', 'highlight'],
    parameter: [titik('titik', 'Pusat sorotan'), angka('ukuran', 'Ukuran', 5, 80, 30, { satuan: '%' }), angka('gelap', 'Kegelapan luar', 0, 100, 70, { satuan: '%' })],
    shader: SOROTAN,
  }),
  efek({
    id: 'tilt-shift', nama: 'Tilt shift', kelompok: 'fokus', sinonim: ['miniatur', 'tiltshift', 'fokus pita', 'diorama'],
    parameter: [angka('posisi', 'Posisi fokus', 0, 100, 50, { satuan: '%' }), angka('lebar', 'Lebar fokus', 5, 100, 25, { satuan: '%' }), angka('radius', 'Kekuatan kabur', 0, 60, 20, { satuan: 'px' })],
    shader: TILT,
  }),
  efek({
    id: 'fokus-tengah', nama: 'Fokus tengah', kelompok: 'fokus', sinonim: ['fokus titik', 'latar buram', 'bokeh tepi', 'portrait'],
    parameter: [titik('titik', 'Titik fokus'), angka('ukuran', 'Ukuran tajam', 5, 80, 25, { satuan: '%' }), angka('radius', 'Kekuatan kabur', 0, 60, 18, { satuan: 'px' })],
    shader: FOKUS_TENGAH,
  }),
  efek({
    id: 'blur-gerak', nama: 'Kabur gerak', kelompok: 'fokus', sinonim: ['motion blur', 'blur gerak', 'ngebut', 'kecepatan'],
    parameter: [angka('panjang', 'Panjang', 0, 120, 30, { satuan: 'px', animasi: true }), angka('sudut', 'Arah', 0, 180, 0, { satuan: '°' })],
    shader: GERAK,
  }),
  efek({
    id: 'kabur-zoom', nama: 'Kabur zoom', kelompok: 'fokus', sinonim: ['zoom blur', 'radial blur', 'warp', 'lorong'],
    parameter: [titik('titik', 'Pusat'), angka('kuat', 'Kekuatan', 0, 40, 10, { satuan: '%', animasi: true })],
    shader: ZOOM,
  }),
  efek({
    id: 'tajamkan', nama: 'Tajamkan', kelompok: 'fokus', sinonim: ['sharpen', 'pertajam', 'jelas', 'detail'],
    parameter: [angka('kuat', 'Kekuatan', 0, 100, 30, { satuan: '%' })],
    shader: TAJAM,
  }),
];
