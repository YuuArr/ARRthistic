// Waktu timeline disimpan dalam frame bulat proyek; waktu sumber bahan dalam detik.
import type { Klip } from './model';

export const keFrame = (detik: number, fps: number): number => Math.round(detik * fps);
export const keDetik = (frame: number, fps: number): number => frame / fps;

const dua = (n: number) => String(n).padStart(2, '0');

// MM:SS di bawah 1 jam, H:MM:SS di atasnya.
export function timecode(frame: number, fps: number): string {
  const total = Math.floor(frame / fps);
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const detik = total % 60;
  return jam > 0 ? `${jam}:${dua(menit)}:${dua(detik)}` : `${dua(menit)}:${dua(detik)}`;
}

// Detik di dalam bahan untuk frame timeline tertentu. Tidak bergantung fps bahan.
export function detikSumber(klip: Klip, frame: number, fps: number): number {
  return klip.masuk + ((frame - klip.mulai) / fps) * klip.kecepatan;
}
