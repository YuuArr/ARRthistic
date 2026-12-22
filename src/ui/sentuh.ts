// Bantuan layar sentuh: tata letak HP, cubit untuk zoom timeline, dan tekan lama untuk menu.
import { jepitZoom } from './timeline-geometri';

/** Batas lebar layar (px) di bawahnya editor memakai tata letak sentuh. */
export const LEBAR_SENTUH = 700;
export const TEKAN_LAMA_MS = 500;
/** Gerak jari lebih dari ini membatalkan tekan lama. */
export const GESER_BATAL_PX = 10;

/** Layar mendatar yang pendek (HP diputar): tinggi di bawah ini memakai tata letak mendatar. */
export const TINGGI_DATAR = 560;
export const pakaiTataDatar = (lebar: number, tinggi: number) => lebar > tinggi && tinggi < TINGGI_DATAR;

export const pakaiTataSentuh = (lebarLayar: number, hp: boolean) => hp || lebarLayar < LEBAR_SENTUH;

export const jarak = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Zoom baru saat dua jari mencubit: sebanding dengan perubahan jarak jari, dijepit ke batas zoom. */
export function zoomCubit(zoomAwal: number, jarakAwal: number, jarakKini: number): number {
  if (jarakAwal <= 0 || jarakKini <= 0) return zoomAwal;
  return jepitZoom(zoomAwal * (jarakKini / jarakAwal));
}

/** Pelacak tekan lama untuk satu jari. */
export class TekanLama {
  private pewaktu: ReturnType<typeof setTimeout> | null = null;
  private awal = { x: 0, y: 0 };
  constructor(private readonly onTekan: (x: number, y: number) => void, private readonly ms = TEKAN_LAMA_MS) {}
  mulai(x: number, y: number) {
    this.batal();
    this.awal = { x, y };
    this.pewaktu = setTimeout(() => {
      this.pewaktu = null;
      this.onTekan(x, y);
    }, this.ms);
  }
  gerak(x: number, y: number) {
    if (this.pewaktu && jarak(this.awal, { x, y }) > GESER_BATAL_PX) this.batal();
  }
  batal() {
    if (this.pewaktu) clearTimeout(this.pewaktu);
    this.pewaktu = null;
  }
}
