/**
 * Low-level drawing helpers shared by every asset generator.
 *
 * The single most important rule in the style guide is that all art shares one
 * outline treatment and one light direction. Rather than trusting each
 * generator to remember that, the shared silhouette outliner and the lit-shape
 * primitives below enforce it.
 */

import { LIGHT, PALETTE } from './palette';

export type Ctx = CanvasRenderingContext2D;

/** A horizontal strip of equally sized animation frames. */
export interface Frames {
  readonly canvas: HTMLCanvasElement;
  readonly frameW: number;
  readonly frameH: number;
  readonly count: number;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx2d(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// --- colour ---------------------------------------------------------------

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.replace(/./g, (ch) => ch + ch) : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[r, g, b].map((n) => clamp(n).toString(16).padStart(2, '0')).join('')}`;
}

/** Lighten (amount > 0) or darken (amount < 0) a hex colour. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  return toHex(r + (target - r) * t, g + (target - g) * t, b + (target - b) * t);
}

/** Blend two hex colours. */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** `rgba()` string from a hex colour and an alpha. */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// --- silhouette outlining --------------------------------------------------

const OUTLINE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/**
 * Returns a copy of `src` wrapped in a solid outline.
 *
 * Stroking each shape individually would draw lines *inside* the character
 * wherever parts overlap. Instead we take the finished silhouette and stamp it
 * in the outline colour at eight offsets, then draw the artwork back on top —
 * which yields one clean contour around the whole asset, every time.
 */
export function withOutline(
  src: HTMLCanvasElement,
  color: string = PALETTE.outline,
  thickness = 1,
): HTMLCanvasElement {
  const silhouette = makeCanvas(src.width, src.height);
  const sc = ctx2d(silhouette);
  sc.drawImage(src, 0, 0);
  sc.globalCompositeOperation = 'source-in';
  sc.fillStyle = color;
  sc.fillRect(0, 0, src.width, src.height);

  const out = makeCanvas(src.width, src.height);
  const oc = ctx2d(out);
  for (const [dx, dy] of OUTLINE_OFFSETS) {
    oc.drawImage(silhouette, dx * thickness, dy * thickness);
  }
  oc.drawImage(src, 0, 0);
  return out;
}

/** Flattens a canvas to a single colour, preserving alpha (used for hit flashes). */
export function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const out = makeCanvas(src.width, src.height);
  const c = ctx2d(out);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, out.width, out.height);
  return out;
}

// --- lit shape primitives --------------------------------------------------

export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * A rounded rectangle with the standard top-left highlight and bottom-right
 * shadow. This is the workhorse for limbs, torsos, crates, planks and props.
 */
export function limb(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  radius = Math.min(w, h) * 0.42,
  contrast = 1,
): void {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();

  // LIGHT points up-and-left, so the lit edge is the top-left and the shaded
  // edge is the bottom-right. Both are expressed as fractions of the shape so
  // that a 4px arm and a 40px crate read as lit from the same source.
  const litW = Math.max(1, w * 0.42);
  const litH = Math.max(1, h * 0.34);
  const shadeW = Math.max(1, w * 0.3);
  const shadeH = Math.max(1, h * 0.28);

  ctx.fillStyle = shade(color, 0.2 * contrast);
  ctx.fillRect(x + (LIGHT.x < 0 ? 0 : w - litW), y + (LIGHT.y < 0 ? 0 : h - litH), litW, litH);
  ctx.fillStyle = shade(color, -0.22 * contrast);
  ctx.fillRect(x + (LIGHT.x < 0 ? w - shadeW : 0), y, shadeW, h);
  ctx.fillRect(x, y + (LIGHT.y < 0 ? h - shadeH : 0), w, shadeH);
  ctx.restore();
}

export function ellipse(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  lit = true,
  contrast = 1,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (lit) {
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(cx - rx * LIGHT.x * -0.42, cy - ry * 0.5, rx * 0.95, ry * 0.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, 0.18 * contrast);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.3, cy + ry * 0.62, rx * 0.85, ry * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -0.2 * contrast);
    ctx.fill();
  }
  ctx.restore();
}

export function poly(ctx: Ctx, points: ReadonlyArray<readonly [number, number]>, color: string): void {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** A tapered stroke, used for vines, ropes, spear shafts and hair strands. */
export function taper(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w1: number,
  w2: number,
  color: string,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  poly(
    ctx,
    [
      [x1 + nx * w1, y1 + ny * w1],
      [x2 + nx * w2, y2 + ny * w2],
      [x2 - nx * w2, y2 - ny * w2],
      [x1 - nx * w1, y1 - ny * w1],
    ],
    color,
  );
}

// --- frame helpers ---------------------------------------------------------

/**
 * Builds a frame strip by calling `paint` once per frame into a padded scratch
 * canvas, outlining each result, and packing them left to right.
 */
export function buildFrames(
  count: number,
  frameW: number,
  frameH: number,
  paint: (ctx: Ctx, frame: number, t: number) => void,
  /** Pass `null` for glows and particles, which read better without a contour. */
  outlineColor: string | null = PALETTE.outline,
): Frames {
  const sheet = makeCanvas(frameW * count, frameH);
  const sc = ctx2d(sheet);
  const scratch = makeCanvas(frameW, frameH);
  const cc = ctx2d(scratch);

  for (let i = 0; i < count; i++) {
    cc.clearRect(0, 0, frameW, frameH);
    cc.save();
    paint(cc, i, count <= 1 ? 0 : i / count);
    cc.restore();
    sc.drawImage(outlineColor === null ? scratch : withOutline(scratch, outlineColor), i * frameW, 0);
  }
  return { canvas: sheet, frameW, frameH, count };
}

/** Wraps an already-rendered strip (e.g. a real PNG sheet) as `Frames`. */
export function framesFromImage(image: CanvasImageSource, frameW: number, frameH: number, count: number): Frames {
  const canvas = makeCanvas(frameW * count, frameH);
  ctx2d(canvas).drawImage(image, 0, 0);
  return { canvas, frameW, frameH, count };
}

/** Draws one frame of a strip, optionally mirrored, anchored at its centre-bottom. */
export function drawFrame(
  ctx: Ctx,
  frames: Frames,
  index: number,
  cx: number,
  bottomY: number,
  scale = 1,
  flipX = false,
): void {
  const i = ((index % frames.count) + frames.count) % frames.count;
  const w = frames.frameW * scale;
  const h = frames.frameH * scale;
  const x = cx - w / 2;
  const y = bottomY - h;

  ctx.save();
  if (flipX) {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(frames.canvas, i * frames.frameW, 0, frames.frameW, frames.frameH, x, y, w, h);
  ctx.restore();
}
