#!/usr/bin/env node
/**
 * Asset quality control.
 *
 * Compares what is on disk (assets/manifest.json) against what the game
 * declares it can use (assets/asset-registry.json) and reports problems in
 * priority order. It never modifies assets - it only tells you what to fix.
 */

import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const ASSET_DIR = join(ROOT, 'assets');

const problems = { blocking: [], warning: [], note: [] };
const add = (level, message) => problems[level].push(message);

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return fallback;
  }
}

/** Every path the game is willing to load, with the shape it expects. */
function expectedSlots(registry) {
  const slots = new Map();
  const { frameW, frameH, animations, directions, cast } = registry.characters;

  for (const person of cast) {
    for (const [anim, frames] of Object.entries(animations)) {
      for (const dir of directions) {
        slots.set(`${person.dir}/${anim}-${dir}.png`, {
          group: 'characters',
          label: `${person.id} ${anim} (${dir})`,
          height: frameH,
          widthMultipleOf: frameW,
          expectedFrames: frames,
        });
      }
    }
  }

  for (const kind of registry.ground.kinds) {
    for (let v = 1; v <= registry.ground.variants; v++) {
      slots.set(`${kind.dir}/${kind.id}-${v}.png`, {
        group: 'ground',
        label: `${kind.id} variant ${v}`,
        width: registry.ground.tileSize,
        height: registry.ground.tileSize,
      });
    }
  }

  for (const prop of registry.props) {
    slots.set(`${prop.dir}/${prop.id}.png`, { group: 'props', label: prop.id, width: prop.w, height: prop.h });
  }

  for (const item of registry.items.ids) {
    slots.set(`${registry.items.dir}/${item.id}.png`, {
      group: 'items',
      label: item.id,
      width: registry.items.size,
      height: registry.items.size,
    });
  }

  for (const effect of registry.vfx) {
    slots.set(`${effect.dir}/${effect.id}.png`, {
      group: 'vfx',
      label: effect.id,
      height: effect.frameH,
      widthMultipleOf: effect.frameW,
      expectedFrames: effect.frames,
    });
  }

  for (const group of ['sfx', 'music']) {
    const spec = registry.audio[group];
    for (const sound of spec.ids) {
      slots.set(`${spec.dir}/${sound.id}`, { group, label: sound.id, audio: true, formats: spec.formats });
    }
  }

  return slots;
}

function checkImage(path, slot, entry) {
  if (entry.width == null || entry.height == null) {
    add('note', `${path}: could not read dimensions (unsupported container?) - skipped size checks`);
    return;
  }
  if (slot.width != null && entry.width !== slot.width) {
    add('blocking', `${path}: width ${entry.width} but ${slot.label} must be ${slot.width}`);
  }
  if (slot.height != null && entry.height !== slot.height) {
    add('blocking', `${path}: height ${entry.height} but ${slot.label} must be ${slot.height}`);
  }
  if (slot.widthMultipleOf != null) {
    if (entry.width % slot.widthMultipleOf !== 0) {
      add(
        'blocking',
        `${path}: width ${entry.width} is not a whole number of ${slot.widthMultipleOf}px frames - the strip would be sliced mid-frame`,
      );
    } else {
      const frames = entry.width / slot.widthMultipleOf;
      if (slot.expectedFrames != null && frames !== slot.expectedFrames) {
        add(
          'warning',
          `${path}: ${frames} frame(s); the design calls for ${slot.expectedFrames} for ${slot.label}. The game will play what is there.`,
        );
      }
    }
  }
}

async function main() {
  const registry = await readJson(join(ASSET_DIR, 'asset-registry.json'), null);
  if (!registry) {
    console.error('assets/asset-registry.json is missing or invalid.');
    process.exitCode = 1;
    return;
  }
  const manifest = await readJson(join(ASSET_DIR, 'manifest.json'), null);
  if (!manifest) {
    console.log('No assets/manifest.json yet. Run `npm run assets:audit` first.');
    return;
  }

  const slots = expectedSlots(registry);
  const files = manifest.files ?? {};
  const claimed = new Set();
  const filled = new Map();

  for (const [path, slot] of slots) {
    if (slot.audio) {
      const found = slot.formats.map((f) => `${path}.${f}`).find((p) => files[p]);
      if (found) {
        claimed.add(found);
        filled.set(slot.group, (filled.get(slot.group) ?? 0) + 1);
      }
      continue;
    }
    const entry = files[path];
    if (!entry) continue;
    claimed.add(path);
    filled.set(slot.group, (filled.get(slot.group) ?? 0) + 1);
    checkImage(path, slot, entry);
  }

  for (const path of Object.keys(files)) {
    if (!claimed.has(path)) {
      add('warning', `${path}: on disk but not a slot the game loads - it will be ignored. Check the path against assets/asset-registry.json.`);
    }
  }

  // Coverage per group, so the biggest gap is obvious.
  const totals = new Map();
  for (const slot of slots.values()) totals.set(slot.group, (totals.get(slot.group) ?? 0) + 1);

  console.log('Asset coverage');
  for (const [group, total] of [...totals].sort()) {
    const have = filled.get(group) ?? 0;
    const bar = '#'.repeat(Math.round((have / total) * 20)).padEnd(20, '.');
    console.log(`  ${group.padEnd(11)} ${bar} ${have}/${total}`);
  }
  console.log('  (empty slots run on generated placeholder art - that is expected, not a failure)');

  const order = [
    ['blocking', 'Blocking - the game cannot use these files correctly'],
    ['warning', 'Warnings - usable, but not what the design asks for'],
    ['note', 'Notes'],
  ];
  let found = 0;
  for (const [level, heading] of order) {
    if (problems[level].length === 0) continue;
    found += problems[level].length;
    console.log(`\n${heading}`);
    for (const message of problems[level]) console.log(`  - ${message}`);
  }
  if (found === 0) console.log('\nNo problems found.');
  if (problems.blocking.length > 0) process.exitCode = 1;
}

await main();
