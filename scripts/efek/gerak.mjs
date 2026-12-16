import { ACAK, angka, efek, KEPALA, pilihan, SKALA_PX, titik, varian } from './bantu.mjs';

const GERAK = ['rata', 'halus', 'makin cepat', 'makin pelan'];

// Zoom + geser + putar sekaligus. Geser dibatasi agar tidak pernah keluar gambar (tanpa tepi hitam).
const TRANSFORMASI = `${KEPALA}uniform float u_zoomAwal; uniform float u_zoomAkhir; uniform float u_geserX; uniform float u_geserY;
uniform float u_putar; uniform vec2 u_titik; uniform float u_gerak;
float lengkung(float t) {
  if (u_gerak < 0.5) return t;
  if (u_gerak < 1.5) return t * t * (3.0 - 2.0 * t);
  if (u_gerak < 2.5) return t * t;
  return 1.0 - (1.0 - t) * (1.0 - t);
}
void main() {
  float t = lengkung(clamp(u_progres, 0.0, 1.0));
  float asp = u_resolusi.x / u_resolusi.y;
  float a = radians(u_putar * t);
  float s = max(1.0, mix(u_zoomAwal, u_zoomAkhir, t) / 100.0) * (abs(cos(a)) + abs(sin(a)) * max(asp, 1.0 / asp));
  vec2 lo = u_titik * (1.0 - 1.0 / s);
  vec2 hi = (1.0 - u_titik) * (1.0 - 1.0 / s);
  vec2 geser = clamp(vec2(u_geserX, -u_geserY) / 100.0 * t, -lo, hi);
  vec2 d = v_uv - u_titik;
  d.x *= asp;
  d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  d.x /= asp;
  warna = texture(u_sumber, clamp(u_titik + d / s + geser, 0.0, 1.0));
}`;

const transformasi = {
  kelompok: 'gerak',
  parameter: [
    angka('zoomAwal', 'Zoom awal', 100, 300, 100, { satuan: '%' }),
    angka('zoomAkhir', 'Zoom akhir', 100, 300, 104, { satuan: '%', animasi: true }),
    angka('geserX', 'Geser kanan/kiri', -50, 50, 0, { satuan: '%' }),
    angka('geserY', 'Geser atas/bawah', -50, 50, 0, { satuan: '%' }),
    angka('putar', 'Putar', -45, 45, 0, { satuan: '°' }),
    titik('titik', 'Titik pusat'),
    pilihan('gerak', 'Gerakan', GERAK, 'rata'),
  ],
  shader: TRANSFORMASI,
};

// Guncangan: lompatan acak per langkah, mengecil sampai 0 di akhir (berakhir tepat di tengah).
const GUNCANGAN = `${KEPALA}${ACAK}${SKALA_PX}uniform float u_amplitudo; uniform float u_frekuensi;
void main() {
  float sisa = 1.0 - clamp(u_progres, 0.0, 1.0);
  float langkah = floor(u_waktu * u_frekuensi);
  vec2 arah = vec2(acak3(langkah, 1.0, u_seed), acak3(langkah, 2.0, u_seed)) * 2.0 - 1.0;
  vec2 amp = pxKeUv(u_amplitudo) * sisa;
  float s = 1.0 + 2.0 * max(amp.x, amp.y);
  warna = texture(u_sumber, clamp(0.5 + (v_uv - 0.5) / s + arah * amp, 0.0, 1.0));
}`;

// Kamera genggam: gerak halus berbasis derau (tetap tertutup, tanpa tepi hitam).
const GENGGAM = `${KEPALA}${ACAK}${SKALA_PX}uniform float u_amplitudo; uniform float u_kecepatan; uniform float u_putar;
void main() {
  float w = u_waktu * u_kecepatan;
  vec2 arah = vec2(derau(vec2(w, 3.1)), derau(vec2(7.7, w))) * 2.0 - 1.0;
  vec2 amp = pxKeUv(u_amplitudo);
  float a = radians(u_putar) * (derau(vec2(w * 0.7, 11.0)) * 2.0 - 1.0);
  float asp = u_resolusi.x / u_resolusi.y;
  float s = (1.0 + 2.0 * max(amp.x, amp.y)) * (abs(cos(a)) + abs(sin(a)) * max(asp, 1.0 / asp));
  vec2 d = v_uv - 0.5; d.x *= asp; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.x /= asp;
  warna = texture(u_sumber, clamp(0.5 + d / s + arah * amp, 0.0, 1.0));
}`;

// Denyut: zoom naik turun berirama.
const DENYUT = `${KEPALA}uniform float u_kuat; uniform float u_frekuensi; uniform vec2 u_titik;
void main() {
  float s = 1.0 + u_kuat / 100.0 * (0.5 - 0.5 * cos(6.2831853 * u_waktu * u_frekuensi));
  warna = texture(u_sumber, u_titik + (v_uv - u_titik) / s);
}`;

// Goyang: miring kiri-kanan seperti bandul.
const GOYANG = `${KEPALA}uniform float u_sudut; uniform float u_frekuensi;
void main() {
  float a = radians(u_sudut) * sin(6.2831853 * u_waktu * u_frekuensi);
  float asp = u_resolusi.x / u_resolusi.y;
  float s = abs(cos(a)) + abs(sin(a)) * max(asp, 1.0 / asp);
  vec2 d = v_uv - 0.5; d.x *= asp; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.x /= asp;
  warna = texture(u_sumber, clamp(0.5 + d / s, 0.0, 1.0));
}`;

// Punch-in: zoom cepat di awal lalu tahan.
const PUNCH = `${KEPALA}uniform float u_zoom; uniform float u_cepat; uniform vec2 u_titik;
void main() {
  float t = clamp(u_progres / max(0.01, u_cepat / 100.0), 0.0, 1.0);
  t = 1.0 - pow(1.0 - t, 3.0);
  float s = mix(1.0, u_zoom / 100.0, t);
  warna = texture(u_sumber, u_titik + (v_uv - u_titik) / s);
}`;

// Zoom memantul: melewati sasaran sedikit lalu kembali (tidak pernah di bawah 100 %).
const PANTUL = `${KEPALA}uniform float u_zoom; uniform vec2 u_titik;
void main() {
  float t = clamp(u_progres, 0.0, 1.0);
  float e = 1.0 - exp(-6.0 * t) * cos(12.0 * t);
  float s = max(1.0, mix(1.0, u_zoom / 100.0, e));
  warna = texture(u_sumber, u_titik + (v_uv - u_titik) / s);
}`;

const CERMIN = `${KEPALA}uniform float u_arah;
void main() {
  vec2 uv = v_uv;
  if (u_arah < 0.5) uv.x = 1.0 - uv.x; else uv.y = 1.0 - uv.y;
  warna = texture(u_sumber, uv);
}`;

export default [
  ...varian(transformasi, [
    ['zoom-pelan', 'Zoom pelan', ['zoom', 'perbesar pelan', 'slow zoom', 'zoom in'], { zoomAkhir: 104 }],
    ['zoom-pelan-keluar', 'Zoom pelan keluar', ['zoom out', 'perkecil pelan', 'mundur pelan'], { zoomAwal: 104, zoomAkhir: 100 }],
    ['zoom-ke-titik', 'Zoom ke titik', ['zoom titik', 'fokus titik', 'zoom wajah', 'zoom target'], { zoomAkhir: 140, gerak: 'halus' }],
    ['zoom-cepat', 'Zoom cepat', ['fast zoom', 'zoom kencang', 'zoom dramatis'], { zoomAkhir: 130, gerak: 'makin cepat' }],
    ['zoom-tarik', 'Zoom tarik mundur', ['pull out', 'zoom keluar dramatis', 'reveal'], { zoomAwal: 130, zoomAkhir: 100, gerak: 'makin pelan' }],
    ['ken-burns-kiri', 'Ken Burns ke kiri', ['ken burns', 'geser foto kiri', 'pan zoom kiri'], { zoomAwal: 110, zoomAkhir: 110, geserX: -5, gerak: 'halus' }],
    ['ken-burns-kanan', 'Ken Burns ke kanan', ['ken burns kanan', 'geser foto kanan', 'pan zoom kanan'], { zoomAwal: 110, zoomAkhir: 110, geserX: 5, gerak: 'halus' }],
    ['ken-burns-atas', 'Ken Burns ke atas', ['ken burns atas', 'geser foto atas', 'tilt up'], { zoomAwal: 110, zoomAkhir: 110, geserY: 5, gerak: 'halus' }],
    ['ken-burns-bawah', 'Ken Burns ke bawah', ['ken burns bawah', 'geser foto bawah', 'tilt down'], { zoomAwal: 110, zoomAkhir: 110, geserY: -5, gerak: 'halus' }],
    ['geser-kiri', 'Geser kiri', ['pan kiri', 'slide kiri', 'kamera kiri'], { zoomAwal: 120, zoomAkhir: 120, geserX: -15 }],
    ['geser-kanan', 'Geser kanan', ['pan kanan', 'slide kanan', 'kamera kanan'], { zoomAwal: 120, zoomAkhir: 120, geserX: 15 }],
    ['putar-pelan', 'Putar pelan', ['rotate', 'miring pelan', 'putar zoom'], { zoomAkhir: 106, putar: 3, gerak: 'halus' }],
  ]),
  efek({
    id: 'punch-in', nama: 'Punch in', kelompok: 'gerak', sinonim: ['punch', 'hentak zoom', 'zoom kaget', 'smash zoom'],
    parameter: [angka('zoom', 'Zoom', 100, 200, 115, { satuan: '%' }), angka('cepat', 'Lama hentakan', 2, 50, 12, { satuan: '%' }), titik('titik', 'Titik pusat')],
    shader: PUNCH,
  }),
  ...varian({
    kelompok: 'gerak', shader: GUNCANGAN,
    parameter: [angka('amplitudo', 'Kekuatan', 1, 80, 12, { satuan: 'px' }), angka('frekuensi', 'Kecepatan', 2, 30, 15, { satuan: '/dtk' })],
  }, [
    ['guncangan', 'Guncangan', ['shake', 'gempa', 'getar', 'goncang'], {}],
    ['guncangan-kuat', 'Guncangan kuat', ['shake kuat', 'gempa kuat', 'ledakan', 'impact'], { amplitudo: 30, frekuensi: 20 }],
  ]),
  ...varian({
    kelompok: 'gerak', shader: GENGGAM,
    parameter: [angka('amplitudo', 'Jangkauan', 1, 60, 10, { satuan: 'px' }), angka('kecepatan', 'Kecepatan', 0.1, 5, 0.8, { langkah: 0.1 }), angka('putar', 'Miring', 0, 5, 0.6, { satuan: '°', langkah: 0.1 })],
  }, [
    ['genggam', 'Kamera genggam', ['handheld', 'kamera tangan', 'goyang halus', 'dokumenter'], {}],
    ['melayang', 'Melayang', ['float', 'mengambang', 'drift', 'mimpi'], { amplitudo: 18, kecepatan: 0.3, putar: 0.3 }],
  ]),
  efek({
    id: 'denyut', nama: 'Denyut', kelompok: 'gerak', sinonim: ['pulse', 'detak', 'beat zoom', 'ketukan'],
    parameter: [angka('kuat', 'Kekuatan', 1, 30, 5, { satuan: '%' }), angka('frekuensi', 'Ketukan per detik', 0.2, 6, 2, { langkah: 0.1 }), titik('titik', 'Titik pusat')],
    shader: DENYUT,
  }),
  efek({
    id: 'goyang', nama: 'Goyang', kelompok: 'gerak', sinonim: ['wobble', 'bandul', 'ayun', 'sway'],
    parameter: [angka('sudut', 'Sudut', 0.5, 15, 2, { satuan: '°', langkah: 0.5 }), angka('frekuensi', 'Ayunan per detik', 0.1, 4, 0.5, { langkah: 0.1 })],
    shader: GOYANG,
  }),
  efek({
    id: 'zoom-pantul', nama: 'Zoom memantul', kelompok: 'gerak', sinonim: ['bounce zoom', 'zoom elastis', 'zoom kenyal'],
    parameter: [angka('zoom', 'Zoom', 100, 200, 120, { satuan: '%' }), titik('titik', 'Titik pusat')],
    shader: PANTUL,
  }),
  efek({
    id: 'cermin', nama: 'Cermin', kelompok: 'gerak', sinonim: ['mirror', 'balik', 'flip', 'kaca'],
    parameter: [pilihan('arah', 'Arah', ['mendatar', 'tegak'])],
    shader: CERMIN,
  }),
];
