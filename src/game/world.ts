/**
 * Runtime representation of an arena: baked ground, placed props, collision,
 * and the reachability query levels use to place spawns safely.
 */

import { TILE } from '../art/palette';
import type { GameAssets } from '../art/assets';
import type { GroundKind, PropKind } from '../art/procgen/tiles';
import { Rng } from '../core/rng';
import type { AreaDef } from './arena';

export interface PropInstance {
  kind: PropKind;
  /** World position of the prop's base (bottom-centre of its sprite). */
  x: number;
  y: number;
  canvas: HTMLCanvasElement;
  collide: { rx: number; ry: number } | null;
}

const GROUND_ORDER: GroundKind[] = ['grass', 'grassDark', 'sand', 'path', 'water', 'stone', 'deck', 'wall'];

/** Ground kinds an actor cannot walk through. */
const SOLID_GROUND: ReadonlySet<GroundKind> = new Set<GroundKind>(['water', 'wall']);

export class World {
  readonly def: AreaDef;
  readonly props: PropInstance[] = [];

  private readonly kinds: Uint8Array;
  private readonly variants: Uint8Array;
  private readonly assets: GameAssets;

  /**
   * Blocking props bucketed by tile.
   *
   * Collision runs several times per entity per frame, and a linear scan over
   * every prop was the hottest loop in the game. Bucketing keeps each test to
   * the handful of props that could actually overlap.
   */
  private readonly propGrid = new Map<number, PropInstance[]>();
  private propReach = 1;

  constructor(def: AreaDef, assets: GameAssets) {
    this.def = def;
    this.assets = assets;
    this.kinds = new Uint8Array(def.w * def.h);
    this.variants = new Uint8Array(def.w * def.h);

    const rng = new Rng(def.seed);
    for (let ty = 0; ty < def.h; ty++) {
      for (let tx = 0; tx < def.w; tx++) {
        const i = ty * def.w + tx;
        this.kinds[i] = GROUND_ORDER.indexOf(def.ground(tx, ty));
        this.variants[i] = rng.int(0, 2);
      }
    }

    this.placeProps(rng);
    this.buildPropGrid();
  }

  get widthPx(): number {
    return this.def.w * TILE;
  }

  get heightPx(): number {
    return this.def.h * TILE;
  }

  groundAt(tx: number, ty: number): GroundKind {
    if (tx < 0 || ty < 0 || tx >= this.def.w || ty >= this.def.h) return 'wall';
    return GROUND_ORDER[this.kinds[ty * this.def.w + tx]];
  }

  // --- prop placement ------------------------------------------------------

  private placeProps(rng: Rng): void {
    const def = this.def;
    const add = (kind: PropKind, tx: number, ty: number) => {
      const sprite = this.assets.props[kind];
      this.props.push({
        kind,
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        canvas: sprite.canvas,
        collide: sprite.collide,
      });
    };

    for (const placement of def.props) add(placement.kind, placement.tx, placement.ty);

    // The player's landing spot, and anything the arena placed by hand.
    const keepClear: Array<{ tx: number; ty: number; r: number }> = [
      { tx: def.start.tx, ty: def.start.ty, r: 3 },
      ...def.props.map((p) => ({ tx: p.tx, ty: p.ty, r: 1.6 })),
    ];

    for (const spec of def.scatter) {
      const region = spec.region ?? { x0: 1, y0: 1, x1: def.w - 2, y1: def.h - 2 };
      let placed = 0;
      // Bounded attempts: a dense region should not spin forever looking for room.
      for (let attempt = 0; attempt < spec.count * 24 && placed < spec.count; attempt++) {
        const tx = rng.range(region.x0, region.x1);
        const ty = rng.range(region.y0, region.y1);
        if (!spec.on.includes(this.groundAt(Math.floor(tx), Math.floor(ty)))) continue;
        if (keepClear.some((c) => Math.hypot(c.tx - tx, c.ty - ty) < c.r)) continue;

        const kind = rng.pick(spec.kinds);
        add(kind, tx, ty);
        // Blocking scenery reserves its own space so routes never get walled off.
        if (this.assets.props[kind].collide) keepClear.push({ tx, ty, r: 1.1 });
        placed++;
      }
    }

    // Painter's algorithm: props are drawn back to front by their base line.
    this.props.sort((a, b) => a.y - b.y);
  }

  private buildPropGrid(): void {
    let maxRx = 1;
    for (const prop of this.props) {
      if (!prop.collide) continue;
      maxRx = Math.max(maxRx, prop.collide.rx, prop.collide.ry);
      const key = this.cellKey(Math.floor(prop.x / TILE), Math.floor(prop.y / TILE));
      const bucket = this.propGrid.get(key);
      if (bucket) bucket.push(prop);
      else this.propGrid.set(key, [prop]);
    }
    // How many cells out a query must look to catch the widest prop.
    this.propReach = Math.ceil((maxRx + 16) / TILE);
  }

  private cellKey(cx: number, cy: number): number {
    return cy * 4096 + cx;
  }

  // --- collision -----------------------------------------------------------

  /** True if a circle at (x, y) overlaps solid ground, the border, or a prop. */
  isBlocked(x: number, y: number, r: number): boolean {
    const def = this.def;
    const minTx = Math.floor((x - r) / TILE);
    const maxTx = Math.floor((x + r) / TILE);
    const minTy = Math.floor((y - r) / TILE);
    const maxTy = Math.floor((y + r) / TILE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (tx < 1 || ty < 1 || tx >= def.w - 1 || ty >= def.h - 1) return true;
        if (SOLID_GROUND.has(this.groundAt(tx, ty))) return true;
      }
    }

    const cx = Math.floor(x / TILE);
    const cy = Math.floor(y / TILE);
    const reach = this.propReach;
    for (let gy = cy - reach; gy <= cy + reach; gy++) {
      for (let gx = cx - reach; gx <= cx + reach; gx++) {
        const bucket = this.propGrid.get(this.cellKey(gx, gy));
        if (!bucket) continue;
        for (const prop of bucket) {
          const collide = prop.collide;
          if (!collide) continue;
          const rx = collide.rx + r;
          const ry = collide.ry + r;
          const dx = x - prop.x;
          if (dx > rx || dx < -rx) continue;
          const dy = y - prop.y;
          if (dy > ry || dy < -ry) continue;
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) < 1) return true;
        }
      }
    }
    return false;
  }

  /**
   * Moves an entity, resolving each axis independently so it slides along
   * obstacles instead of sticking to them.
   */
  moveWithCollision(entity: { x: number; y: number; radius: number }, dx: number, dy: number): void {
    let movedX = false;
    let movedY = false;
    if (dx !== 0 && !this.isBlocked(entity.x + dx, entity.y, entity.radius)) {
      entity.x += dx;
      movedX = true;
    }
    if (dy !== 0 && !this.isBlocked(entity.x, entity.y + dy, entity.radius)) {
      entity.y += dy;
      movedY = true;
    }

    // Corner slip. Axis-separated resolution alone leaves anyone walking
    // straight at an obstacle stuck dead against it, with no lateral input to
    // slide on. Nudging sideways lets them round a hut or a rock the way a
    // player expects.
    const slip = (primary: number): number => Math.max(0.6, Math.abs(primary) * 1.2);
    if (dx !== 0 && dy === 0 && !movedX) {
      const amount = slip(dx);
      for (const offset of [amount, -amount]) {
        if (!this.isBlocked(entity.x, entity.y + offset, entity.radius)) {
          entity.y += offset;
          break;
        }
      }
    }
    if (dy !== 0 && dx === 0 && !movedY) {
      const amount = slip(dy);
      for (const offset of [amount, -amount]) {
        if (!this.isBlocked(entity.x + offset, entity.y, entity.radius)) {
          entity.x += offset;
          break;
        }
      }
    }
  }

  /** Nearest walkable spot to (x, y); used to rescue entities from bad spawns. */
  findOpenSpot(x: number, y: number, r: number): { x: number; y: number } {
    if (!this.isBlocked(x, y, r)) return { x, y };
    for (let ring = 1; ring <= 12; ring++) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * ring * TILE * 0.6;
        const py = y + Math.sin(a) * ring * TILE * 0.6;
        if (!this.isBlocked(px, py, r)) return { x: px, y: py };
      }
    }
    return { x, y };
  }

  // --- reachability --------------------------------------------------------

  /**
   * Tiles an actor of the given radius can walk to from a starting point.
   *
   * Spawns are chosen from this set. Generated arenas can leave a pocket walled
   * off behind rock, and an enemy spawned in one would make a "defeat them all"
   * objective impossible to finish — a flood fill is the only honest way to
   * rule that out.
   */
  reachableTiles(fromX: number, fromY: number, radius: number): number[] {
    const def = this.def;
    const walkable = (tx: number, ty: number): boolean =>
      !this.isBlocked(tx * TILE + TILE / 2, ty * TILE + TILE / 2, radius);

    const startTx = Math.floor(fromX / TILE);
    const startTy = Math.floor(fromY / TILE);
    const seen = new Uint8Array(def.w * def.h);
    const out: number[] = [];
    const queue: number[] = [];

    const push = (tx: number, ty: number) => {
      if (tx < 0 || ty < 0 || tx >= def.w || ty >= def.h) return;
      const i = ty * def.w + tx;
      if (seen[i]) return;
      seen[i] = 1;
      if (!walkable(tx, ty)) return;
      out.push(i);
      queue.push(i);
    };

    push(startTx, startTy);
    // If the exact start tile is blocked, seed from its immediate neighbours.
    if (out.length === 0) {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        push(startTx + dx, startTy + dy);
      }
    }

    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const tx = i % def.w;
      const ty = Math.floor(i / def.w);
      push(tx + 1, ty);
      push(tx - 1, ty);
      push(tx, ty + 1);
      push(tx, ty - 1);
    }
    return out;
  }

  tileCentre(index: number): { x: number; y: number } {
    const tx = index % this.def.w;
    const ty = Math.floor(index / this.def.w);
    return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
  }

  // --- rendering -----------------------------------------------------------

  /** Draws the ground layer covering the given world-space rectangle. */
  drawGround(ctx: CanvasRenderingContext2D, viewX: number, viewY: number, viewW: number, viewH: number): void {
    const def = this.def;
    const minTx = Math.max(0, Math.floor(viewX / TILE));
    const maxTx = Math.min(def.w - 1, Math.floor((viewX + viewW) / TILE));
    const minTy = Math.max(0, Math.floor(viewY / TILE));
    const maxTy = Math.min(def.h - 1, Math.floor((viewY + viewH) / TILE));

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const i = ty * def.w + tx;
        const kind = GROUND_ORDER[this.kinds[i]];
        ctx.drawImage(this.assets.ground[kind][this.variants[i]], tx * TILE, ty * TILE);
      }
    }

    // Foam where water meets land, drawn on the water side of the boundary.
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (this.groundAt(tx, ty) !== 'water') continue;
        const x = tx * TILE;
        const y = ty * TILE;
        if (this.groundAt(tx, ty - 1) !== 'water') ctx.drawImage(this.assets.shore.n, x, y);
        if (this.groundAt(tx, ty + 1) !== 'water') ctx.drawImage(this.assets.shore.s, x, y);
        if (this.groundAt(tx - 1, ty) !== 'water') ctx.drawImage(this.assets.shore.w, x, y);
        if (this.groundAt(tx + 1, ty) !== 'water') ctx.drawImage(this.assets.shore.e, x, y);
      }
    }
  }
}
