/**
 * Area definitions for the vertical slice: the village and the jungle.
 *
 * Ground is described by a rule function rather than a hand-typed tile grid,
 * so the shape of an area is readable and easy to tune. Everything the player
 * actually notices - buildings, NPCs, enemy posts, the shape of the path - is
 * placed explicitly.
 */

import type { MusicId } from '../core/audio';
import type { GroundKind, PropKind } from '../art/procgen/tiles';
import type { CastId } from '../art/procgen/cast';
import type { ItemKind } from '../art/procgen/items';

export type AreaId = 'village' | 'jungle';
export type EnemyKind = 'soldier' | 'crossbowman';

export interface Placement {
  kind: PropKind;
  tx: number;
  ty: number;
}

export interface ScatterSpec {
  kinds: PropKind[];
  count: number;
  /** Only place on these ground kinds. */
  on: GroundKind[];
  region?: { x0: number; y0: number; x1: number; y1: number };
  /** Keep this many tiles clear of the region edges of other placements. */
  spacing?: number;
}

export interface NpcSpawn {
  id: string;
  look: CastId;
  name: string;
  tx: number;
  ty: number;
  /** Tiles the NPC drifts within while idling. 0 keeps them put. */
  wander: number;
}

export interface EnemySpawn {
  kind: EnemyKind;
  tx: number;
  ty: number;
  /** Distance in tiles the enemy patrols from its post. */
  leash: number;
}

export interface PickupSpawn {
  item: ItemKind;
  tx: number;
  ty: number;
}

export interface ExitZone {
  to: AreaId;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  label: string;
}

export interface AreaDef {
  id: AreaId;
  name: string;
  w: number;
  h: number;
  seed: number;
  music: MusicId;
  /** True where the area is safe: no enemies spawn and combat music is off. */
  safe: boolean;
  ground: (tx: number, ty: number) => GroundKind;
  props: Placement[];
  scatter: ScatterSpec[];
  npcs: NpcSpawn[];
  enemies: EnemySpawn[];
  pickups: PickupSpawn[];
  exits: ExitZone[];
  /** Where the player appears, keyed by the area they came from. */
  entry: Record<string, { tx: number; ty: number }>;
}

const inRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1;

const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

/**
 * A smooth -1..1 meander.
 *
 * Straight tile boundaries make a hand-placed map look machine made, but
 * per-row *noise* is worse: it shifts each row independently and breaks a path
 * into disconnected blocks. Two summed sines stay continuous from row to row,
 * so a trail wanders while remaining a trail. Both edges of a path must be
 * offset by the same value or its width will pulse.
 */
function meander(n: number, amount = 1): number {
  return (Math.sin(n * 0.41) * 0.62 + Math.sin(n * 0.13 + 2.1) * 0.38) * amount;
}

/**
 * Smooth 2D value in roughly -1..1, for blotches of deeper growth.
 *
 * A modulo pattern (`(tx * 7 + ty * 13) % 11`) is cheap but lays down a regular
 * diagonal lattice that reads instantly as a tiling bug. Summed sines at
 * incommensurable frequencies give soft, irregular patches instead.
 */
function patch(tx: number, ty: number): number {
  return (
    (Math.sin(tx * 0.37 + 1.3) * 0.5 +
      Math.sin(ty * 0.29 - 0.7) * 0.5 +
      Math.sin((tx + ty) * 0.21) * 0.4 +
      Math.sin((tx - ty) * 0.17 + 2.2) * 0.4) /
    1.8
  );
}

// --- village ---------------------------------------------------------------

const VILLAGE_W = 40;
const VILLAGE_H = 34;

const village: AreaDef = {
  id: 'village',
  name: 'Yaguana Village',
  w: VILLAGE_W,
  h: VILLAGE_H,
  seed: 1492,
  music: 'village',
  safe: true,

  ground: (tx, ty) => {
    if (ty >= 30 + meander(tx, 1.1)) return 'water';
    if (ty >= 27 + meander(tx + 13, 1.3)) return 'sand';
    // The trail north, the lane across the village, and the plaza by the fire.
    const trail = meander(ty, 1.5);
    if (inRect(tx, ty, 17 + trail, 2, 19 + trail, 26)) return 'path';
    const lane = meander(tx + 40, 1.1);
    if (inRect(tx, ty, 10, 12 + lane, 30, 13 + lane)) return 'path';
    if (dist(tx, ty, 20, 17) < 3.4) return 'path';
    // A darker band of growth against the treeline, thinning into the village.
    if (ty <= 4 || tx <= 3 || tx >= VILLAGE_W - 4) return 'grassDark';
    return patch(tx + 5, ty + 9) > 0.45 ? 'grassDark' : 'grass';
  },

  props: [
    // The communal house anchors the top of the plaza.
    { kind: 'caney', tx: 20, ty: 10 },
    { kind: 'hut', tx: 10, ty: 10 },
    { kind: 'hut', tx: 30, ty: 10 },
    { kind: 'hut', tx: 9, ty: 21 },
    { kind: 'hut', tx: 31, ty: 21 },
    { kind: 'firePit', tx: 20, ty: 17 },
    { kind: 'log', tx: 20, ty: 19.4 },
    { kind: 'pot', tx: 17, ty: 19 },
    { kind: 'pot', tx: 23.4, ty: 19.3 },
    { kind: 'rack', tx: 26, ty: 23 },
    { kind: 'rack', tx: 14, ty: 23.4 },
    { kind: 'canoe', tx: 12, ty: 28.6 },
    { kind: 'canoe', tx: 27, ty: 29 },
    { kind: 'petroglyph', tx: 34, ty: 6 },
    { kind: 'petroglyph', tx: 5.5, ty: 6.5 },
  ],

  scatter: [
    { kinds: ['tree', 'palm'], count: 74, on: ['grassDark'] },
    { kinds: ['bush', 'flower', 'rock'], count: 40, on: ['grass'] },
    { kinds: ['palm'], count: 14, on: ['sand'] },
    { kinds: ['log'], count: 4, on: ['grass'] },
  ],

  npcs: [
    { id: 'elder', look: 'elder', name: 'Elder Guabina', tx: 18, ty: 13.6, wander: 0 },
    { id: 'gatherer', look: 'gatherer', name: 'Yari', tx: 13.5, ty: 16.5, wander: 1.5 },
    { id: 'fisher', look: 'fisher', name: 'Bahari', tx: 25.5, ty: 27.5, wander: 1.2 },
    { id: 'child', look: 'child', name: 'Ciba', tx: 22.5, ty: 19.5, wander: 2 },
  ],

  enemies: [],

  pickups: [
    { item: 'fruit', tx: 8.5, ty: 17 },
    { item: 'fruit', tx: 32, ty: 17.5 },
    { item: 'shell', tx: 16, ty: 28.5 },
    { item: 'shell', tx: 30, ty: 28 },
  ],

  exits: [{ to: 'jungle', x0: 15, y0: 1.5, x1: 22, y1: 3, label: 'To the jungle' }],

  entry: {
    default: { tx: 18.5, ty: 20 },
    jungle: { tx: 19, ty: 5 },
  },
};

// --- jungle ----------------------------------------------------------------

const JUNGLE_W = 46;
const JUNGLE_H = 42;

/** The stream meanders; this is its centre line at a given row. */
const streamX = (ty: number): number => 11 + Math.sin(ty / 5.5) * 3.4;

const jungle: AreaDef = {
  id: 'jungle',
  name: 'Cibao Jungle',
  w: JUNGLE_W,
  h: JUNGLE_H,
  seed: 8823,
  music: 'jungle',
  safe: false,

  ground: (tx, ty) => {
    // The log crossing: a walkable deck over the stream.
    if (inRect(tx, ty, 6, 24, 17, 25)) {
      if (Math.abs(tx - streamX(ty)) < 2.6) return 'deck';
    }
    if (ty > 3 && ty < JUNGLE_H - 4 && Math.abs(tx - streamX(ty)) < 2.2) return 'water';

    // The expedition has cleared and trampled the eastern ground.
    if (inRect(tx, ty, 28 + meander(ty, 1.4), 26, 43, 38)) return 'path';
    // The trail south to the village.
    const trail = meander(ty + 6, 1.5);
    if (inRect(tx, ty, 21 + trail, 20, 23 + trail, 40)) return 'path';
    const branch = meander(tx + 9, 1.1);
    if (inRect(tx, ty, 21, 20 + branch, 40, 21 + branch)) return 'path';
    // The sacred glade in the north-west stays open grass.
    if (dist(tx, ty, 8, 8) < 5) return 'grass';

    if (ty <= 3 || tx <= 3 || tx >= JUNGLE_W - 4) return 'grassDark';
    return patch(tx, ty) > 0.22 ? 'grassDark' : 'grass';
  },

  props: [
    { kind: 'petroglyph', tx: 8, ty: 7 },
    { kind: 'petroglyph', tx: 5.5, ty: 9.5 },
    { kind: 'petroglyph', tx: 10.5, ty: 9.8 },
    // The expedition's forward camp.
    { kind: 'tent', tx: 34, ty: 31 },
    { kind: 'tent', tx: 40, ty: 34.5 },
    { kind: 'banner', tx: 30.5, ty: 29 },
    { kind: 'banner', tx: 38, ty: 28.5 },
    { kind: 'crate', tx: 31.5, ty: 34 },
    { kind: 'crate', tx: 33.5, ty: 35.5 },
    { kind: 'barrel', tx: 36.5, ty: 33 },
    { kind: 'barrel', tx: 29.5, ty: 33.5 },
    { kind: 'firePit', tx: 36, ty: 36.5 },
  ],

  scatter: [
    { kinds: ['tree', 'palm'], count: 150, on: ['grassDark'] },
    { kinds: ['bush', 'flower', 'rock', 'log'], count: 90, on: ['grass'] },
    { kinds: ['bush'], count: 20, on: ['grass'], region: { x0: 24, y0: 4, x1: 44, y1: 22 } },
  ],

  npcs: [],

  enemies: [
    // A patrol strung along the trail, then the camp garrison.
    { kind: 'soldier', tx: 23, ty: 33, leash: 3 },
    { kind: 'soldier', tx: 26, ty: 26, leash: 3 },
    { kind: 'crossbowman', tx: 19, ty: 27, leash: 2 },
    { kind: 'soldier', tx: 31, ty: 30, leash: 3.5 },
    { kind: 'crossbowman', tx: 35, ty: 28.5, leash: 2.5 },
    { kind: 'soldier', tx: 38, ty: 32, leash: 3.5 },
    { kind: 'soldier', tx: 34, ty: 36, leash: 3 },
    { kind: 'crossbowman', tx: 40, ty: 30, leash: 2.5 },
  ],

  pickups: [
    { item: 'fruit', tx: 8, ty: 12 },
    { item: 'fruit', tx: 26, ty: 15 },
    { item: 'fruit', tx: 17, ty: 34 },
    { item: 'fruit', tx: 33, ty: 24 },
    { item: 'herb', tx: 7, ty: 6 },
    { item: 'herb', tx: 10, ty: 18 },
    { item: 'herb', tx: 30, ty: 12 },
    { item: 'shell', tx: 9, ty: 8 },
    { item: 'shell', tx: 41, ty: 21 },
    { item: 'crystal', tx: 8, ty: 8.6 },
  ],

  exits: [{ to: 'village', x0: 21, y0: JUNGLE_H - 3, x1: 24, y1: JUNGLE_H - 1.5, label: 'Back to the village' }],

  entry: {
    default: { tx: 22.5, ty: JUNGLE_H - 5 },
    village: { tx: 22.5, ty: JUNGLE_H - 5 },
  },
};

export const AREAS: Record<AreaId, AreaDef> = { village, jungle };
