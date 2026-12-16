import { defineConfig } from '@playwright/test';

// Uji render WebGL di Chromium headless (SwiftShader). Halaman uji dilayani Vite.
export default defineConfig({
  testDir: 'tests',
  testMatch: ['gl/**/*.spec.ts', 'e2e/**/*.spec.ts'],
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:1421',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npx vite --port 1421',
    url: 'http://localhost:1421/tests/gl/halaman.html',
    reuseExistingServer: !process.env.CI,
  },
});
