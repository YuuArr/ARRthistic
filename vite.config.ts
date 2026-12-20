import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Tauri memakai port tetap dan tidak membersihkan layar terminal.
// onnxruntime-web (AI thumbnail) tidak dibundel ulang oleh Vite: berkas .wasm-nya dimuat lewat
// new URL(..., import.meta.url), yang hanya benar bila modul aslinya dilayani apa adanya.
export default defineConfig({
  plugins: [svelte()],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  build: { target: 'chrome110', sourcemap: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
