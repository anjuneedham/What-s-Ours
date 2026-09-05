/**
 * Visual effects.
 *
 * Effects are the one asset family drawn without the outline treatment: a
 * contour makes light and energy read as solid objects. They compensate with
 * high value contrast so they stay legible over any ground tile.
 */

import { PALETTE, TILE } from '../palette';
import { alpha, buildFrames, ellipse, poly, taper, type Frames } from '../draw';

export type VfxKind = 'hit' | 'dust' | 'wind' | 'levelUp' | 'sparkle' | 'slash' | 'bolt' | 'heal';

export type VfxSet = Record<VfxKind, Frames>;

export function buildVfx(): VfxSet {
  return {
    /** Impact starburst on a landed hit. */
    hit: buildFrames(
      5,
      TILE,
      TILE,
      (ctx, i) => {
        const k = i / 4;
        const r = 4 + k * 11;
        ctx.globalAlpha = 1 - k * 0.85;
        for (let s = 0; s < 8; s++) {
          const a = (s / 8) * Math.PI * 2 + k * 0.4;
          taper(
            ctx,
            16 + Math.cos(a) * r * 0.35,
            16 + Math.sin(a) * r * 0.35,
            16 + Math.cos(a) * r,
            16 + Math.sin(a) * r,
            2.4 - k * 1.6,
            0.3,
            s % 2 ? PALETTE.gold : PALETTE.cotton,
          );
        }
        ellipse(ctx, 16, 16, 5 - k * 4, 5 - k * 4, PALETTE.cotton, false);
      },
      null,
    ),

    /** Kicked-up dust for dodges and landings. */
    dust: buildFrames(
      5,
      TILE,
      TILE,
      (ctx, i) => {
        const k = i / 4;
        ctx.globalAlpha = 0.6 * (1 - k);
        for (let s = 0; s < 5; s++) {
          const a = Math.PI + (s / 4) * Math.PI;
          const d = 3 + k * 11;
          ellipse(
            ctx,
            16 + Math.cos(a) * d,
            22 + Math.sin(a) * d * 0.4,
            4 - k * 1.5,
            3 - k * 1.2,
            PALETTE.sandDeep,
            false,
          );
        }
      },
      null,
    ),

    /** The wind ability: an expanding ring of spirit-coloured air. */
    wind: buildFrames(
      6,
      TILE * 4,
      TILE * 4,
      (ctx, i) => {
        const c = TILE * 2;
        const k = i / 5;
        const r = 10 + k * 52;
        ctx.globalAlpha = 0.9 * (1 - k * 0.8);
        ctx.strokeStyle = PALETTE.spirit;
        ctx.lineWidth = 6 - k * 4;
        ctx.beginPath();
        ctx.ellipse(c, c, r, r * 0.82, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = alpha(PALETTE.foam, 0.75);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c, c, r * 0.78, r * 0.64, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Curling gusts trailing the ring.
        ctx.globalAlpha = 0.7 * (1 - k);
        for (let s = 0; s < 7; s++) {
          const a = (s / 7) * Math.PI * 2 + k * 1.6;
          taper(
            ctx,
            c + Math.cos(a) * r * 0.72,
            c + Math.sin(a) * r * 0.6,
            c + Math.cos(a + 0.5) * r * 1.02,
            c + Math.sin(a + 0.5) * r * 0.85,
            2.6,
            0.4,
            PALETTE.spiritPale,
          );
        }
      },
      null,
    ),

    /** Level-up column of ancestral light. */
    levelUp: buildFrames(
      7,
      TILE * 2,
      TILE * 3,
      (ctx, i) => {
        const k = i / 6;
        const cx = TILE;
        ctx.globalAlpha = 1 - k * 0.75;
        for (let s = 0; s < 9; s++) {
          const a = (s / 9) * Math.PI * 2;
          const rad = 16 * (1 - k) + 4;
          const y = TILE * 2.6 - k * 66 - s * 1.5;
          ellipse(ctx, cx + Math.cos(a + k * 3) * rad, y, 2.6 - k, 2.6 - k, PALETTE.gold, false);
        }
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(cx - 6 + k * 4, TILE * 2.6 - k * 70, 12 - k * 8, k * 70);
      },
      null,
    ),

    /** Pickup twinkle. */
    sparkle: buildFrames(
      4,
      16,
      16,
      (ctx, i) => {
        const k = i / 3;
        const r = 2 + Math.sin(k * Math.PI) * 5;
        ctx.globalAlpha = 1 - k * 0.5;
        taper(ctx, 8, 8 - r, 8, 8 + r, 1.6, 1.6, PALETTE.gold);
        taper(ctx, 8 - r, 8, 8 + r, 8, 1.6, 1.6, PALETTE.gold);
        ellipse(ctx, 8, 8, 2, 2, PALETTE.cotton, false);
      },
      null,
    ),

    /** Weapon arc that sells the swing. */
    slash: buildFrames(
      4,
      TILE * 2,
      TILE * 2,
      (ctx, i) => {
        const k = i / 3;
        const c = TILE;
        ctx.globalAlpha = 0.9 * (1 - k * 0.7);
        ctx.strokeStyle = PALETTE.cotton;
        ctx.lineWidth = 5 - k * 3;
        ctx.beginPath();
        ctx.arc(c - 8, c, 22 + k * 5, -0.85 + k * 0.5, 0.85 + k * 0.5);
        ctx.stroke();
      },
      null,
    ),

    /** Crossbow bolt in flight. Drawn pointing right; rotated by the renderer. */
    bolt: buildFrames(
      1,
      16,
      8,
      (ctx) => {
        taper(ctx, 1, 4, 12, 4, 1.1, 1.1, PALETTE.woodDeep);
        poly(
          ctx,
          [
            [15, 4],
            [10, 1.6],
            [10, 6.4],
          ],
          PALETTE.steel,
        );
        poly(
          ctx,
          [
            [1, 4],
            [4, 1.4],
            [4, 6.6],
          ],
          PALETTE.cottonDeep,
        );
      },
      PALETTE.outline,
    ),

    /** Healing bloom when the player eats. */
    heal: buildFrames(
      5,
      TILE * 2,
      TILE * 2,
      (ctx, i) => {
        const k = i / 4;
        const c = TILE;
        ctx.globalAlpha = 1 - k * 0.8;
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2;
          const d = 6 + k * 16;
          const y = c + Math.sin(a) * d * 0.6 - k * 12;
          ellipse(ctx, c + Math.cos(a) * d, y, 3.5 - k * 1.6, 3.5 - k * 1.6, PALETTE.stamina, false);
        }
        ellipse(ctx, c, c - k * 10, 5 - k * 3, 5 - k * 3, PALETTE.foam, false);
      },
      null,
    ),
  };
}
