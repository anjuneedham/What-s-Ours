/**
 * Environment art: modular ground tiles and free-standing props.
 *
 * Ground tiles are strictly TILE x TILE and keep their decoration inset from
 * the edges so neighbouring tiles never produce a visible seam. Props are
 * anchored at bottom-centre so they sort correctly against characters.
 */

import { PALETTE, TILE } from '../palette';
import { Rng } from '../../core/rng';
import { ctx2d, ellipse, limb, makeCanvas, poly, shade, taper, withOutline, type Ctx } from '../draw';

export type GroundKind = 'grass' | 'grassDark' | 'sand' | 'path' | 'water' | 'stone' | 'deck' | 'wall';

export type PropKind =
  | 'palm'
  | 'tree'
  | 'bush'
  | 'rock'
  | 'log'
  | 'flower'
  | 'hut'
  | 'caney'
  | 'firePit'
  | 'canoe'
  | 'rack'
  | 'pot'
  | 'petroglyph'
  | 'crate'
  | 'barrel'
  | 'tent'
  | 'banner'
  | 'crystal'
  | 'brazier';

export interface PropSprite {
  readonly canvas: HTMLCanvasElement;
  /** Blocking ellipse at the prop's base, in world pixels. `null` = walkable. */
  readonly collide: { rx: number; ry: number } | null;
}

const VARIANTS = 3;

// --- shared shapes ---------------------------------------------------------

/** A pointed leaf/frond drawn as two quadratic curves. */
function leaf(ctx: Ctx, x: number, y: number, angle: number, len: number, width: number, color: string): void {
  const tx = x + Math.cos(angle) * len;
  const ty = y + Math.sin(angle) * len;
  const px = Math.cos(angle + Math.PI / 2) * width;
  const py = Math.sin(angle + Math.PI / 2) * width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + (tx - x) * 0.5 + px, y + (ty - y) * 0.5 + py, tx, ty);
  ctx.quadraticCurveTo(x + (tx - x) * 0.5 - px, y + (ty - y) * 0.5 - py, x, y);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Conical thatch roof, shared by every island structure. */
function thatchCone(ctx: Ctx, cx: number, baseY: number, radius: number, height: number): void {
  poly(
    ctx,
    [
      [cx, baseY - height],
      [cx + radius, baseY],
      [cx - radius, baseY],
    ],
    PALETTE.thatch,
  );
  poly(
    ctx,
    [
      [cx, baseY - height],
      [cx + radius, baseY],
      [cx, baseY],
    ],
    PALETTE.thatchDeep,
  );
  // Bound courses of palm leaf.
  ctx.strokeStyle = shade(PALETTE.thatchDeep, -0.12);
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const k = i / 4;
    ctx.beginPath();
    ctx.moveTo(cx - radius * k, baseY - height * (1 - k));
    ctx.lineTo(cx + radius * k, baseY - height * (1 - k));
    ctx.stroke();
  }
}

// --- ground ----------------------------------------------------------------

function paintGround(ctx: Ctx, kind: GroundKind, rng: Rng): void {
  const speckle = (color: string, count: number, size: number) => {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const x = rng.range(2, TILE - 2 - size);
      const y = rng.range(2, TILE - 2 - size);
      ctx.fillRect(x, y, size, size);
    }
  };

  switch (kind) {
    case 'grass':
    case 'grassDark': {
      const base = kind === 'grass' ? PALETTE.jungleMid : PALETTE.jungleDeep;
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = shade(base, -0.09);
      for (let i = 0; i < 4; i++) {
        ellipse(ctx, rng.range(4, TILE - 4), rng.range(4, TILE - 4), rng.range(3, 6), rng.range(2, 4), shade(base, -0.09), false);
      }
      // Blades, always inset so tiles butt together cleanly.
      for (let i = 0; i < 7; i++) {
        const x = rng.range(3, TILE - 3);
        const y = rng.range(4, TILE - 3);
        taper(ctx, x, y, x + rng.range(-1.4, 1.4), y - rng.range(2.5, 4.5), 0.7, 0.1, shade(base, 0.16));
      }
      speckle(shade(base, 0.24), 3, 1);
      break;
    }
    case 'sand': {
      ctx.fillStyle = PALETTE.sand;
      ctx.fillRect(0, 0, TILE, TILE);
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, rng.range(5, TILE - 5), rng.range(5, TILE - 5), rng.range(4, 7), rng.range(2, 3.5), PALETTE.sandDeep, false);
      }
      speckle(shade(PALETTE.sandDeep, -0.15), 6, 1);
      break;
    }
    case 'path': {
      ctx.fillStyle = PALETTE.dirt;
      ctx.fillRect(0, 0, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        ellipse(ctx, rng.range(4, TILE - 4), rng.range(4, TILE - 4), rng.range(3, 6), rng.range(2, 4), PALETTE.dirtDeep, false);
      }
      // Trodden pebbles.
      for (let i = 0; i < 4; i++) {
        ellipse(ctx, rng.range(4, TILE - 4), rng.range(4, TILE - 4), rng.range(1, 2), rng.range(0.8, 1.5), PALETTE.stoneLight, false);
      }
      break;
    }
    case 'water': {
      ctx.fillStyle = PALETTE.waterMid;
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = PALETTE.waterDeep;
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, rng.range(4, TILE - 4), rng.range(4, TILE - 4), rng.range(5, 9), rng.range(2, 3.5), PALETTE.waterDeep, false);
      }
      ctx.fillStyle = PALETTE.waterLight;
      for (let i = 0; i < 3; i++) {
        const y = rng.range(4, TILE - 4);
        ctx.fillRect(rng.range(3, TILE - 12), y, rng.range(5, 9), 1);
      }
      break;
    }
    case 'stone': {
      // Mottled rock, not a laid block. Per-tile edge highlights would draw a
      // hard grid across the whole floor at this tile size.
      ctx.fillStyle = PALETTE.stone;
      ctx.fillRect(0, 0, TILE, TILE);
      // Low-contrast mottling only. With three tile variants, anything bolder
      // than this reads as a repeating stamp rather than as rock.
      for (let i = 0; i < 6; i++) {
        ellipse(
          ctx,
          rng.range(4, TILE - 4),
          rng.range(4, TILE - 4),
          rng.range(2.5, 5),
          rng.range(2, 4),
          shade(PALETTE.stone, rng.chance(0.5) ? -0.055 : 0.055),
          false,
        );
      }
      speckle(shade(PALETTE.stone, -0.16), 6, 1);
      speckle(shade(PALETTE.stone, 0.18), 5, 1);
      // A few hairline fractures, kept inset so they never meet a tile edge.
      ctx.strokeStyle = shade(PALETTE.stone, -0.16);
      ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        const x = rng.range(6, TILE - 10);
        const y = rng.range(6, TILE - 10);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rng.range(3, 8), y + rng.range(2, 7));
        ctx.stroke();
      }
      break;
    }
    case 'wall': {
      // Raised rock. Reads as blocking because it is darker than the floor and
      // carries a lit top edge, like a block seen slightly from above.
      ctx.fillStyle = shade(PALETTE.stone, -0.42);
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = shade(PALETTE.stone, -0.24);
      ctx.fillRect(0, 0, TILE, TILE - 5);
      ctx.fillStyle = PALETTE.stoneLight;
      ctx.fillRect(0, 0, TILE, 3);
      speckle(shade(PALETTE.stone, -0.1), 5, 2);
      ctx.fillStyle = shade(PALETTE.stone, -0.5);
      for (let y = 6; y < TILE - 6; y += 9) ctx.fillRect(rng.range(2, 12), y, rng.range(6, 16), 1.5);
      break;
    }
    case 'deck': {
      ctx.fillStyle = PALETTE.wood;
      ctx.fillRect(0, 0, TILE, TILE);
      ctx.fillStyle = PALETTE.woodDeep;
      for (let y = 0; y < TILE; y += 8) ctx.fillRect(0, y, TILE, 1);
      ctx.fillStyle = shade(PALETTE.wood, 0.12);
      for (let y = 1; y < TILE; y += 8) ctx.fillRect(0, y, TILE, 1);
      break;
    }
  }
}

export type GroundTiles = Record<GroundKind, HTMLCanvasElement[]>;

export function buildGroundTiles(seed = 20260904): GroundTiles {
  const kinds: GroundKind[] = ['grass', 'grassDark', 'sand', 'path', 'water', 'stone', 'deck', 'wall'];
  const out = {} as GroundTiles;
  for (const kind of kinds) {
    out[kind] = [];
    for (let v = 0; v < VARIANTS; v++) {
      const canvas = makeCanvas(TILE, TILE);
      const ctx = ctx2d(canvas);
      paintGround(ctx, kind, new Rng(seed + kind.length * 977 + v * 31));
      out[kind].push(canvas);
    }
  }
  return out;
}

/** Foam trim drawn over the land side of a shoreline, one canvas per edge. */
export function buildShoreEdges(): Record<'n' | 's' | 'e' | 'w', HTMLCanvasElement> {
  const make = (rotations: number) => {
    const canvas = makeCanvas(TILE, TILE);
    const ctx = ctx2d(canvas);
    ctx.translate(TILE / 2, TILE / 2);
    ctx.rotate((rotations * Math.PI) / 2);
    ctx.translate(-TILE / 2, -TILE / 2);
    ctx.fillStyle = PALETTE.foam;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, TILE, 2);
    ctx.globalAlpha = 0.5;
    for (let x = 0; x < TILE; x += 6) ctx.fillRect(x, 2, 4, 1.5);
    return canvas;
  };
  return { n: make(0), e: make(1), s: make(2), w: make(3) };
}

// --- props -----------------------------------------------------------------

function makeProp(
  w: number,
  h: number,
  paint: (ctx: Ctx, rng: Rng) => void,
  collide: PropSprite['collide'],
  seed: number,
): PropSprite {
  const scratch = makeCanvas(w, h);
  const ctx = ctx2d(scratch);
  paint(ctx, new Rng(seed));
  return { canvas: withOutline(scratch), collide };
}

export type Props = Record<PropKind, PropSprite>;

export function buildProps(seed = 771): Props {
  return {
    palm: makeProp(
      56,
      88,
      (ctx) => {
        // Leaning trunk with ring texture, and a crown of drooping fronds.
        taper(ctx, 30, 86, 22, 30, 3.6, 2.4, PALETTE.wood);
        taper(ctx, 29, 86, 21.4, 30, 1.5, 1, shade(PALETTE.wood, 0.16));
        ctx.strokeStyle = PALETTE.woodDeep;
        ctx.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          const k = i / 9;
          const x = 30 - k * 8;
          const y = 86 - k * 56;
          ctx.beginPath();
          ctx.moveTo(x - 3, y);
          ctx.lineTo(x + 3, y - 1);
          ctx.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * 0.9 + (i / 7) * Math.PI * 1.2;
          leaf(ctx, 22, 29, a, 27, 9, i % 2 ? PALETTE.jungleMid : PALETTE.jungleLight);
        }
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * 1.04 + (i / 4) * Math.PI * 0.92;
          leaf(ctx, 22, 28, a, 18, 6, PALETTE.jungleHighlight);
        }
        ellipse(ctx, 19, 33, 2.6, 2.6, PALETTE.woodDeep);
        ellipse(ctx, 25, 34, 2.4, 2.4, PALETTE.woodDeep);
      },
      { rx: 7, ry: 4 },
      seed + 1,
    ),

    tree: makeProp(
      56,
      72,
      (ctx, rng) => {
        taper(ctx, 28, 70, 28, 36, 4.6, 3.4, PALETTE.woodDeep);
        taper(ctx, 26.5, 70, 26.5, 38, 1.6, 1.2, shade(PALETTE.woodDeep, 0.18));
        // Buttress roots widen the base so the tree sits on the ground.
        taper(ctx, 28, 68, 21, 70, 2.4, 1.2, PALETTE.woodDeep);
        taper(ctx, 28, 68, 35, 70, 2.4, 1.2, PALETTE.woodDeep);

        for (const [x, y, r] of [
          [28, 24, 18],
          [15, 33, 12],
          [41, 33, 12],
        ] as const) {
          ellipse(ctx, x, y, r, r * 0.85, PALETTE.jungleDeep);
        }
        for (const [x, y, r] of [
          [24, 20, 13],
          [37, 29, 9],
          [17, 29, 8],
        ] as const) {
          ellipse(ctx, x, y, r, r * 0.86, PALETTE.jungleMid);
        }
        ellipse(ctx, 21, 15, 8, 6.5, PALETTE.jungleLight);
        ellipse(ctx, 18, 12, 4, 3.2, PALETTE.jungleHighlight, false);
        ctx.fillStyle = PALETTE.leafGold;
        for (let i = 0; i < 7; i++) {
          ctx.fillRect(rng.range(12, 44), rng.range(12, 40), 1.6, 1.6);
        }
      },
      { rx: 7, ry: 4 },
      seed + 2,
    ),

    bush: makeProp(
      30,
      24,
      (ctx) => {
        ellipse(ctx, 15, 16, 12, 8, PALETTE.jungleDeep);
        ellipse(ctx, 10, 12, 7, 6, PALETTE.jungleMid);
        ellipse(ctx, 19, 13, 6, 5, PALETTE.jungleLight);
        ellipse(ctx, 13, 9, 4, 3.4, PALETTE.jungleHighlight, false);
      },
      { rx: 9, ry: 4.5 },
      seed + 3,
    ),

    rock: makeProp(
      28,
      22,
      (ctx) => {
        poly(
          ctx,
          [
            [4, 20],
            [7, 8],
            [15, 3],
            [23, 9],
            [25, 20],
          ],
          PALETTE.stone,
        );
        poly(
          ctx,
          [
            [7, 8],
            [15, 3],
            [17, 11],
            [9, 14],
          ],
          PALETTE.stonePale,
        );
        poly(
          ctx,
          [
            [17, 11],
            [23, 9],
            [25, 20],
            [16, 20],
          ],
          shade(PALETTE.stone, -0.2),
        );
      },
      { rx: 9, ry: 4.5 },
      seed + 4,
    ),

    log: makeProp(
      38,
      18,
      (ctx) => {
        limb(ctx, 3, 6, 32, 10, PALETTE.wood, 5);
        ellipse(ctx, 5, 11, 3, 5, PALETTE.woodDeep);
        ellipse(ctx, 5, 11, 1.4, 2.4, shade(PALETTE.wood, 0.2), false);
        ctx.strokeStyle = shade(PALETTE.wood, -0.18);
        ctx.lineWidth = 1;
        for (const x of [14, 21, 28]) {
          ctx.beginPath();
          ctx.moveTo(x, 7);
          ctx.lineTo(x - 1, 15);
          ctx.stroke();
        }
      },
      { rx: 15, ry: 4 },
      seed + 5,
    ),

    flower: makeProp(
      14,
      16,
      (ctx) => {
        taper(ctx, 7, 15, 7, 8, 0.8, 0.6, PALETTE.jungleMid);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ellipse(ctx, 7 + Math.cos(a) * 2.6, 7 + Math.sin(a) * 2.6, 2, 2, PALETTE.clay, false);
        }
        ellipse(ctx, 7, 7, 1.8, 1.8, PALETTE.gold, false);
      },
      null,
      seed + 6,
    ),

    hut: makeProp(
      64,
      60,
      (ctx) => {
        // Bohio-inspired round house: cane walls under a conical thatch roof.
        limb(ctx, 14, 32, 36, 24, PALETTE.wood, 3);
        ctx.fillStyle = PALETTE.woodDeep;
        for (let x = 16; x < 50; x += 5) ctx.fillRect(x, 33, 1.4, 22);
        thatchCone(ctx, 32, 34, 30, 30);
        // Doorway.
        limb(ctx, 26, 40, 12, 16, PALETTE.outlineSoft, 2);
        ctx.fillStyle = PALETTE.clay;
        ctx.fillRect(24, 37, 16, 1.6);
      },
      { rx: 19, ry: 8 },
      seed + 7,
    ),

    caney: makeProp(
      88,
      66,
      (ctx) => {
        // The larger communal house: rectangular plan, gabled thatch.
        limb(ctx, 12, 36, 64, 26, PALETTE.wood, 3);
        ctx.fillStyle = PALETTE.woodDeep;
        for (let x = 15; x < 76; x += 6) ctx.fillRect(x, 37, 1.6, 24);
        poly(
          ctx,
          [
            [44, 6],
            [82, 38],
            [6, 38],
          ],
          PALETTE.thatch,
        );
        poly(
          ctx,
          [
            [44, 6],
            [82, 38],
            [44, 38],
          ],
          PALETTE.thatchDeep,
        );
        ctx.strokeStyle = shade(PALETTE.thatchDeep, -0.14);
        ctx.lineWidth = 1;
        for (let i = 1; i <= 3; i++) {
          const y = 6 + (32 * i) / 4;
          const half = ((y - 6) / 32) * 38;
          ctx.beginPath();
          ctx.moveTo(44 - half, y);
          ctx.lineTo(44 + half, y);
          ctx.stroke();
        }
        limb(ctx, 37, 44, 14, 18, PALETTE.outlineSoft, 2);
        ctx.fillStyle = PALETTE.ochre;
        ctx.fillRect(34, 41, 20, 1.8);
      },
      { rx: 30, ry: 9 },
      seed + 8,
    ),

    firePit: makeProp(
      34,
      34,
      (ctx) => {
        ellipse(ctx, 17, 27, 13, 6, PALETTE.dirtDeep);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          ellipse(ctx, 17 + Math.cos(a) * 11, 27 + Math.sin(a) * 5, 2.8, 2.4, PALETTE.stoneLight);
        }
        taper(ctx, 11, 26, 23, 19, 1.7, 1.3, PALETTE.woodDeep);
        taper(ctx, 23, 26, 11, 19, 1.7, 1.3, PALETTE.wood);
        // A tall three-tone flame: the village's brightest landmark.
        poly(
          ctx,
          [
            [17, 3],
            [24, 16],
            [17, 24],
            [10, 16],
          ],
          PALETTE.ochre,
        );
        poly(
          ctx,
          [
            [17, 8],
            [21.5, 17],
            [17, 23],
            [12.5, 17],
          ],
          PALETTE.clay,
        );
        poly(
          ctx,
          [
            [17, 13],
            [19.5, 18],
            [17, 22],
            [14.5, 18],
          ],
          PALETTE.gold,
        );
      },
      { rx: 11, ry: 5 },
      seed + 9,
    ),

    canoe: makeProp(
      62,
      24,
      (ctx) => {
        poly(
          ctx,
          [
            [2, 14],
            [12, 6],
            [50, 6],
            [60, 14],
            [50, 20],
            [12, 20],
          ],
          PALETTE.wood,
        );
        poly(
          ctx,
          [
            [8, 12],
            [15, 9],
            [47, 9],
            [54, 12],
            [47, 15],
            [15, 15],
          ],
          PALETTE.woodDeep,
        );
        ctx.fillStyle = PALETTE.clay;
        ctx.fillRect(18, 6.5, 26, 1.6);
      },
      { rx: 28, ry: 5 },
      seed + 10,
    ),

    rack: makeProp(
      38,
      34,
      (ctx) => {
        taper(ctx, 6, 32, 6, 10, 1.5, 1.2, PALETTE.wood);
        taper(ctx, 32, 32, 32, 10, 1.5, 1.2, PALETTE.wood);
        limb(ctx, 4, 9, 30, 2.6, PALETTE.woodDeep, 1);
        for (const x of [11, 19, 27]) {
          ellipse(ctx, x, 18, 3, 6, PALETTE.steelMid);
          ellipse(ctx, x, 15, 1.4, 2, PALETTE.foam, false);
        }
      },
      { rx: 15, ry: 4 },
      seed + 11,
    ),

    pot: makeProp(
      20,
      22,
      (ctx) => {
        ellipse(ctx, 10, 13, 8, 8, PALETTE.clay);
        limb(ctx, 6, 3, 8, 5, PALETTE.clayDeep, 2);
        ctx.fillStyle = PALETTE.cotton;
        ctx.fillRect(3, 12, 14, 1.6);
        ctx.fillStyle = PALETTE.outline;
        for (let x = 4; x < 16; x += 3) ctx.fillRect(x, 15, 1.4, 1.4);
      },
      { rx: 7, ry: 3.5 },
      seed + 12,
    ),

    petroglyph: makeProp(
      30,
      38,
      (ctx) => {
        poly(
          ctx,
          [
            [6, 36],
            [4, 12],
            [15, 3],
            [26, 12],
            [24, 36],
          ],
          PALETTE.stone,
        );
        poly(
          ctx,
          [
            [4, 12],
            [15, 3],
            [17, 14],
            [7, 20],
          ],
          PALETTE.stonePale,
        );
        // Carved spiral motif, kept abstract rather than copying any real petroglyph.
        ctx.strokeStyle = PALETTE.spiritDeep;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 34; i++) {
          const a = i * 0.42;
          const rad = 1 + i * 0.2;
          const x = 15 + Math.cos(a) * rad;
          const y = 20 + Math.sin(a) * rad * 0.9;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      },
      { rx: 10, ry: 5 },
      seed + 13,
    ),

    crate: makeProp(
      24,
      22,
      (ctx) => {
        limb(ctx, 2, 3, 20, 18, PALETTE.steelDeep, 2);
        ctx.fillStyle = shade(PALETTE.steelDeep, 0.18);
        ctx.fillRect(2, 10, 20, 2);
        ctx.fillRect(11, 3, 2, 18);
      },
      { rx: 10, ry: 5 },
      seed + 14,
    ),

    barrel: makeProp(
      22,
      26,
      (ctx) => {
        limb(ctx, 3, 4, 16, 21, PALETTE.invaderCloth, 4);
        ctx.fillStyle = PALETTE.steelMid;
        ctx.fillRect(2, 9, 18, 2);
        ctx.fillRect(2, 17, 18, 2);
        ellipse(ctx, 11, 5, 8, 2.6, PALETTE.steelDeep, false);
      },
      { rx: 8, ry: 4 },
      seed + 15,
    ),

    tent: makeProp(
      58,
      46,
      (ctx) => {
        poly(
          ctx,
          [
            [29, 4],
            [55, 42],
            [3, 42],
          ],
          PALETTE.cottonDeep,
        );
        poly(
          ctx,
          [
            [29, 4],
            [55, 42],
            [29, 42],
          ],
          shade(PALETTE.cottonDeep, -0.18),
        );
        poly(
          ctx,
          [
            [29, 14],
            [37, 42],
            [21, 42],
          ],
          PALETTE.invaderClothDeep,
        );
        ctx.fillStyle = PALETTE.invaderTrim;
        ctx.fillRect(26, 4, 6, 8);
      },
      { rx: 24, ry: 7 },
      seed + 16,
    ),

    crystal: makeProp(
      28,
      34,
      (ctx) => {
        // Spirit crystal cluster: the cave's only warm light source.
        ellipse(ctx, 14, 30, 10, 4, shade(PALETTE.stone, -0.15));
        for (const [x, top, w] of [
          [9, 14, 3.4],
          [19, 11, 3.8],
          [14, 4, 4.6],
        ] as const) {
          poly(
            ctx,
            [
              [x, top],
              [x + w, top + 7],
              [x + w * 0.6, 30],
              [x - w * 0.6, 30],
              [x - w, top + 7],
            ],
            PALETTE.spirit,
          );
          poly(
            ctx,
            [
              [x, top],
              [x + w, top + 7],
              [x + w * 0.6, 30],
              [x, 30],
            ],
            PALETTE.spiritDeep,
          );
          poly(
            ctx,
            [
              [x, top],
              [x - w, top + 7],
              [x - w * 0.35, 30],
              [x, 30],
            ],
            shade(PALETTE.spirit, 0.28),
          );
        }
      },
      { rx: 9, ry: 4 },
      seed + 18,
    ),

    brazier: makeProp(
      26,
      42,
      (ctx) => {
        // Expedition iron brazier - the cold counterpart to the village fire.
        taper(ctx, 13, 40, 13, 24, 2.6, 2, PALETTE.steelDeep);
        ellipse(ctx, 13, 39, 8, 3, PALETTE.steelDeep);
        poly(
          ctx,
          [
            [4, 22],
            [22, 22],
            [19, 30],
            [7, 30],
          ],
          PALETTE.steelMid,
        );
        ctx.fillStyle = PALETTE.steel;
        ctx.fillRect(4, 21, 18, 2);
        poly(
          ctx,
          [
            [13, 6],
            [19, 17],
            [13, 22],
            [7, 17],
          ],
          PALETTE.ochre,
        );
        poly(
          ctx,
          [
            [13, 11],
            [16.5, 18],
            [13, 21],
            [9.5, 18],
          ],
          PALETTE.gold,
        );
      },
      { rx: 7, ry: 4 },
      seed + 19,
    ),

    banner: makeProp(
      20,
      50,
      (ctx) => {
        taper(ctx, 5, 48, 5, 4, 1.4, 1.2, PALETTE.woodDeep);
        poly(
          ctx,
          [
            [6, 6],
            [18, 8],
            [18, 26],
            [6, 24],
          ],
          PALETTE.invaderTrim,
        );
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(10, 12, 5, 1.8);
        ctx.fillRect(11.6, 9, 1.8, 8);
      },
      { rx: 4, ry: 3 },
      seed + 17,
    ),
  };
}
