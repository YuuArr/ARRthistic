// Pintu uji: di browser biasa (tanpa Tauri) e2e bisa mengatur backend palsu dan membaca keadaan editor.
import type { BackendPalsu } from '../backend-palsu';
import type { Editor } from './editor.svelte';
import { aturPelariUji, type PelariModel } from '../thumbnail/ai';

declare global {
  interface Window {
    ARRT_UJI: { backend: BackendPalsu; editor: Editor | null; aturPelariAi: (p: PelariModel | null) => void };
    /** Keadaan awal backend palsu, diisi tes lewat addInitScript sebelum aplikasi dimuat. */
    ARRT_UJI_AWAL?: { pemulihan?: string; berkas?: [string, string][] };
  }
}

export function terapkanAwalUji(backend: BackendPalsu) {
  const awal = window.ARRT_UJI_AWAL;
  if (!awal) return;
  if (awal.pemulihan) backend.pemulihan = awal.pemulihan;
  for (const [path, isi] of awal.berkas ?? []) backend.berkas.set(path, isi);
}

export function pasangPintuUji(backend: BackendPalsu, editor: () => Editor | null) {
  window.ARRT_UJI = {
    backend,
    aturPelariAi: aturPelariUji,
    get editor() {
      return editor();
    },
  };
}
