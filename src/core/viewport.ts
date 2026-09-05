/**
 * Canvas sizing, world zoom and UI scale.
 *
 * Phones are narrow in portrait and short in landscape, so both the world zoom
 * and the UI scale are derived from the *smaller* screen dimension. That keeps
 * a consistent amount of world visible across aspect ratios instead of
 * squeezing the view down to a few tiles on a tall phone.
 */

/** World pixels visible along the short axis at zoom 1. */
const SHORT_AXIS_WORLD_PX = 280;
const UI_REFERENCE_PX = 380;

export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export class Viewport {
  /** CSS pixel size of the canvas. */
  width = 1;
  height = 1;
  dpr = 1;
  /** World-to-screen scale factor. */
  zoom = 2;
  /** Multiplier for HUD sizes and fonts. */
  uiScale = 1;
  safe: SafeArea = { top: 0, right: 0, bottom: 0, left: 0 };

  private probe: HTMLDivElement;

  constructor(readonly canvas: HTMLCanvasElement) {
    // A hidden probe is the only way to read env(safe-area-inset-*) from script.
    this.probe = document.createElement('div');
    this.probe.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;pointer-events:none;visibility:hidden;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);';
    document.body.appendChild(this.probe);
    this.resize();
  }

  resize(): void {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    // Cap DPR: a 3x buffer on a large phone costs fill rate for no visible gain
    // on art this stylised.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    const short = Math.min(width, height);
    this.zoom = clamp(short / SHORT_AXIS_WORLD_PX, 1.2, 3.2);
    this.uiScale = clamp(short / UI_REFERENCE_PX, 0.78, 1.9);

    const style = getComputedStyle(this.probe);
    this.safe = {
      top: parseFloat(style.paddingTop) || 0,
      right: parseFloat(style.paddingRight) || 0,
      bottom: parseFloat(style.paddingBottom) || 0,
      left: parseFloat(style.paddingLeft) || 0,
    };
  }

  /** World pixels visible horizontally and vertically. */
  get viewWorldWidth(): number {
    return this.width / this.zoom;
  }

  get viewWorldHeight(): number {
    return this.height / this.zoom;
  }
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}
