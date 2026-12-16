// Pintu uji: di browser biasa (tanpa Tauri) e2e bisa mengatur backend palsu dan membaca keadaan editor.
import type { BackendPalsu } from '../backend-palsu';
import type { Editor } from './editor.svelte';

declare global {
  interface Window {
    ARRT_UJI: { backend: BackendPalsu; editor: Editor | null };
  }
}

export function pasangPintuUji(backend: BackendPalsu, editor: () => Editor | null) {
  window.ARRT_UJI = {
    backend,
    get editor() {
      return editor();
    },
  };
}
