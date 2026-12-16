import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths: the built dist/ works from any folder, sub-path or the desktop app.
  base: './',
  // Keep Tauri's Rust output visible when running `npm run desktop:dev`.
  clearScreen: false,
  server: {
    // The desktop app's dev window loads exactly this port (src-tauri/tauri.conf.json → devUrl).
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
