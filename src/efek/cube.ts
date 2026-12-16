// Pembaca LUT 3D format .cube (Adobe/Resolve). Urutan data: merah berubah paling cepat.

export interface Lut3d {
  ukuran: number;
  data: Float32Array;
}

const rusak = (alasan: string): never => {
  throw new Error(`LUT rusak: ${alasan}`);
};

export function bacaCube(isi: string): Lut3d {
  let ukuran = 0;
  const nilai: number[] = [];
  for (const mentah of isi.split(/\r?\n/)) {
    const baris = mentah.trim();
    if (!baris || baris.startsWith('#')) continue;
    if (/^LUT_1D_SIZE/i.test(baris)) rusak('LUT 1D tidak didukung');
    const ukuranCocok = /^LUT_3D_SIZE\s+(\d+)$/i.exec(baris);
    if (ukuranCocok) {
      ukuran = Number(ukuranCocok[1]);
      if (ukuran < 2 || ukuran > 65) rusak(`ukuran ${ukuran} di luar 2–65`);
      continue;
    }
    if (/^[A-Z_]+(\s|$)/.test(baris)) continue; // TITLE, DOMAIN_MIN, DOMAIN_MAX, dll.
    const angka = baris.split(/\s+/).map(Number);
    if (angka.length !== 3 || angka.some((v) => !Number.isFinite(v))) rusak(`baris data tidak sah: "${baris}"`);
    nilai.push(...angka);
  }
  if (!ukuran) rusak('LUT_3D_SIZE tidak ada');
  if (nilai.length !== ukuran ** 3 * 3) rusak(`butuh ${ukuran ** 3} baris warna, ada ${nilai.length / 3}`);
  return { ukuran, data: Float32Array.from(nilai) };
}
