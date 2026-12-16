// Memastikan font teks sudah dimuat sebelum frame teks pertama digambar.
export const FONT_BAWAAN = ['600 40px "Cormorant Garamond"', '400 40px "Inter"', '600 40px "Inter"'];

export async function siapkanFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(FONT_BAWAAN.map((f) => document.fonts.load(f).catch(() => [])));
}
