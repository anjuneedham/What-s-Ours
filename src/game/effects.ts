/**
 * Transient visuals: sprite effects, floating combat text and screen shake.
 */

import type { GameAssets } from '../art/assets';
import type { VfxKind } from '../art/procgen/vfx';
import { drawFrame } from '../art/draw';
import { PALETTE } from '../art/palette';

interface ActiveEffect {
  kind: VfxKind;
  x: number;
  y: number;
  age: number;
  duration: number;
  scale: number;
  rotation: number;
  /** Effects above characters (impacts) vs below them (dust). */
  overhead: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface EffectOptions {
  scale?: number;
  rotation?: number;
  duration?: number;
  overhead?: boolean;
}

const DEFAULT_DURATION: Record<VfxKind, number> = {
  hit: 0.26,
  dust: 0.36,
  wind: 0.5,
  levelUp: 0.9,
  sparkle: 0.4,
  slash: 0.2,
  bolt: 0.1,
  heal: 0.7,
};

export class Effects {
  private effects: ActiveEffect[] = [];
  private texts: FloatingText[] = [];
  private shakeAmount = 0;
  private shakeTime = 0;

  constructor(private readonly assets: GameAssets) {}

  spawn(kind: VfxKind, x: number, y: number, options: EffectOptions = {}): void {
    this.effects.push({
      kind,
      x,
      y,
      age: 0,
      duration: options.duration ?? DEFAULT_DURATION[kind],
      scale: options.scale ?? 1,
      rotation: options.rotation ?? 0,
      overhead: options.overhead ?? true,
    });
  }

  text(x: number, y: number, text: string, color: string = PALETTE.uiText): void {
    this.texts.push({ x, y, text, color, age: 0, duration: 0.85 });
  }

  shake(amount: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, 0.22);
  }

  /** Camera offset from the current shake, in world pixels. */
  get shakeOffset(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const power = this.shakeAmount * (this.shakeTime / 0.22);
    return { x: (Math.random() * 2 - 1) * power, y: (Math.random() * 2 - 1) * power };
  }

  update(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].age += dt;
      if (this.effects[i].age >= this.effects[i].duration) this.effects.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      this.texts[i].age += dt;
      if (this.texts[i].age >= this.texts[i].duration) this.texts.splice(i, 1);
    }
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) this.shakeAmount = 0;
    }
  }

  /** Draws effects on the requested layer, in world space. */
  draw(ctx: CanvasRenderingContext2D, overhead: boolean): void {
    for (const effect of this.effects) {
      if (effect.overhead !== overhead) continue;
      const frames = this.assets.vfx[effect.kind];
      const progress = Math.min(0.999, effect.age / effect.duration);
      const index = Math.floor(progress * frames.count);

      ctx.save();
      ctx.translate(effect.x, effect.y);
      if (effect.rotation !== 0) ctx.rotate(effect.rotation);
      ctx.scale(effect.scale, effect.scale);
      // Effect sheets are centred on their own frame, not foot-anchored.
      drawFrame(ctx, frames, index, 0, frames.frameH / 2, 1, false);
      ctx.restore();
    }
  }

  /** `scale` must already account for the world zoom so text reads at a fixed screen size. */
  drawText(ctx: CanvasRenderingContext2D, scale: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const item of this.texts) {
      const progress = item.age / item.duration;
      ctx.globalAlpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      const size = 11 * scale;
      ctx.font = `700 ${size}px ui-sans-serif, system-ui, sans-serif`;
      const y = item.y - progress * 22;
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = PALETTE.outline;
      ctx.strokeText(item.text, item.x, y);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, item.x, y);
    }
    ctx.restore();
  }

  clear(): void {
    this.effects.length = 0;
    this.texts.length = 0;
    this.shakeAmount = 0;
    this.shakeTime = 0;
  }
}
