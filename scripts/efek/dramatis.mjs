// Efek dramatis: bilah sinema, impact frame, garis kecepatan anime, halftone, komik, duotone.
// Semua shader buatan sendiri (tanpa kode pihak ketiga).
import { ACAK, angka, efek, KEPALA, luma, pilihan, SKALA_PX, titik, varian, warna } from './bantu.mjs';

const DASAR = `${KEPALA}${ACAK}${SKALA_PX}${luma}`;
// Lama balok (detik sampai frame terakhir), dari waktu dan progres.
const LAMA = 'float lamaBalok() { return u_progres > 0.0001 ? u_waktu / u_progres : 1.0e6; }\n';

const BILAH = `${DASAR}${LAMA}uniform float u_tebal; uniform vec3 u_warna; uniform float u_masuk;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float a = 1.0;
  if (u_masuk < 0.5) a = smoothstep(0.0, 0.6, u_waktu) * smoothstep(0.0, 0.6, lamaBalok() - u_waktu);
  float h = u_tebal / 100.0 * a;
  float tepi = 1.0 / u_resolusi.y;
  float m = max(1.0 - smoothstep(h - tepi, h, v_uv.y), smoothstep(1.0 - h, 1.0 - h + tepi, v_uv.y));
  if (h <= 0.0) m = 0.0;
  warna = vec4(mix(c.rgb, u_warna, m), c.a);
}`;

// Impact frame ala anime: 2 kilat (gambar tinta terbalik / putih / merah), lalu guncangan, punch-in, dan
// pecahan warna yang mereda.
const IMPACT = `${DASAR}uniform float u_kuat; uniform float u_gaya;
void main() {
  float t = u_waktu;
  float k = u_kuat / 100.0;
  float reda = exp(-t / 0.18);
  float langkah = floor(t * 30.0);
  vec2 arah = vec2(acak3(langkah, 1.0, u_seed), acak3(langkah, 2.0, u_seed)) * 2.0 - 1.0;
  vec2 amp = pxKeUv(28.0) * reda * k;
  float zoom = 1.0 + 0.08 * reda * k;
  vec2 uv = 0.5 + (v_uv - 0.5) / zoom + arah * amp;
  vec2 pecah = vec2(pxKeUv(12.0).x * reda * k, 0.0);
  vec3 c = vec3(
    texture(u_sumber, clamp(uv + pecah, 0.0, 1.0)).r,
    texture(u_sumber, clamp(uv, 0.0, 1.0)).g,
    texture(u_sumber, clamp(uv - pecah, 0.0, 1.0)).b);
  float l = luma(c);
  float tinta = 1.0 - smoothstep(0.42, 0.48, l);
  vec3 kejut;
  if (u_gaya < 0.5) kejut = vec3(tinta);
  else if (u_gaya < 1.5) kejut = mix(c, vec3(1.0), 0.85);
  else kejut = mix(vec3(0.06, 0.0, 0.0), vec3(1.0, 0.12, 0.06), tinta);
  float kilat = (t < 0.08 || (t >= 0.12 && t < 0.16)) ? 1.0 : 0.0;
  warna = vec4(mix(c, kejut, kilat * k), 1.0);
}`;

// Garis kecepatan memusat (manga): irisan sudut acak yang berganti 12× per detik, kosong di sekitar titik pusat.
const GARIS = `${DASAR}uniform vec2 u_titik; uniform float u_jumlah; uniform float u_ruang; uniform float u_kuat; uniform float u_warna;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 asp = u_resolusi / min(u_resolusi.x, u_resolusi.y);
  vec2 d = (v_uv - u_titik) * asp;
  float r = length(d);
  float sudut = atan(d.y, d.x) / 6.2831853 + 0.5;
  float sel = floor(sudut * u_jumlah);
  float f = floor(u_waktu * 12.0);
  float ada = step(0.45, acak3(sel, f, u_seed));
  float lebar = mix(0.15, 0.6, acak3(sel, f + 7.0, u_seed));
  float pos = abs(fract(sudut * u_jumlah) - 0.5);
  float garis = 1.0 - smoothstep(lebar * 0.5 - 0.08, lebar * 0.5, pos);
  float r0 = u_ruang / 100.0 * (0.8 + 0.6 * acak3(sel, f + 3.0, u_seed));
  float a = ada * garis * smoothstep(r0, r0 + 0.25, r) * u_kuat / 100.0;
  vec3 w = u_warna < 0.5 ? vec3(1.0) : vec3(0.0);
  warna = vec4(mix(c.rgb, w, a), c.a);
}`;

// Halftone: titik raster miring 45°, besar titik dari gelapnya gambar.
const HALFTONE = `${DASAR}uniform float u_ukuran; uniform float u_mode; uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float s = max(2.0, u_ukuran * skalaPx());
  mat2 putar = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678);
  vec2 q = putar * (v_uv * u_resolusi) / s;
  vec2 pusat = floor(q) + 0.5;
  vec2 pusatPx = transpose(putar) * pusat * s;
  vec3 cs = texture(u_sumber, clamp(pusatPx / u_resolusi, 0.0, 1.0)).rgb;
  float jari = sqrt(1.0 - luma(cs)) * 0.72;
  float jarak = length(q - pusat);
  float aa = max(fwidth(jarak), 0.02);
  float titik = 1.0 - smoothstep(jari - aa, jari + aa, jarak);
  vec3 kertas = vec3(0.97, 0.95, 0.9);
  vec3 tinta = u_mode < 0.5 ? vec3(0.07) : clamp((cs - 0.5) * 1.3 + 0.4, 0.0, 1.0);
  warna = vec4(mix(c.rgb, mix(kertas, tinta, titik), u_kuat / 100.0), c.a);
}`;

// Komik: warna dipadatkan ke beberapa tingkat + garis tinta dari tepi (Sobel).
const KOMIK = `${DASAR}uniform float u_garis; uniform float u_tingkat; uniform float u_kuat;
float L(vec2 o) { return luma(texture(u_sumber, clamp(v_uv + o, 0.0, 1.0)).rgb); }
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 o = pxKeUv(1.5);
  float tl = L(vec2(-o.x, o.y)), t = L(vec2(0.0, o.y)), tr = L(o);
  float l = L(vec2(-o.x, 0.0)), r = L(vec2(o.x, 0.0));
  float bl = L(-o), b = L(vec2(0.0, -o.y)), br = L(vec2(o.x, -o.y));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  float tepi = length(vec2(gx, gy));
  float tinta = smoothstep(0.12, 0.35, tepi * u_garis / 60.0);
  vec3 p = floor(c.rgb * u_tingkat + 0.5) / u_tingkat;
  p = clamp(mix(vec3(luma(p)), p, 1.35), 0.0, 1.0);
  vec3 h = mix(p, vec3(0.04), tinta);
  warna = vec4(mix(c.rgb, h, u_kuat / 100.0), c.a);
}`;

const DUOTONE = `${DASAR}uniform vec3 u_gelap; uniform vec3 u_terang; uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float l = smoothstep(0.02, 0.98, luma(c.rgb));
  warna = vec4(mix(c.rgb, mix(u_gelap, u_terang, l), u_kuat / 100.0), c.a);
}`;

export default [
  efek({
    id: 'bilah-sinema', nama: 'Bilah sinema', kelompok: 'fokus',
    sinonim: ['letterbox', 'cinematic bars', 'bar hitam', 'sinematik', 'film lebar', 'widescreen'],
    parameter: [
      angka('tebal', 'Tebal tiap bilah', 0, 30, 12, { satuan: '%', animasi: true }),
      pilihan('masuk', 'Muncul', ['geser masuk', 'langsung']),
      warna('warna', 'Warna', '#000000'),
    ],
    shader: BILAH,
  }),
  ...varian({
    kelompok: 'gerak', shader: IMPACT,
    parameter: [angka('kuat', 'Kekuatan', 0, 100, 100, { satuan: '%' }), pilihan('gaya', 'Kilat', ['tinta terbalik', 'putih', 'merah'])],
  }, [
    ['impact-frame', 'Impact frame', ['impact', 'pukulan', 'hantaman', 'kejut', 'anime hit', 'smash'], {}],
    ['impact-frame-merah', 'Impact frame merah', ['impact merah', 'pukulan merah', 'marah', 'darah'], { gaya: 'merah' }],
  ]),
  efek({
    id: 'garis-kecepatan', nama: 'Garis kecepatan', kelompok: 'tekstur',
    sinonim: ['speed lines', 'garis anime', 'garis manga', 'focus lines', 'garis fokus', 'syok'],
    parameter: [
      titik('titik', 'Titik pusat'),
      angka('jumlah', 'Jumlah garis', 40, 300, 140),
      angka('ruang', 'Ruang kosong tengah', 5, 90, 35, { satuan: '%' }),
      angka('kuat', 'Kekuatan', 0, 100, 80, { satuan: '%', animasi: true }),
      pilihan('warna', 'Warna garis', ['putih', 'hitam']),
    ],
    shader: GARIS,
  }),
  efek({
    id: 'halftone', nama: 'Halftone', kelompok: 'tekstur',
    sinonim: ['titik raster', 'komik lama', 'pop art', 'cetak koran', 'dots', 'manga screentone'],
    parameter: [
      angka('ukuran', 'Ukuran titik', 4, 40, 10, { satuan: 'px' }),
      pilihan('mode', 'Warna', ['hitam-putih', 'berwarna']),
      angka('kuat', 'Kekuatan', 0, 100, 100, { satuan: '%', animasi: true }),
    ],
    shader: HALFTONE,
  }),
  efek({
    id: 'komik', nama: 'Gaya komik', kelompok: 'tekstur',
    sinonim: ['comic', 'kartun', 'cel shading', 'garis tinta', 'ilustrasi', 'manga'],
    parameter: [
      angka('garis', 'Tebal tinta', 0, 100, 60, { satuan: '%' }),
      angka('tingkat', 'Tingkat warna', 2, 8, 4, { langkah: 1 }),
      angka('kuat', 'Kekuatan', 0, 100, 100, { satuan: '%', animasi: true }),
    ],
    shader: KOMIK,
  }),
  ...varian({
    kelompok: 'warna', shader: DUOTONE,
    parameter: [warna('gelap', 'Warna gelap', '#12000a'), warna('terang', 'Warna terang', '#ff4a3a'), angka('kuat', 'Kekuatan', 0, 100, 100, { satuan: '%', animasi: true })],
  }, [
    ['duotone-merah', 'Duotone merah', ['duotone', 'dua warna', 'merah hitam', 'villain'], {}],
    ['duotone-biru', 'Duotone biru', ['duotone biru', 'biru hitam', 'dingin dramatis'], { gelap: '#050b24', terang: '#7fd8ff' }],
    ['duotone-emas', 'Duotone emas', ['duotone emas', 'emas hitam', 'agung', 'ilahi'], { gelap: '#1a1008', terang: '#ffd27a' }],
  ]),
];
