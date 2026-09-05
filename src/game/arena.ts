/**
 * Arena generation.
 *
 * Levels do not hand-place terrain. They name a biome, a size and a seed, and
 * this builds the ground rule and the scenery from it. Generation is fully
 * deterministic, so a level plays identically every attempt — which matters
 * when players are replaying for a faster time or a cleaner run.
 */

import type { MusicId } from '../core/audio';
import type { GroundKind, PropKind } from '../art/procgen/tiles';
import { Rng } from '../core/rng';

export type Biome = 'village' | 'beach' | 'jungle' | 'camp' | 'sacred' | 'cave' | 'fortress';
export type ArenaSize = 'small' | 'medium' | 'large';

export interface Placement {
  kind: PropKind;
  tx: number;
  ty: number;
}

export interface ScatterSpec {
  kinds: PropKind[];
  count: number;
  on: GroundKind[];
  region?: { x0: number; y0: number; x1: number; y1: number };
}

export interface AreaDef {
  id: string;
  name: string;
  w: number;
  h: number;
  seed: number;
  music: MusicId;
  ground: (tx: number, ty: number) => GroundKind;
  props: Placement[];
  scatter: ScatterSpec[];
  /** Where the player starts, in tile coordinates. */
  start: { tx: number; ty: number };
}

const SIZES: Record<ArenaSize, { w: number; h: number }> = {
  small: { w: 34, h: 30 },
  medium: { w: 42, h: 36 },
  large: { w: 50, h: 42 },
};

// --- shared noise ----------------------------------------------------------

/**
 * A smooth -1..1 meander.
 *
 * Per-row *noise* would shift each row independently and break a path into
 * disconnected blocks. Two summed sines stay continuous from row to row, so a
 * trail wanders while remaining a trail. Offset both edges of a path by the
 * same value or its width will pulse.
 */
function meander(n: number, amount = 1): number {
  return (Math.sin(n * 0.41) * 0.62 + Math.sin(n * 0.13 + 2.1) * 0.38) * amount;
}

/**
 * Smooth 2D value in roughly -1..1, for irregular blotches.
 *
 * A modulo expression is cheaper but lays down a regular diagonal lattice that
 * reads instantly as a tiling bug.
 */
function patch(tx: number, ty: number, phase = 0): number {
  return (
    (Math.sin(tx * 0.37 + 1.3 + phase) * 0.5 +
      Math.sin(ty * 0.29 - 0.7 + phase) * 0.5 +
      Math.sin((tx + ty) * 0.21 + phase) * 0.4 +
      Math.sin((tx - ty) * 0.17 + 2.2 + phase) * 0.4) /
    1.8
  );
}

const inRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1;

const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

// --- biomes ----------------------------------------------------------------

interface BiomeSpec {
  music: MusicId;
  /** Human-readable region flavour, used when a level does not name itself. */
  ground: (w: number, h: number, phase: number) => (tx: number, ty: number) => GroundKind;
  props: (w: number, h: number, rng: Rng) => Placement[];
  scatter: (w: number, h: number) => ScatterSpec[];
  start: (w: number, h: number) => { tx: number; ty: number };
}

/** Treeline band around the outside of an open-air arena. */
const edgeBand = (tx: number, ty: number, w: number, h: number, thickness = 4): boolean =>
  ty <= thickness || tx <= thickness - 1 || tx >= w - thickness || ty >= h - thickness;

const BIOMES: Record<Biome, BiomeSpec> = {
  village: {
    music: 'village',
    ground: (w, h, phase) => (tx, ty) => {
      if (ty >= h - 4 + meander(tx, 1.1)) return 'water';
      if (ty >= h - 7 + meander(tx + 13, 1.3)) return 'sand';
      const trail = meander(ty + phase, 1.5);
      if (inRect(tx, ty, w * 0.42 + trail, 2, w * 0.42 + 2 + trail, h - 8)) return 'path';
      const lane = meander(tx + 40 + phase, 1.1);
      if (inRect(tx, ty, 8, h * 0.36 + lane, w - 8, h * 0.36 + 1 + lane)) return 'path';
      if (dist(tx, ty, w * 0.5, h * 0.5) < 3.4) return 'path';
      if (edgeBand(tx, ty, w, h)) return 'grassDark';
      return patch(tx + 5, ty + 9, phase) > 0.45 ? 'grassDark' : 'grass';
    },
    props: (w, h) => [
      { kind: 'caney', tx: w * 0.5, ty: h * 0.26 },
      { kind: 'hut', tx: w * 0.24, ty: h * 0.28 },
      { kind: 'hut', tx: w * 0.76, ty: h * 0.28 },
      { kind: 'hut', tx: w * 0.22, ty: h * 0.62 },
      { kind: 'hut', tx: w * 0.78, ty: h * 0.62 },
      { kind: 'firePit', tx: w * 0.5, ty: h * 0.5 },
      { kind: 'pot', tx: w * 0.42, ty: h * 0.57 },
      { kind: 'pot', tx: w * 0.58, ty: h * 0.58 },
      { kind: 'rack', tx: w * 0.66, ty: h * 0.7 },
      { kind: 'canoe', tx: w * 0.3, ty: h - 5.4 },
      { kind: 'canoe', tx: w * 0.68, ty: h - 5 },
      { kind: 'petroglyph', tx: w * 0.86, ty: h * 0.17 },
    ],
    scatter: (w, h) => [
      { kinds: ['tree', 'palm'], count: 70, on: ['grassDark'] },
      { kinds: ['bush', 'flower', 'rock'], count: 34, on: ['grass'] },
      { kinds: ['palm'], count: 12, on: ['sand'] },
      { kinds: ['log'], count: 4, on: ['grass'], region: { x0: 2, y0: 2, x1: w - 3, y1: h - 3 } },
    ],
    start: (w, h) => ({ tx: w * 0.44, ty: h * 0.62 }),
  },

  beach: {
    music: 'jungle',
    ground: (w, h, phase) => (tx, ty) => {
      if (ty >= h - 6 + meander(tx + phase, 1.8)) return 'water';
      if (ty >= h * 0.44 + meander(tx + 21 + phase, 2.2)) return 'sand';
      if (edgeBand(tx, ty, w, h, 3)) return 'grassDark';
      return patch(tx, ty, phase) > 0.3 ? 'grassDark' : 'grass';
    },
    props: (w, h) => [
      { kind: 'canoe', tx: w * 0.22, ty: h - 8 },
      { kind: 'canoe', tx: w * 0.74, ty: h - 7.2 },
      { kind: 'rack', tx: w * 0.5, ty: h * 0.62 },
    ],
    scatter: (w, h) => [
      { kinds: ['palm'], count: 26, on: ['sand'] },
      { kinds: ['rock'], count: 14, on: ['sand'] },
      { kinds: ['tree', 'palm'], count: 48, on: ['grassDark'] },
      { kinds: ['bush', 'flower'], count: 22, on: ['grass'], region: { x0: 2, y0: 2, x1: w - 3, y1: h * 0.5 } },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h * 0.3 }),
  },

  jungle: {
    music: 'jungle',
    ground: (w, h, phase) => {
      const streamX = (ty: number): number => w * 0.26 + Math.sin(ty / 5.5 + phase) * 3.4;
      return (tx, ty) => {
        if (inRect(tx, ty, 0, h * 0.58, w, h * 0.58 + 1) && Math.abs(tx - streamX(ty)) < 2.8) return 'deck';
        if (ty > 3 && ty < h - 4 && Math.abs(tx - streamX(ty)) < 2.2) return 'water';
        const trail = meander(ty + phase, 1.5);
        if (inRect(tx, ty, w * 0.5 + trail, 3, w * 0.5 + 2 + trail, h - 4)) return 'path';
        if (edgeBand(tx, ty, w, h, 3)) return 'grassDark';
        return patch(tx, ty, phase) > 0.22 ? 'grassDark' : 'grass';
      };
    },
    props: () => [],
    scatter: (w, h) => [
      { kinds: ['tree', 'palm'], count: 140, on: ['grassDark'] },
      { kinds: ['bush', 'flower', 'rock', 'log'], count: 80, on: ['grass'] },
      { kinds: ['bush'], count: 18, on: ['grass'], region: { x0: w * 0.55, y0: 3, x1: w - 3, y1: h * 0.6 } },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h - 6 }),
  },

  camp: {
    music: 'combat',
    ground: (w, h, phase) => (tx, ty) => {
      // A trampled clearing the expedition has cut out of the trees.
      const clearing = dist(tx / w, ty / h, 0.5, 0.5) * 2;
      if (clearing < 0.78 + patch(tx, ty, phase) * 0.12) return 'path';
      if (edgeBand(tx, ty, w, h, 3)) return 'grassDark';
      return patch(tx, ty, phase) > 0.2 ? 'grassDark' : 'grass';
    },
    props: (w, h) => [
      { kind: 'tent', tx: w * 0.32, ty: h * 0.34 },
      { kind: 'tent', tx: w * 0.7, ty: h * 0.42 },
      { kind: 'tent', tx: w * 0.5, ty: h * 0.72 },
      { kind: 'banner', tx: w * 0.24, ty: h * 0.52 },
      { kind: 'banner', tx: w * 0.78, ty: h * 0.62 },
      { kind: 'brazier', tx: w * 0.5, ty: h * 0.5 },
      { kind: 'crate', tx: w * 0.4, ty: h * 0.6 },
      { kind: 'crate', tx: w * 0.62, ty: h * 0.3 },
      { kind: 'barrel', tx: w * 0.44, ty: h * 0.42 },
      { kind: 'barrel', tx: w * 0.6, ty: h * 0.64 },
    ],
    scatter: (w, h) => [
      { kinds: ['tree', 'palm'], count: 90, on: ['grassDark'] },
      { kinds: ['bush', 'rock'], count: 26, on: ['grass'] },
      { kinds: ['crate', 'barrel'], count: 10, on: ['path'], region: { x0: 5, y0: 5, x1: w - 6, y1: h - 6 } },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h - 5 }),
  },

  sacred: {
    music: 'village',
    ground: (w, h, phase) => (tx, ty) => {
      const r = dist(tx, ty, w * 0.5, h * 0.5);
      if (r < Math.min(w, h) * 0.3) return 'grass';
      if (r < Math.min(w, h) * 0.34) return 'path';
      if (edgeBand(tx, ty, w, h, 3)) return 'grassDark';
      return patch(tx, ty, phase) > 0.1 ? 'grassDark' : 'grass';
    },
    props: (w, h) => {
      // A ring of carved stones around the glade.
      const stones: Placement[] = [];
      const radius = Math.min(w, h) * 0.26;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        stones.push({
          kind: 'petroglyph',
          tx: w * 0.5 + Math.cos(a) * radius,
          ty: h * 0.5 + Math.sin(a) * radius * 0.86,
        });
      }
      return stones;
    },
    scatter: (w, h) => [
      { kinds: ['tree', 'palm'], count: 110, on: ['grassDark'] },
      { kinds: ['flower'], count: 40, on: ['grass'], region: { x0: w * 0.3, y0: h * 0.3, x1: w * 0.7, y1: h * 0.7 } },
      { kinds: ['bush', 'rock'], count: 24, on: ['grass'] },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h * 0.78 }),
  },

  cave: {
    music: 'jungle',
    ground: (w, h, phase) => (tx, ty) => {
      if (edgeBand(tx, ty, w, h, 2)) return 'wall';
      // Interior rock in islands, for cover to fight around. The spawn flood
      // fill guarantees nothing important ends up sealed behind it.
      const centre = dist(tx, ty, w * 0.5, h * 0.5);
      if (centre > 5 && patch(tx, ty, phase) > 0.48) return 'wall';
      // Packed earth where water once ran through the rock.
      if (patch(tx + 11, ty + 3, phase) > 0.35) return 'path';
      return 'stone';
    },
    props: (w, h) => [
      { kind: 'crystal', tx: w * 0.5, ty: h * 0.3 },
      { kind: 'crystal', tx: w * 0.26, ty: h * 0.6 },
      { kind: 'crystal', tx: w * 0.74, ty: h * 0.66 },
    ],
    scatter: (w, h) => [
      { kinds: ['rock'], count: 90, on: ['stone'] },
      { kinds: ['crystal'], count: 22, on: ['stone'] },
      { kinds: ['rock', 'log'], count: 36, on: ['path'], region: { x0: 3, y0: 3, x1: w - 4, y1: h - 4 } },
      { kinds: ['pot'], count: 8, on: ['path'] },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h - 5 }),
  },

  fortress: {
    music: 'combat',
    ground: (w, h, phase) => (tx, ty) => {
      if (edgeBand(tx, ty, w, h, 2)) return 'wall';
      // A raised timber platform at the far end, where the commander waits.
      if (inRect(tx, ty, w * 0.32, 4, w * 0.68, h * 0.26)) return 'deck';
      const centre = dist(tx, ty, w * 0.5, h * 0.55);
      if (centre > 7 && patch(tx, ty, phase) > 0.56) return 'wall';
      // Boards laid over the yard where the ground was worst.
      if (patch(tx + 7, ty + 19, phase) > 0.52) return 'deck';
      return 'stone';
    },
    props: (w, h) => [
      { kind: 'banner', tx: w * 0.34, ty: h * 0.26 },
      { kind: 'banner', tx: w * 0.66, ty: h * 0.26 },
      { kind: 'brazier', tx: w * 0.28, ty: h * 0.45 },
      { kind: 'brazier', tx: w * 0.72, ty: h * 0.45 },
      { kind: 'tent', tx: w * 0.22, ty: h * 0.72 },
      { kind: 'tent', tx: w * 0.78, ty: h * 0.72 },
      { kind: 'crate', tx: w * 0.44, ty: h * 0.62 },
      { kind: 'barrel', tx: w * 0.56, ty: h * 0.64 },
    ],
    scatter: (w, h) => [
      { kinds: ['crate', 'barrel'], count: 42, on: ['stone'], region: { x0: 4, y0: h * 0.28, x1: w - 5, y1: h - 5 } },
      { kinds: ['crate', 'barrel', 'pot'], count: 20, on: ['deck'] },
      { kinds: ['rock'], count: 26, on: ['stone'] },
      { kinds: ['brazier'], count: 8, on: ['stone'], region: { x0: 5, y0: 5, x1: w - 6, y1: h - 6 } },
      { kinds: ['banner'], count: 6, on: ['deck'] },
    ],
    start: (w, h) => ({ tx: w * 0.5, ty: h - 5 }),
  },
};

export function buildArea(id: string, name: string, biome: Biome, size: ArenaSize, seed: number): AreaDef {
  const { w, h } = SIZES[size];
  const spec = BIOMES[biome];
  // One seed-derived phase shifts every noise field, so two levels sharing a
  // biome do not share a layout.
  const phase = new Rng(seed).range(0, Math.PI * 2);
  const rng = new Rng(seed ^ 0x5f3a);

  return {
    id,
    name,
    w,
    h,
    seed,
    music: spec.music,
    ground: spec.ground(w, h, phase),
    props: spec.props(w, h, rng),
    scatter: spec.scatter(w, h),
    start: spec.start(w, h),
  };
}
