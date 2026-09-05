#!/usr/bin/env node
/**
 * Audits /assets and writes assets/manifest.json.
 *
 * The manifest is what the game reads at boot to decide which slots have real
 * artwork; anything not listed falls back to generated placeholder art.
 * Dimensions are parsed straight out of the file headers so this stays
 * dependency-free.
 */

import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const ASSET_DIR = join(ROOT, 'assets');
const MANIFEST = join(ASSET_DIR, 'manifest.json');

/** Files that describe the pipeline rather than being assets themselves. */
const EXCLUDED = new Set(['manifest.json', 'asset-registry.json', '.gitkeep', '.DS_Store']);

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const AUDIO_EXT = new Set(['.mp3', '.ogg', '.wav', '.m4a']);
const FONT_EXT = new Set(['.ttf', '.otf', '.woff', '.woff2']);

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (!EXCLUDED.has(entry.name)) out.push(full);
  }
  return out;
}

/** PNG: IHDR carries width/height as big-endian uint32 at bytes 16 and 20. */
function pngSize(buf) {
  if (buf.length < 24) return null;
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!isPng) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** GIF: logical screen descriptor holds little-endian uint16 dimensions. */
function gifSize(buf) {
  if (buf.length < 10 || buf.subarray(0, 3).toString('ascii') !== 'GIF') return null;
  return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
}

/** JPEG: scan the segment chain for a start-of-frame marker. */
function jpegSize(buf) {
  if (buf.length < 4 || buf.readUInt16BE(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    // SOF0..SOF15, excluding the non-frame markers DHT/JPG/DAC.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function kindFor(ext) {
  if (IMAGE_EXT.has(ext)) return 'image';
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (FONT_EXT.has(ext)) return 'font';
  return 'other';
}

async function main() {
  let files = [];
  try {
    files = await walk(ASSET_DIR);
  } catch {
    console.error(`No assets directory at ${ASSET_DIR}`);
    process.exitCode = 1;
    return;
  }

  const manifest = { generatedAt: new Date().toISOString(), root: 'assets', files: {} };
  const counts = { image: 0, audio: 0, font: 0, other: 0 };

  for (const file of files.sort()) {
    const key = relative(ASSET_DIR, file).split('\\').join('/');
    const ext = extname(file).toLowerCase();
    const kind = kindFor(ext);
    const info = await stat(file);
    const entry = { bytes: info.size, format: ext.replace('.', ''), kind };

    if (kind === 'image') {
      const head = await readFile(file);
      const size = pngSize(head) ?? jpegSize(head) ?? gifSize(head);
      if (size) {
        entry.width = size.width;
        entry.height = size.height;
      }
    }
    manifest.files[key] = entry;
    counts[kind]++;
  }

  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  console.log(`Wrote ${relative(ROOT, MANIFEST)}`);
  console.log(`  ${total} file(s): ${counts.image} image, ${counts.audio} audio, ${counts.font} font, ${counts.other} other`);
  if (total === 0) {
    console.log('  No supplied assets yet - the game runs entirely on generated placeholder art.');
  }
}

await main();
