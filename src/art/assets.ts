/**
 * Asset loading with drop-in overrides.
 *
 * Every visual in the game has a generated placeholder so the project is
 * playable today. `assets/asset-registry.json` declares the path each of those
 * placeholders can be replaced at; if `assets/manifest.json` (written by
 * `npm run assets:audit`) lists a real file for that path, it is loaded and
 * used instead. Nothing in the game code changes when the art lands.
 */

import registry from '../../assets/asset-registry.json';
import { framesFromImage, makeCanvas, ctx2d, type Frames } from './draw';
import { buildCharacter, type AnimName, type CharacterSet, type Dir } from './procgen/character';
import { LOOKS, type CastId } from './procgen/cast';
import {
  buildGroundTiles,
  buildProps,
  buildShoreEdges,
  type GroundKind,
  type GroundTiles,
  type PropKind,
  type Props,
} from './procgen/tiles';
import { buildItemIcons, type ItemIcons, type ItemKind } from './procgen/items';
import { buildVfx, type VfxKind, type VfxSet } from './procgen/vfx';

export interface ManifestEntry {
  bytes: number;
  width?: number;
  height?: number;
  format: string;
}

export interface AssetManifest {
  generatedAt?: string;
  files: Record<string, ManifestEntry>;
}

export interface GameAssets {
  chars: Record<CastId, CharacterSet>;
  ground: GroundTiles;
  shore: ReturnType<typeof buildShoreEdges>;
  props: Props;
  items: ItemIcons;
  vfx: VfxSet;
  manifest: AssetManifest;
  /** Registry paths that were satisfied by a real file rather than generated art. */
  overrides: string[];
}

export const REGISTRY = registry;

const EMPTY_MANIFEST: AssetManifest = { files: {} };

/** Lets the browser paint between generation steps. */
const yieldToPaint = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

async function fetchManifest(): Promise<AssetManifest> {
  try {
    const res = await fetch('assets/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return EMPTY_MANIFEST;
    const data = (await res.json()) as Partial<AssetManifest>;
    return { generatedAt: data.generatedAt, files: data.files ?? {} };
  } catch {
    // No manifest is the normal state before any art is dropped in.
    return EMPTY_MANIFEST;
  }
}

async function loadImage(path: string): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = `assets/${path}`;
    await img.decode();
    return img;
  } catch {
    console.warn(`[assets] listed in manifest but failed to load: ${path}`);
    return null;
  }
}

/** Copies an image into a canvas so overridden art behaves like generated art. */
function canvasFromImage(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
  ctx2d(canvas).drawImage(img, 0, 0);
  return canvas;
}

export async function loadAssets(onProgress?: (fraction: number, label: string) => void): Promise<GameAssets> {
  // The single-file build ships no asset folder, so there is nothing to index.
  const manifest = __BUNDLED_ONLY__ ? EMPTY_MANIFEST : await fetchManifest();
  const overrides: string[] = [];
  const step = (fraction: number, label: string) => onProgress?.(fraction, label);

  // --- generated baseline --------------------------------------------------
  step(0.05, 'Carving the cast');
  const chars = {} as Record<CastId, CharacterSet>;
  const castIds = Object.keys(LOOKS) as CastId[];
  for (let i = 0; i < castIds.length; i++) {
    const id = castIds[i];
    chars[id] = buildCharacter(LOOKS[id]);
    step(0.05 + (0.45 * (i + 1)) / castIds.length, 'Carving the cast');
    // Yield between characters so the loading screen can actually repaint.
    await yieldToPaint();
  }

  step(0.55, 'Growing the island');
  await yieldToPaint();
  const ground = buildGroundTiles();
  const shore = buildShoreEdges();
  const props = buildProps();

  step(0.75, 'Gathering supplies');
  await yieldToPaint();
  const items = buildItemIcons();
  const vfx = buildVfx();

  // --- real-file overrides -------------------------------------------------
  step(0.85, 'Checking for artwork');
  const has = (path: string) => Object.prototype.hasOwnProperty.call(manifest.files, path);

  const characterDirs = new Map(registry.characters.cast.map((c) => [c.id as CastId, c.dir]));
  const { frameW, frameH } = registry.characters;
  for (const id of castIds) {
    const dir = characterDirs.get(id);
    if (!dir) continue;
    for (const anim of Object.keys(registry.characters.animations) as AnimName[]) {
      for (const facing of registry.characters.directions as Dir[]) {
        const path = `${dir}/${anim}-${facing}.png`;
        if (!has(path)) continue;
        const img = await loadImage(path);
        if (!img) continue;
        // Frame count comes from the sheet itself, so artists can change the
        // number of frames without touching the registry or the game.
        const count = Math.max(1, Math.round(img.naturalWidth / frameW));
        chars[id][anim][facing] = framesFromImage(img, frameW, frameH, count) as Frames;
        overrides.push(path);
      }
    }
  }

  for (const kind of registry.ground.kinds) {
    for (let v = 0; v < registry.ground.variants; v++) {
      const path = `${kind.dir}/${kind.id}-${v + 1}.png`;
      if (!has(path)) continue;
      const img = await loadImage(path);
      if (!img) continue;
      ground[kind.id as GroundKind][v] = canvasFromImage(img);
      overrides.push(path);
    }
  }

  for (const prop of registry.props) {
    const path = `${prop.dir}/${prop.id}.png`;
    if (!has(path)) continue;
    const img = await loadImage(path);
    if (!img) continue;
    const existing = props[prop.id as PropKind];
    (props as Record<PropKind, { canvas: HTMLCanvasElement; collide: unknown }>)[prop.id as PropKind] = {
      canvas: canvasFromImage(img),
      collide: existing.collide,
    } as Props[PropKind];
    overrides.push(path);
  }

  for (const item of registry.items.ids) {
    const path = `${registry.items.dir}/${item.id}.png`;
    if (!has(path)) continue;
    const img = await loadImage(path);
    if (!img) continue;
    items[item.id as ItemKind] = canvasFromImage(img);
    overrides.push(path);
  }

  for (const effect of registry.vfx) {
    const path = `${effect.dir}/${effect.id}.png`;
    if (!has(path)) continue;
    const img = await loadImage(path);
    if (!img) continue;
    const count = Math.max(1, Math.round(img.naturalWidth / effect.frameW));
    vfx[effect.id as VfxKind] = framesFromImage(img, effect.frameW, effect.frameH, count);
    overrides.push(path);
  }

  step(1, 'Ready');
  if (overrides.length > 0) {
    console.info(`[assets] using ${overrides.length} supplied file(s) in place of generated art`);
  }
  return { chars, ground, shore, props, items, vfx, manifest, overrides };
}

/** Looks up the first audio file present for an id, or `null` to synthesise it. */
export function audioPathFor(group: 'sfx' | 'music', id: string, manifest: AssetManifest): string | null {
  const spec = registry.audio[group];
  for (const format of spec.formats) {
    const path = `${spec.dir}/${id}.${format}`;
    if (Object.prototype.hasOwnProperty.call(manifest.files, path)) return path;
  }
  return null;
}
