import { defineConfig } from '@playwright/test';

// Uji render WebGL di Chromium headless (SwiftShader). Halaman uji dilayani Vite.
export default defineConfig({
  testDir: 'tests/gl',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:1421',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: 'npx vite --port 1421',
    url: 'http://localhost:1421/tests/gl/halaman.html',
    reuseExistingServer: !process.env.CI,
  },
});
