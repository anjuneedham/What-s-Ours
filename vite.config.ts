import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Chapters that are not out yet stay out of the file, not only out of sight. Takes out what stands between //#west and //#end. */
const west = (on: string): Plugin => ({
  name: 'west', enforce: 'pre',
  resolveId(id) { return !on && id.endsWith('/west/run') ? resolve(import.meta.dirname, 'src/game/west/none.ts') : null; },
  transform(code, id) {
    if (on || !/\.ts$/.test(id) || !code.includes('//#west')) return null;
    return { code: code.replace(/\/\/#west[^\n]*\n([\s\S]*?)\/\/#end/g, (_, b: string) => [...b.matchAll(/\/\/#else ([^\n]*)/g)].map((m) => m[1]).join('\n')), map: null };
  },
});

/** `--mode look` builds only the look test page (look.html). `--mode single` packs script, styles and fonts together for scripts/build-single.mjs. */
export default defineConfig(({ mode, command }) => {
  const look = mode === 'look', single = mode === 'single' || look, on = process.env.WEST ?? (command === 'serve' ? 'ask' : '');
  return {
    base: './', plugins: [west(on)], define: { __WEST__: JSON.stringify(on) }, assetsInclude: ['**/*.bin'],
    build: {
      target: 'es2022', outDir: look ? 'dist-look' : single ? 'dist-single' : 'dist', assetsInlineLimit: single ? 1e8 : 0, chunkSizeWarningLimit: 1500, cssCodeSplit: false, modulePreload: false,
      rollupOptions: { input: resolve(import.meta.dirname, look ? 'look.html' : 'index.html') },
    },
    server: { host: true },
  };
});
