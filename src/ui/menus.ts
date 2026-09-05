/**
 * Level select, level results, and the shop.
 *
 * Each screen is split into a `layout*` pass that produces hit-testable
 * rectangles and a `draw*` pass that renders them, so input and rendering can
 * never disagree about where a button is.
 */

import { PALETTE } from '../art/palette';
import { alpha, roundRectPath } from '../art/draw';
import type { GameAssets } from '../art/assets';
import type { Viewport } from '../core/viewport';
import { COSMETICS, type Cosmetic } from '../game/cosmetics';
import { REGIONS, type LevelDef, type Region } from '../game/levels';
import type { Progress } from '../game/progress';
import { CATALOG, type Product } from '../store/catalog';
import { drawMenuButton, fitText, panel, text, wrapText, type Ctx, type MenuButton } from './widgets';

// --- shared bits -----------------------------------------------------------

export function star(ctx: Ctx, cx: number, cy: number, r: number, filled: boolean): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.44;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
  }
  ctx.lineWidth = Math.max(1, r * 0.24);
  ctx.strokeStyle = filled ? PALETTE.outline : alpha(PALETTE.uiTextDim, 0.7);
  ctx.stroke();
  ctx.restore();
}

function starRow(ctx: Ctx, x: number, y: number, r: number, filled: number): void {
  for (let i = 0; i < 3; i++) star(ctx, x + i * r * 2.4, y, r, i < filled);
}

function padlock(ctx: Ctx, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.28, size * 0.36, Math.PI, 0);
  ctx.stroke();
  roundRectPath(ctx, cx - size * 0.52, cy - size * 0.05, size * 1.04, size * 0.8, size * 0.16);
  ctx.fill();
  ctx.restore();
}

function formatTime(seconds: number): string {
  if (seconds <= 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m > 0 ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
}

/** Header strip with the player's totals, shared by the menu screens. */
function drawTotals(ctx: Ctx, viewport: Viewport, progress: Progress, assets: GameAssets, y: number): void {
  const s = viewport.uiScale;
  const right = viewport.width - viewport.safe.right - 14 * s;
  const icon = assets.items.shell;
  const size = 18 * s;
  ctx.drawImage(icon, right - size, y - size / 2, size, size);
  text(ctx, `${progress.shells}`, right - size - 6 * s, y, 13 * s, {
    align: 'right',
    baseline: 'middle',
    color: PALETTE.gold,
    weight: 700,
  });
  star(ctx, right - size - 70 * s, y, 8 * s, true);
  text(ctx, `${progress.totalStars}`, right - size - 80 * s, y, 13 * s, {
    align: 'right',
    baseline: 'middle',
    color: PALETTE.uiText,
    weight: 700,
  });
}

// --- level select ----------------------------------------------------------

export interface LevelCard extends MenuButton {
  level: LevelDef;
  stars: number;
  best: number;
  locked: boolean;
}

export interface LevelSelectView {
  tabs: MenuButton[];
  cards: LevelCard[];
  footer: MenuButton[];
  /** Everything hit-testable, in priority order. */
  buttons: MenuButton[];
  maxScroll: number;
  region: Region;
  regionLocked: boolean;
}

export function layoutLevelSelect(
  viewport: Viewport,
  progress: Progress,
  regionIndex: number,
  scroll: number,
): LevelSelectView {
  const s = viewport.uiScale;
  const region = REGIONS[Math.max(0, Math.min(REGIONS.length - 1, regionIndex))];
  const regionLocked = !progress.ownsRegion(region.id);

  const left = viewport.safe.left + 14 * s;
  const width = viewport.width - viewport.safe.left - viewport.safe.right - 28 * s;
  const tabY = viewport.safe.top + 58 * s;
  const tabH = 34 * s;
  const tabW = (width - 8 * s * (REGIONS.length - 1)) / REGIONS.length;

  const tabs: MenuButton[] = REGIONS.map((r, i) => ({
    id: `region:${i}`,
    label: r.name,
    x: left + i * (tabW + 8 * s),
    y: tabY,
    w: tabW,
    h: tabH,
    primary: i === regionIndex,
  }));

  const footerH = 52 * s;
  const footerY = viewport.height - viewport.safe.bottom - footerH - 12 * s;
  const listTop = tabY + tabH + 12 * s;
  const listBottom = footerY - 10 * s;
  const listHeight = Math.max(60 * s, listBottom - listTop);

  const cardH = 74 * s;
  const gap = 10 * s;
  // Two columns when the viewport is wide enough to make one column silly.
  const columns = viewport.width > 620 * s ? 2 : 1;
  const cardW = (width - gap * (columns - 1)) / columns;
  const rows = Math.ceil(region.levels.length / columns);
  const contentHeight = rows * cardH + Math.max(0, rows - 1) * gap;
  const maxScroll = Math.max(0, contentHeight - listHeight);
  const offset = -Math.max(0, Math.min(maxScroll, -scroll));

  const cards: LevelCard[] = region.levels.map((level, i) => {
    const record = progress.record(level.id);
    const column = i % columns;
    const row = Math.floor(i / columns);
    return {
      id: `level:${level.id}`,
      label: level.name,
      level,
      stars: record.stars,
      best: record.bestSeconds,
      locked: !progress.isLevelUnlocked(level.id),
      x: left + column * (cardW + gap),
      y: listTop + row * (cardH + gap) + offset,
      w: cardW,
      h: cardH,
    };
  });

  const footerIds: Array<{ id: string; label: string; primary?: boolean }> = [
    { id: 'shop', label: 'Shop' },
    { id: 'endless', label: progress.endlessUnlocked ? 'Endless' : 'Endless 🔒' },
    { id: 'title', label: 'Menu' },
  ];
  const footerW = (width - 8 * s * (footerIds.length - 1)) / footerIds.length;
  const footer: MenuButton[] = footerIds.map((item, i) => ({
    ...item,
    x: left + i * (footerW + 8 * s),
    y: footerY,
    w: footerW,
    h: footerH,
    disabled: item.id === 'endless' && !progress.endlessUnlocked,
  }));

  // Cards outside the list window must not be tappable.
  const visibleCards = cards.filter((c) => c.y + c.h > listTop - 1 && c.y < listBottom + 1);
  return {
    tabs,
    cards,
    footer,
    buttons: [...tabs, ...footer, ...(regionLocked ? [] : visibleCards)],
    maxScroll,
    region,
    regionLocked,
  };
}

export function drawLevelSelect(
  ctx: Ctx,
  viewport: Viewport,
  view: LevelSelectView,
  progress: Progress,
  assets: GameAssets,
): void {
  const s = viewport.uiScale;
  const left = viewport.safe.left + 14 * s;

  text(ctx, view.region.name.toUpperCase(), left, viewport.safe.top + 16 * s, 16 * s, {
    color: PALETTE.uiEdge,
    weight: 800,
    outline: false,
  });
  text(ctx, view.region.blurb, left, viewport.safe.top + 36 * s, 11 * s, {
    color: PALETTE.uiTextDim,
    outline: false,
    maxWidth: viewport.width * 0.62,
  });
  drawTotals(ctx, viewport, progress, assets, viewport.safe.top + 26 * s);

  for (const tab of view.tabs) {
    const owned = progress.ownsRegion(REGIONS[Number(tab.id.split(':')[1])].id);
    ctx.save();
    roundRectPath(ctx, tab.x, tab.y, tab.w, tab.h, 8 * s);
    ctx.fillStyle = tab.primary ? PALETTE.clay : PALETTE.uiPanel;
    ctx.fill();
    ctx.lineWidth = 1.6 * s;
    ctx.strokeStyle = alpha(PALETTE.uiEdge, tab.primary ? 0.8 : 0.3);
    ctx.stroke();
    ctx.restore();
    const size = fitText(ctx, tab.label, tab.w - 20 * s, 11 * s, 700);
    text(ctx, tab.label, tab.x + tab.w / 2, tab.y + tab.h / 2, size, {
      align: 'center',
      baseline: 'middle',
      color: tab.primary ? PALETTE.uiText : PALETTE.uiTextDim,
      weight: 700,
      outline: false,
    });
    if (!owned) padlock(ctx, tab.x + tab.w - 12 * s, tab.y + 10 * s, 8 * s, alpha(PALETTE.gold, 0.9));
  }

  if (view.regionLocked) {
    const card = view.cards[0];
    const rect = { x: card.x, y: card.y, w: viewport.width - viewport.safe.left - viewport.safe.right - 28 * s, h: 150 * s };
    panel(ctx, rect, s);
    padlock(ctx, rect.x + rect.w / 2, rect.y + 34 * s, 16 * s, PALETTE.gold);
    text(ctx, 'This region is an expansion', rect.x + rect.w / 2, rect.y + 66 * s, 14 * s, {
      align: 'center',
      color: PALETTE.uiText,
      weight: 700,
      outline: false,
    });
    for (const [i, line] of wrapText(ctx, view.region.blurb, rect.w - 40 * s, 11.5 * s).entries()) {
      text(ctx, line, rect.x + rect.w / 2, rect.y + 90 * s + i * 16 * s, 11.5 * s, {
        align: 'center',
        color: PALETTE.uiTextDim,
        outline: false,
      });
    }
    text(ctx, 'Open the Shop to unlock it.', rect.x + rect.w / 2, rect.y + 130 * s, 11.5 * s, {
      align: 'center',
      color: PALETTE.gold,
      weight: 700,
      outline: false,
    });
  } else {
    // Clip so scrolled cards do not spill into the header or footer.
    const listTop = view.tabs[0].y + view.tabs[0].h + 12 * s;
    const listBottom = view.footer[0].y - 10 * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, listTop, viewport.width, listBottom - listTop);
    ctx.clip();
    for (const card of view.cards) drawLevelCard(ctx, card, s);
    ctx.restore();
  }

  for (const button of view.footer) drawMenuButton(ctx, button, s);
}

function drawLevelCard(ctx: Ctx, card: LevelCard, s: number): void {
  panel(ctx, card, s, card.locked ? 0.55 : 0.95);
  const padX = 14 * s;

  if (card.locked) {
    padlock(ctx, card.x + card.w / 2, card.y + card.h / 2 - 4 * s, 13 * s, alpha(PALETTE.uiTextDim, 0.9));
    text(ctx, 'Clear the level before this one', card.x + card.w / 2, card.y + card.h - 16 * s, 10 * s, {
      align: 'center',
      color: PALETTE.uiTextDim,
      outline: false,
    });
    return;
  }

  text(ctx, card.level.name, card.x + padX, card.y + 12 * s, 13.5 * s, {
    color: PALETTE.uiText,
    weight: 700,
    outline: false,
    maxWidth: card.w - padX * 2 - 60 * s,
  });
  text(ctx, card.level.brief, card.x + padX, card.y + 31 * s, 10.5 * s, {
    color: PALETTE.uiTextDim,
    outline: false,
    maxWidth: card.w - padX * 2 - 60 * s,
  });
  text(
    ctx,
    card.best > 0 ? `Best ${formatTime(card.best)}  ·  par ${formatTime(card.level.parSeconds)}` : `Par ${formatTime(card.level.parSeconds)}`,
    card.x + padX,
    card.y + card.h - 16 * s,
    10 * s,
    { color: alpha(PALETTE.uiTextDim, 0.85), baseline: 'middle', outline: false },
  );
  starRow(ctx, card.x + card.w - 52 * s, card.y + 22 * s, 8 * s, card.stars);
}

// --- results ---------------------------------------------------------------

export interface ResultsModel {
  levelName: string;
  victory: boolean;
  stars: number;
  newStars: number;
  seconds: number;
  parSeconds: number;
  shellsEarned: number;
  levelsGained: number;
  /** Present on a defeat when a rewarded revive is still available. */
  canRevive: boolean;
  hasNext: boolean;
  endlessWave?: number;
  endlessBest?: number;
}

export function layoutResults(viewport: Viewport, model: ResultsModel): MenuButton[] {
  const s = viewport.uiScale;
  const width = Math.min(300 * s, viewport.width - 40 * s);
  const h = 50 * s;
  const gap = 10 * s;
  const items: Array<{ id: string; label: string; primary?: boolean }> = [];

  if (model.victory) {
    if (model.hasNext) items.push({ id: 'next', label: 'Next Level', primary: true });
    items.push({ id: 'retry', label: model.stars < 3 ? 'Try for 3 stars' : 'Play again' });
  } else {
    if (model.canRevive) items.push({ id: 'revive', label: 'Stand Again  ▸ Watch ad', primary: true });
    items.push({ id: 'retry', label: 'Try Again', primary: !model.canRevive });
  }
  items.push({ id: 'map', label: 'Level Select' });

  const totalH = items.length * h + (items.length - 1) * gap;
  const startY = Math.min(viewport.height * 0.6, viewport.height - viewport.safe.bottom - totalH - 16 * s);
  return items.map((item, i) => ({
    ...item,
    x: (viewport.width - width) / 2,
    y: startY + i * (h + gap),
    w: width,
    h,
  }));
}

export function drawResults(
  ctx: Ctx,
  viewport: Viewport,
  buttons: MenuButton[],
  model: ResultsModel,
  starReveal: number,
): void {
  const s = viewport.uiScale;
  const cx = viewport.width / 2;

  ctx.save();
  ctx.fillStyle = alpha(PALETTE.outline, model.victory ? 0.72 : 0.8);
  ctx.fillRect(0, 0, viewport.width, viewport.height);
  ctx.restore();

  const cardW = Math.min(340 * s, viewport.width - 28 * s);
  const cardH = 200 * s;
  const cardY = Math.max(viewport.safe.top + 16 * s, viewport.height * 0.16);
  panel(ctx, { x: cx - cardW / 2, y: cardY, w: cardW, h: cardH }, s);

  const title = model.victory ? (model.endlessWave != null ? 'Overrun' : 'Cleared') : 'You Fall';
  text(ctx, title, cx, cardY + 30 * s, 24 * s, {
    align: 'center',
    baseline: 'middle',
    color: model.victory ? PALETTE.gold : PALETTE.health,
    weight: 800,
    outline: false,
  });
  text(ctx, model.levelName, cx, cardY + 54 * s, 12 * s, {
    align: 'center',
    baseline: 'middle',
    color: PALETTE.uiTextDim,
    outline: false,
  });

  if (model.endlessWave != null) {
    text(ctx, `Wave ${model.endlessWave}`, cx, cardY + 96 * s, 30 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiText,
      weight: 800,
      outline: false,
    });
    text(ctx, `Best  ${model.endlessBest ?? 0}`, cx, cardY + 128 * s, 12 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiTextDim,
      outline: false,
    });
  } else {
    // Stars land one at a time; starReveal counts up in seconds.
    const r = 17 * s;
    for (let i = 0; i < 3; i++) {
      const shown = starReveal > 0.35 + i * 0.35;
      const pop = shown ? Math.min(1, (starReveal - (0.35 + i * 0.35)) * 6) : 0;
      star(ctx, cx + (i - 1) * r * 2.6, cardY + 96 * s, r * (0.7 + pop * 0.3), i < model.stars && shown);
    }
    const timeColor = model.seconds <= model.parSeconds ? PALETTE.stamina : PALETTE.uiTextDim;
    text(ctx, `${formatTime(model.seconds)}  ·  par ${formatTime(model.parSeconds)}`, cx, cardY + 134 * s, 12 * s, {
      align: 'center',
      baseline: 'middle',
      color: timeColor,
      outline: false,
    });
  }

  const notes: string[] = [];
  if (model.shellsEarned > 0) notes.push(`+${model.shellsEarned} shells`);
  if (model.levelsGained > 0) notes.push(`Level up ×${model.levelsGained}`);
  if (notes.length > 0) {
    text(ctx, notes.join('   ·   '), cx, cardY + cardH - 24 * s, 12 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.gold,
      weight: 700,
      outline: false,
    });
  }

  for (const button of buttons) drawMenuButton(ctx, button, s);
}

// --- shop ------------------------------------------------------------------

export interface ShopRow extends MenuButton {
  product?: Product;
  cosmetic?: Cosmetic;
  owned: boolean;
  priceLabel: string;
  /** Section heading drawn above this row, if any. */
  heading?: string;
}

export interface ShopView {
  rows: ShopRow[];
  footer: MenuButton[];
  buttons: MenuButton[];
  maxScroll: number;
}

export function layoutShop(
  viewport: Viewport,
  progress: Progress,
  prices: ReadonlyMap<string, string>,
  scroll: number,
): ShopView {
  const s = viewport.uiScale;
  const left = viewport.safe.left + 14 * s;
  const width = viewport.width - viewport.safe.left - viewport.safe.right - 28 * s;
  const listTop = viewport.safe.top + 58 * s;
  const footerH = 50 * s;
  const footerY = viewport.height - viewport.safe.bottom - footerH - 12 * s;
  const listBottom = footerY - 10 * s;

  const rowH = 76 * s;
  const gap = 8 * s;
  const headingH = 26 * s;
  // Leave the list clear of the footer note that sits above the buttons.
  const noteH = 22 * s;

  interface Entry {
    /** Section title, set on the first row of each section. */
    heading?: string;
    product?: Product;
    cosmetic?: Cosmetic;
  }

  const entries: Entry[] = [];
  const section = (heading: string, items: Entry[]): void => {
    items.forEach((item, i) => entries.push(i === 0 ? { heading, ...item } : item));
  };

  section(
    'Expansions',
    CATALOG.filter((p) => p.kind === 'pack' || p.kind === 'bundle').map((product) => ({ product })),
  );
  section(
    'Outfits',
    COSMETICS.filter((c) => c.unlock.kind !== 'default').map((cosmetic) => ({ cosmetic })),
  );
  section(
    'Support',
    CATALOG.filter((p) => p.kind === 'tip').map((product) => ({ product })),
  );

  let y = listTop;
  const rows: ShopRow[] = [];
  for (const entry of entries) {
    if (entry.heading) y += headingH;

    const owned = entry.product
      ? entry.product.grants.every((g) => progress.entitlements.has(g))
      : entry.cosmetic
        ? progress.isCosmeticUnlocked(entry.cosmetic)
        : false;

    let priceLabel: string;
    if (entry.product) {
      priceLabel = owned ? 'Owned' : (prices.get(entry.product.id) ?? entry.product.fallbackPrice);
    } else if (entry.cosmetic) {
      const unlock = entry.cosmetic.unlock;
      if (owned) priceLabel = progress.equipped === entry.cosmetic.id ? 'Worn' : 'Wear';
      else if (unlock.kind === 'shells') priceLabel = `${unlock.shells} shells`;
      else if (unlock.kind === 'stars') priceLabel = `${unlock.stars} stars`;
      else if (unlock.kind === 'entitlement') priceLabel = prices.get(unlock.id) ?? 'Buy in shop';
      else priceLabel = 'Locked';
    } else {
      continue;
    }

    rows.push({
      id: entry.product ? `buy:${entry.product.id}` : `cosmetic:${entry.cosmetic!.id}`,
      label: entry.product?.title ?? entry.cosmetic!.name,
      x: left,
      y,
      w: width,
      h: rowH,
      product: entry.product,
      cosmetic: entry.cosmetic,
      owned,
      priceLabel,
      heading: entry.heading,
    });
    y += rowH + gap;
  }

  const contentHeight = y - listTop;
  const listHeight = Math.max(60 * s, listBottom - noteH - listTop);
  const maxScroll = Math.max(0, contentHeight - listHeight);
  const offset = -Math.max(0, Math.min(maxScroll, -scroll));
  for (const row of rows) row.y += offset;

  const footerIds = [
    { id: 'restore', label: 'Restore Purchases' },
    { id: 'back', label: 'Back', primary: true },
  ];
  const footerW = (width - 8 * s) / 2;
  const footer: MenuButton[] = footerIds.map((item, i) => ({
    ...item,
    x: left + i * (footerW + 8 * s),
    y: footerY,
    w: footerW,
    h: footerH,
  }));

  const visible = rows.filter((r) => r.y + r.h > listTop - 1 && r.y < listBottom - noteH + 1);
  return { rows, footer, buttons: [...footer, ...visible], maxScroll };
}

export function drawShop(
  ctx: Ctx,
  viewport: Viewport,
  view: ShopView,
  progress: Progress,
  assets: GameAssets,
  billingLabel: string,
  notice: string | null,
): void {
  const s = viewport.uiScale;
  const left = viewport.safe.left + 14 * s;

  text(ctx, 'SHOP', left, viewport.safe.top + 18 * s, 16 * s, {
    color: PALETTE.uiEdge,
    weight: 800,
    outline: false,
  });
  drawTotals(ctx, viewport, progress, assets, viewport.safe.top + 26 * s);

  const listTop = viewport.safe.top + 58 * s;
  const listBottom = view.footer[0].y - 32 * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, listTop, viewport.width, listBottom - listTop);
  ctx.clip();

  const chipW = 84 * s;
  // Text stops well clear of the chip rather than sliding under it.
  const chipReserve = chipW + 26 * s;

  for (const row of view.rows) {
    if (row.heading) {
      text(ctx, row.heading.toUpperCase(), row.x, row.y - 16 * s, 10 * s, {
        color: PALETTE.gold,
        weight: 800,
        outline: false,
      });
    }
    panel(ctx, row, s, 0.94);
    const padX = 14 * s;
    text(ctx, row.label, row.x + padX, row.y + 12 * s, 13.5 * s, {
      color: PALETTE.uiText,
      weight: 700,
      outline: false,
      maxWidth: row.w - padX - chipReserve,
    });
    const blurb = row.product?.blurb ?? row.cosmetic?.blurb ?? '';
    for (const [i, line] of wrapText(ctx, blurb, row.w - padX - chipReserve, 10.5 * s).slice(0, 2).entries()) {
      text(ctx, line, row.x + padX, row.y + 32 * s + i * 14 * s, 10.5 * s, {
        color: PALETTE.uiTextDim,
        outline: false,
      });
    }

    const chipH = 30 * s;
    const chipX = row.x + row.w - chipW - 12 * s;
    const chipY = row.y + row.h / 2 - chipH / 2;
    const isAction = !row.owned || row.cosmetic !== undefined;
    ctx.save();
    roundRectPath(ctx, chipX, chipY, chipW, chipH, 8 * s);
    ctx.fillStyle = row.owned
      ? row.priceLabel === 'Worn'
        ? PALETTE.uiPanelLight
        : PALETTE.jungleMid
      : isAction
        ? PALETTE.clay
        : PALETTE.uiPanelLight;
    ctx.fill();
    ctx.restore();
    text(ctx, row.priceLabel, chipX + chipW / 2, chipY + chipH / 2, 11 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiText,
      weight: 700,
      outline: false,
    });
  }
  ctx.restore();

  for (const button of view.footer) drawMenuButton(ctx, button, s);

  const footerNote = notice ?? `Billing: ${billingLabel}`;
  text(ctx, footerNote, viewport.width / 2, view.footer[0].y - 17 * s, 10 * s, {
    align: 'center',
    baseline: 'middle',
    color: notice ? PALETTE.gold : alpha(PALETTE.uiTextDim, 0.8),
    outline: false,
    maxWidth: viewport.width - 40 * s,
  });
}
