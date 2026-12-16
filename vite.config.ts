import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Tauri memakai port tetap dan tidak membersihkan layar terminal.
export default defineConfig({
  plugins: [svelte()],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { target: 'chrome110', sourcemap: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
