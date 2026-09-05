/**
 * Item and resource icons.
 *
 * Each icon is built inside a 24x24 box with a distinct silhouette, so that the
 * inventory stays readable when the HUD scales them down on a small phone.
 */

import { PALETTE } from '../palette';
import { ctx2d, ellipse, limb, makeCanvas, poly, shade, taper, withOutline, type Ctx } from '../draw';

export type ItemKind = 'fruit' | 'herb' | 'shell' | 'wood' | 'stone' | 'fiber' | 'fish' | 'crystal';

const S = 24;

const PAINTERS: Record<ItemKind, (ctx: Ctx) => void> = {
  fruit: (ctx) => {
    ellipse(ctx, 12, 14, 8, 8, PALETTE.clay);
    ellipse(ctx, 9, 11, 3.4, 3, shade(PALETTE.clay, 0.28), false);
    taper(ctx, 12, 7, 13, 2, 1.1, 0.8, PALETTE.woodDeep);
    leafBlade(ctx, 13, 4, 20, 7, PALETTE.jungleMid);
  },
  herb: (ctx) => {
    taper(ctx, 12, 22, 12, 9, 1.2, 0.9, PALETTE.jungleDeep);
    leafBlade(ctx, 12, 12, 6, 8, PALETTE.jungleMid);
    leafBlade(ctx, 12, 12, 18, 8, PALETTE.jungleLight);
    leafBlade(ctx, 12, 8, 12, 7, PALETTE.jungleHighlight);
  },
  shell: (ctx) => {
    // The island's currency: a trade shell.
    poly(
      ctx,
      [
        [12, 3],
        [21, 19],
        [3, 19],
      ],
      PALETTE.cotton,
    );
    ctx.strokeStyle = PALETTE.clay;
    ctx.lineWidth = 1.2;
    for (const dx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(12, 4);
      ctx.lineTo(12 + dx, 18.5);
      ctx.stroke();
    }
    ellipse(ctx, 12, 19, 9, 2.2, PALETTE.cottonDeep, false);
  },
  wood: (ctx) => {
    limb(ctx, 2, 8, 20, 8, PALETTE.wood, 4);
    ellipse(ctx, 4, 12, 2.4, 4, PALETTE.woodDeep);
    ellipse(ctx, 4, 12, 1.1, 1.9, shade(PALETTE.wood, 0.24), false);
    limb(ctx, 6, 4, 14, 6, shade(PALETTE.wood, -0.1), 3);
  },
  stone: (ctx) => {
    poly(
      ctx,
      [
        [3, 19],
        [5, 8],
        [13, 3],
        [21, 10],
        [19, 19],
      ],
      PALETTE.stone,
    );
    poly(
      ctx,
      [
        [5, 8],
        [13, 3],
        [15, 11],
        [7, 14],
      ],
      PALETTE.stonePale,
    );
  },
  fiber: (ctx) => {
    for (const [x, bend] of [
      [7, -3],
      [12, 2],
      [17, -1],
    ] as const) {
      taper(ctx, x, 21, x + bend, 3, 1.6, 0.7, PALETTE.leafGold);
    }
    ctx.fillStyle = PALETTE.clay;
    ctx.fillRect(5, 13, 14, 2.4);
  },
  fish: (ctx) => {
    ellipse(ctx, 11, 12, 8, 5, PALETTE.steelMid);
    poly(
      ctx,
      [
        [19, 12],
        [23, 7],
        [23, 17],
      ],
      PALETTE.waterLight,
    );
    ellipse(ctx, 7, 10.5, 1.3, 1.3, PALETTE.outline, false);
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.fillRect(9, 8, 7, 1.4);
  },
  crystal: (ctx) => {
    poly(
      ctx,
      [
        [12, 2],
        [19, 11],
        [15, 21],
        [9, 21],
        [5, 11],
      ],
      PALETTE.spirit,
    );
    poly(
      ctx,
      [
        [12, 2],
        [19, 11],
        [15, 21],
        [12, 21],
      ],
      PALETTE.spiritDeep,
    );
    poly(
      ctx,
      [
        [12, 2],
        [12, 21],
        [9, 21],
        [5, 11],
      ],
      shade(PALETTE.spirit, 0.25),
    );
  },
};

/** A simple pointed leaf, used by several icons. */
function leafBlade(ctx: Ctx, x: number, y: number, tx: number, ty: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo((x + tx) / 2 + 3, (y + ty) / 2 - 3, tx, ty);
  ctx.quadraticCurveTo((x + tx) / 2 - 3, (y + ty) / 2 + 3, x, y);
  ctx.fillStyle = color;
  ctx.fill();
}

export type ItemIcons = Record<ItemKind, HTMLCanvasElement>;

export function buildItemIcons(): ItemIcons {
  const out = {} as ItemIcons;
  for (const kind of Object.keys(PAINTERS) as ItemKind[]) {
    const scratch = makeCanvas(S, S);
    PAINTERS[kind](ctx2d(scratch));
    out[kind] = withOutline(scratch);
  }
  return out;
}
