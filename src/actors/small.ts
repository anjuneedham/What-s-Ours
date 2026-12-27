import { Bone, BufferAttribute, Group, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp } from '../core/math';
import { Mold, ball, loft, mix, skin, spike, type Paint, type Ring } from './mold';

/*
 * Bodies of the small animals, and nothing about what they do: that is in src/game/habits.ts, which only ever calls `set`, `fix` and `tick`.
 * A whole family is one skinned mesh, so it is one draw call however many of them there are.
 * To put in better models: give each part of a kind its geometry in BODIES, in metres, standing at the origin and looking along +z.
 */
export type Little = 'marmot' | 'hare' | 'whitehare' | 'fox' | 'beaver' | 'duck' | 'goose';
/** 0 to 1 unless it says otherwise. */
export interface LittlePose { /** Sitting up on the back legs. */ up: number; /** Pressed to the ground. */ low: number; /** Nose down; under nought is up. */ head: number; /** Head to one side, in radians. */ turn: number; /** Wings: folded, or beating. */ wing: number; /** Tail up. */ tail: number; stick: number }
const PARTS = ['body', 'head', 'fl', 'fr', 'bl', 'br', 'tail', 'wl', 'wr', 'stick'] as const;
type Part = (typeof PARTS)[number];
interface Body { /** Where each part turns. The body turns at its back legs. */ at: Partial<Record<Part, [number, number, number]>>; make: (add: (p: Part, g: BufferGeometry, c: Paint) => void) => void; /** Metres a stride. */ stride: number; /** They hop: front legs together, back legs together. */ hop?: boolean; size: number }
const two = (f: (s: number) => void) => { f(-1); f(1); };
const eyes = (add: (p: Part, g: BufferGeometry, c: Paint) => void, x: number, y: number, z: number, r: number) => two((s) => add('head', ball(s * x, y, z, r, r, r, 6), '#120c08'));
const leg = (x: number, y: number, z: number, r: number, foot: number): BufferGeometry => mergeGeometries([loft([[x, y, z, r * 1.5, r * 1.9], [x, y * 0.5, z, r, r * 1.1], [x, r * 0.6, z + 0.005, r * 0.8, r * 0.8]], 6), ball(x, r * 0.55, z + foot * 0.4, r * 0.95, r * 0.55, foot, 6)].map((g) => { g.deleteAttribute('uv'); return g; }))!;
const hare = (back: string, belly: string, tip: string): Body => ({
  size: 1.2, stride: 0.55, hop: true, at: { body: [0, 0.13, -0.12], head: [0, 0.23, 0.13], fl: [-0.045, 0.13, 0.1], fr: [0.045, 0.13, 0.1], bl: [-0.06, 0.14, -0.12], br: [0.06, 0.14, -0.12], tail: [0, 0.18, -0.24] },
  make: (add) => {
    const P: Paint = (_x, y) => mix(belly, back, (y - 0.08) * 9); add('body', loft([[0, 0.17, -0.25, 0.03], [0, 0.18, -0.2, 0.085, 0.095], [0, 0.185, -0.08, 0.095, 0.105], [0, 0.17, 0.05, 0.075, 0.085], [0, 0.19, 0.13, 0.055, 0.065], [0, 0.22, 0.17, 0.03]], 9), P);
    add('head', loft([[0, 0.24, 0.12, 0.035], [0, 0.265, 0.16, 0.052, 0.055], [0, 0.26, 0.21, 0.042, 0.043], [0, 0.245, 0.25, 0.022, 0.022]], 8), P); two((s) => { add('head', loft([[s * 0.02, 0.3, 0.15, 0.014, 0.01], [s * 0.035, 0.37, 0.12, 0.022, 0.008], [s * 0.045, 0.45, 0.09, 0.004]], 6), back); add('head', ball(s * 0.045, 0.445, 0.093, 0.009, 0.02, 0.008, 5), tip); }); eyes(add, 0.045, 0.27, 0.185, 0.011);
    add('fl', leg(-0.045, 0.13, 0.1, 0.017, 0.035), P); add('fr', leg(0.045, 0.13, 0.1, 0.017, 0.035), P); add('bl', leg(-0.06, 0.14, -0.1, 0.028, 0.075), P); add('br', leg(0.06, 0.14, -0.1, 0.028, 0.075), P); add('tail', ball(0, 0.2, -0.265, 0.03, 0.035, 0.03, 7), '#efe9dc');
  } });
const bird = (B: { back: string; breast: string; head: string; bill: string; neck: number; size: number; ring?: string }): Body => ({
  size: B.size, stride: 0.3, at: { body: [0, 0.1, 0], head: [0, 0.14, 0.15], fl: [-0.05, 0.08, 0.02], fr: [0.05, 0.08, 0.02], tail: [0, 0.13, -0.2], wl: [-0.07, 0.16, 0.05], wr: [0.07, 0.16, 0.05] },
  make: (add) => {
    const n = B.neck; add('body', loft([[0, 0.14, -0.25, 0.02], [0, 0.13, -0.17, 0.07, 0.055], [0, 0.11, -0.03, 0.105, 0.09], [0, 0.11, 0.1, 0.09, 0.085], [0, 0.13, 0.18, 0.045, 0.05], [0, 0.15, 0.2, 0.02]], 9), (_x, y, z) => mix(B.breast, B.back, (y - 0.1) * 14 - z * 1.5));
    add('head', loft([[0, 0.12, 0.14, 0.045], [0, 0.16 + n * 0.3, 0.17, 0.03], [0, 0.17 + n * 0.8, 0.17, 0.026], [0, 0.18 + n, 0.18, 0.036], [0, 0.185 + n, 0.215, 0.034], [0, 0.18 + n, 0.24, 0.015]], 8), (_x, y) => (B.ring && y > 0.14 + n * 0.3 && y < 0.165 + n * 0.45 ? mix(B.ring, B.ring, 0) : mix(B.head, B.head, 0)));
    add('head', loft([[0, 0.177 + n, 0.225, 0.02, 0.014], [0, 0.17 + n, 0.265, 0.02, 0.008], [0, 0.168 + n, 0.29, 0.01, 0.004]], 6), B.bill); eyes(add, 0.031, 0.195 + n, 0.205, 0.007);
    two((s) => { const L: Part = s < 0 ? 'wl' : 'wr'; add(L, loft([[s * 0.07, 0.16, 0.04, 0.012, 0.09], [s * 0.22, 0.17, 0.03, 0.01, 0.085], [s * 0.36, 0.17, 0.0, 0.008, 0.06], [s * 0.48, 0.17, -0.05, 0.004, 0.012]], 6, 'z'), (x) => mix(B.back, '#3b3630', Math.abs(x) * 2.1)); add(s < 0 ? 'fl' : 'fr', leg(s * 0.05, 0.08, 0.0, 0.009, 0.032), B.bill); });
    add('tail', loft([[0, 0.14, -0.2, 0.05, 0.018], [0, 0.155, -0.31, 0.03, 0.008]], 6), B.back);
  } });
const BODIES: Record<Little, Body> = {
  marmot: {
    size: 1.25, stride: 0.34, at: { body: [0, 0.09, -0.12], head: [0, 0.17, 0.15], fl: [-0.06, 0.1, 0.1], fr: [0.06, 0.1, 0.1], bl: [-0.07, 0.09, -0.12], br: [0.07, 0.09, -0.12], tail: [0, 0.1, -0.24] },
    make: (add) => {
      const P: Paint = (_x, y, z) => mix('#c08f52', '#8a6a42', (y - 0.09) * 6 + Math.sin(z * 60) * 0.12); add('body', loft([[0, 0.12, -0.26, 0.03], [0, 0.13, -0.2, 0.1, 0.085], [0, 0.14, -0.06, 0.12, 0.105], [0, 0.145, 0.07, 0.1, 0.09], [0, 0.16, 0.16, 0.07, 0.07], [0, 0.17, 0.2, 0.03]], 10), P);
      add('head', loft([[0, 0.17, 0.14, 0.05], [0, 0.19, 0.19, 0.062, 0.058], [0, 0.185, 0.245, 0.048, 0.045], [0, 0.17, 0.28, 0.026, 0.026]], 9), (_x, y, z) => mix(y > 0.2 ? '#4a3826' : '#a88152', '#2c2018', z > 0.265 ? 0.8 : 0)); two((s) => add('head', ball(s * 0.052, 0.225, 0.185, 0.015, 0.018, 0.01, 6), '#7a5a38')); eyes(add, 0.045, 0.205, 0.235, 0.01); add('head', ball(0, 0.158, 0.283, 0.009, 0.012, 0.005, 5), '#efe3c0');
      for (const [p, x, z] of [['fl', -0.06, 0.1], ['fr', 0.06, 0.1], ['bl', -0.075, -0.12], ['br', 0.075, -0.12]] as const) add(p, leg(x, 0.09, z, 0.024, 0.04), '#8a6540'); add('tail', loft([[0, 0.11, -0.24, 0.03], [0, 0.09, -0.32, 0.035], [0, 0.07, -0.4, 0.012]], 7), '#6a4c30');
    } },
  hare: hare('#8d7454', '#d8cbb2', '#1c1613'), whitehare: hare('#e8e8e6', '#f6f6f4', '#2a2624'),
  fox: {
    size: 1.15, stride: 0.72, at: { body: [0, 0.3, -0.16], head: [0, 0.4, 0.24], fl: [-0.05, 0.28, 0.16], fr: [0.05, 0.28, 0.16], bl: [-0.055, 0.29, -0.2], br: [0.055, 0.29, -0.2], tail: [0, 0.34, -0.3] },
    make: (add) => {
      const P: Paint = (_x, y) => mix('#e6d3b8', '#b9602a', (y - 0.24) * 14); add('body', loft([[0, 0.33, -0.31, 0.03], [0, 0.33, -0.24, 0.07, 0.08], [0, 0.33, -0.05, 0.07, 0.085], [0, 0.33, 0.12, 0.078, 0.095], [0, 0.37, 0.22, 0.058, 0.07], [0, 0.4, 0.27, 0.03]], 10), P);
      add('head', loft([[0, 0.4, 0.22, 0.04], [0, 0.43, 0.28, 0.062, 0.058], [0, 0.425, 0.33, 0.05, 0.046], [0, 0.405, 0.39, 0.022, 0.02], [0, 0.4, 0.44, 0.011, 0.01]], 9), (_x, y, z) => (y < 0.405 ? mix('#efe4d0', '#efe4d0', 0) : mix('#b9602a', '#a4521f', (z - 0.3) * 5))); add('head', ball(0, 0.402, 0.445, 0.012, 0.01, 0.01, 6), '#15100d'); eyes(add, 0.036, 0.437, 0.35, 0.009); two((s) => add('head', loft([[s * 0.036, 0.465, 0.285, 0.026, 0.012], [s * 0.046, 0.51, 0.28, 0.018, 0.009], [s * 0.052, 0.55, 0.275, 0.003]], 6), (_x, y) => mix('#b9602a', '#231812', (y - 0.49) * 22)));
      for (const [p, x, z] of [['fl', -0.05, 0.16], ['fr', 0.05, 0.16], ['bl', -0.055, -0.21], ['br', 0.055, -0.21]] as const) add(p, leg(x, 0.29, z, 0.019, 0.036), (_x, y) => mix('#2a1b14', '#b05a28', (y - 0.12) * 8)); add('tail', loft([[0, 0.34, -0.29, 0.025], [0, 0.3, -0.4, 0.055], [0, 0.24, -0.54, 0.062], [0, 0.2, -0.65, 0.035], [0, 0.18, -0.7, 0.006]], 8), (_x, _y, z) => mix('#b05a28', '#f0e8da', (-0.56 - z) * 14));
    } },
  beaver: {
    size: 1.1, stride: 0.36, at: { body: [0, 0.12, -0.16], head: [0, 0.2, 0.2], fl: [-0.08, 0.1, 0.14], fr: [0.08, 0.1, 0.14], bl: [-0.1, 0.1, -0.16], br: [0.1, 0.1, -0.16], tail: [0, 0.1, -0.33], stick: [0, 0.17, 0.36] },
    make: (add) => {
      const P: Paint = (_x, y) => mix('#8a6238', '#4d331f', (y - 0.06) * 6); add('body', loft([[0, 0.13, -0.36, 0.04], [0, 0.17, -0.28, 0.14, 0.13], [0, 0.2, -0.1, 0.17, 0.16], [0, 0.18, 0.08, 0.14, 0.125], [0, 0.19, 0.2, 0.09, 0.085], [0, 0.2, 0.25, 0.04]], 10), P);
      add('head', loft([[0, 0.2, 0.18, 0.06], [0, 0.22, 0.25, 0.08, 0.072], [0, 0.21, 0.32, 0.062, 0.056], [0, 0.195, 0.365, 0.034, 0.034]], 9), P); two((s) => add('head', ball(s * 0.066, 0.27, 0.24, 0.016, 0.018, 0.01, 6), '#3a2616')); eyes(add, 0.056, 0.24, 0.31, 0.009); add('head', ball(0, 0.212, 0.372, 0.018, 0.013, 0.01, 6), '#17100c'); add('head', ball(0, 0.17, 0.362, 0.013, 0.018, 0.006, 5), '#c8792c');
      for (const [p, x, z, r] of [['fl', -0.08, 0.14, 0.024], ['fr', 0.08, 0.14, 0.024], ['bl', -0.1, -0.16, 0.034], ['br', 0.1, -0.16, 0.034]] as const) add(p, leg(x, 0.1, z, r, 0.05), '#3a2718'); add('tail', loft([[0, 0.1, -0.32, 0.045, 0.03], [0, 0.07, -0.42, 0.085, 0.014], [0, 0.05, -0.56, 0.085, 0.011], [0, 0.045, -0.64, 0.04, 0.007]], 8), '#2b2420'); add('stick', loft([[-0.5, 0.17, 0.36, 0.017], [0.55, 0.18, 0.34, 0.012]], 5, 'z'), '#c9a878');
    } },
  duck: bird({ back: '#7c6a54', breast: '#b7a48a', head: '#23493a', bill: '#c9a23c', neck: 0.05, size: 1.15, ring: '#e8e2d2' }), goose: bird({ back: '#7a7062', breast: '#c2b8a6', head: '#6a5d4e', bill: '#d9853a', neck: 0.17, size: 1.55 }),
};
const REST: LittlePose = { up: 0, low: 0, head: 0, turn: 0, wing: 0, tail: 0, stick: 0 }, STILL = 'still';
const cache = new Map<string, { g: BufferGeometry; inv: Matrix4[] }>();

/** One family. `ground` is anything that belongs to the place and does not move, such as the earth outside a burrow; it is drawn with them. */
export class Litter {
  group = new Group(); private mesh: SkinnedMesh; private roots: Group[] = []; private bones: Record<Part, Bone>[] = []; private ph: number[] = []; private now: LittlePose[] = []; private want: LittlePose[] = []; private v: number[] = [];
  constructor(readonly kind: Little, readonly n: number, still?: Mold, at: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }) {
    const B = BODIES[kind], all: Bone[] = [], inv: Matrix4[] = [];
    for (let i = 0; i < n; i++) {
      const root = new Group(), b = {} as Record<Part, Bone>, c = B.at.body!; for (const p of PARTS) { b[p] = new Bone(); const q = B.at[p] ?? c; if (p === 'body') { b.body.position.set(...c); root.add(b.body); } else { b[p].position.set(q[0] - c[0], q[1] - c[1], q[2] - c[2]); b.body.add(b[p]); } all.push(b[p]); inv.push(new Matrix4().makeTranslation(-q[0], -q[1], -q[2])); }
      root.scale.setScalar(B.size * (1 - (i % 3) * 0.06)); root.rotation.order = 'YXZ'; this.group.add(root); this.roots.push(root); this.bones.push(b); this.ph.push(i * 1.7); this.now.push({ ...REST }); this.want.push({ ...REST }); this.v.push(0);
    }
    const floor = new Bone(); floor.position.set(at.x, at.y, at.z); this.group.add(floor); all.push(floor); inv.push(new Matrix4());
    let own = cache.get(kind); if (!own) { const L: BufferGeometry[] = []; B.make((p, g, paint) => { const m = new Mold(); m.add(g, paint); L.push(bound(m.parts[0], PARTS.indexOf(p))); }); own = { g: mergeGeometries(L), inv: [] }; cache.set(kind, own); }
    const G: BufferGeometry[] = []; for (let i = 0; i < n; i++) { const g = own.g.clone(), s = g.attributes.skinIndex; for (let k = 0; k < s.count; k++) s.setX(k, s.getX(k) + i * PARTS.length); G.push(g); } if (still?.parts.length) G.push(bound(mergeGeometries(still.parts), n * PARTS.length));
    this.mesh = new SkinnedMesh(mergeGeometries(G), skin(0.35)); this.mesh.name = STILL + kind; this.mesh.bind(new Skeleton(all, inv), new Matrix4()); this.mesh.boundingSphere = new Sphere(new Vector3(), 4); this.mesh.receiveShadow = true; this.group.add(this.mesh); this.at = at;
  }
  private at: { x: number; y: number; z: number };
  /** Where one of them is and how it stands. `speed` moves the legs. */
  set(i: number, x: number, y: number, z: number, yaw: number, speed: number, pose: Partial<LittlePose>, pitch = 0) { const r = this.roots[i]; r.position.set(x, y, z); r.rotation.y = yaw; r.rotation.x = pitch; this.v[i] = speed; this.want[i] = { ...REST, ...pose }; }
  /** Out of sight: down a hole, or under water. */
  hide(i: number, on: boolean) { this.roots[i].visible = !on; if (on) this.roots[i].position.set(this.at.x, this.at.y - 6, this.at.z); }
  private t = 0;
  tick(dt: number) {
    this.t += dt;
    const B = BODIES[this.kind], c = this.mesh.boundingSphere!; let far = 3; c.center.set(this.at.x, this.at.y, this.at.z); for (const r of this.roots) if (r.visible) far = Math.max(far, r.position.distanceTo(c.center) + 1.5); c.radius = far;
    for (let i = 0; i < this.n; i++) {
      const b = this.bones[i], p = this.now[i], w = this.want[i], v = this.v[i]; for (const k of Object.keys(p) as (keyof LittlePose)[]) p[k] = damp(p[k], w[k], k === 'turn' ? 5 : 9, dt); this.ph[i] += (v / B.stride) * dt * Math.PI * (B.hop ? 1.2 : 2); const h = this.ph[i], a = Math.min(1, v / 1.2) * (B.hop ? 0.9 : 0.6), s = Math.sin(h), q = B.hop ? 0 : Math.PI, y0 = B.at.body![1];
      b.body.position.y = y0 * (1 - p.low * 0.45) + (B.hop ? Math.max(0, s) * 0.12 * a : Math.abs(s) * 0.012 * a) + p.up * 0.05; b.body.rotation.x = -p.up * 1.25 + (B.hop ? Math.cos(h) * 0.28 * a : 0);
      b.head.rotation.x = p.up * 1.15 + p.head * 0.9 + p.low * 0.2; b.head.rotation.y = p.turn; b.fl.rotation.x = Math.sin(h) * a + p.up * 0.7 - p.low * 1.1; b.fr.rotation.x = Math.sin(h + q) * a + p.up * 0.7 - p.low * 1.1; b.bl.rotation.x = Math.sin(h + q + (B.hop ? Math.PI : 0)) * a + p.up * 1.25 + p.low * 0.6; b.br.rotation.x = Math.sin(h + (B.hop ? Math.PI : 0)) * a + p.up * 1.25 + p.low * 0.6;
      b.tail.rotation.x = p.tail * 0.9 + p.up * 0.8; b.stick.scale.setScalar(Math.max(0.001, p.stick)); if (B.at.wl) { const f = Math.sin(this.t * 17 + i * 1.3) * 0.75 * p.wing, fold = 1 - p.wing; b.wl.rotation.set(0, fold * 1.35, -f); b.wr.rotation.set(0, -fold * 1.35, f); b.wl.scale.setScalar(1 - fold * 0.45); b.wr.scale.setScalar(1 - fold * 0.45); }
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
}
/** Everything in this piece goes with one bone. */
function bound(g: BufferGeometry, bone: number) { const n = g.attributes.position.count, a = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = bone; w[i * 4] = 1; } g.setAttribute('skinIndex', new BufferAttribute(a, 4)); g.setAttribute('skinWeight', new BufferAttribute(w, 4)); return g; }
/** Earth thrown out of a hole. */
export const mound = (m: Mold, x: number, y: number, z: number, yaw: number) => { m.add(ball(x - Math.sin(yaw) * 0.25, y, z - Math.cos(yaw) * 0.25, 0.75, 0.2, 0.7, 9), '#7d6748'); m.add(ball(x + Math.sin(yaw) * 0.32, y + 0.08, z + Math.cos(yaw) * 0.32, 0.2, 0.13, 0.17, 8), '#1c140e'); };
/** A house of sticks and mud at the edge of the water, and what is stacked up beside it. */
export const lodge = (m: Mold, pile: Ring) => {
  m.add(loft([[0, -0.6, 0, 2.3], [0, 0.35, 0, 1.75], [0, 0.95, 0, 1], [0, 1.25, 0, 0.3]], 11), '#54422f'); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.5 + (i % 7) * 0.26, y = 1.25 - r * 0.42, t = a + 1.2 + (i % 5) * 0.25; m.add(spike([Math.sin(a) * r - Math.sin(t) * 0.7, y - 0.12, Math.cos(a) * r - Math.cos(t) * 0.7], [Math.sin(a) * r + Math.sin(t) * 0.7, y + 0.18, Math.cos(a) * r + Math.cos(t) * 0.7], 0.05, 0.05, 4), i % 3 ? '#8a7458' : '#c9b08a'); }
  for (let i = 0; i < 9; i++) m.add(spike([pile[0] - 0.6, pile[1] + 0.05 + Math.floor(i / 4) * 0.08, pile[2] + (i % 4) * 0.11], [pile[0] + 0.7, pile[1] + 0.07 + Math.floor(i / 4) * 0.08, pile[2] + (i % 4) * 0.11 + (i % 3) * 0.05], 0.04, 0, 5), '#d9c096');
};
