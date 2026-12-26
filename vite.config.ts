import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** `--mode single` packs script, styles and fonts together for scripts/build-single.mjs. */
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './', assetsInclude: ['**/*.bin'],
    build: {
      target: 'es2022', outDir: single ? 'dist-single' : 'dist', assetsInlineLimit: single ? 1e8 : 0, chunkSizeWarningLimit: 1500, cssCodeSplit: false, modulePreload: false,
      rollupOptions: { input: resolve(import.meta.dirname, 'index.html') },
    },
    server: { host: true },
  };
});
