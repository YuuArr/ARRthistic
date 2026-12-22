// Di mana aplikasi berjalan. HP (Android) tidak punya FFmpeg: ekspor, AI, bersihkan suara,
// dan freeze frame dikerjakan di laptop.
export type Platform = 'windows' | 'android';

declare global {
  interface Window {
    /** Tes e2e: paksa tampilan/aturan HP di browser. */
    ARRT_PLATFORM?: Platform;
  }
}

export function platform(): Platform {
  if (typeof window !== 'undefined' && window.ARRT_PLATFORM) return window.ARRT_PLATFORM;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('hp')) return 'android';
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) ? 'android' : 'windows';
}

export const diHp = () => platform() === 'android';

/** Kemampuan yang butuh FFmpeg/komputer. */
export const bisa = () => ({ ffmpeg: !diHp(), ekspor: !diHp(), ai: !diHp() });

export const TEKS_LAPTOP = 'Kerjakan di laptop';

/** Folder awal penjelajah di HP (penyimpanan internal bersama). */
export const FOLDER_AWAL_HP = '/storage/emulated/0';
