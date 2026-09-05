#!/usr/bin/env node
/**
 * Renders the Android launcher icons from src/icon.ts.
 *
 * The icon is drawn with the game's own palette and primitives, so running this
 * after an art change keeps the launcher icon in step instead of leaving a
 * stale PNG behind. Requires the dev server (or any host) serving icon.html.
 *
 *   npm run dev &
 *   npm run android:icons
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const RES = join(ROOT, 'android/app/src/main/res');
const URL = process.env.ICON_URL ?? 'http://127.0.0.1:5173/icon.html';

/** Legacy launcher icons, by density bucket. */
const LEGACY = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192],
];

/** Adaptive icon layers are 108dp; these are the pixel sizes per density. */
const ADAPTIVE = [
  ['mipmap-mdpi', 108],
  ['mipmap-hdpi', 162],
  ['mipmap-xhdpi', 216],
  ['mipmap-xxhdpi', 324],
  ['mipmap-xxxhdpi', 432],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => typeof window.renderIcon === 'function', { timeout: 15000 });

const render = (size, layer) => page.evaluate(([s, l]) => window.renderIcon(s, l), [size, layer]);

async function save(path, dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(base64, 'base64'));
}

let written = 0;
for (const [dir, size] of LEGACY) {
  const full = await render(size, 'full');
  await save(join(RES, dir, 'ic_launcher.png'), full);
  await save(join(RES, dir, 'ic_launcher_round.png'), full);
  written += 2;
}
for (const [dir, size] of ADAPTIVE) {
  await save(join(RES, dir, 'ic_launcher_foreground.png'), await render(size, 'foreground'));
  await save(join(RES, dir, 'ic_launcher_background.png'), await render(size, 'background'));
  written += 2;
}

// Adaptive icons need the two layers declared, and the default Capacitor
// project points its background at a colour resource rather than a drawable.
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  await writeFile(join(RES, 'mipmap-anydpi-v26', name), adaptiveXml);
  written++;
}

// The 512px icon the Play Console store listing asks for.
const storeIcon = join(ROOT, 'store-assets/play-icon-512.png');
await save(storeIcon, await render(512, 'full'));
written++;

// The 1024x500 feature graphic the store listing asks for. Text is measured
// and fitted rather than positioned by eye, so it cannot run off the edge.
const featureIcon = await render(512, 'full');
const feature = await page.evaluate(async (iconUrl) => {
  const load = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = src;
    });
  const icon = await load(iconUrl);

  const W = 1024;
  const H = 500;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1e4d2b');
  g.addColorStop(0.55, '#1b4a6b');
  g.addColorStop(1, '#0d1f26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Icon on the left, with the text block starting clear of it.
  const iconSize = 300;
  const iconX = 56;
  ctx.drawImage(icon, iconX, (H - iconSize) / 2, iconSize, iconSize);

  const textX = iconX + iconSize + 56;
  const available = W - textX - 56;
  const fit = (text, preferred, weight) => {
    ctx.font = `${weight} ${preferred}px system-ui, sans-serif`;
    const width = ctx.measureText(text).width;
    return width <= available ? preferred : preferred * (available / width);
  };

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const titleSize = fit("WHAT'S OURS", 86, 700);
  ctx.font = `700 ${titleSize}px system-ui, sans-serif`;
  ctx.fillStyle = '#f2b138';
  ctx.fillText("WHAT'S OURS", textX, H / 2 - 6);

  const subSize = fit('Defend the island', 32, 400);
  ctx.font = `400 ${subSize}px system-ui, sans-serif`;
  ctx.fillStyle = '#efe4cf';
  ctx.fillText('Defend the island', textX, H / 2 + 44);

  return canvas.toDataURL('image/png');
}, featureIcon);
await save(join(ROOT, 'store-assets/play-feature-1024x500.png'), feature);
written++;

await browser.close();
console.log(`Wrote ${written} icon file(s) into android/app/src/main/res and store-assets/.`);
