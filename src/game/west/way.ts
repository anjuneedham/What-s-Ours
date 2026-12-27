import { Group, type Mesh, type Object3D } from 'three';
import { Mold, ball, loft, mix, spike } from '../../actors/mold';
import type { Hunter } from '../../actors/hunter';
import { clamp, noise, rng } from '../../core/math';
import { tent } from '../../world/props';
import { REGIONS, type Region } from '../../world/regions';
import { DEEP, bed, ground, slope } from '../../world/terrain';
import type { Game } from '../game';
import type { Land } from '../state';

export type XZ = { x: number; z: number };
const STEP = 10, W = 119, IX = (v: number) => Math.round(v / STEP) + 59, XY = (i: number) => (i - 59) * STEP, gap = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A place on the way west. It stands in for `Trip` wherever the rest of the game asks a place something (`g.trip`): what is hunted here,
 * how to walk from one spot to another, where the camp is. It has none of the parts, marks and finds of the long road.
 */
export class Way {
  readonly r: Region; readonly l = { prey: 'horse' as const, hunters: ['hyena' as const] }; readonly st: Land = { step: 0, done: true, seen: true, finds: [], stones: [], signs: 0, met: true, plan: 1 };
  /** Fixed spots, by name. Those that have been walked up to are on the map. */
  at: Record<string, XZ>; private names: Record<string, string> = {}; private been = new Set<string>();
  private open = new Uint8Array(W * W); readonly props = new Group(); private folk: Hunter[] = [];
  // Asked for by the rest of the game.
  signs: XZ[] = []; finds: XZ[] = []; stones: XZ[] = []; olds: XZ[] = []; traces: XZ[] = []; kid: Hunter | null = null; ambush = false;
  constructor(readonly g: Game, id: string) {
    this.r = REGIONS[id]; const ok = (i: number, j: number) => { const x = XY(i), z = XY(j); return Math.max(Math.abs(x), Math.abs(z)) <= 565 && slope(x, z) < 0.95 && bed(x, z) > DEEP + 0.15; }; for (let k = 0; k < W * W; k++) this.open[k] = ok(k % W, (k / W) | 0) ? 1 : 0;
    this.at = Object.fromEntries(Object.entries(SPOTS[id]).map(([k, [x, z, n]]) => { if (n) this.names[k] = n; return [k, this.near1(x, z)]; })); BUILD[id]?.(this); g.scene.add(this.props);
  }
  /** The spot itself if it can be stood on, and is not steep. */
  private near1(x: number, z: number): XZ { for (let r = 0; r < 30; r += 3) for (let a = 0; a < 6.2; a += 0.7) { const p = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (slope(p.x, p.z) < 0.5 && bed(p.x, p.z) > 0.6) return p; } return { x, z }; }
  get start() { return this.at.start; } get lookout() { return this.at.brow; } get camp() { return this.at.camp; } get place() { return this.at.hide; } get lair() { return this.at.crag; } get last() { return this.at.slab; } get bed() { return this.at.beds; }
  leave() { this.g.scene.remove(this.props); this.props.traverse((o) => (o as Mesh).geometry?.dispose()); }
  prey() { return this.l.prey; } hunter() { return this.l.hunters[0]; } near(x: number, z: number, d: number) { return gap(this.camp, { x, z }) < d; }
  kin() { return this.folk; } people() { return this.folk; } done() {} seat() { return this.camp; }
  /** Nothing is given away; but where they have been goes on the map. */
  discover() { for (const k of Object.keys(this.names)) if (!this.been.has(k) && this.g.me.dist(this.at[k]) < 16) this.been.add(k); return null; }
  known(): [string, XZ][] { return [...this.been].map((k) => [this.names[k], this.at[k]]); }
  dry(p: XZ): XZ { const i0 = clamp(IX(p.x), 3, W - 4), j0 = clamp(IX(p.z), 3, W - 4); for (let r = 0; r < 14; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && this.open[(j0 + j) * W + i0 + i]) return r ? { x: XY(i0 + i), z: XY(j0 + j) } : { x: clamp(p.x, -565, 565), z: clamp(p.z, -565, 565) }; return this.start; }
  guide(who: { pos: XZ }) { let way: XZ[] = [], t = 0, to: XZ = { x: 1e9, z: 0 }; return (dt: number, p: XZ): XZ => { t -= dt; if (t < 0 || gap(to, p) > 14) { t = 2.5; to = { x: p.x, z: p.z }; way = gap(who.pos, p) < 14 ? [] : this.path(this.dry(who.pos), this.dry(p)); } while (way.length > 1 && gap(who.pos, way[0]) < 8) way.shift(); return way.length > 1 ? way[1] : { x: p.x, z: p.z }; }; }
  path(a: XZ, b: XZ): XZ[] {
    const A = IX(a.z) * W + IX(a.x), B = IX(b.z) * W + IX(b.x), from = new Int32Array(W * W).fill(-1); from[A] = A; const q = [A]; for (let h = 0; h < q.length && from[B] < 0; h++) { const i = q[h] % W, j = (q[h] / W) | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const m = (j + v) * W + i + u; if (i + u < 0 || j + v < 0 || i + u >= W || j + v >= W || from[m] >= 0 || (!this.open[m] && m !== B)) continue; from[m] = q[h]; q.push(m); } }
    if (from[B] < 0) return []; const out: XZ[] = []; for (let k = B; k !== A; k = from[k]) out.push({ x: XY(k % W), z: XY((k / W) | 0) }); return out.reverse();
  }
  boulder(m: Mold, x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, a = this.r.stone[1], b = this.r.stone[0]) { const g = ball(0, 0, 0, 1, 1, 1, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * (0.5 + 0.5 * noise(p.getX(i) * 2 + s, p.getY(i) * 2 + p.getZ(i) * 1.7 + s)); p.setXYZ(i, p.getX(i) * k * rx, p.getY(i) * k * ry, p.getZ(i) * k * rz); } g.computeVertexNormals(); m.add(g, (px, py, pz) => mix(a, b, 0.5 + noise(px * 1.7 + pz + s, py * 2.4) * 0.8), [x, y, z]); }
  put(m: Mold | Object3D, p: XZ, yaw = 0, fur = 0.25, block = 0) { const o = m instanceof Mold ? m.build(fur) : m; o.position.set(p.x, ground(p.x, p.z), p.z); o.rotation.y = yaw; this.props.add(o); if (block) this.g.flora.block(p.x, p.z, block); return o; }
  tent(p: XZ, yaw: number, s = 1) { this.put(tent(['#a5865e', '#8a6c4a', '#b89c74'][Math.abs(Math.round(p.x)) % 3], s, Math.abs(Math.round(p.x * 3 + p.z))), p, yaw, 0, 1.8 * s); }
}

/** x, z and, for what can turn up on the map, a name. +x is east, +z is south. */
const SPOTS: Record<string, Record<string, [number, number, string?]>> = {
  edge: { start: [-70, 545], brow: [-150, 385, 'The last of the hills'], row: [-75, 262, 'Horses, in a row'], ash: [38, 215], hide: [-52, 168, 'The hide'], watch: [-96, 212], camp: [178, 28, 'Muru’s fire'], mound: [214, 62], brook: [246, 8], crag: [338, -212, 'The rock in the grass'],
    s1: [40, -150, 'A cut stone'], herd: [-110, -178], s2: [-262, -196, 'A cut stone'], wrong: [-300, -330], beds: [-318, -64, 'Two pieces of bone'], s3: [-352, -148, 'A cut stone'], foot: [-452, -170], slab: [-538, -188, 'The last stone'], stripe: [-190, 440], feather: [-128, 90], hair: [122, 170], stripe2: [300, -120] },
};
/** The long line, and the short ones at one end of it: the end they are going to. `way` 1 points to the right as you look at it, -1 to the left. */
export function lineOn(m: Mold, y: number, z: number, way: number, k = 1, c = '#2b2322') { m.add(loft([[-0.52 * k, y, z, 0.034 * k, 0.03], [0, y + 0.015, z + 0.03, 0.04 * k, 0.03], [0.52 * k, y, z, 0.034 * k, 0.03]], 6, 'z'), c); for (let i = 0; i < 3; i++) { const x = way * (0.2 + i * 0.13) * k; m.add(spike([x, y + 0.01, z + 0.02], [x - way * 0.13 * k, y + 0.27 * k, z - 0.02], 0.035 * k, 0.01, 5), c); m.add(spike([x, y + 0.01, z + 0.02], [x - way * 0.13 * k, y - 0.25 * k, z + 0.03], 0.035 * k, 0.01, 5), c); } return m; }
/** A slab standing on its edge with the line cut in it, on the side that looks along +z. */
export function cutSlab(m: Mold, seed: number, way: number, tall = 1.25, deep = 1) {
  const g = ball(0, 0, 0, 1, 1, 1, 14), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 0.93 + 0.12 * noise(x * 3 + seed, y * 2.3 + z); q.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.6 * 0.92 * k, Math.sign(y) * Math.abs(y) ** 0.7 * tall * k, clamp(z * 0.62, -0.32, 0.27)); } g.computeVertexNormals();
  m.add(g, (x, y, z) => mix('#b9a89c', '#6d6462', 0.5 + noise(x * 2.4 + z, y * 2.1 + seed) * 0.8), [0, tall * 0.72, 0]); return lineOn(m, tall * 0.95, 0.27, way, deep);
}
const cutStone = (w: Way, p: XZ, yaw: number, way: number, tall = 1.25, deep = 1) => { const m = cutSlab(new Mold(), p.x, way, tall, deep); w.boulder(m, -0.8, 0.1, 0.2, 0.4, 0.3, 0.35, p.x); w.boulder(m, 0.75, 0.08, -0.2, 0.5, 0.26, 0.4, p.z); return w.put(m, p, yaw, 0.1, 0.9); };
const BUILD: Record<string, (w: Way) => void> = {
  edge(w) {
    const A = w.at, r = rng(515), R = () => r() - 0.5;
    // Blunt piles of granite along the last of the hills, like loaves somebody has left out.
    for (const [x, z] of [[-190, 372], [-112, 402], [-236, 300], [70, 330], [-330, 270], [330, -224], [350, -204], [345, -226], [-470, -120], [-560, -160], [-520, -230], [-300, -230], [-20, 420], [-120, 232]] as const) { const m = new Mold(), p = { x, z }, k = 0.8 + r() * 0.8; for (let i = 0; i < 4; i++) w.boulder(m, R() * 2.6 * k, 0.35 + i * 0.75 * k, R() * 1.8 * k, (2.2 - i * 0.42) * k, 0.62 * k, (1.7 - i * 0.3) * k, x + i * 7); w.put(m, p, r() * 6, 0.1, 2 * k); }
    // Horse skulls in a row, each with its nose to the west. Nobody made a mess here.
    { const m = new Mold(); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.95; w.boulder(m, x, 0.24, 0.12, 0.19, 0.2, 0.27, i, '#dccfb2', '#a99b7e'); m.add(loft([[x, 0.2, 0.3, 0.14, 0.12], [x, 0.14, 0.62, 0.09, 0.08], [x, 0.1, 0.82, 0.07, 0.05]], 8), '#cfc09f'); for (const s of [-1, 1]) m.add(ball(x + s * 0.12, 0.27, 0.3, 0.035, 0.04, 0.05, 7), '#1d1712'); } w.put(m, A.row, -Math.PI / 2); }
    { const m = new Mold(); for (let i = 0; i < 9; i++) { const a = i * 0.7; w.boulder(m, Math.sin(a) * 0.8, 0.07, Math.cos(a) * 0.8, 0.2, 0.15, 0.18, i); } m.add(loft([[0, 0.01, 0, 0.68], [0, 0.07, 0, 0.45]], 14), '#3a332f'); for (let i = 0; i < 6; i++) m.add(ball(R(), 0.09, R(), 0.09, 0.05, 0.07, 7), i % 2 ? '#5a4c38' : '#6d5b40'); w.put(m, A.ash, 0.4); }
    { const C = A.camp; w.tent({ x: C.x + 7, z: C.z + 3 }, -1.9, 1.05); w.tent({ x: C.x + 3.4, z: C.z + 8 }, -2.7, 0.9); const m = new Mold(); for (let i = 0; i < 11; i++) { const a = i * 0.571; w.boulder(m, Math.sin(a) * 0.95, 0.08, Math.cos(a) * 0.95, 0.24, 0.18, 0.22, i + 3); } w.put(m, C, 0); const k = new Mold(); for (const x of [-1.5, 1.5]) k.add(loft([[x, 0, 0, 0.05], [x, 1.7, 0, 0.035]], 6), '#7a5e42'); k.add(loft([[-1.6, 1.66, 0, 0.03], [1.6, 1.62, 0, 0.03]], 6, 'z'), '#7a5e42'); for (let i = 0; i < 8; i++) k.add(loft([[-1.25 + i * 0.36, 1.62, 0, 0.05, 0.02], [-1.25 + i * 0.36, 1.2, 0.02, 0.07, 0.015], [-1.25 + i * 0.36, 0.85 + r() * 0.2, 0, 0.03, 0.01]], 6), i % 2 ? '#6b2f22' : '#83402c'); w.put(k, { x: C.x - 5.4, z: C.z + 6.4 }, 0.7); }
    // One small heap of stones, a little way off, with a red one on the top.
    { const m = new Mold(); for (let i = 0; i < 26; i++) w.boulder(m, R() * 0.9, 0.1 + r() * 0.3, R() * 1.9, 0.2 + r() * 0.12, 0.15, 0.2, i); w.boulder(m, 0, 0.5, 0.1, 0.17, 0.12, 0.15, 3, '#a8432a', '#7a2f1c'); w.put(m, A.mound, 1.57); }
    // Seven stones, small and very clean, that somebody has put in order.
    { const m = new Mold(); for (let i = 0; i < 7; i++) m.add(ball((i - 3) * 0.17, 0.05, 0, 0.06 - i * 0.004, 0.045, 0.055, 9), ['#d8cdb8', '#8d5a4a', '#5a6a6e', '#c8a05a', '#e8e2d4', '#6a5a72', '#3a3a3c'][i]); w.put(m, { x: A.camp.x + 4.4, z: A.camp.z - 4.4 }, 0.6); }
    cutStone(w, A.s1, 0, -1); cutStone(w, A.s2, 0.6, -1); cutStone(w, A.s3, -0.2, -1); cutStone(w, A.slab, 0, 1, 2.05, 1.5);
  },
};
