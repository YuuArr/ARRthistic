// Tampilan ringkas untuk layar sentuh: label tanpa petunjuk pintasan keyboard, tombol ikon saja di bilah atas.
export const tampilan = $state({ ringkas: false, datar: false });

/** "✂ Potong (P)" → "✂ Potong" saat ringkas. */
export const label = (teks: string) => (tampilan.ringkas ? tanpaPintasan(teks) : teks);
export const tanpaPintasan = (teks: string) => teks.replace(/\s*\((?:Ctrl\+|Shift\+|Spasi|[A-Z]\b|[,.?=\-[\]]\s*\)?)[^()]{0,12}\)\s*$/, '').trim();

export type TabGaleri = 'semua' | 'gerak' | 'warna' | 'tekstur' | 'fokus' | 'transisi' | 'teks' | 'saya' | 'suara';
