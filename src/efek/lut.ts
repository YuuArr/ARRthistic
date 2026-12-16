// LUT warna: tulis .cube, ringkas ukuran (agar muat batas 256 KB), dan bungkus .cube jadi efek.
import { bacaCube, type Lut3d } from './cube';
import { UKURAN_MAKS, type DefEfek } from './format';

export const UKURAN_LUT_RINGKAS = 17;

/** Shader LUT dengan intensitas 0–100 (campur dengan warna asli). */
export const SHADER_LUT_INTENSITAS = `#version 300 es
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

/** LUT dari fungsi warna (r,g,b 0..1 → [r,g,b]). */
export function keCube(ukuran: number, f: (r: number, g: number, b: number) => number[]): Lut3d {
  const data = new Float32Array(ukuran ** 3 * 3);
  let i = 0;
  const n = ukuran - 1;
  for (let b = 0; b < ukuran; b++) for (let g = 0; g < ukuran; g++) for (let r = 0; r < ukuran; r++) {
    const [x, y, z] = f(r / n, g / n, b / n);
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
  }
  return { ukuran, data };
}

export function tulisCube(l: Lut3d, judul: string): string {
  const baris = [`TITLE "${judul.replace(/"/g, '')}"`, `LUT_3D_SIZE ${l.ukuran}`];
  const v = (x: number) => String(+Math.min(1, Math.max(0, x)).toFixed(5));
  for (let i = 0; i < l.data.length; i += 3) baris.push(`${v(l.data[i])} ${v(l.data[i + 1])} ${v(l.data[i + 2])}`);
  return `${baris.join('\n')}\n`;
}

/** Ambil sampel LUT secara trilinear. */
function sampel(l: Lut3d, r: number, g: number, b: number): number[] {
  const n = l.ukuran - 1;
  const p = [r * n, g * n, b * n];
  const a = p.map((x) => Math.min(n - 1, Math.floor(x)));
  const t = p.map((x, i) => x - a[i]);
  const ambil = (x: number, y: number, z: number, c: number) => l.data[((z * l.ukuran + y) * l.ukuran + x) * 3 + c];
  return [0, 1, 2].map((c) => {
    let s = 0;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const w = (dx ? t[0] : 1 - t[0]) * (dy ? t[1] : 1 - t[1]) * (dz ? t[2] : 1 - t[2]);
      s += w * ambil(a[0] + dx, a[1] + dy, a[2] + dz, c);
    }
    return s;
  });
}

export const ringkasLut = (l: Lut3d, ukuran: number): Lut3d => keCube(ukuran, (r, g, b) => sampel(l, r, g, b));

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function buatDefLut(o: { id: string; nama: string; sinonim: string[]; lut: Lut3d }): DefEfek {
  return {
    format: 1, id: o.id, versi: 1, nama: o.nama, sinonim: o.sinonim, kelompok: 'warna', jenis: 'efek',
    parameter: [{ id: 'intensitas', label: 'Kekuatan', tipe: 'angka', min: 0, maks: 100, langkah: 1, satuan: '%', bawaan: 100 }],
    shader: SHADER_LUT_INTENSITAS, resep: null, teks: null, lut: tulisCube(o.lut, o.nama),
  };
}

/** Bungkus berkas .cube pengguna menjadi efek warna. LUT besar diringkas ke 17³. */
export function defDariCube(path: string, isi: string): DefEfek {
  let lut = bacaCube(isi);
  const namaBerkas = (path.split(/[\\/]/).pop() ?? 'LUT').replace(/\.cube$/i, '');
  const nama = namaBerkas.slice(0, 40) || 'LUT';
  const id = `lut-${slug(namaBerkas) || 'tanpa-nama'}`.slice(0, 40).replace(/-+$/, '');
  let def = buatDefLut({ id, nama, sinonim: [nama.toLowerCase(), 'lut', 'warna'], lut });
  if (new TextEncoder().encode(JSON.stringify(def)).length > UKURAN_MAKS || lut.ukuran > 33) {
    lut = ringkasLut(lut, UKURAN_LUT_RINGKAS);
    def = buatDefLut({ id, nama, sinonim: def.sinonim, lut });
  }
  return def;
}
