// Menggambar satu frame proyek: Video 1 → Video 2 → Overlay → Efek (kaca di atas komposit) → Teks.
// Sama untuk pratinjau (skala 0,5) dan ekspor (skala 1).
import { bacaCube, type Lut3d } from '../efek/cube';
import type { DefEfek } from '../efek/format';
import type { Pustaka } from '../efek/pustaka';
import type { Bahan, Campur, Crop, Paskan, Proyek } from '../inti/model';
import { nilaiPada } from '../inti/interpolasi';
import { keadaanAnimasi } from './animasi-teks';
import { type Fbo, type NilaiUniform, Penggambar, ukuranGambar } from './gl';
import { rencanaFrame, type SumberKlip } from './rencana';
import { gambarTeks, gayaBalok, pengukurKanvas, tataTeks } from './teks';
import { versiFont } from './font';

export type Rotasi = 0 | 90 | 180 | 270;

/** Penyedia gambar bahan pada detik tertentu. Harus sudah siap (sinkron). */
export interface SumberFrame {
  frame(b: Bahan, detik: number): { gambar: TexImageSource; rotasi: Rotasi } | null;
}

const KEPALA = '#version 300 es\nprecision highp float;\nin vec2 v_uv;\nout vec4 warna;\n';

// Menempatkan gambar luar (baris 0 = atas) ke layar: crop, paskan, rotasi, dan isi di luar bidang gambar.
// u_crop = (kiri, kanan, atas, bawah) dalam arah tampilan (setelah rotasi).
// Saat diperbesar: bicubic Catmull-Rom (lebih tajam dari bilinear). Saat diperkecil: rata-rata hingga 4×4 titik
// per piksel agar detail halus tidak berkedip/bergerigi (bilinear biasa hanya mengambil 4 texel terdekat).
const LAPISAN = `${KEPALA}
uniform sampler2D u_gambar; uniform sampler2D u_latar;
uniform vec2 u_k; uniform int u_rotasi; uniform int u_luar; uniform vec4 u_crop;

vec4 bicubic(vec2 uv, vec2 ts) {
  vec2 pos = uv * ts;
  vec2 p1 = floor(pos - 0.5) + 0.5;
  vec2 f = pos - p1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 a = (p1 - 1.0) / ts, b = (p1 + w2 / w12) / ts, c = (p1 + 2.0) / ts;
  vec4 r = (textureLod(u_gambar, vec2(a.x, a.y), 0.0) * w0.x + textureLod(u_gambar, vec2(b.x, a.y), 0.0) * w12.x + textureLod(u_gambar, vec2(c.x, a.y), 0.0) * w3.x) * w0.y
         + (textureLod(u_gambar, vec2(a.x, b.y), 0.0) * w0.x + textureLod(u_gambar, vec2(b.x, b.y), 0.0) * w12.x + textureLod(u_gambar, vec2(c.x, b.y), 0.0) * w3.x) * w12.y
         + (textureLod(u_gambar, vec2(a.x, c.y), 0.0) * w0.x + textureLod(u_gambar, vec2(b.x, c.y), 0.0) * w12.x + textureLod(u_gambar, vec2(c.x, c.y), 0.0) * w3.x) * w3.y;
  return clamp(r, 0.0, 1.0);
}

vec4 rata(vec2 uv, vec2 jejak, vec2 ts) {
  ivec2 n = ivec2(clamp(ceil(jejak), 1.0, 4.0));
  vec4 r = vec4(0.0);
  for (int j = 0; j < 4; j++) {
    if (j >= n.y) break;
    for (int i = 0; i < 4; i++) {
      if (i >= n.x) break;
      vec2 o = (vec2(float(i), float(j)) + 0.5) / vec2(n) - 0.5;
      r += textureLod(u_gambar, uv + o * jejak / ts, 0.0);
    }
  }
  return r / float(n.x * n.y);
}

void main() {
  vec2 d = (v_uv - 0.5) * u_k + 0.5;
  vec2 dc = vec2(u_crop.x, u_crop.w) + d * vec2(1.0 - u_crop.x - u_crop.y, 1.0 - u_crop.z - u_crop.w);
  vec2 t = vec2(dc.x, 1.0 - dc.y);
  vec2 c = t;
  if (u_rotasi == 1) c = vec2(t.y, 1.0 - t.x);
  else if (u_rotasi == 2) c = vec2(1.0 - t.x, 1.0 - t.y);
  else if (u_rotasi == 3) c = vec2(1.0 - t.y, t.x);
  // Jejak satu piksel layar dalam satuan texel, per sumbu tekstur (dihitung sebelum percabangan).
  vec2 ts = vec2(textureSize(u_gambar, 0));
  vec2 cx = dFdx(c) * ts, cy = dFdy(c) * ts;
  vec2 jejak = vec2(length(vec2(cx.x, cy.x)), length(vec2(cx.y, cy.y)));
  if (any(lessThan(d, vec2(0.0))) || any(greaterThan(d, vec2(1.0)))) {
    warna = u_luar == 2 ? texture(u_latar, v_uv) : (u_luar == 1 ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(0.0));
    return;
  }
  float m = max(jejak.x, jejak.y);
  if (m > 1.05) warna = rata(c, jejak, ts);
  else if (m < 0.95) warna = bicubic(c, ts);
  else warna = textureLod(u_gambar, c, 0.0);
}`;

const CAMPUR_INDEKS: Record<Campur, number> = { normal: 0, screen: 1, overlay: 2, multiply: 3, tambah: 4 };
const CAMPUR = `${KEPALA}
uniform sampler2D u_bawah; uniform sampler2D u_atas; uniform float u_alfa; uniform int u_campur;
vec3 campur(vec3 b, vec3 a) {
  if (u_campur == 1) return 1.0 - (1.0 - b) * (1.0 - a);
  if (u_campur == 2) return mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(0.5, b));
  if (u_campur == 3) return a * b;
  if (u_campur == 4) return min(a + b, 1.0);
  return a;
}
void main() {
  vec4 b = texture(u_bawah, v_uv);
  vec4 a = texture(u_atas, v_uv);
  float al = a.a * u_alfa;
  warna = vec4(mix(b.rgb, campur(b.rgb, a.rgb), al), max(b.a, al));
}`;

const BLUR = `${KEPALA}
uniform sampler2D u_sumber; uniform vec2 u_langkah;
void main() {
  vec4 jumlah = vec4(0.0); float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float w = exp(-float(i * i) / 72.0);
    jumlah += texture(u_sumber, v_uv + u_langkah * float(i)) * w;
    total += w;
  }
  warna = jumlah / total;
}`;

const SALIN = `${KEPALA}
uniform sampler2D u_sumber;
void main() { warna = vec4(texture(u_sumber, v_uv).rgb, 1.0); }`;

/** Shader bawaan untuk efek LUT (.cube). */
export const SHADER_LUT = `${KEPALA}precision highp sampler3D;
uniform sampler2D u_sumber; uniform sampler3D u_lut; uniform float u_lutUkuran;
void main() {
  vec4 c = texture(u_sumber, v_uv);
  vec3 k = c.rgb * (u_lutUkuran - 1.0) / u_lutUkuran + 0.5 / u_lutUkuran;
  warna = vec4(texture(u_lut, k).rgb, c.a);
}`;

const RADIUS_BLUR_1080 = 24;

const cacheLut = new WeakMap<DefEfek, Lut3d>();
const kanvasTeks = new Map<string, { kanvas: OffscreenCanvas | HTMLCanvasElement; kunci: string }>();

const kunciEfek = (def: DefEfek) => `efek:${def.id}@${def.versi}`;

function hexKeRgb(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
}

/** Nilai parameter → uniform u_<id>. Titik dibalik ke koordinat kiri-bawah. */
export function uniformParameter(def: DefEfek, nilai: Record<string, number | number[] | string>): Record<string, NilaiUniform> {
  const hasil: Record<string, NilaiUniform> = {};
  for (const p of def.parameter) {
    const v = nilai[p.id];
    const nama = `u_${p.id}`;
    if (p.tipe === 'angka' && typeof v === 'number') hasil[nama] = v;
    else if (p.tipe === 'titik' && Array.isArray(v)) hasil[nama] = [v[0], 1 - v[1]];
    else if (p.tipe === 'pilihan') hasil[nama] = Math.max(0, (p.pilihan ?? []).indexOf(String(v)));
    else if (p.tipe === 'warna' && typeof v === 'string') hasil[nama] = hexKeRgb(v);
  }
  return hasil;
}

/** Menggambar frame ke kanvas Penggambar. Mengembalikan daftar masalah (efek rusak dsb.) tanpa melempar.
 *  akhir: bila diberikan, komposit akhir (float) diserahkan ke sini alih-alih disalin ke kanvas (ekspor YUV). */
export function gambarFrame(
  g: Penggambar, p: Proyek, frame: number, sumber: SumberFrame, pustaka: Pustaka, skala: number, akhir?: (komposit: WebGLTexture) => void,
): string[] {
  const masalah: string[] = [];
  const resolusi = [g.lebar, g.tinggi];
  let komposit = g.ambilFbo();
  g.bersihkan(komposit, 0, 0, 0, 1);

  const ganti = (baru: Fbo) => {
    g.lepas(komposit);
    komposit = baru;
  };

  const campur = (atas: Fbo, mode: Campur, alfa: number) => {
    const keluar = g.ambilFbo();
    g.gambar('campur', CAMPUR, { u_bawah: komposit.tekstur, u_atas: atas.tekstur, u_alfa: alfa, u_campur: CAMPUR_INDEKS[mode] }, keluar);
    g.lepas(atas);
    ganti(keluar);
  };

  const tempatkan = (tekstur: WebGLTexture, w: number, h: number, rotasi: Rotasi, paskan: Paskan, crop?: Crop): Fbo => {
    const tegak = rotasi === 90 || rotasi === 270;
    const c = crop ?? { kiri: 0, kanan: 0, atas: 0, bawah: 0 };
    const as = ((tegak ? h : w) * (1 - c.kiri - c.kanan)) / ((tegak ? w : h) * (1 - c.atas - c.bawah));
    const ac = g.lebar / g.tinggi;
    const tutup = as > ac ? [ac / as, 1] : [1, as / ac];
    const muat = as > ac ? [1, as / ac] : [ac / as, 1];
    const dasar = { u_gambar: tekstur, u_rotasi: rotasi / 90, u_crop: [c.kiri, c.kanan, c.atas, c.bawah] };
    let latar: Fbo | null = null;
    if (paskan === 'muat-blur') {
      latar = g.ambilFbo();
      g.gambar('lapisan', LAPISAN, { ...dasar, u_k: tutup, u_luar: 0 }, latar);
      const sementara = g.ambilFbo();
      const langkah = (RADIUS_BLUR_1080 * skala) / 12;
      g.gambar('blur', BLUR, { u_sumber: latar.tekstur, u_langkah: [langkah / g.lebar, 0] }, sementara);
      g.gambar('blur', BLUR, { u_sumber: sementara.tekstur, u_langkah: [0, langkah / g.tinggi] }, latar);
      g.lepas(sementara);
    }
    const keluar = g.ambilFbo();
    g.gambar(
      'lapisan',
      LAPISAN,
      { ...dasar, u_k: paskan === 'isi' ? tutup : muat, u_luar: paskan === 'isi' ? 0 : paskan === 'muat-hitam' ? 1 : 2, u_latar: latar?.tekstur ?? null },
      keluar,
    );
    if (latar) g.lepas(latar);
    return keluar;
  };

  const lapisanKlip = (s: SumberKlip): Fbo | null => {
    const f = sumber.frame(s.bahan, s.detik);
    if (!f) return null;
    const [w, h] = ukuranGambar(f.gambar);
    if (!w || !h) return null;
    const tekstur = g.teksturDari(f.gambar, `bahan:${s.bahan.id}`, s.bahan.jenis !== 'foto');
    return tempatkan(tekstur, w, h, f.rotasi, s.klip.paskan, s.klip.crop);
  };

  const kosong = () => {
    const f = g.ambilFbo();
    g.bersihkan(f, 0, 0, 0, 0);
    return f;
  };

  const umum = (progres: number, waktu: number, seed: number) => ({ u_resolusi: resolusi, u_progres: progres, u_waktu: waktu, u_seed: seed });

  for (const l of rencanaFrame(p, frame, pustaka)) {
    try {
      if (l.jenis === 'klip') {
        const f = lapisanKlip(l);
        if (f) campur(f, l.klip.campur, l.alfa);
      } else if (l.jenis === 'transisi') {
        const kiri = lapisanKlip(l.kiri) ?? kosong();
        const kanan = lapisanKlip(l.kanan) ?? kosong();
        const keluar = g.ambilFbo();
        try {
          g.gambar(kunciEfek(l.def), l.def.shader ?? '', {
            ...uniformParameter(l.def, nilaiPada(l.def, l.transisi.nilai, l.progres)),
            ...umum(l.progres, l.waktu, 0),
            u_sumber: kiri.tekstur,
            u_tujuan: kanan.tekstur,
          }, keluar);
        } finally {
          g.lepas(kiri, kanan);
        }
        campur(keluar, 'normal', 1);
      } else if (l.jenis === 'efek') {
        for (const { def, nilai } of l.langkah) {
          const lut = def.lut ? lutDari(g, def) : null;
          const keluar = g.ambilFbo();
          try {
            g.gambar(kunciEfek(def), def.lut && !def.shader ? SHADER_LUT : (def.shader ?? ''), {
              ...uniformParameter(def, nilaiPada(def, nilai, l.progres)),
              ...umum(l.progres, l.waktu, l.balok.seed),
              u_sumber: komposit.tekstur,
              u_lut: lut?.tekstur ?? null,
              u_lutUkuran: lut?.ukuran ?? 0,
            }, keluar);
          } catch (e) {
            g.lepas(keluar);
            throw e;
          }
          ganti(keluar);
        }
      } else {
        const kanvas = kanvasTeksUntuk(l.balok.id, g.lebar, g.tinggi);
        const nilai = nilaiPada(l.def, l.balok.nilai, l.progres);
        const gaya = gayaBalok({ ...l.def.teks!, ...pilihGaya(nilai) }, l.balok);
        const anim = keadaanAnimasi(gaya.animasi, l.progres, l.durasiDetik);
        const kunci = JSON.stringify([l.balok.isi, l.balok.isiKecil, gaya, g.lebar, g.tinggi, anim, versiFont()]);
        if (kanvas.kunci !== kunci) {
          const ctx = kanvas.kanvas.getContext('2d') as CanvasRenderingContext2D;
          const tata = tataTeks({ isi: l.balok.isi, isiKecil: l.balok.isiKecil, lebar: g.lebar, tinggi: g.tinggi, gaya, ukur: pengukurKanvas(ctx) });
          gambarTeks(ctx, tata, anim, g.lebar, g.tinggi);
          g.teksturDari(kanvas.kanvas, `teks:${l.balok.id}`);
          kanvas.kunci = kunci;
        }
        const tekstur = g.teksturDari(kanvas.kanvas, `teks:${l.balok.id}`, false);
        campur(tempatkan(tekstur, g.lebar, g.tinggi, 0, 'isi'), 'normal', 1);
      }
    } catch (e) {
      const nama = l.jenis === 'klip' ? l.bahan.path : l.jenis === 'teks' || l.jenis === 'transisi' ? l.def.nama : l.balok.efekId;
      masalah.push(`${nama}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (akhir) akhir(komposit.tekstur);
  else g.gambar('salin', SALIN, { u_sumber: komposit.tekstur }, null);
  g.lepas(komposit);
  return masalah;
}

function lutDari(g: Penggambar, def: DefEfek): { tekstur: WebGLTexture; ukuran: number } {
  let lut = cacheLut.get(def);
  if (!lut) {
    lut = bacaCube(def.lut ?? '');
    cacheLut.set(def, lut);
  }
  return { tekstur: g.tekstur3d(`lut:${def.id}@${def.versi}`, lut.ukuran, lut.data), ukuran: lut.ukuran };
}

function pilihGaya(nilai: Record<string, number | number[] | string>) {
  const gaya: { warna?: string; ukuran?: number; latar?: string } = {};
  if (typeof nilai.warna === 'string') gaya.warna = nilai.warna;
  if (typeof nilai.ukuran === 'number') gaya.ukuran = nilai.ukuran;
  if (typeof nilai.latar === 'string') gaya.latar = nilai.latar;
  return gaya;
}

function kanvasTeksUntuk(id: string, lebar: number, tinggi: number) {
  let k = kanvasTeks.get(id);
  if (!k || k.kanvas.width !== lebar || k.kanvas.height !== tinggi) {
    const kanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(lebar, tinggi) : Object.assign(document.createElement('canvas'), { width: lebar, height: tinggi });
    k = { kanvas, kunci: '' };
    kanvasTeks.set(id, k);
  }
  return k;
}
