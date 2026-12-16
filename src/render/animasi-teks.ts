// Animasi muncul untuk balok teks. Murni: (progres 0..1, durasi detik) → keadaan gambar.
export interface KeadaanAnimasi {
  alfa: number; // 0..1
  skala: number; // 1 = ukuran asli
  geserY: number; // pecahan tinggi layar, positif = turun
  huruf: number; // pecahan huruf yang tampil (animasi ketik)
}

type Animasi = (detik: number, durasi: number) => KeadaanAnimasi;

const jepit = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const keluar = (t: number) => 1 - (1 - t) * (1 - t);
const DIAM: KeadaanAnimasi = { alfa: 1, skala: 1, geserY: 0, huruf: 1 };

// Semua animasi memudar keluar di 0,4 detik terakhir.
const pudarAkhir = (detik: number, durasi: number) => jepit((durasi - detik) / 0.4);
const masukPelan = (detik: number, lama: number) => jepit(detik / lama);

export const ANIMASI_TEKS: Record<string, Animasi> = {
  muncul: (d, n) => ({ ...DIAM, alfa: Math.min(masukPelan(d, 0.6), pudarAkhir(d, n)) }),
  ketik: (d, n) => ({ ...DIAM, alfa: pudarAkhir(d, n), huruf: jepit(d / Math.min(2, n * 0.6)) }),
  pantul: (d, n) => {
    // easeOutBack: sedikit melewati ukuran asli lalu kembali.
    const t = jepit(d / 0.5) - 1;
    const c = 1.70158;
    return { ...DIAM, alfa: Math.min(masukPelan(d, 0.2), pudarAkhir(d, n)), skala: 0.6 + 0.4 * (1 + (c + 1) * t ** 3 + c * t ** 2) };
  },
  'geser-naik': (d, n) => ({
    ...DIAM,
    alfa: Math.min(masukPelan(d, 0.5), pudarAkhir(d, n)),
    geserY: 0.05 * (1 - keluar(jepit(d / 0.6))),
  }),
  perbesar: (d, n) => ({ ...DIAM, alfa: Math.min(masukPelan(d, 0.5), pudarAkhir(d, n)), skala: 1 + 0.08 * jepit(d / n) }),
  kedip: (d, n) => ({
    ...DIAM,
    alfa: Math.min(d < 0.8 ? (Math.floor(d / 0.1) % 2 ? 0.25 : 1) : 1, pudarAkhir(d, n)),
  }),
};

export function keadaanAnimasi(nama: string, progres: number, durasiDetik: number): KeadaanAnimasi {
  const animasi = ANIMASI_TEKS[nama];
  if (!animasi) return { ...DIAM };
  const k = animasi(jepit(progres) * durasiDetik, durasiDetik);
  return { alfa: jepit(k.alfa), skala: k.skala, geserY: k.geserY, huruf: jepit(k.huruf) };
}
