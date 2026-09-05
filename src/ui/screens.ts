/**
 * Full-screen overlays: title, pause, settings, dialogue and the end screens.
 */

import { PALETTE } from '../art/palette';
import { alpha } from '../art/draw';
import type { Viewport } from '../core/viewport';
import type { Conversation } from '../game/dialogue';
import { drawMenuButton, fitText, panel, stackButtons, text, wrapText, type Ctx, type MenuButton } from './widgets';

// --- decorative backdrop ---------------------------------------------------

/** A calm sea-and-palms scene shared by the title and end screens. */
export function drawBackdrop(ctx: Ctx, viewport: Viewport, time: number, mood: 'day' | 'dusk' | 'night'): void {
  const { width: w, height: h } = viewport;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 'day') {
    sky.addColorStop(0, '#8fd8e8');
    sky.addColorStop(0.55, '#cfeef0');
    sky.addColorStop(1, PALETTE.sand);
  } else if (mood === 'dusk') {
    sky.addColorStop(0, '#1e2b4d');
    sky.addColorStop(0.34, '#5d3f66');
    sky.addColorStop(0.62, '#c96a4a');
    sky.addColorStop(1, '#eda15c');
  } else {
    sky.addColorStop(0, '#0b1a2a');
    sky.addColorStop(0.6, '#16324a');
    sky.addColorStop(1, '#1d2f3a');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * 0.58;

  // Sun low over the water.
  const sunY = horizon - h * (mood === 'dusk' ? 0.04 : 0.2);
  const sunR = Math.min(w, h) * 0.085;
  ctx.save();
  ctx.globalAlpha = mood === 'night' ? 0.5 : 0.9;
  ctx.beginPath();
  ctx.arc(w * 0.76, sunY, sunR, 0, Math.PI * 2);
  ctx.fillStyle = mood === 'night' ? '#dfe6f2' : PALETTE.gold;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = mood === 'night' ? PALETTE.waterDeep : PALETTE.waterMid;
  ctx.fillRect(0, horizon, w, h - horizon);

  // The expedition's ships, still waiting past the reef.
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = PALETTE.outline;
  for (const [sx, scale] of [
    [w * 0.24, 1],
    [w * 0.44, 0.7],
  ] as const) {
    const sy = horizon + 4 * scale;
    const hull = 26 * scale;
    ctx.beginPath();
    ctx.moveTo(sx - hull, sy);
    ctx.lineTo(sx + hull, sy);
    ctx.lineTo(sx + hull * 0.6, sy + 6 * scale);
    ctx.lineTo(sx - hull * 0.6, sy + 6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(sx - 1 * scale, sy - 24 * scale, 2 * scale, 24 * scale);
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22 * scale);
    ctx.lineTo(sx + 14 * scale, sy - 6 * scale);
    ctx.lineTo(sx, sy - 6 * scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rolling swell.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = PALETTE.waterLight;
  for (let i = 0; i < 7; i++) {
    const y = horizon + 10 + i * ((h - horizon) / 7);
    const offset = Math.sin(time * 0.6 + i) * 18;
    ctx.fillRect(offset - 40, y, w + 80, 2 + i * 0.4);
  }
  ctx.restore();

  // Beach.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - h * 0.14);
  ctx.quadraticCurveTo(w * 0.5, h - h * 0.2, w, h - h * 0.1);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Palm silhouettes framing the edges.
  const silhouette = mood === 'night' ? '#0a1a16' : PALETTE.jungleDeep;
  for (const [px, scale, flip] of [
    [w * 0.13, 1, false],
    [w * 0.87, 0.85, true],
  ] as const) {
    ctx.save();
    ctx.translate(px, h - h * 0.02);
    ctx.scale(flip ? -scale : scale, scale);
    ctx.fillStyle = silhouette;
    const trunkH = h * 0.3;
    const crownX = -18;
    const crownY = -trunkH;
    const frond = Math.min(w, h) * 0.2;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.quadraticCurveTo(-18, -trunkH * 0.55, crownX - 5, crownY);
    ctx.lineTo(crownX + 9, crownY);
    ctx.quadraticCurveTo(-4, -trunkH * 0.52, 15, 0);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.92 + (i / 6) * Math.PI * 1.16 + Math.sin(time * 0.7 + i) * 0.04;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.quadraticCurveTo(
        crownX + Math.cos(a) * frond * 0.62,
        crownY + Math.sin(a) * frond * 0.5,
        crownX + Math.cos(a) * frond,
        crownY + Math.sin(a) * frond * 0.62 + frond * 0.22,
      );
      ctx.quadraticCurveTo(crownX + Math.cos(a) * frond * 0.55, crownY + Math.sin(a) * frond * 0.2, crownX, crownY);
      ctx.fill();
    }
    ctx.restore();
  }

  if (mood !== 'day') {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.outline;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// --- title -----------------------------------------------------------------

export function titleButtons(viewport: Viewport, hasSave: boolean): MenuButton[] {
  const items = hasSave
    ? [
        { id: 'continue', label: 'Continue', primary: true },
        { id: 'new', label: 'New Game' },
      ]
    : [{ id: 'new', label: 'Begin', primary: true }];
  return stackButtons(items, viewport.width / 2, viewport.height * 0.68, viewport.uiScale);
}

export function drawTitle(ctx: Ctx, viewport: Viewport, buttons: MenuButton[], time: number): void {
  const s = viewport.uiScale;
  drawBackdrop(ctx, viewport, time, 'dusk');

  const cx = viewport.width / 2;
  const titleY = viewport.height * 0.26;
  const titleSize = fitText(ctx, "WHAT'S OURS", viewport.width - 48 * s, 46 * s, 800);
  text(ctx, "WHAT'S OURS", cx, titleY, titleSize, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.gold,
    weight: 800,
  });
  text(ctx, 'Defend the island', cx, titleY + titleSize * 0.8, 14 * s, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.cotton,
  });

  for (const button of buttons) drawMenuButton(ctx, button, s);

  text(ctx, 'A fantasy inspired by Taino Caribbean culture', cx, viewport.height - viewport.safe.bottom - 18 * s, 10 * s, {
    align: 'center',
    baseline: 'bottom',
    color: alpha(PALETTE.cotton, 0.75),
    outline: false,
  });
}

// --- pause and settings ----------------------------------------------------

export function pauseButtons(viewport: Viewport): MenuButton[] {
  return stackButtons(
    [
      { id: 'resume', label: 'Resume', primary: true },
      { id: 'settings', label: 'Settings' },
      { id: 'title', label: 'Save & Quit' },
    ],
    viewport.width / 2,
    viewport.height * 0.36,
    viewport.uiScale,
  );
}

export function settingsButtons(viewport: Viewport): MenuButton[] {
  return stackButtons(
    [
      { id: 'music', label: 'Music' },
      { id: 'sfx', label: 'Sound' },
      { id: 'mute', label: 'Mute' },
      { id: 'back', label: 'Back', primary: true },
    ],
    viewport.width / 2,
    viewport.height * 0.3,
    viewport.uiScale,
  );
}

function dimBackground(ctx: Ctx, viewport: Viewport, amount = 0.66): void {
  ctx.save();
  ctx.fillStyle = alpha(PALETTE.outline, amount);
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  ctx.restore();
}

export function drawPause(ctx: Ctx, viewport: Viewport, buttons: MenuButton[]): void {
  const s = viewport.uiScale;
  dimBackground(ctx, viewport);
  text(ctx, 'Paused', viewport.width / 2, viewport.height * 0.26, 28 * s, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.uiEdge,
    weight: 800,
  });
  for (const button of buttons) drawMenuButton(ctx, button, s);
}

export interface SettingsModel {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export function drawSettings(ctx: Ctx, viewport: Viewport, buttons: MenuButton[], model: SettingsModel): void {
  const s = viewport.uiScale;
  dimBackground(ctx, viewport);
  text(ctx, 'Settings', viewport.width / 2, viewport.height * 0.21, 26 * s, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.uiEdge,
    weight: 800,
  });

  const value = (id: string): string => {
    if (id === 'music') return `Music  ${Math.round(model.musicVolume * 100)}%`;
    if (id === 'sfx') return `Sound  ${Math.round(model.sfxVolume * 100)}%`;
    if (id === 'mute') return model.muted ? 'Muted' : 'Audio on';
    return 'Back';
  };
  for (const button of buttons) {
    drawMenuButton(ctx, { ...button, label: value(button.id) }, s);
  }
  text(ctx, 'Tap Music or Sound to step the volume', viewport.width / 2, viewport.height * 0.79, 11 * s, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.uiTextDim,
    outline: false,
  });
}

// --- end screens -----------------------------------------------------------

export function endButtons(viewport: Viewport, victory: boolean): MenuButton[] {
  return stackButtons(
    victory
      ? [
          { id: 'continue', label: 'Keep Playing', primary: true },
          { id: 'title', label: 'Title Screen' },
        ]
      : [
          { id: 'retry', label: 'Try Again', primary: true },
          { id: 'title', label: 'Title Screen' },
        ],
    viewport.width / 2,
    viewport.height * 0.58,
    viewport.uiScale,
  );
}

export interface EndModel {
  victory: boolean;
  level: number;
  scoutsDriven: number;
  playtimeSeconds: number;
}

export function drawEnd(ctx: Ctx, viewport: Viewport, buttons: MenuButton[], model: EndModel, time: number): void {
  const s = viewport.uiScale;
  drawBackdrop(ctx, viewport, time, model.victory ? 'day' : 'night');
  // A win should still look like daylight, so scrim it far more gently than a loss.
  dimBackground(ctx, viewport, model.victory ? 0.26 : 0.58);

  const cx = viewport.width / 2;
  const blurb = model.victory
    ? 'The scouts are driven back to the water. Tonight the fire burns in the village, and the island keeps its name.'
    : 'The jungle closes over you. The village still waits - and so does the elder.';
  const bodyWidth = Math.min(viewport.width * 0.78, 400 * s);
  const lines = wrapText(ctx, blurb, bodyWidth, 13 * s);

  // The text sits on its own panel rather than directly on the scene, so the
  // sun and the ships stay visible without fighting the copy for contrast.
  const cardW = Math.min(viewport.width - 28 * s, 440 * s);
  const cardH = (86 + lines.length * 19 + 34) * s;
  const cardY = viewport.height * 0.2;
  panel(ctx, { x: cx - cardW / 2, y: cardY, w: cardW, h: cardH }, s, 0.9);

  const titleSize = fitText(ctx, model.victory ? 'The Shore Is Ours' : 'You Fall', cardW - 32 * s, 30 * s, 800);
  text(ctx, model.victory ? 'The Shore Is Ours' : 'You Fall', cx, cardY + 34 * s, titleSize, {
    align: 'center',
    baseline: 'middle',
    color: model.victory ? PALETTE.gold : PALETTE.health,
    weight: 800,
    outline: false,
  });

  lines.forEach((line, i) => {
    text(ctx, line, cx, cardY + 70 * s + i * 19 * s, 13 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.cotton,
      weight: 500,
      outline: false,
    });
  });

  const minutes = Math.floor(model.playtimeSeconds / 60);
  const seconds = Math.floor(model.playtimeSeconds % 60);
  text(
    ctx,
    `Level ${model.level}   ·   ${model.scoutsDriven} scouts turned back   ·   ${minutes}m ${seconds}s`,
    cx,
    cardY + cardH - 22 * s,
    11.5 * s,
    { align: 'center', baseline: 'middle', color: PALETTE.uiTextDim, outline: false },
  );

  for (const button of buttons) drawMenuButton(ctx, button, s);
}

// --- dialogue --------------------------------------------------------------

/** Characters revealed per second by the typewriter. */
const TYPE_SPEED = 46;

export class DialogueBox {
  private conversation: Conversation | null = null;
  private index = 0;
  private revealed = 0;

  get active(): boolean {
    return this.conversation !== null;
  }

  open(conversation: Conversation): void {
    this.conversation = conversation;
    this.index = 0;
    this.revealed = 0;
  }

  close(): Conversation | null {
    const finished = this.conversation;
    this.conversation = null;
    return finished;
  }

  update(dt: number): void {
    if (!this.conversation) return;
    this.revealed += TYPE_SPEED * dt;
  }

  /**
   * Advances the box. Returns 'revealed' when it only completed the current
   * line, 'next' when it moved on, and 'end' when the conversation is over.
   */
  advance(): 'revealed' | 'next' | 'end' {
    if (!this.conversation) return 'end';
    const line = this.conversation.lines[this.index];
    if (this.revealed < line.text.length) {
      this.revealed = line.text.length;
      return 'revealed';
    }
    this.index++;
    this.revealed = 0;
    if (this.index >= this.conversation.lines.length) return 'end';
    return 'next';
  }

  draw(ctx: Ctx, viewport: Viewport): void {
    if (!this.conversation) return;
    const s = viewport.uiScale;
    const line = this.conversation.lines[this.index];

    const margin = 14 * s;
    const h = 118 * s;
    const rect = {
      x: margin + viewport.safe.left,
      y: viewport.height - viewport.safe.bottom - h - margin,
      w: viewport.width - margin * 2 - viewport.safe.left - viewport.safe.right,
      h,
    };
    panel(ctx, rect, s, 0.95);

    text(ctx, line.speaker, rect.x + 16 * s, rect.y + 12 * s, 13 * s, {
      color: PALETTE.gold,
      weight: 800,
      outline: false,
    });

    const shown = line.text.slice(0, Math.floor(this.revealed));
    const lines = wrapText(ctx, shown, rect.w - 32 * s, 13 * s);
    lines.slice(0, 4).forEach((row, i) => {
      text(ctx, row, rect.x + 16 * s, rect.y + 36 * s + i * 18 * s, 13 * s, {
        color: PALETTE.uiText,
        weight: 500,
        outline: false,
      });
    });

    if (this.revealed >= line.text.length) {
      const bob = Math.sin(performance.now() / 220) * 2 * s;
      text(ctx, 'tap to continue', rect.x + rect.w - 16 * s, rect.y + rect.h - 14 * s + bob, 10 * s, {
        align: 'right',
        baseline: 'bottom',
        color: PALETTE.uiTextDim,
        outline: false,
      });
    }
  }
}
