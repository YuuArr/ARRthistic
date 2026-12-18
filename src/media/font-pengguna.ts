// Font yang dimasukkan pengguna untuk teks: aturan nama dan jenis berkas (murni, diuji di Node).

/** Font yang selalu ada (dikemas di aplikasi, lihat src/font.css). */
export const FONT_BAWAAN_TEKS = ['Inter', 'Cormorant Garamond'] as const;

export const EKSTENSI_FONT = ['ttf', 'otf', 'woff', 'woff2'];

export const berkasFont = (path: string) => new RegExp(`\\.(${EKSTENSI_FONT.join('|')})$`, 'i').test(path);

/** Nama keluarga font dari nama file; diberi nomor bila sudah dipakai. Tanda kutip dibuang agar aman di CSS. */
export function keluargaDariPath(path: string, sudahAda: readonly string[]): string {
  const nama = path.split(/[\\/]/).pop() ?? '';
  const dasar = nama.replace(/\.[^.]*$/, '').replace(/["'\\]/g, '').trim() || 'Font';
  const terpakai = new Set(sudahAda.map((x) => x.toLowerCase()));
  if (!terpakai.has(dasar.toLowerCase())) return dasar;
  for (let i = 2; ; i++) if (!terpakai.has(`${dasar} (${i})`.toLowerCase())) return `${dasar} (${i})`;
}
