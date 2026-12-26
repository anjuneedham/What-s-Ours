/** Packs music.html into one file, dist-single/music.html, to listen to away from a dev server. */
import { build } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = await build({ configFile: false, logLevel: 'error', build: { write: false, target: 'es2022', assetsInlineLimit: 1e8, lib: { entry: 'src/audio/page.ts', formats: ['iife'], name: 'music', fileName: 'music' } } });
const js = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk').code.replace(/<\/script/g, '<\\/script');
const page = readFileSync('music.html', 'utf8').replace('<title>', '<meta name="claude:search" content="A listening page for a game score: play every theme, scene, layer, instrument and sound, and change place, age and danger. A soundboard or jukebox in dark warm colours."><title>')
  .replace('<button id="save">', '<button id="save" hidden>').replace('</style>', '[hidden]{display:none!important}</style>').replace(/<script type="module" src="[^"]*page\.ts"><\/script>/, () => `<script>${js}</script>`);
mkdirSync('dist-single', { recursive: true }); writeFileSync('dist-single/music.html', page); console.log('dist-single/music.html', (page.length / 1e6).toFixed(2), 'MB');
