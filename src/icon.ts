/**
 * App icon, drawn with the game's own palette and drawing primitives.
 *
 * Generating it here rather than hand-exporting a PNG means the icon can never
 * drift from the game's colours, and every Android density is produced from one
 * source by `npm run android:icons`.
 *
 * The mark is a gold feather crossed over a pale macana: two shapes, high
 * contrast, and still readable at 48px.
 */

import { PALETTE } from './art/palette';
import { ctx2d, makeCanvas, poly, shade, taper, withOutline, type Ctx } from './art/draw';

/** Draws the icon background. Kept separate for Android's adaptive icons. */
export function drawIconBackground(ctx: Ctx, size: number): void {
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, PALETTE.jungleMid);
  gradient.addColorStop(0.55, PALETTE.jungleDeep);
  gradient.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // A low sun over water, echoing the title screen.
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(size * 0.74, size * 0.28, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the foreground mark into the given context.
 *
 * Android's adaptive icon crops aggressively, so everything stays inside the
 * middle ~60% of the canvas. Two shapes only, at opposing angles: a gold
 * feather in front, a pale war club behind. Detail is deliberately sparse —
 * anything finer turns to mush at 48px.
 */
function paintMark(ctx: Ctx, size: number): void {
  const unit = size / 100;
  ctx.save();
  ctx.translate(size / 2, size / 2);

  // --- war club, laid back to the left ---
  ctx.save();
  ctx.rotate(-0.66);
  const pale = '#e6c495';
  taper(ctx, 0, 27 * unit, 0, -4 * unit, 3.6 * unit, 4 * unit, PALETTE.woodDeep);
  poly(
    ctx,
    [
      [-9 * unit, -3 * unit],
      [9 * unit, -3 * unit],
      [7 * unit, -30 * unit],
      [-7 * unit, -30 * unit],
    ],
    pale,
  );
  poly(
    ctx,
    [
      [0, -3 * unit],
      [9 * unit, -3 * unit],
      [7 * unit, -30 * unit],
      [0, -30 * unit],
    ],
    shade(pale, -0.26),
  );
  ctx.fillStyle = PALETTE.clay;
  ctx.fillRect(-8 * unit, -22 * unit, 16 * unit, 3.6 * unit);
  ctx.fillRect(-7.4 * unit, -13 * unit, 14.8 * unit, 3.2 * unit);
  ctx.restore();

  // --- feather, forward and to the right ---
  ctx.save();
  ctx.rotate(0.34);
  const tipY = -36 * unit;
  const baseY = 24 * unit;
  const halfWidth = 9.5 * unit;

  // Two halves rather than barb lines: barbs at this scale read as rungs.
  const blade = (sign: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.quadraticCurveTo(sign * halfWidth, tipY + (baseY - tipY) * 0.42, sign * halfWidth * 0.5, baseY - 6 * unit);
    ctx.quadraticCurveTo(sign * halfWidth * 0.2, baseY, 0, baseY);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  blade(-1, PALETTE.gold);
  blade(1, PALETTE.ochre);

  // Shaft, and two splits near the tip to suggest a feather rather than a leaf.
  taper(ctx, 0, baseY + 3 * unit, 0, tipY, 1.5 * unit, 0.5 * unit, shade(PALETTE.ochre, -0.4));
  ctx.strokeStyle = shade(PALETTE.ochre, -0.35);
  ctx.lineWidth = 1.4 * unit;
  ctx.lineCap = 'round';
  for (const [t, len] of [
    [0.24, 5],
    [0.42, 6.5],
  ] as const) {
    const y = tipY + (baseY - tipY) * t;
    ctx.beginPath();
    ctx.moveTo(-0.5 * unit, y);
    ctx.lineTo(-len * unit, y + 3 * unit);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Paints the mark with a uniform dark contour, so it survives being dropped on
 * any launcher wallpaper or on the shop's own background.
 */
export function drawIconForeground(ctx: Ctx, size: number): void {
  const scratch = makeCanvas(size, size);
  paintMark(ctx2d(scratch), size);
  ctx.drawImage(withOutline(scratch, PALETTE.outline, Math.max(1, Math.round(size / 64))), 0, 0);
}

export function renderIcon(size: number, layer: 'full' | 'background' | 'foreground'): string {
  const canvas = makeCanvas(size, size);
  const ctx = ctx2d(canvas);
  ctx.imageSmoothingEnabled = true;
  if (layer !== 'foreground') drawIconBackground(ctx, size);
  if (layer !== 'background') drawIconForeground(ctx, size);
  return canvas.toDataURL('image/png');
}

declare global {
  interface Window {
    renderIcon?: (size: number, layer: 'full' | 'background' | 'foreground') => string;
  }
}

window.renderIcon = renderIcon;
