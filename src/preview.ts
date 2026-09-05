/**
 * Visual asset audit page.
 *
 * Renders every generated (or supplied) asset at 3x so art can be compared
 * side by side. This is the visual half of the quality-control pass; the
 * numeric half is `npm run assets:qc`.
 */

import { loadAssets, REGISTRY, type GameAssets } from './art/assets';
import type { AnimName, Dir } from './art/procgen/character';
import type { CastId } from './art/procgen/cast';
import type { GroundKind, PropKind } from './art/procgen/tiles';
import type { ItemKind } from './art/procgen/items';
import type { VfxKind } from './art/procgen/vfx';
import type { Frames } from './art/draw';

const ZOOM = 3;

function section(title: string): HTMLElement {
  const root = document.getElementById('root');
  if (!root) throw new Error('missing #root');
  const heading = document.createElement('h2');
  heading.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  root.append(heading, row);
  return row;
}

function figure(row: HTMLElement, canvas: HTMLCanvasElement, caption: string, checker = true): void {
  const scaled = document.createElement('canvas');
  scaled.width = canvas.width * ZOOM;
  scaled.height = canvas.height * ZOOM;
  const ctx = scaled.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
  }
  if (checker) scaled.className = 'checker';

  const fig = document.createElement('figure');
  const cap = document.createElement('figcaption');
  cap.textContent = `${caption} · ${canvas.width}x${canvas.height}`;
  fig.append(scaled, cap);
  row.append(fig);
}

function framesFigure(row: HTMLElement, frames: Frames, caption: string): void {
  figure(row, frames.canvas, `${caption} · ${frames.count}f`);
}

function render(assets: GameAssets): void {
  for (const person of REGISTRY.characters.cast) {
    const id = person.id as CastId;
    const row = section(`${id} — ${person.purpose}`);
    for (const anim of Object.keys(REGISTRY.characters.animations) as AnimName[]) {
      for (const dir of REGISTRY.characters.directions as Dir[]) {
        framesFigure(row, assets.chars[id][anim][dir], `${anim} ${dir}`);
      }
    }
  }

  const groundRow = section('Ground tiles');
  for (const kind of REGISTRY.ground.kinds) {
    assets.ground[kind.id as GroundKind].forEach((canvas, i) => {
      figure(groundRow, canvas, `${kind.id} ${i + 1}`, false);
    });
  }

  const shoreRow = section('Shoreline foam');
  for (const [edge, canvas] of Object.entries(assets.shore)) figure(shoreRow, canvas, edge);

  const propRow = section('Props');
  for (const prop of REGISTRY.props) figure(propRow, assets.props[prop.id as PropKind].canvas, prop.id);

  const itemRow = section('Items');
  for (const item of REGISTRY.items.ids) figure(itemRow, assets.items[item.id as ItemKind], item.id);

  const vfxRow = section('Visual effects');
  for (const effect of REGISTRY.vfx) framesFigure(vfxRow, assets.vfx[effect.id as VfxKind], effect.id);

  const summary = section('Supplied files in use');
  const list = document.createElement('p');
  list.style.color = '#a99b81';
  list.textContent =
    assets.overrides.length === 0
      ? 'None — every asset above is generated at runtime.'
      : assets.overrides.join(', ');
  summary.append(list);
}

loadAssets().then(render).catch((error: unknown) => {
  const root = document.getElementById('root');
  if (root) root.textContent = error instanceof Error ? error.message : String(error);
});
