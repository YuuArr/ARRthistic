import { ACAK, angka, efek, KEPALA, luma, SKALA_PX, varian, warna as paramWarna } from './bantu.mjs';

// Semua acak memakai nomor frame (24 per detik) + u_seed: pratinjau dan ekspor sama persis.
const FRAME = 'float frame() { return floor(u_waktu * 24.0 + 0.0001); }\n';
const DASAR = `${KEPALA}${ACAK}${SKALA_PX}${FRAME}`;
const kuat = (bawaan, label = 'Kekuatan') => angka('kuat', label, 0, 100, bawaan, { satuan: '%', animasi: true });
const jumlah = (bawaan, label = 'Jumlah') => angka('jumlah', label, 0, 100, bawaan, { satuan: '%' });

// Butiran film: derau berpusat nol, jadi kecerahan rata-rata gambar tidak berubah.
const GRAIN = `${DASAR}uniform float u_kuat; uniform float u_ukuran; uniform float u_berwarna;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float f = frame() + u_seed * 131.0;
  vec2 s = floor(gl_FragCoord.xy / max(1.0, u_ukuran * skalaPx()));
  float n = acak3(s.x, s.y, f) - 0.5;
  vec3 nw = vec3(acak3(s.x + 911.0, s.y, f), acak3(s.x, s.y + 577.0, f), acak3(s.x + 313.0, s.y + 71.0, f)) - 0.5;
  vec3 g = mix(vec3(n), nw, u_berwarna / 100.0);
  warna = vec4(clamp(c.rgb + g * (u_kuat / 100.0) * 0.5, 0.0, 1.0), c.a);
}`;

// Semut TV: derau besar per piksel, kekuatan berdenyut per baris.
const NOISE_TV = `${DASAR}uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float f = frame() + u_seed * 131.0;
  vec2 s = floor(gl_FragCoord.xy / max(1.0, 2.0 * skalaPx()));
  float baris = 0.6 + 0.4 * acak3(s.y, f, 9.0);
  float n = acak3(s.x, s.y, f) - 0.5;
  warna = vec4(clamp(c.rgb + vec3(n) * (u_kuat / 100.0) * baris, 0.0, 1.0), c.a);
}`;

const DEBU = `${DASAR}uniform float u_jumlah;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float f = frame();
  float j = u_jumlah / 100.0;
  vec2 p = v_uv * vec2(u_resolusi.x / u_resolusi.y, 1.0) * 40.0;
  vec2 s = floor(p);
  float debu = 0.0;
  if (acak3(s.x, s.y, f * 7.0 + u_seed) < j * 0.06) {
    vec2 pos = vec2(acak3(s.x, s.y, f + 11.0), acak3(s.x, s.y, f + 23.0)) * 0.8 + 0.1;
    debu = 1.0 - smoothstep(0.04, 0.1, length(fract(p) - pos));
  }
  float gores = 0.0;
  float lebar = max(1.0, 1.5 * skalaPx()) / u_resolusi.x;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (acak3(fi, f, u_seed + 5.0) < j * 0.7) {
      float x = acak3(fi + 17.0, f, u_seed);
      gores = max(gores, (1.0 - smoothstep(lebar * 0.5, lebar * 1.5, abs(v_uv.x - x))) * (0.6 + 0.4 * sin(v_uv.y * 30.0 + f)));
    }
  }
  warna = vec4(clamp(c.rgb * (1.0 - debu * 0.85) + vec3(gores * 0.35), 0.0, 1.0), c.a);
}`;

const KEDIP = `${DASAR}uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float f = frame();
  float k = 1.0 + (acak3(f, 3.0, u_seed) - 0.5) * (u_kuat / 100.0) * 0.35;
  vec2 d = v_uv - 0.5;
  float tepi = 1.0 - dot(d, d) * (u_kuat / 100.0) * (0.6 + 0.4 * acak3(f, 8.0, u_seed));
  warna = vec4(clamp(c.rgb * k * tepi, 0.0, 1.0), c.a);
}`;

// Cahaya bocor: dua gumpal cahaya bergerak pelan, dicampur "screen".
const LIGHT_LEAK = `${KEPALA}uniform vec3 u_warna; uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float t = u_waktu * 0.35 + u_seed;
  vec2 p1 = vec2(0.25 * sin(t), 0.3 + 0.3 * cos(t * 0.7));
  vec2 p2 = vec2(1.0 - 0.2 * cos(t * 0.9), 0.8 + 0.2 * sin(t * 1.3));
  vec2 d1 = (v_uv - p1) * vec2(1.0, 0.6); vec2 d2 = (v_uv - p2) * vec2(1.0, 0.6);
  float a = exp(-dot(d1, d1) * 6.0) + 0.7 * exp(-dot(d2, d2) * 8.0);
  vec3 l = clamp(u_warna * a * (u_kuat / 100.0), 0.0, 1.0);
  warna = vec4(1.0 - (1.0 - c.rgb) * (1.0 - l), c.a);
}`;

// Film terbakar: menyala dari sudut, puncak di tengah durasi, hilang di akhir.
const FILM_BURN = `${KEPALA}${ACAK}uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float n = derau(v_uv * 6.0 + u_waktu * 0.5) * 0.5 + derau(v_uv * 13.0 - u_waktu) * 0.25;
  float d = length((v_uv - vec2(1.0, 0.0)) * vec2(1.0, 0.7)) - n * 0.4;
  float puncak = pow(sin(3.14159265 * clamp(u_progres, 0.0, 1.0)), 0.7);
  float bakar = smoothstep(0.8, 0.1, d) * puncak * (u_kuat / 100.0);
  vec3 api = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.95, 0.75), smoothstep(0.4, 1.0, bakar));
  vec3 l = clamp(api * bakar, 0.0, 1.0);
  warna = vec4(1.0 - (1.0 - c.rgb) * (1.0 - l), c.a);
}`;

const VHS = `${DASAR}${luma}uniform float u_kuat;
void main() {
  float k = u_kuat / 100.0;
  float f = frame();
  float baris = floor(gl_FragCoord.y / max(1.0, 2.0 * skalaPx()));
  float pita = 1.0 - smoothstep(0.0, 0.04, abs(fract(v_uv.y + u_waktu * 0.12) - 0.3));
  float geser = (acak3(baris, f, u_seed) - 0.5) * 0.004 * k + pita * 0.02 * k * (acak3(baris, f, 1.0) - 0.3);
  float pisah = 0.004 * k;
  vec2 uv = vec2(clamp(v_uv.x + geser, 0.0, 1.0), v_uv.y);
  vec3 w = vec3(texture(u_sumber, uv + vec2(pisah, 0.0)).r, texture(u_sumber, uv).g, texture(u_sumber, uv - vec2(pisah, 0.0)).b);
  float y = luma(w);
  w = mix(w, vec3(y), 0.25 * k);
  w += (acak3(floor(gl_FragCoord.x), baris, f) - 0.5) * 0.25 * k * pita;
  w *= 1.0 - 0.08 * k * (0.5 + 0.5 * cos(gl_FragCoord.y * 3.14159 / max(1.0, 2.0 * skalaPx())));
  warna = vec4(clamp(w, 0.0, 1.0), texture(u_sumber, v_uv).a);
}`;

const GLITCH = `${DASAR}uniform float u_kuat;
void main() {
  float k = u_kuat / 100.0;
  float f = floor(u_waktu * 12.0 + 0.0001);
  float blok = floor(v_uv.y * 18.0);
  float aktif = step(1.0 - 0.35 * k, acak3(blok, f, u_seed));
  float dx = (acak3(blok + 3.0, f, u_seed + 1.0) - 0.5) * 0.15 * k * aktif;
  float pisah = 0.008 * k * (0.3 + aktif);
  float x = clamp(v_uv.x + dx, 0.0, 1.0);
  vec4 c = texture(u_sumber, vec2(x, v_uv.y));
  vec3 w = vec3(texture(u_sumber, vec2(clamp(x + pisah, 0.0, 1.0), v_uv.y)).r, c.g, texture(u_sumber, vec2(clamp(x - pisah, 0.0, 1.0), v_uv.y)).b);
  if (aktif > 0.5 && acak3(blok, f, 77.0) < 0.15) w = w.brg;
  warna = vec4(w, c.a);
}`;

const BOKEH = `${KEPALA}${ACAK}uniform float u_jumlah; uniform float u_ukuran; uniform vec3 u_warna;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 asp = vec2(u_resolusi.x / u_resolusi.y, 1.0);
  vec3 tambah = vec3(0.0);
  for (int lap = 0; lap < 3; lap++) {
    float fl = float(lap);
    vec2 p = v_uv * asp * (3.0 + fl * 2.0) + vec2(0.0, u_waktu * 0.03 * (fl + 1.0)) + 50.0;
    vec2 s = floor(p);
    if (acak3(s.x, s.y, fl + u_seed) < u_jumlah / 100.0) {
      vec2 pos = 0.3 + 0.4 * vec2(acak3(s.x, s.y, fl + 40.0), acak3(s.x, s.y, fl + 80.0));
      float r = (0.12 + 0.15 * acak3(s.x, s.y, 9.0)) * u_ukuran / 100.0;
      float d = length(fract(p) - pos);
      float bulat = (1.0 - smoothstep(r * 0.9, r, d)) * (0.55 + 0.45 * smoothstep(r * 0.5, r, d));
      tambah += u_warna * bulat * (0.4 - 0.1 * fl);
    }
  }
  vec3 l = clamp(tambah, 0.0, 1.0);
  warna = vec4(1.0 - (1.0 - c.rgb) * (1.0 - l), c.a);
}`;

const HUJAN = `${KEPALA}${ACAK}uniform float u_jumlah; uniform float u_miring;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 p = v_uv * vec2(u_resolusi.x / u_resolusi.y, 1.0);
  p.x += p.y * u_miring / 100.0;
  float tetes = 0.0;
  for (int lap = 0; lap < 3; lap++) {
    float fl = float(lap);
    vec2 q = vec2(p.x * (60.0 + 30.0 * fl), p.y * 3.0 + u_waktu * (3.0 + fl)) + 100.0;
    vec2 s = floor(q);
    if (acak3(s.x, s.y, fl + u_seed) < u_jumlah / 100.0 * 0.3) {
      float y0 = acak3(s.x, s.y, fl + 50.0) * 0.6;
      float fy = fract(q.y) - y0;
      float garis = step(0.0, fy) * (1.0 - smoothstep(0.0, 0.35, fy)) * (1.0 - smoothstep(0.08, 0.25, abs(fract(q.x) - 0.5)));
      tetes = max(tetes, garis * (0.5 - 0.1 * fl));
    }
  }
  vec3 w = c.rgb * (1.0 - 0.12 * u_jumlah / 100.0) * vec3(0.96, 0.98, 1.0);
  warna = vec4(clamp(w + vec3(0.8, 0.85, 0.9) * tetes, 0.0, 1.0), c.a);
}`;

const SALJU = `${KEPALA}${ACAK}uniform float u_jumlah; uniform float u_ukuran;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 asp = vec2(u_resolusi.x / u_resolusi.y, 1.0);
  float salju = 0.0;
  for (int lap = 0; lap < 3; lap++) {
    float fl = float(lap);
    float skala = 8.0 + 6.0 * fl;
    vec2 p = v_uv * asp * skala + vec2(sin(u_waktu * 0.7 + fl) * 0.4, u_waktu * (0.6 + 0.3 * fl)) + 100.0;
    vec2 s = floor(p);
    if (acak3(s.x, s.y, fl + u_seed) < u_jumlah / 100.0 * 0.5) {
      vec2 pos = 0.2 + 0.6 * vec2(acak3(s.x, s.y, fl + 30.0), acak3(s.x, s.y, fl + 60.0));
      float r = (0.06 + 0.06 * acak3(s.x, s.y, 5.0)) * u_ukuran / 100.0 * (1.0 + 0.5 * (2.0 - fl));
      salju = max(salju, (1.0 - smoothstep(r * 0.4, r, length(fract(p) - pos))) * (1.0 - 0.2 * fl));
    }
  }
  warna = vec4(mix(c.rgb, vec3(0.97, 0.98, 1.0), salju), c.a);
}`;

const KABUT = `${KEPALA}${ACAK}uniform float u_kuat; uniform vec3 u_warna;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 p = v_uv * vec2(u_resolusi.x / u_resolusi.y, 1.0) * 3.0 + vec2(u_waktu * 0.08, 0.0);
  float n = derau(p) * 0.5 + derau(p * 2.1 + 7.0) * 0.3 + derau(p * 4.3 - 3.0) * 0.2;
  float tebal = clamp((n * 0.8 + (1.0 - v_uv.y) * 0.4) * u_kuat / 100.0, 0.0, 0.9);
  warna = vec4(mix(c.rgb, u_warna, tebal), c.a);
}`;

const SCAN = `${KEPALA}${SKALA_PX}uniform float u_kuat; uniform float u_jarak;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  float g = 0.5 + 0.5 * cos(gl_FragCoord.y * 6.2831853 / max(2.0, u_jarak * skalaPx()));
  warna = vec4(c.rgb * (1.0 - (u_kuat / 100.0) * (1.0 - g) * 0.6), c.a);
}`;

const ABERASI = `${KEPALA}uniform float u_kuat;
void main() {
  vec2 d = (v_uv - 0.5) * (u_kuat / 100.0) * 0.03;
  vec4 c = texture(u_sumber, v_uv);
  warna = vec4(texture(u_sumber, v_uv + d).r, c.g, texture(u_sumber, v_uv - d).b, c.a);
}`;

const PIKSEL = `${KEPALA}${SKALA_PX}uniform float u_ukuran;
void main() {
  vec2 b = pxKeUv(max(1.0, u_ukuran));
  vec2 uv = u_ukuran < 1.0 ? v_uv : (floor(v_uv / b) + 0.5) * b;
  warna = texture(u_sumber, clamp(uv, 0.0, 1.0));
}`;

const KERTAS = `${KEPALA}${ACAK}${SKALA_PX}uniform float u_kuat;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec2 p = gl_FragCoord.xy / max(1.0, 3.0 * skalaPx());
  float serat = derau(p * vec2(0.05, 0.4)) * 0.6 + derau(p * 0.25) * 0.4;
  float k = u_kuat / 100.0;
  vec3 w = c.rgb * mix(vec3(1.0), (0.82 + 0.18 * serat) * vec3(1.0, 0.97, 0.9), k);
  warna = vec4(w, c.a);
}`;

export default [
  ...varian({
    kelompok: 'tekstur', shader: GRAIN,
    parameter: [kuat(20), angka('ukuran', 'Ukuran butir', 1, 6, 1, { langkah: 0.5, satuan: 'px' }), angka('berwarna', 'Butir berwarna', 0, 100, 0, { satuan: '%' })],
  }, [
    ['grain', 'Grain film', ['butiran', 'film grain', 'noise halus', 'berbintik']],
    ['grain-warna', 'Grain berwarna', ['butiran warna', 'color grain', 'noise warna', 'grain digital'], { berwarna: 100, kuat: 22 }],
    ['grain-kasar', 'Grain kasar', ['butiran besar', 'grain tebal', 'film 16mm', 'kasar'], { ukuran: 3, kuat: 35 }],
  ]),
  efek({ id: 'noise-tv', nama: 'Semut TV', kelompok: 'tekstur', sinonim: ['noise tv', 'tv rusak', 'static', 'semut'], parameter: [kuat(60)], shader: NOISE_TV }),
  efek({ id: 'debu-goresan', nama: 'Debu dan goresan', kelompok: 'tekstur', sinonim: ['dust scratch', 'goresan film', 'debu', 'film rusak'], parameter: [jumlah(50)], shader: DEBU }),
  efek({ id: 'kedip-proyektor', nama: 'Kedip proyektor', kelompok: 'tekstur', sinonim: ['flicker', 'berkedip', 'proyektor', 'lampu goyang'], parameter: [kuat(40)], shader: KEDIP }),
  ...varian({
    kelompok: 'tekstur', shader: LIGHT_LEAK,
    parameter: [paramWarna('warna', 'Warna cahaya', '#ff9a3c'), kuat(70)],
  }, [
    ['light-leak-hangat', 'Cahaya bocor hangat', ['light leak', 'cahaya bocor', 'flare hangat', 'sinar oranye']],
    ['light-leak-merah', 'Cahaya bocor merah', ['light leak merah', 'red leak', 'flare merah', 'sinar merah'], { warna: '#ff3a3a' }],
    ['light-leak-biru', 'Cahaya bocor biru', ['light leak biru', 'blue leak', 'flare biru', 'sinar dingin'], { warna: '#4a8aff' }],
  ]),
  efek({ id: 'film-burn', nama: 'Film terbakar', kelompok: 'tekstur', sinonim: ['film burn', 'terbakar', 'api film', 'burn'], parameter: [kuat(80)], shader: FILM_BURN }),
  efek({ id: 'vhs', nama: 'VHS', kelompok: 'tekstur', sinonim: ['kaset video', 'retro tv', 'video lawas', '90an'], parameter: [kuat(60)], shader: VHS }),
  ...varian({ kelompok: 'tekstur', shader: GLITCH, parameter: [kuat(45)] }, [
    ['glitch', 'Glitch', ['error', 'rusak digital', 'distorsi', 'gangguan']],
    ['glitch-kuat', 'Glitch kuat', ['glitch parah', 'error berat', 'hancur', 'rusak parah'], { kuat: 100 }],
  ]),
  efek({
    id: 'bokeh', nama: 'Bokeh', kelompok: 'tekstur', sinonim: ['lampu bulat', 'cahaya bulat', 'bokeh lights', 'kerlip'],
    parameter: [jumlah(35), angka('ukuran', 'Ukuran', 20, 200, 100, { satuan: '%' }), paramWarna('warna', 'Warna cahaya', '#ffd9a0')], shader: BOKEH,
  }),
  efek({ id: 'hujan', nama: 'Hujan', kelompok: 'tekstur', sinonim: ['rain', 'gerimis', 'air hujan', 'badai'], parameter: [jumlah(50), angka('miring', 'Kemiringan', -50, 50, 10, { satuan: '%' })], shader: HUJAN }),
  efek({ id: 'salju', nama: 'Salju', kelompok: 'tekstur', sinonim: ['snow', 'butiran salju', 'musim dingin salju', 'natal'], parameter: [jumlah(45), angka('ukuran', 'Ukuran', 20, 200, 100, { satuan: '%' })], shader: SALJU }),
  efek({ id: 'kabut', nama: 'Kabut', kelompok: 'tekstur', sinonim: ['fog', 'asap', 'berkabut', 'misty'], parameter: [kuat(45), paramWarna('warna', 'Warna kabut', '#d8dde3')], shader: KABUT }),
  efek({ id: 'garis-scan', nama: 'Garis layar', kelompok: 'tekstur', sinonim: ['scanline', 'garis tv', 'monitor lama', 'crt'], parameter: [kuat(50), angka('jarak', 'Jarak garis', 2, 12, 4, { satuan: 'px' })], shader: SCAN }),
  efek({ id: 'aberasi-kromatik', nama: 'Aberasi kromatik', kelompok: 'tekstur', sinonim: ['chromatic aberration', 'rgb split', 'warna pecah', 'lensa'], parameter: [kuat(40)], shader: ABERASI }),
  efek({ id: 'piksel', nama: 'Pikselasi', kelompok: 'tekstur', sinonim: ['pixelate', 'kotak-kotak', 'sensor', 'mosaik'], parameter: [angka('ukuran', 'Ukuran kotak', 0, 80, 24, { satuan: 'px', animasi: true })], shader: PIKSEL }),
  efek({ id: 'kertas', nama: 'Tekstur kertas', kelompok: 'tekstur', sinonim: ['paper', 'kertas tua', 'serat kertas', 'kanvas'], parameter: [kuat(60)], shader: KERTAS }),
  efek({
    id: 'film-tua', nama: 'Film tua lengkap', kelompok: 'tekstur', sinonim: ['old movie', 'film jadul', 'bioskop lama', 'film 8mm'],
    resep: [
      { efekId: 'film-lawas', nilai: { intensitas: 100 } },
      { efekId: 'grain', nilai: { kuat: 30 } },
      { efekId: 'debu-goresan', nilai: { jumlah: 60 } },
      { efekId: 'kedip-proyektor', nilai: { kuat: 40 } },
    ],
  }),
];
