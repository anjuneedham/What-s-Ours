import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** `--mode look` builds only the look test page (look.html). `--mode single` packs script, styles and fonts together for scripts/build-single.mjs. */
export default defineConfig(({ mode }) => {
  const look = mode === 'look', single = mode === 'single' || look;
  return {
    base: './', assetsInclude: ['**/*.bin'],
    build: {
      target: 'es2022', outDir: look ? 'dist-look' : single ? 'dist-single' : 'dist', assetsInlineLimit: single ? 1e8 : 0, chunkSizeWarningLimit: 1500, cssCodeSplit: false, modulePreload: false,
      rollupOptions: { input: resolve(import.meta.dirname, look ? 'look.html' : 'index.html') },
    },
    server: { host: true },
  };
});
