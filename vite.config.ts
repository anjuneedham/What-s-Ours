import { cp, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';

const ASSET_DIR = resolve(import.meta.dirname, 'assets');

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

/**
 * The asset library lives at `/assets` in the repo root (see docs/ASSET_PIPELINE.md)
 * rather than in Vite's `public/`, so that artists can drop files into the exact
 * folder layout the design doc specifies. This plugin serves that folder during
 * dev and copies it into the bundle on build.
 */
function rootAssets(): Plugin {
  return {
    name: 'whats-ours:root-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (!url.startsWith('/assets/')) return next();

        // Contain the resolved path inside ASSET_DIR to prevent traversal.
        const rel = normalize(decodeURIComponent(url.slice('/assets/'.length)));
        const file = join(ASSET_DIR, rel);
        if (!file.startsWith(ASSET_DIR)) {
          res.statusCode = 403;
          return res.end('Forbidden');
        }

        stat(file)
          .then((info) => {
            if (!info.isFile()) return next();
            res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
            createReadStream(file).pipe(res);
          })
          .catch(() => next());
      });
    },
    async closeBundle() {
      await cp(ASSET_DIR, resolve(import.meta.dirname, 'dist/assets'), { recursive: true });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [rootAssets()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        // The game, plus the asset-audit page (see docs/ASSET_PIPELINE.md).
        main: resolve(import.meta.dirname, 'index.html'),
        preview: resolve(import.meta.dirname, 'preview.html'),
      },
    },
  },
  server: { host: true },
});
