// Memastikan font teks sudah dimuat sebelum frame teks pertama digambar.
export const FONT_BAWAAN = [
  '600 40px "Cormorant Garamond"', '400 40px "Inter"', '600 40px "Inter"', '700 40px "Inter"',
  'italic 400 40px "Inter"', 'italic 700 40px "Inter"',
];

export async function siapkanFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(FONT_BAWAAN.map((f) => document.fonts.load(f).catch(() => [])));
}

// Naik tiap kali font pengguna selesai dimuat: kanvas teks yang sudah tergambar dengan font cadangan digambar ulang.
let versi = 0;
export const versiFont = () => versi;
const terdaftar = new Map<string, FontFace>();

/** Daftarkan font pengguna (isi berkas atau URL). Melempar galat bila berkas bukan font yang sah. */
export async function daftarkanFont(keluarga: string, sumber: ArrayBuffer | string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const f = new FontFace(keluarga, typeof sumber === 'string' ? `url("${encodeURI(sumber)}")` : sumber);
  await f.load();
  const lama = terdaftar.get(keluarga);
  if (lama) document.fonts.delete(lama);
  document.fonts.add(f);
  terdaftar.set(keluarga, f);
  versi++;
}

export const fontTerdaftar = (keluarga: string) => terdaftar.has(keluarga);
