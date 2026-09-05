/**
 * Shared UI primitives.
 *
 * Everything here draws in screen space and takes a `scale` so the same code
 * produces a comfortable layout on a small phone and a large tablet. Touch
 * targets are sized from Apple's and Google's ~44pt minimum and grow from there.
 */

import { PALETTE } from '../art/palette';
import { alpha, roundRectPath } from '../art/draw';

export type Ctx = CanvasRenderingContext2D;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const font = (size: number, weight = 600): string =>
  `${weight} ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

/** Largest font size at or below `preferred` that fits `value` into `maxWidth`. */
export function fitText(ctx: Ctx, value: string, maxWidth: number, preferred: number, weight = 600): number {
  ctx.save();
  ctx.font = font(preferred, weight);
  const width = ctx.measureText(value).width;
  ctx.restore();
  return width <= maxWidth ? preferred : Math.max(8, preferred * (maxWidth / width));
}

export function panel(ctx: Ctx, rect: Rect, scale: number, opacity = 0.92): void {
  ctx.save();
  ctx.globalAlpha = opacity;
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10 * scale);
  ctx.fillStyle = PALETTE.uiPanel;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 2 * scale);
  ctx.strokeStyle = alpha(PALETTE.uiEdge, 0.45);
  ctx.stroke();
  ctx.restore();
}

export interface TextOptions {
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  color?: string;
  weight?: number;
  /** Dark halo so text stays readable over bright jungle. */
  outline?: boolean;
  maxWidth?: number;
}

export function text(ctx: Ctx, value: string, x: number, y: number, size: number, options: TextOptions = {}): void {
  ctx.save();
  ctx.font = font(size, options.weight ?? 600);
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = options.baseline ?? 'top';
  if (options.outline !== false) {
    ctx.lineWidth = Math.max(2, size * 0.28);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = alpha(PALETTE.outline, 0.85);
    ctx.strokeText(value, x, y, options.maxWidth);
  }
  ctx.fillStyle = options.color ?? PALETTE.uiText;
  ctx.fillText(value, x, y, options.maxWidth);
  ctx.restore();
}

/** Greedy word wrap. Returns the lines that were drawn. */
export function wrapText(ctx: Ctx, value: string, maxWidth: number, size: number): string[] {
  ctx.save();
  ctx.font = font(size, 500);
  const lines: string[] = [];
  let line = '';
  for (const word of value.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

export function bar(
  ctx: Ctx,
  rect: Rect,
  fraction: number,
  fill: string,
  back: string,
  label?: string,
): void {
  const radius = rect.h / 2;
  ctx.save();
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fillStyle = alpha(PALETTE.outline, 0.75);
  ctx.fill();

  roundRectPath(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, radius);
  ctx.fillStyle = back;
  ctx.fill();

  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped > 0) {
    ctx.save();
    roundRectPath(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, radius);
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(rect.x + 1, rect.y + 1, (rect.w - 2) * clamped, rect.h - 2);
    // A lit top edge gives the bar some depth without another asset.
    ctx.fillStyle = alpha('#ffffff', 0.22);
    ctx.fillRect(rect.x + 1, rect.y + 1, (rect.w - 2) * clamped, (rect.h - 2) * 0.4);
    ctx.restore();
  }
  ctx.restore();

  if (label) {
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, rect.h * 0.68, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiText,
      weight: 700,
    });
  }
}

export interface MenuButton extends Rect {
  id: string;
  label: string;
  primary?: boolean;
  disabled?: boolean;
}

export function drawMenuButton(ctx: Ctx, button: MenuButton, scale: number, pressed = false): void {
  ctx.save();
  ctx.globalAlpha = button.disabled ? 0.4 : 1;
  const inset = pressed ? 1.5 * scale : 0;
  roundRectPath(ctx, button.x + inset, button.y + inset, button.w, button.h - inset, 12 * scale);
  ctx.fillStyle = button.primary ? PALETTE.clay : PALETTE.uiPanelLight;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2.4 * scale);
  ctx.strokeStyle = button.primary ? PALETTE.gold : alpha(PALETTE.uiEdge, 0.55);
  ctx.stroke();
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + inset, 16 * scale, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.uiText,
    weight: 700,
  });
  ctx.restore();
}

export function hitTest(buttons: readonly MenuButton[], point: { x: number; y: number }): string | null {
  for (const button of buttons) {
    if (button.disabled) continue;
    if (point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h) {
      return button.id;
    }
  }
  return null;
}

/** A vertical stack of equally sized buttons, centred horizontally. */
export function stackButtons(
  items: ReadonlyArray<{ id: string; label: string; primary?: boolean; disabled?: boolean }>,
  centerX: number,
  startY: number,
  scale: number,
): MenuButton[] {
  const w = Math.min(280 * scale, centerX * 1.6);
  const h = 52 * scale;
  const gap = 14 * scale;
  return items.map((item, i) => ({
    ...item,
    x: centerX - w / 2,
    y: startY + i * (h + gap),
    w,
    h,
  }));
}
