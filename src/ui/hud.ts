/**
 * In-game HUD and touch controls.
 *
 * The control cluster sits bottom-right for a thumb, the status block
 * top-left away from it, and every button is registered with `Input` each
 * layout pass so hit testing always matches what is on screen.
 */

import { PALETTE } from '../art/palette';
import { alpha, roundRectPath } from '../art/draw';
import type { GameAssets } from '../art/assets';
import type { ActionId, Input } from '../core/input';
import type { Viewport } from '../core/viewport';
import type { Progress } from '../game/progress';
import type { Run } from '../game/run';
import { bar, panel, text, type Ctx, type Rect } from './widgets';

export interface HudButton {
  id: ActionId;
  x: number;
  y: number;
  r: number;
  label: string;
}

export interface HudModel {
  run: Run;
  progress: Progress;
  areaName: string;
  /** One-line objective for the tracker. */
  objective: string;
  /** 0 while recharging, 1 when the ability can be cast. */
  abilityReady: number;
  /** Prompt shown on the interact button, or null to hide it. */
  interactLabel: string | null;
  inventoryOpen: boolean;
  /** Shown as a bar across the top while a commander is alive. */
  boss: { name: string; fraction: number } | null;
}

export class Hud {
  buttons: HudButton[] = [];

  /**
   * Recomputes button geometry.
   *
   * In 'minimal' mode only Pause remains: a dialogue box or an overlay sits
   * where the action cluster would be, and leaving ghost buttons behind it
   * looks broken and swallows taps meant for the box.
   */
  layout(viewport: Viewport, input: Input, showInteract: boolean, mode: 'full' | 'minimal'): void {
    const s = viewport.uiScale;
    const right = viewport.width - viewport.safe.right;
    const bottom = viewport.height - viewport.safe.bottom;
    const top = viewport.safe.top;

    const pause: HudButton = { id: 'pause', x: right - 28 * s, y: top + 28 * s, r: 19 * s, label: 'Pause' };
    if (mode === 'minimal') {
      this.buttons = [pause];
      input.setButtons(this.buttons);
      return;
    }

    this.buttons = [
      { id: 'attack', x: right - 68 * s, y: bottom - 84 * s, r: 38 * s, label: 'Attack' },
      { id: 'ability', x: right - 145 * s, y: bottom - 62 * s, r: 29 * s, label: 'Wind' },
      { id: 'dodge', x: right - 54 * s, y: bottom - 170 * s, r: 29 * s, label: 'Dodge' },
      pause,
      { id: 'inventory', x: right - 76 * s, y: top + 28 * s, r: 19 * s, label: 'Items' },
    ];
    if (showInteract) {
      this.buttons.push({ id: 'interact', x: right - 140 * s, y: bottom - 150 * s, r: 28 * s, label: 'Talk' });
    }
    input.setButtons(this.buttons);
  }

  draw(ctx: Ctx, viewport: Viewport, model: HudModel, input: Input, assets: GameAssets): void {
    const s = viewport.uiScale;
    const { run } = model;

    this.drawLowHealthVignette(ctx, viewport, run.hp / run.maxHp);
    this.drawStatus(ctx, viewport, model);
    this.drawObjective(ctx, viewport, model);
    if (model.boss) this.drawBossBar(ctx, viewport, model.boss);
    this.drawJoystick(ctx, input);

    for (const button of this.buttons) {
      const held = input.isHeld(button.id);
      const dimmed = button.id === 'ability' && model.abilityReady < 1;
      this.drawActionButton(ctx, button, s, held, dimmed);
      if (button.id === 'ability' && model.abilityReady < 1) {
        this.drawCooldownArc(ctx, button, model.abilityReady);
      }
      if (button.id === 'interact' && model.interactLabel) {
        text(ctx, model.interactLabel, button.x, button.y - button.r - 10 * s, 11 * s, {
          align: 'center',
          baseline: 'bottom',
          color: PALETTE.uiText,
        });
      }
    }

    if (model.inventoryOpen) this.drawInventory(ctx, viewport, model, assets);
  }

  // --- status --------------------------------------------------------------

  private drawStatus(ctx: Ctx, viewport: Viewport, model: HudModel): void {
    const s = viewport.uiScale;
    const x = viewport.safe.left + 12 * s;
    const y = viewport.safe.top + 12 * s;
    const { progress, run } = model;
    const barX = x + 40 * s;
    const barW = 128 * s;

    // Level badge.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 18 * s, y + 20 * s, 17 * s, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.uiPanel;
    ctx.fill();
    ctx.lineWidth = 2.4 * s;
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();
    ctx.restore();
    text(ctx, `${progress.level}`, x + 18 * s, y + 20 * s, 17 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.gold,
      weight: 800,
    });

    bar(
      ctx,
      { x: barX, y, w: barW, h: 14 * s },
      run.hp / run.maxHp,
      PALETTE.health,
      PALETTE.healthDark,
      `${Math.ceil(run.hp)}`,
    );
    bar(
      ctx,
      { x: barX, y: y + 17 * s, w: barW * 0.86, h: 9 * s },
      run.stamina / run.maxStamina,
      PALETTE.stamina,
      PALETTE.staminaDark,
    );
    bar(
      ctx,
      { x: barX, y: y + 29 * s, w: barW * 0.86, h: 6 * s },
      progress.xp / progress.xpToNext,
      PALETTE.xp,
      PALETTE.xpDark,
    );
  }

  private drawObjective(ctx: Ctx, viewport: Viewport, model: HudModel): void {
    const s = viewport.uiScale;
    const x = viewport.safe.left + 12 * s;
    const y = viewport.safe.top + 54 * s;
    const w = Math.min(236 * s, viewport.width * 0.62);
    const h = 40 * s;

    panel(ctx, { x, y, w, h }, s, 0.8);
    text(ctx, model.areaName.toUpperCase(), x + 10 * s, y + 7 * s, 9 * s, {
      color: PALETTE.uiTextDim,
      weight: 700,
      outline: false,
      maxWidth: w - 20 * s,
    });
    text(ctx, model.objective, x + 10 * s, y + 20 * s, 12 * s, {
      color: PALETTE.uiText,
      weight: 600,
      outline: false,
      maxWidth: w - 20 * s,
    });
  }

  /** A commander's health, wide across the top where it cannot be missed. */
  private drawBossBar(ctx: Ctx, viewport: Viewport, boss: { name: string; fraction: number }): void {
    const s = viewport.uiScale;
    const w = Math.min(300 * s, viewport.width - 120 * s);
    const x = (viewport.width - w) / 2;
    const y = viewport.safe.top + 12 * s;
    text(ctx, boss.name.toUpperCase(), x + w / 2, y - 2 * s, 10 * s, {
      align: 'center',
      baseline: 'bottom',
      color: PALETTE.invaderTrimLight,
      weight: 800,
    });
    bar(ctx, { x, y: y + 2 * s, w, h: 11 * s }, boss.fraction, PALETTE.invaderTrim, PALETTE.healthDark);
  }

  private drawLowHealthVignette(ctx: Ctx, viewport: Viewport, fraction: number): void {
    if (fraction > 0.3) return;
    const intensity = (0.3 - fraction) / 0.3;
    const gradient = ctx.createRadialGradient(
      viewport.width / 2,
      viewport.height / 2,
      Math.min(viewport.width, viewport.height) * 0.32,
      viewport.width / 2,
      viewport.height / 2,
      Math.max(viewport.width, viewport.height) * 0.72,
    );
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, alpha(PALETTE.health, 0.5 * intensity));
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, viewport.width, viewport.height);
    ctx.restore();
  }

  // --- controls ------------------------------------------------------------

  private drawJoystick(ctx: Ctx, input: Input): void {
    const stick = input.joystick;
    if (!stick) return;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(stick.originX, stick.originY, 46, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.uiEdge;
    ctx.stroke();
    ctx.fillStyle = alpha(PALETTE.uiPanel, 0.55);
    ctx.fill();

    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(stick.knobX, stick.knobY, 20, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.uiEdge;
    ctx.fill();
    ctx.restore();
  }

  private drawActionButton(ctx: Ctx, button: HudButton, s: number, held: boolean, dimmed: boolean): void {
    ctx.save();
    ctx.globalAlpha = dimmed ? 0.45 : 0.9;
    const r = button.r * (held ? 0.94 : 1);
    ctx.beginPath();
    ctx.arc(button.x, button.y, r, 0, Math.PI * 2);
    ctx.fillStyle = held ? PALETTE.clay : PALETTE.uiPanel;
    ctx.fill();
    ctx.lineWidth = 2.6 * s;
    ctx.strokeStyle = alpha(PALETTE.uiEdge, 0.7);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(button.x, button.y);
    ctx.globalAlpha = dimmed ? 0.5 : 1;
    this.drawGlyph(ctx, button.id, r * 0.5);
    ctx.restore();
  }

  /** Vector glyphs, so the controls stay crisp at any density. */
  private drawGlyph(ctx: Ctx, id: ActionId, size: number): void {
    ctx.strokeStyle = PALETTE.uiText;
    ctx.fillStyle = PALETTE.uiText;
    ctx.lineWidth = Math.max(2, size * 0.28);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (id) {
      case 'attack': {
        // A macana: grip, paddle, and the arc of the swing behind it.
        ctx.save();
        ctx.rotate(-0.5);
        ctx.lineWidth = Math.max(2, size * 0.3);
        ctx.beginPath();
        ctx.moveTo(0, size * 0.95);
        ctx.lineTo(0, size * 0.1);
        ctx.stroke();
        ctx.beginPath();
        roundRectPath(ctx, -size * 0.42, -size * 0.95, size * 0.84, size * 1.1, size * 0.22);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = Math.max(1.5, size * 0.18);
        ctx.beginPath();
        ctx.arc(0, 0, size * 1.15, -2.5, -0.9);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'ability': {
        // A curl of wind.
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.75, 0.5, Math.PI * 1.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(size * 0.55, size * 0.42);
        ctx.lineTo(size * 0.95, size * 0.05);
        ctx.stroke();
        break;
      }
      case 'dodge': {
        for (const dx of [-0.45, 0.35]) {
          ctx.beginPath();
          ctx.moveTo(size * dx, -size * 0.7);
          ctx.lineTo(size * (dx + 0.55), 0);
          ctx.lineTo(size * dx, size * 0.7);
          ctx.stroke();
        }
        break;
      }
      case 'interact': {
        ctx.beginPath();
        roundRectPath(ctx, -size * 0.85, -size * 0.75, size * 1.7, size * 1.25, size * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-size * 0.25, size * 0.5);
        ctx.lineTo(-size * 0.05, size * 0.95);
        ctx.lineTo(size * 0.3, size * 0.5);
        ctx.stroke();
        break;
      }
      case 'pause': {
        ctx.fillRect(-size * 0.5, -size * 0.6, size * 0.34, size * 1.2);
        ctx.fillRect(size * 0.16, -size * 0.6, size * 0.34, size * 1.2);
        break;
      }
      case 'inventory': {
        ctx.beginPath();
        roundRectPath(ctx, -size * 0.75, -size * 0.55, size * 1.5, size * 1.2, size * 0.24);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-size * 0.35, -size * 0.55);
        ctx.lineTo(-size * 0.1, -size * 0.95);
        ctx.lineTo(size * 0.35, -size * 0.55);
        ctx.stroke();
        break;
      }
    }
  }

  private drawCooldownArc(ctx: Ctx, button: HudButton, ready: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(button.x, button.y);
    ctx.arc(button.x, button.y, button.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ready);
    ctx.closePath();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = PALETTE.spirit;
    ctx.fill();
    ctx.restore();
  }

  // --- inventory -----------------------------------------------------------

  private drawInventory(ctx: Ctx, viewport: Viewport, model: HudModel, assets: GameAssets): void {
    const s = viewport.uiScale;
    const entries = Object.entries(model.run.collected).filter(([, count]) => (count ?? 0) > 0) as Array<
      [keyof GameAssets['items'], number]
    >;

    const w = Math.min(300 * s, viewport.width - 32 * s);
    const rowH = 34 * s;
    const h = 54 * s + Math.max(1, entries.length) * rowH;
    const rect: Rect = { x: (viewport.width - w) / 2, y: (viewport.height - h) / 2, w, h };

    ctx.save();
    ctx.fillStyle = alpha(PALETTE.outline, 0.55);
    ctx.fillRect(0, 0, viewport.width, viewport.height);
    ctx.restore();

    panel(ctx, rect, s);
    text(ctx, 'Gathered this run', rect.x + rect.w / 2, rect.y + 16 * s, 16 * s, {
      align: 'center',
      color: PALETTE.uiEdge,
      weight: 800,
      outline: false,
    });

    if (entries.length === 0) {
      text(ctx, 'Nothing yet.', rect.x + rect.w / 2, rect.y + 56 * s, 12 * s, {
        align: 'center',
        color: PALETTE.uiTextDim,
        outline: false,
      });
    }

    entries.forEach(([item, count], i) => {
      const y = rect.y + 46 * s + i * rowH;
      const icon = assets.items[item];
      const iconSize = 24 * s;
      ctx.drawImage(icon, rect.x + 18 * s, y, iconSize, iconSize);
      text(ctx, item, rect.x + 52 * s, y + iconSize / 2, 13 * s, {
        baseline: 'middle',
        color: PALETTE.uiText,
        outline: false,
      });
      text(ctx, `x${count}`, rect.x + rect.w - 18 * s, y + iconSize / 2, 13 * s, {
        align: 'right',
        baseline: 'middle',
        color: PALETTE.gold,
        weight: 700,
        outline: false,
      });
    });

    text(ctx, 'Tap anywhere to close', rect.x + rect.w / 2, rect.y + rect.h - 16 * s, 10 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiTextDim,
      outline: false,
    });
  }
}
