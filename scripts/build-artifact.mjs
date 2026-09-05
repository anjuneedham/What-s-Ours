#!/usr/bin/env node
/**
 * Packs the single-file build into one standalone HTML document.
 *
 * Everything in this game is generated at runtime, so the whole thing fits in
 * one file with the bundle inlined - which makes it trivial to host, email, or
 * publish as a shareable playable link.
 *
 *   npx vite build --mode single
 *   node scripts/build-artifact.mjs
 *
 * Pass --standalone for a complete HTML document; the default output omits the
 * <!doctype>/<html>/<head>/<body> wrapper for hosts that supply their own.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SRC = join(ROOT, 'dist-single');
const standalone = process.argv.includes('--standalone');
const out = process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length);
const DEST = resolve(ROOT, out ?? join('dist-single', standalone ? 'whats-ours.html' : 'artifact.html'));

const between = (text, open, close) => {
  const start = text.indexOf(open);
  if (start === -1) return '';
  const from = text.indexOf('>', start) + 1;
  const end = text.indexOf(close, from);
  return end === -1 ? '' : text.slice(from, end);
};

const html = await readFile(join(SRC, 'index.html'), 'utf8');
const script = await readFile(join(SRC, 'game.js'), 'utf8');

const title = between(html, '<title', '</title>').trim() || "What's Ours";
const style = between(html, '<style', '</style>');
const body = between(html, '<body', '</body>')
  // Drop the module tag that pointed at the now-inlined bundle.
  .replace(/<script[^>]*src=[^>]*><\/script>/g, '')
  .trim();

// A closing script tag inside the bundle would end the inline block early.
const safeScript = script.replace(/<\/script/gi, '<\\/script');

const page = `<title>${title}</title>
<style>${style}</style>
${body}
<script type="module">
${safeScript}
</script>
`;

const document = standalone
  ? `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
${page}</head>
<body></body>
</html>
`
  : page;

await mkdir(dirname(DEST), { recursive: true });
await writeFile(DEST, document);
const kb = (Buffer.byteLength(document) / 1024).toFixed(1);
console.log(`Wrote ${DEST.replace(ROOT + '/', '')} (${kb} kB, self-contained)`);
