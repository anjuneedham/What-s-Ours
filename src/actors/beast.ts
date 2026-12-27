import { Bone, BufferAttribute, BufferGeometry, Color, Group, Matrix4, Object3D, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, noise, rng, smooth } from '../core/math';
import { coat, furred, thin } from './fur';
import { Mold, ball, loft, mix, skin, spike, type Paint, type Ring } from './mold';

export type Kind = 'wolf' | 'hyena' | 'cat' | 'deer' | 'moose' | 'mammoth' | 'calf' | 'bear' | 'lion' | 'horse' | 'rhino' | 'bison' | 'ibex';
export interface Stats { hp: number; walk: number; run: number; head: number; body: number; len: number; meat: number; name: string }
export const STATS: Record<Kind, Stats> = {
  wolf: { hp: 90, walk: 1.5, run: 7.4, head: 0.24, body: 0.36, len: 0.4, meat: 1, name: 'Wolf' },
  hyena: { hp: 62, walk: 1.6, run: 6.4, head: 0.28, body: 0.42, len: 0.42, meat: 1, name: 'Cave hyena' },
  cat: { hp: 130, walk: 1.7, run: 8, head: 0.32, body: 0.46, len: 0.5, meat: 2, name: 'Scimitar cat' },
  deer: { hp: 46, walk: 1.2, run: 8.2, head: 0.27, body: 0.42, len: 0.45, meat: 3, name: 'Red deer' },
  moose: { hp: 230, walk: 1.4, run: 8.6, head: 0.46, body: 0.78, len: 0.8, meat: 5, name: 'Broad-fronted moose' },
  bear: { hp: 495, walk: 1.3, run: 7, head: 0.38, body: 0.68, len: 0.65, meat: 5, name: 'Cave bear' },
  lion: { hp: 210, walk: 1.7, run: 8.4, head: 0.36, body: 0.54, len: 0.58, meat: 2, name: 'Cave lion' },
  horse: { hp: 66, walk: 1.4, run: 9, head: 0.29, body: 0.5, len: 0.55, meat: 4, name: 'Steppe horse' },
  rhino: { hp: 832, walk: 1.3, run: 8, head: 0.6, body: 1.1, len: 1.0, meat: 7, name: 'Elasmotherium' },
  bison: { hp: 190, walk: 1.1, run: 7.8, head: 0.42, body: 0.72, len: 0.75, meat: 6, name: 'Steppe bison' },
  ibex: { hp: 58, walk: 1.1, run: 7.6, head: 0.27, body: 0.42, len: 0.42, meat: 3, name: 'Ibex' },
  mammoth: { hp: 1e9, walk: 1.5, run: 7.2, head: 0.95, body: 1.6, len: 1.3, meat: 0, name: 'Steppe mammoth' },
  calf: { hp: 1e9, walk: 1.5, run: 5, head: 0.4, body: 0.7, len: 0.55, meat: 0, name: 'Calf' },
};

interface Shape {
  legTop: number; torso: Ring[]; neckAt: [number, number, number]; neck: Ring[]; headAt: [number, number, number]; head: Ring[];
  legs: { f: [number, number]; b: [number, number]; r: number; foot: number }; tail: Ring[]; tailAt: [number, number, number];
  paint: Paint; legPaint: Paint; fur: number; stride: number; headRest: number;
}

/** Rings through the given ones, so a body curves between them instead of bending at each. */
function flow(R: Ring[], k: number): Ring[] {
  const at = (i: number) => { const g = R[Math.max(0, Math.min(R.length - 1, i))]; return [g[0], g[1], g[2], g[3], g[4] ?? g[3]]; }, out: Ring[] = [];
  for (let i = 0; i < R.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let q = 0; q < k; q++) { const t = q / k; out.push(b.map((_, j) => { const v = 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); return j > 2 ? Math.max(v, Math.min(b[j], c[j]) * 0.9) : v; }) as unknown as Ring); } }
  out.push(at(R.length - 1) as unknown as Ring); return out;
}
/** Length of hair, marking (see fur.ts) and pale tips, by where on the animal. `u` runs 0..1 from the back of the part to its front. */
type Where = 'torso' | 'neck' | 'head' | 'leg' | 'tail' | 'trunk';
type Hair = (w: Where, x: number, y: number, z: number, u: number, up: number) => [number, number, number];
const ridge = (x: number, up: number, w: number) => smooth(w * 1.6, w * 0.4, Math.abs(x)) * smooth(0.1, 0.5, up);
const HAIR: Record<Exclude<Kind, 'calf'>, { f: Hair; scale: number }> = {
  wolf: { scale: 1, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.04 + 0.03 * smooth(0.5, 1, u), up > -0.2 ? 1 : 0, 0.7] : w === 'neck' ? [0.078 * smooth(1.05, 0.6, u), up > 0 ? 1 : 0, 0.7] : w === 'tail' ? [0.03 + 0.05 * Math.sin(Math.min(1, u * 1.1) * 3.1), 1, 0.5] : w === 'head' ? [u < 0.3 ? 0.034 : 0.007 + 0.014 * smooth(0.55, 0.3, u), 0, 0.5] : [0.01 + 0.02 * smooth(0.4, 0, u), 0, 0.5]) },
  hyena: { scale: 1.1, f: (w, x, _y, _z, u, up) => (w === 'torso' ? [0.018 + 0.1 * ridge(x, up, 0.06) * smooth(0.25, 0.7, u), 2, 0.4] : w === 'neck' ? [0.022 + 0.12 * ridge(x, up, 0.06), 2, 0.4] : w === 'tail' ? [0.045, 0, 0.3] : w === 'head' ? [0.007, 0, 0.3] : [0.009, u < 0.45 ? 2 : 0, 0.3]) },
  cat: { scale: 1.3, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.013 + (up < -0.4 ? 0.012 : 0), 0, 0.5] : w === 'neck' ? [0.02, 0, 0.5] : w === 'head' ? [u < 0.4 ? 0.013 : 0.005, 0, 0.3] : w === 'tail' ? [0.018, 0, 0.4] : [0.007, 0, 0.3]) },
  lion: { scale: 1.2, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.015 + (up < -0.4 ? 0.02 : 0), 0, 0.5] : w === 'neck' ? [0.038 + 0.03 * smooth(0.3, -0.6, up), 0, 0.6] : w === 'head' ? [u < 0.3 ? 0.03 : 0.006, 0, 0.3] : w === 'tail' ? [u > 0.75 ? 0.05 : 0.01, u > 0.75 ? 4 : 0, 0.1] : [0.008, 0, 0.3]) },
  bear: { scale: 0.75, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.072 + (up < -0.3 ? 0.03 : 0), 4, 0.6] : w === 'neck' ? [0.085, 4, 0.6] : w === 'head' ? [u < 0.4 ? 0.045 : 0.01, 0, 0.5] : w === 'tail' ? [0.05, 0, 0.4] : [0.05 * smooth(0.95, 0.5, u) + 0.014, 0, 0.3]) },
  deer: { scale: 1.2, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.014, 0, 0.5] : w === 'neck' ? [0.02 + 0.06 * smooth(0.35, -0.4, up) * smooth(1, 0.5, u), 4, 0.5] : w === 'head' ? [0.005, 0, 0.3] : w === 'tail' ? [0.03, 0, 0.6] : [0.006 + 0.01 * smooth(0.4, 0, u), 0, 0.3]) },
  moose: { scale: 0.8, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.032 + 0.06 * smooth(0.55, 0.85, u) * smooth(-0.2, 0.8, up), 4, 0.5] : w === 'neck' ? [0.055 + 0.09 * smooth(-0.2, -0.8, up), 4, 0.5] : w === 'head' ? [u < 0.3 ? 0.03 : 0.012, 0, 0.3] : w === 'tail' ? [0.03, 0, 0.3] : [0.02 * smooth(0.6, 0.1, u) + 0.008, 0, 0.4]) },
  horse: { scale: 1.2, f: (w, x, _y, _z, u, up) => (w === 'torso' ? [0.013 + (up < -0.5 ? 0.014 : 0), 0, 0.3] : w === 'neck' ? [0.012 + 0.11 * ridge(x, up, 0.035), ridge(x, up, 0.05) > 0.05 ? 5 : 0, 0.1] : w === 'head' ? [u < 0.18 && up > 0.5 ? 0.06 : 0.006, 0, 0.2] : w === 'tail' ? [0.03 + 0.05 * u, 0, 0.1] : [0.007 + 0.022 * smooth(0.78, 0.88, u) * smooth(1, 0.92, u), 0, 0.2]) },
  rhino: { scale: 0.55, f: (w, x, _y, _z, u, up) => (w === 'torso' ? [0.075 + 0.05 * smooth(0, -0.6, up) + 0.06 * ridge(x, up, 0.3) * smooth(0.4, 0.75, u), 4, 0.5] : w === 'neck' ? [0.11, 4, 0.5] : w === 'head' ? [u < 0.35 ? 0.05 : 0.014, 0, 0.4] : w === 'tail' ? [u > 0.6 ? 0.1 : 0.03, 0, 0.3] : [0.05 * smooth(0.8, 0.3, u) + 0.01, 0, 0.3]) },
  bison: { scale: 0.75, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.02 + 0.09 * smooth(0.5, 0.8, u), u > 0.55 ? 4 : 0, 0.5] : w === 'neck' ? [0.1 + 0.08 * smooth(-0.1, -0.8, up), 4, 0.5] : w === 'head' ? [u < 0.45 ? 0.08 : 0.02, 4, 0.3] : w === 'tail' ? [u > 0.7 ? 0.08 : 0.012, 0, 0.2] : [0.06 * smooth(0.6, 0.1, u) + 0.008, 0, 0.3]) },
  ibex: { scale: 1.2, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.022, 0, 0.5] : w === 'neck' ? [0.03, 4, 0.5] : w === 'head' ? [u > 0.5 && up < -0.5 ? 0.05 : 0.007, 0, 0.3] : w === 'tail' ? [0.025, 0, 0.4] : [0.008, 0, 0.3]) },
  mammoth: { scale: 0.36, f: (w, _x, _y, _z, u, up) => (w === 'torso' ? [0.2 + 0.16 * smooth(0.3, -0.7, up), 4, 0.6] : w === 'neck' ? [0.24, 4, 0.6] : w === 'head' ? [0.05 + 0.2 * smooth(0.55, 0.95, up) * smooth(0.9, 0.5, u), 4, 0.6] : w === 'tail' ? [0.07, 0, 0.4] : w === 'trunk' ? [0.035, 0, 0.4] : [0.16 * smooth(0.95, 0.5, u) + 0.03, 4, 0.4]) },
};
/** Built once per kind and seed; the skeleton is each animal's own. */
const hides = new Map<string, { hide: BufferGeometry; fur: BufferGeometry }>();

export class BeastModel {
  root = new Group(); body = new Group(); neck = new Group(); head = new Group(); jaw = new Group(); tail = new Group(); private tail2 = new Group();
  private legs: { up: Object3D; lo: Object3D; ft: Object3D; front: boolean; walk: number; trot: number }[] = [];
  trunk: Object3D[] = [];
  /** Centre of the skull, for hit tests. */
  skull = new Object3D();
  private ph = Math.random() * 6; private t = Math.random() * 20;
  private sh: Shape; private flopNow = 0; private speed0 = 0; private look = 0;
  pose = { crouch: 0, headDown: 0, headUp: 0, jaw: 0, lie: 0, flop: 0, rear: 0, limp: 0, trunk: 0, wag: 0, swing: 0 };
  private bones: Object3D[] = []; private parts: BufferGeometry[] = []; private furry: BufferGeometry[] = [];

  constructor(readonly kind: Kind, seed = 1) {
    const like = kind === 'calf' ? 'mammoth' : kind, key = kind + (seed % 3), old = hides.get(key), r = rng((seed % 3) * 77 + kind.length), sh = (this.sh = SHAPES[like]), H = sh.legTop, q = sh.legs.r, uL = H * 0.48, fL = H * 0.4;
    const joint = (o: Object3D, to: Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); to.add(o); this.bones.push(o); return this.bones.length - 1; };
    const B = joint(this.body, this.root, 0, H, 0), N = joint(this.neck, this.body, ...sh.neckAt), Hd = joint(this.head, this.neck, ...sh.headAt), Jw = joint(this.jaw, this.head, 0, -sh.head[1][3] * 0.28, 0.02), Tl = joint(this.tail, this.body, ...sh.tailAt); { const g = sh.tail[sh.tail.length >> 1]; joint(this.tail2, this.tail, g[0], g[1], g[2]); }
    this.neck.rotation.order = this.head.rotation.order = 'YXZ'; this.skull.position.set(0, 0.02, sh.head[Math.min(2, sh.head.length - 1)][2]); this.head.add(this.skull);
    const legB: number[][] = []; for (const [front, side, walk, trot] of [[true, 1, 0.25, 0], [true, -1, 0.75, 0.5], [false, 1, 0, 0.5], [false, -1, 0.5, 1]] as const) { const [x, z] = front ? sh.legs.f : sh.legs.b, up = new Group(), lo = new Group(), ft = new Group(); legB.push([joint(up, this.body, side * x, -0.02 * H, z), joint(lo, up, 0, -uL, 0), joint(ft, lo, 0, -fL, front ? 0 : -H * 0.03)]); this.legs.push({ up, lo, ft, front, walk, trot }); }
    if (this.big) { let to: Object3D = this.head; for (let i = 0; i < 6; i++) { const g = new Group(); joint(g, to, 0, i ? -0.36 : -0.16, i ? 0 : 0.5); this.trunk.push(g); to = g; } }
    this.root.updateMatrixWorld(true); const inv = this.bones.map((b) => b.matrixWorld.clone().invert());
    if (!old) {
      const hair = HAIR[like], k: [number, number, number][] = [[0, 0, 0]], up1 = new Vector3();
      /** Flesh: a loft in one joint's space, easing into its neighbours, with hair on it. */
      const flesh = (R: Ring[], n: number, seg: number, b: number, paint: Paint, w: Where, ease?: (x: number, y: number, z: number, u: number) => [number, number, number][] , bulge?: (p: Vector3, u: number) => void) => {
        const F = flow(R, n), g = loft(F, seg), p = g.attributes.position, rows = F.length, U = new Float32Array(p.count), v = new Vector3(); for (let i = 0; i < p.count; i++) U[i] = i >= rows * seg ? (i === rows * seg ? 0 : 1) : Math.floor(i / seg) / (rows - 1); if (bulge) { for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); bulge(v, U[i]); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
        this.lay(g, b, paint, (i) => { v.fromBufferAttribute(p, i); return ease ? ease(v.x, v.y, v.z, U[i]) : k; }, (i) => { v.fromBufferAttribute(p, i); up1.fromBufferAttribute(g.attributes.normal, i); return hair.f(w, v.x, v.y, v.z, U[i], up1.y); });
      };
      const T = sh.torso, zs = T.map((g) => g[2]), z0 = zs[0], z1 = zs[zs.length - 1], big = this.big, W = Math.max(...T.map((g) => g[3]));
      // Shoulder and haunch stand out from the barrel, the spine shows, the belly tucks up toward the back legs.
      flesh(T, 4, 22, B, sh.paint, 'torso', undefined, (p) => { const s = Math.sign(p.x), f = (p.z - z0) / (z1 - z0), hau = Math.exp(-(((p.z - sh.legs.b[1] - 0.04 * H) / (0.2 * H)) ** 2)), sho = Math.exp(-(((p.z - sh.legs.f[1]) / (0.19 * H)) ** 2)), low = smooth(0.1 * W, -0.9 * W, p.y - T[3][1]); const side = smooth(0.3 * W, 0.9 * W, Math.abs(p.x)); p.x += s * side * W * (0.1 * hau + 0.09 * sho - 0.05 * Math.exp(-(((f - 0.38) / 0.1) ** 2))); if (!big) p.y += low * W * 0.24 * Math.exp(-(((f - 0.27) / 0.14) ** 2)); });
      { const n0 = sh.neck[0][2], n1 = sh.neck[sh.neck.length - 1][2]; flesh(sh.neck, 4, 18, N, sh.paint, 'neck', (_x, _y, z) => { const f = clamp((z - n0) / (n1 - n0)), a = smooth(0.45, 0, f) * 0.75, c = smooth(0.62, 1, f) * 0.6; return [[B, a, 0], [N, 1 - a - c, 0], [Hd, c, 0]]; }); }
      flesh(sh.head, 4, 18, Hd, HEADPAINT[like], 'head', undefined, (p) => { const L = sh.head[sh.head.length - 1][2], f = p.z / L, r0 = sh.head[1][3]; if (big) return; const s = Math.sign(p.x); p.x += s * r0 * (0.16 * Math.exp(-(((f - 0.08) / 0.16) ** 2)) * smooth(0.25 * r0, -0.35 * r0, p.y) - 0.1 * Math.exp(-(((f - 0.55) / 0.14) ** 2)) * smooth(-0.2 * r0, 0.4 * r0, p.y)); if (p.y > r0 * 0.3) p.y -= r0 * 0.1 * Math.exp(-(((f - 0.52) / 0.12) ** 2)); });
      { const n = sh.tail.length; flesh(sh.tail, 3, 9, Tl, kind === 'horse' ? '#2b1f17' : sh.paint, 'tail', (_x, _y, _z, u) => { const a = smooth(0.35, 0.65, u) * (n > 2 ? 1 : 0); return [[Tl, 1 - a, 0], [Tl + 1, a, 0]]; }); }
      this.legs.forEach((l, i) => {
        const side = i % 2 ? -1 : 1, [b0, b1, b2] = legB[i], P = sh.legPaint, foot = sh.legs.foot; let R: Ring[];
        if (big) R = [[0, 0.5, 0, q * 1.05, q * 1.35], [0, 0.1, 0, q * 1.2, q * 1.3], [0, -uL * 0.6, 0, q * 0.95], [0, -uL, 0, q * 0.84], [0, -uL - H * 0.2, 0, q * 0.76], [0, -uL - H * 0.42, 0, q * 0.84], [0, -uL - H * 0.49, 0.02, q * 0.95], [0, -uL - H * 0.505, 0.02, q * 0.8]];
        else if (l.front) R = [[-side * q * 1.1, H * 0.3, 0, q * 0.3, q * 0.6], [-side * q * 0.75, H * 0.2, 0, q * 1.1, q * 1.7], [-side * q * 0.3, 0, 0, q * 1.3, q * 1.95], [0, -uL * 0.5, 0.01, q * 0.95, q * 1.3], [0, -uL * 0.9, 0.01, q * 0.66, q * 0.78], [0, -uL - H * 0.02, 0.012, q * 0.72, q * 0.84], [0, -uL - H * 0.1, 0.004, q * 0.55, q * 0.62], [0, -uL - H * 0.3, 0, q * 0.46, q * 0.54], [0, -uL - H * 0.4, -0.004, q * 0.56, q * 0.66], [0, -uL - H * 0.455, foot * 0.28, q * 0.68, foot * 0.36], [0, -uL - H * 0.49, foot * 0.42, q * 0.8, foot * 0.46], [0, -uL - H * 0.503, foot * 0.42, q * 0.74, foot * 0.44]];
        else R = [[-side * q * 1.1, H * 0.27, 0.02, q * 0.3, q * 0.7], [-side * q * 0.7, H * 0.18, 0.02, q * 1.15, q * 2], [-side * q * 0.3, 0, 0.02, q * 1.5, q * 2.45], [0, -uL * 0.45, 0.03, q * 1.15, q * 1.75], [0, -uL * 0.85, 0.0, q * 0.74, q * 1.05], [0, -uL - H * 0.05, -H * 0.05, q * 0.6, q * 0.82], [0, -uL - H * 0.13, -H * 0.092, q * 0.56, q * 0.74], [0, -uL - H * 0.2, -H * 0.076, q * 0.48, q * 0.56], [0, -uL - H * 0.32, -H * 0.048, q * 0.45, q * 0.52], [0, -uL - H * 0.41, -H * 0.03, q * 0.55, q * 0.66], [0, -uL - H * 0.46, foot * 0.14, q * 0.68, foot * 0.36], [0, -uL - H * 0.492, foot * 0.28, q * 0.8, foot * 0.46], [0, -uL - H * 0.505, foot * 0.28, q * 0.74, foot * 0.44]];
        flesh(R, 2, big ? 14 : 12, b0, (x, y, z) => { const c = (P as (x: number, y: number, z: number) => Color)(x, y > -uL ? y : y + uL, z); return y > 0 && !big ? c.lerp((sh.paint as (x: number, y: number, z: number) => Color)(x, y, z), smooth(0, H * 0.2, y)) : c; }, 'leg', (_x, y) => { const a = smooth(H * 0.02, H * 0.26, y) * 0.8, k1 = smooth(-uL + H * 0.07, -uL - H * 0.05, y), k2 = smooth(-uL - fL + H * 0.05, -uL - fL - H * 0.02, y); return [[B, a, 0], [b0, (1 - a) * (1 - k1), 0], [b1, k1 * (1 - k2), 0], [b2, k2, 0]]; });
        const m = new Mold(), hoof = like === 'deer' || like === 'moose' || like === 'horse' || like === 'bison' || like === 'ibex', base = -H * 0.505 + fL; if (big) for (let e = -1; e < 2; e++) m.add(ball(e * q * 0.42, base + 0.05, q * 0.82, q * 0.2, q * 0.17, q * 0.12, 7), '#8a7c68'); else if (hoof) m.add(loft([[0, base + H * 0.045, foot * 0.36, q * 0.66, foot * 0.36], [0, base + 0.002, foot * 0.46, q * 0.86, foot * 0.5]], 10), '#1c1512'); else for (let e = -1.5; e < 2; e++) { m.add(ball(e * q * 0.36, base + q * 0.24, foot * (l.front ? 0.78 : 0.64) - Math.abs(e) * q * 0.14, q * 0.21, q * 0.24, q * 0.36, 7), mix('#3a2c20', '#a08a68', like === 'bear' || like === 'rhino' ? 0.15 : 0.55).getStyle()); if (like === 'bear') m.add(spike([e * q * 0.36, base + q * 0.24, foot * 0.92], [e * q * 0.38, base + 0.01, foot * 1.16], 0.012), '#cbb894'); }
        m.parts.length && this.solid(m, b2);
      });
      const x = new Mold(); this.extras(x, r); if (x.parts.length) this.solid(x, B); const h = new Mold(); this.headExtras(h); this.solid(h, Hd); const jm = new Mold(); this.makeJaw(jm); this.solid(jm, Jw);
      if (big) { const S = 6, R: Ring[] = [[0, 0.1, -0.02, 0.23, 0.24]]; for (let i = 0; i <= S * 3; i++) R.push([0, -i * 0.12, 0, lerp(0.23, 0.08, i / (S * 3)), lerp(0.24, 0.085, i / (S * 3))]); flesh(R, 1, 14, this.bones.indexOf(this.trunk[0]), (_x, y) => mix('#5a3d2a', '#33210f', 0.5 + Math.sin(y * 52) * 0.35), 'trunk', (_x, y) => { const f = clamp(-y / 0.36, 0, 5), i = Math.min(4, Math.floor(f)), a = smooth(0.72, 1, f - i), b = this.bones.indexOf(this.trunk[0]); return [[b + i, 1 - a, 0], [b + i + 1, a, 0]]; }); }
      const hide = mergeGeometries(this.parts), src = mergeGeometries(this.furry), H3 = src.attributes.aH, C = new Vector3(); let n = 0; const fur = furred(src, () => { C.fromBufferAttribute(H3 as BufferAttribute, n++); return [C.x, C.y, C.z]; }, hair.scale); fur.setAttribute('skinIndex', src.attributes.skinIndex); fur.setAttribute('skinWeight', src.attributes.skinWeight); hides.set(key, { hide, fur });
    }
    const g = hides.get(key)!, sk = new Skeleton(this.bones as Bone[], inv), sphere = new Sphere(new Vector3(0, H * 0.9, 0), H * 1.9 + 0.6); this.parts = []; this.furry = [];
    const a = new SkinnedMesh(g.hide, skin(Math.min(0.5, sh.fur * 0.7))), b = new SkinnedMesh(g.fur, coat()); for (const m of [a, b]) { m.bind(sk, new Matrix4()); m.boundingSphere = sphere; m.receiveShadow = true; this.root.add(m); } a.castShadow = true; thin(b, like === 'mammoth' || like === 'rhino' ? 2 : 1);
    if (kind === 'calf') this.root.scale.setScalar(0.42);
  }
  /** Put a piece into the one skin: `ease` gives bones and weights, `hair` its coat. */
  private lay(g: BufferGeometry, bone: number, paint: Paint, ease: (i: number) => [number, number, number][], hair?: (i: number) => [number, number, number]) {
    const p = g.attributes.position, n = p.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), c = new Float32Array(n * 3), f = new Float32Array(n * 3), k = typeof paint === 'string' ? new Color(paint) : null;
    for (let i = 0; i < n; i++) { const e = ease(i); if (e.length === 1) { si[i * 4] = bone; sw[i * 4] = 1; } else e.forEach(([b, w], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = w; }); const q = k ?? (paint as (x: number, y: number, z: number) => Color)(p.getX(i), p.getY(i), p.getZ(i)); c.set([q.r, q.g, q.b], i * 3); if (hair) f.set(hair(i), i * 3); }
    if (!g.attributes.color) g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4)); g.applyMatrix4(this.bones[bone].matrixWorld); this.parts.push(g); if (hair) { const h = g.clone(); h.setAttribute('aH', new BufferAttribute(f, 3)); this.furry.push(h); }
  }
  private solid(m: Mold, bone: number) { this.lay(mergeGeometries(m.parts), bone, '#fff', () => [[bone, 1, 0]]); }
  private get big() { return this.kind === 'mammoth' || this.kind === 'calf'; }

  private extras(m: Mold, r: () => number) {
    const k = this.kind, T = this.sh.torso;
    // The skirt: long guard hair hung in curtains below the shell of the coat.
    if (this.big) for (let i = 0; i < 440; i++) {
      const z = lerp(-1.9, 1.1, r()), s = i % 2 ? 1 : -1, a = 1.0 + r() * 0.95, q = Math.max(1, T.findIndex((g) => g[2] > z)), A = T[q - 1], B = T[q], f = clamp((z - A[2]) / (B[2] - A[2])), rx = lerp(A[3], B[3], f), ry = lerp(A[4]!, B[4]!, f), x = s * Math.sin(a) * rx, y = lerp(A[1], B[1], f) + Math.cos(a) * ry, l = 0.62 + r() * 0.62;
      m.add(loft([[x, y + 0.1, z, 0.03, 0.02], [x * 1.05 + s * 0.05, y - l * 0.45, z - 0.04, 0.06, 0.022], [x * 1.03 + s * 0.04, y - l, z - 0.09, 0.004]], 4), mix(i % 3 ? '#4a2b16' : '#24140a', '#a0683a', r() * 0.9).getStyle());
    }
    if (k === 'moose') for (let i = 0; i < 34; i++) { const z = 0.75 + r() * 0.3, x = (r() - 0.5) * 0.1; m.add(loft([[x, 0.0, z, 0.02], [x * 1.3, -0.2, z - 0.02, 0.025, 0.012], [x, -0.36 - r() * 0.16, z - 0.04, 0.003]], 4), mix('#2c1c12', '#5b3f2a', r()).getStyle()); }
  }
  private headExtras(m: Mold) {
    const eye = (x: number, y: number, z: number, s: number, c: string) => { for (const q of [-1, 1]) { m.add(ball(q * x, y, z, s, s, s, 8), c); m.add(ball(q * (x + s * 0.55), y, z + s * 0.45, s * 0.55, s * 0.6, s * 0.55, 6), '#0a0605'); } };
    const ear = (x: number, y: number, z: number, h: number, w: number, c: string, out = 0.3) => { for (const q of [-1, 1]) m.add(loft([[q * x, y, z, w, w * 0.4], [q * (x + h * out * 0.5), y + h * 0.5, z - 0.01, w * 0.85, w * 0.32], [q * (x + h * out), y + h, z - 0.02, w * 0.1, w * 0.08]], 7), c); };
    switch (this.kind) {
      case 'wolf': eye(0.045, 0.045, 0.1, 0.014, '#d9a23a'); ear(0.055, 0.085, 0.01, 0.12, 0.042, '#5a5246'); m.add(ball(0, 0.012, 0.29, 0.024, 0.02, 0.02, 8), '#15100d'); break;
      case 'hyena': eye(0.06, 0.05, 0.11, 0.015, '#4a3018'); for (const q of [-1, 1]) m.add(ball(q * 0.085, 0.125, 0.0, 0.045, 0.055, 0.02, 9), '#5a4430'); m.add(ball(0, 0.02, 0.27, 0.036, 0.03, 0.025, 8), '#14100d'); break;
      case 'cat':
        eye(0.06, 0.05, 0.12, 0.018, '#c8b13c'); for (const q of [-1, 1]) m.add(ball(q * 0.085, 0.12, 0.0, 0.04, 0.045, 0.018, 9), '#8a6a40'); m.add(ball(0, 0.03, 0.262, 0.03, 0.022, 0.02, 8), '#6a4038');
        for (const q of [-1, 1]) { m.add(spike([q * 0.038, -0.02, 0.235], [q * 0.036, -0.145, 0.222], 0.015, 0), '#efe6d0'); m.add(ball(q * 0.045, -0.005, 0.225, 0.034, 0.032, 0.04, 8), '#d9c49c'); }
        break;
      case 'bear': eye(0.085, 0.085, 0.17, 0.018, '#2a170c'); for (const q of [-1, 1]) m.add(ball(q * 0.14, 0.2, 0.0, 0.055, 0.06, 0.025, 9), '#3a281c'); m.add(ball(0, 0.03, 0.42, 0.045, 0.036, 0.03, 8), '#120d0a'); break;
      case 'lion': eye(0.07, 0.06, 0.14, 0.02, '#c89a34'); for (const q of [-1, 1]) { m.add(ball(q * 0.1, 0.14, 0.0, 0.045, 0.05, 0.02, 9), '#a07b48'); m.add(ball(q * 0.045, 0.0, 0.26, 0.042, 0.036, 0.045, 8), '#eadbb8'); m.add(spike([q * 0.032, -0.02, 0.275], [q * 0.032, -0.065, 0.27], 0.01, 0), '#efe6d0'); } m.add(ball(0, 0.035, 0.305, 0.034, 0.025, 0.02, 8), '#5a342c');
        break;
      case 'horse': eye(0.062, 0.06, 0.12, 0.019, '#1e120b'); ear(0.045, 0.1, -0.01, 0.12, 0.03, '#8d6f4b', 0.25); m.add(ball(0, -0.01, 0.43, 0.052, 0.055, 0.04, 9), '#3a2a20'); break;
      case 'rhino': {
        eye(0.2, 0.12, 0.3, 0.028, '#22140c'); ear(0.16, 0.24, -0.05, 0.2, 0.06, '#4d3626', 0.5); m.add(ball(0, -0.1, 0.78, 0.15, 0.13, 0.1, 10), '#4a382b');
        m.add(ball(0, 0.27, 0.3, 0.17, 0.12, 0.2, 10), '#3b2c22'); m.add(loft([[0, 0.28, 0.3, 0.155, 0.17], [0, 0.55, 0.37, 0.12, 0.13], [0, 0.95, 0.53, 0.085, 0.09], [0, 1.35, 0.78, 0.045, 0.05], [0, 1.62, 1.02, 0.008]], 12), (_x, y) => mix('#2e241d', '#8f7a5c', clamp(y / 1.6) + noise(y * 16, 3) * 0.12));
        break;
      }
      case 'bison': eye(0.125, 0.06, 0.16, 0.021, '#1c110b'); ear(0.14, 0.09, -0.02, 0.1, 0.045, '#3a281c', 2.2); m.add(ball(0, -0.03, 0.46, 0.075, 0.06, 0.04, 9), '#17100c');
        for (const q of [-1, 1]) m.add(loft([[q * 0.11, 0.13, -0.01, 0.06], [q * 0.27, 0.14, 0.0, 0.052], [q * 0.4, 0.22, 0.03, 0.036], [q * 0.44, 0.35, 0.05, 0.008]], 8), (x) => mix('#6b5d4c', '#1d1713', Math.abs(x) * 2.4 - 0.2)); break;
      case 'ibex': eye(0.05, 0.05, 0.09, 0.015, '#b98f3a'); ear(0.05, 0.05, -0.03, 0.09, 0.028, '#8a7152', 1.6); m.add(ball(0, 0.0, 0.29, 0.026, 0.02, 0.02, 8), '#2a1f18');
        for (const q of [-1, 1]) { const R: Ring[] = []; for (let i = 0; i <= 9; i++) { const a = (i / 9) * 2.5; R.push([q * (0.03 + i * 0.013), 0.08 + Math.sin(a) * 0.34, 0.33 * Math.cos(a) - 0.33, lerp(0.036, 0.008, i / 9) * (i % 2 ? 1.14 : 1)]); } m.add(loft(R, 7), (x, y) => mix('#5d4f3d', '#8d7c62', 0.5 + noise(x * 30, y * 26) * 0.5)); } break;
      case 'deer': eye(0.052, 0.045, 0.1, 0.017, '#2a1a10'); ear(0.055, 0.08, -0.01, 0.15, 0.038, '#8a6242', 1.2); m.add(ball(0, 0.0, 0.33, 0.028, 0.022, 0.02, 8), '#1a1310');
        for (const q of [-1, 1]) { const c = '#a78a62'; m.add(loft([[q * 0.035, 0.09, 0, 0.018], [q * 0.12, 0.28, -0.1, 0.017], [q * 0.24, 0.52, -0.12, 0.014], [q * 0.22, 0.75, 0.0, 0.005]], 6), c); m.add(spike([q * 0.05, 0.13, -0.02], [q * 0.08, 0.26, 0.17], 0.013), c); m.add(spike([q * 0.15, 0.35, -0.11], [q * 0.2, 0.48, 0.1], 0.013), c); m.add(spike([q * 0.235, 0.55, -0.11], [q * 0.36, 0.72, -0.12], 0.012), c); }
        break;
      case 'moose': eye(0.095, 0.08, 0.16, 0.024, '#22140c'); ear(0.1, 0.12, -0.03, 0.24, 0.06, '#4a3424', 1.2); m.add(ball(0, -0.035, 0.66, 0.095, 0.1, 0.09, 10), '#4d3a2c'); for (const q of [-1, 1]) m.add(ball(q * 0.05, -0.01, 0.735, 0.02, 0.026, 0.015, 7), '#120c08');
        for (const q of [-1, 1]) {
          const c = (x: number, y: number) => mix('#7a6040', '#cbb48c', Math.abs(x) * 0.6 + noise(x * 8, y * 9) * 0.3);
          m.add(loft([[q * 0.07, 0.14, 0.02, 0.04], [q * 0.35, 0.2, -0.04, 0.038], [q * 0.72, 0.26, -0.06, 0.045, 0.05], [q * 0.95, 0.36, -0.06, 0.24, 0.035], [q * 1.2, 0.56, -0.04, 0.38, 0.03], [q * 1.38, 0.78, -0.02, 0.3, 0.022], [q * 1.45, 0.9, 0, 0.12, 0.012]], 12, 'z'), c);
          for (let i = 0; i < 8; i++) { const u = i / 7, z = lerp(-0.42, 0.4, u); m.add(spike([q * (1.3 + Math.sin(u * 3.1) * 0.12), 0.68 + Math.sin(u * 3.1) * 0.15, z], [q * (1.42 + Math.sin(u * 3.1) * 0.2), 1.02 + Math.sin(u * 3.1) * 0.24, z * 1.4], 0.034), '#d5c19c'); }
          for (let i = 0; i < 2; i++) m.add(spike([q * (0.85 + i * 0.15), 0.36 + i * 0.1, 0.18], [q * (0.95 + i * 0.12), 0.5 + i * 0.12, 0.55], 0.034), '#d5c19c');
        }
        break;
      case 'mammoth': case 'calf': {
        eye(0.4, 0.12, 0.34, 0.042, '#4a2c14');
        for (const q of [-1, 1]) {
          m.add(ball(q * 0.4, 0.2, 0.33, 0.1, 0.05, 0.1, 8), '#4a2f1c');
          m.add(loft([[q * 0.45, 0.32, 0, 0.13, 0.05], [q * 0.6, 0.18, -0.06, 0.18, 0.045], [q * 0.65, -0.05, -0.08, 0.13, 0.035], [q * 0.62, -0.2, -0.08, 0.03, 0.02]], 9, 'z'), '#4d3220');
          if (this.kind === 'mammoth') {
            const pts: Ring[] = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = u * 2.5; pts.push([q * (0.24 + Math.sin(u * Math.PI * 0.85) * 0.52), -0.38 - Math.sin(a * 0.95) * 0.95 + u * u * 1.05, 0.42 + Math.sin(a * 0.72) * 1.75, lerp(0.125, 0.02, u ** 1.6)]); }
            m.add(loft(pts, 10), (x, y) => mix('#e9dcc0', '#b69b6c', 0.35 + noise(x * 14, y * 14) * 0.4));
          }
        }
      }
    }
  }
  private makeJaw(m: Mold) {
    const k = this.kind;
    if (k === 'wolf') m.add(loft([[0, 0, 0, 0.045, 0.02], [0, -0.012, 0.12, 0.03, 0.018], [0, -0.008, 0.24, 0.014, 0.01]], 8), '#8f8470');
    else if (k === 'hyena') m.add(loft([[0, -0.01, 0, 0.065, 0.03], [0, -0.025, 0.13, 0.046, 0.028], [0, -0.02, 0.23, 0.026, 0.014]], 8), '#6d5338');
    else if (k === 'cat') m.add(loft([[0, -0.01, 0, 0.065, 0.03], [0, -0.035, 0.13, 0.05, 0.03], [0, -0.045, 0.215, 0.03, 0.028]], 8), '#d3bd94');
    else if (k === 'deer') m.add(loft([[0, 0, 0, 0.04, 0.02], [0, -0.01, 0.2, 0.022, 0.014], [0, -0.004, 0.29, 0.012, 0.008]], 8), '#a58562');
    else if (k === 'moose') m.add(loft([[0, -0.02, 0, 0.09, 0.05], [0, -0.07, 0.3, 0.055, 0.035], [0, -0.09, 0.58, 0.05, 0.03]], 8), '#5a4433');
    else if (k === 'bison') m.add(loft([[0, -0.03, 0, 0.1, 0.05], [0, -0.09, 0.22, 0.07, 0.045], [0, -0.09, 0.42, 0.05, 0.03]], 8), '#2c1d14');
    else if (k === 'ibex') m.add(loft([[0, 0, 0, 0.038, 0.02], [0, -0.01, 0.16, 0.024, 0.015], [0, -0.006, 0.26, 0.014, 0.009]], 8), '#8d7455');
    else if (k === 'bear') m.add(loft([[0, 0, 0, 0.12, 0.05], [0, -0.03, 0.2, 0.07, 0.035], [0, -0.02, 0.38, 0.04, 0.02]], 8), '#4a3425');
    else if (k === 'lion') m.add(loft([[0, -0.01, 0, 0.075, 0.035], [0, -0.035, 0.15, 0.058, 0.035], [0, -0.035, 0.265, 0.035, 0.024]], 8), '#e0cda4');
    else if (k === 'horse') m.add(loft([[0, 0, 0, 0.055, 0.04], [0, -0.03, 0.2, 0.034, 0.025], [0, -0.03, 0.41, 0.032, 0.02]], 8), '#8a6c49');
    else if (k === 'rhino') m.add(loft([[0, -0.05, 0, 0.18, 0.1], [0, -0.13, 0.35, 0.13, 0.08], [0, -0.17, 0.76, 0.12, 0.05]], 8), '#463429');
    else m.add(loft([[0, -0.15, 0.1, 0.2, 0.15], [0, -0.33, 0.32, 0.12, 0.12], [0, -0.4, 0.5, 0.06, 0.05]], 8), '#4a2f1c');
    if (k === 'wolf' || k === 'hyena' || k === 'cat' || k === 'lion') for (const q of [-1, 1]) m.add(spike([q * 0.018, 0, 0.2], [q * 0.018, 0.035, 0.205], 0.007), '#efe6d0');
  }

  animate(dt: number, speed: number) {
    const p = this.pose, S = this.sh; this.t += dt;
    this.speed0 = damp(this.speed0, speed, 6, dt); const v = this.speed0, gallop = this.big ? 0 : smooth(4.2, 6.2, v), trot = this.big ? 0 : smooth(1.9, 3, v), mv = clamp(speed / (this.big ? 1.2 : 1));
    this.ph += dt * speed * S.stride + (speed > 0.05 ? dt * 1.2 : 0); const TAU = Math.PI * 2, cyc = this.ph / TAU;
    const amp = lerp(lerp(0.36, 0.46, trot), 0.82, gallop) * mv * (this.big ? 0.8 : 1), duty = lerp(lerp(0.64, 0.5, trot), 0.36, gallop), k9 = this.kind === 'wolf' || this.kind === 'hyena' || this.kind === 'cat' || this.kind === 'lion' || this.kind === 'bear';
    this.flopNow = damp(this.flopNow, p.flop, 5, dt);
    const lie = Math.max(p.lie, this.flopNow), drop = lerp(0, 1, lie) * (S.legTop - S.legs.r * 2.2 - (this.kind === 'wolf' ? 0.06 : 0.1));
    for (const l of this.legs) {
      // Walk lands four beats, trot in diagonal pairs, gallop hind feet then fore. The planted foot goes back steadily; the free one folds and reaches.
      const side = l.walk < 0.5 ? 0 : 1, off = lerp(lerp(l.walk, l.trot, trot), l.front ? 0.45 + side * 0.13 : side * 0.12, gallop), th = (((cyc + off) % 1) + 1) % 1, air = th > duty, q = air ? (th - duty) / (1 - duty) : th / duty, e = q * q * (3 - 2 * q), lift = air ? Math.sin(q * Math.PI) : 0;
      let u = (air ? lerp(amp, -amp, e) : lerp(-amp, amp, q)) - (l.front ? 0 : 0.04 * mv), k = lift * mv * (l.front ? lerp(0.75, 1.5, gallop) : -lerp(0.42, 0.8, gallop)) * (this.big ? 0.6 : 1), f = (air ? lift * lerp(0.7, 1.1, gallop) : -u * 0.55 - k * 0.5) * mv;
      if (l === this.legs[0] && p.limp) { u = u * 0.4 - 0.35 * p.limp; k = 0.9 * p.limp; f = 0.6 * p.limp; }
      u += p.crouch * (l.front ? -0.75 : -0.55); k += p.crouch * (l.front ? 1.2 : 1.1); f -= p.crouch * 0.45;
      if (this.flopNow > 0.05) { u = lerp(u, (l.front ? -0.5 : 0.35) + Math.sin(this.t * 7 + l.trot * 9) * 0.12 * p.wag, this.flopNow); k = lerp(k, l.front ? 0.9 : -0.3, this.flopNow); f = lerp(f, 0.4, this.flopNow); }
      else if (p.lie) { u = lerp(u, l.front ? -1.42 : -1.15, p.lie); k = lerp(k, l.front ? 0.05 : 1.7, p.lie); f = lerp(f, l.front ? 0 : -0.5, p.lie); }
      u -= p.rear * (l.front ? 0.9 : 0);
      l.up.rotation.x = damp(l.up.rotation.x, u, 24, dt); l.lo.rotation.x = damp(l.lo.rotation.x, k, 24, dt); l.ft.rotation.x = damp(l.ft.rotation.x, f, 24, dt);
    }
    const s2 = Math.sin(this.ph * 2), g1 = Math.sin(this.ph + 0.6), bob = (0.5 + 0.5 * s2) * lerp(0.018, 0.04, trot) * mv * S.legTop * (1 - gallop) + (0.5 + 0.5 * g1) * 0.13 * gallop * S.legTop;
    const b = this.body; b.position.y = S.legTop + bob - drop - p.crouch * S.legTop * 0.24;
    b.rotation.x = damp(b.rotation.x, Math.cos(this.ph + 0.6) * 0.12 * gallop - p.rear * 0.4 + p.crouch * 0.05, 14, dt);
    b.rotation.z = damp(b.rotation.z, this.flopNow * 1.45 + Math.sin(this.ph) * 0.028 * mv * (1 - gallop), 9, dt); b.rotation.y = damp(b.rotation.y, Math.cos(this.ph) * 0.035 * mv * (1 - gallop), 9, dt);
    // Standing still, an animal is never still: it breathes, looks round, tests the wind.
    const breathe = Math.sin(this.t * 1.5) * 0.02, n0 = noise(this.t * 0.22, S.legTop * 9), idle = (1 - mv) * (1 - lie * 0.6); this.look = damp(this.look, (Math.abs(n0) > 0.2 ? n0 * 0.8 : 0) * idle, 3, dt);
    this.neck.rotation.x = damp(this.neck.rotation.x, S.headRest + p.headDown * (this.kind === 'deer' || this.kind === 'horse' || this.kind === 'ibex' ? lerp(1.75, 1.15, mv) : 1.15) - p.headUp * 0.45 + p.crouch * 0.25 + breathe - s2 * 0.045 * mv * (1 - gallop) - Math.cos(this.ph + 0.6) * 0.16 * gallop + (k9 ? 0.16 * trot * (1 - gallop) : 0) + noise(this.t * 0.17, 3) * 0.12 * idle, 8, dt); this.head.rotation.y = damp(this.head.rotation.y, this.look * 0.6, 6, dt); this.head.rotation.z = damp(this.head.rotation.z, this.look * 0.12, 6, dt);
    this.neck.rotation.y = damp(this.neck.rotation.y, p.swing + this.look * 0.5, 9, dt);
    this.head.rotation.x = damp(this.head.rotation.x, -S.headRest * 0.8 - p.headDown * 0.25 + p.headUp * 0.1 - p.crouch * 0.3, 7, dt);
    this.jaw.rotation.x = damp(this.jaw.rotation.x, p.jaw * 0.6, 14, dt);
    this.tail.rotation.y = Math.sin(this.t * (p.wag ? 13 : 1.3)) * (p.wag ? 0.6 : 0.14);
    this.tail2.rotation.y = Math.sin(this.t * (p.wag ? 13 : 1.3) - 0.9) * (p.wag ? 0.5 : 0.18); this.tail.rotation.x = damp(this.tail.rotation.x, 0.55 * gallop + 0.12 * trot, 5, dt); this.tail2.rotation.x = damp(this.tail2.rotation.x, 0.4 * gallop, 5, dt);
    this.trunk.forEach((g, i) => {
      const hang = i === 0 ? -0.25 : 0.05 + i * 0.03;
      const lift = i < 2 ? -0.55 : -0.5, reach = i < 2 ? -0.5 : i < 4 ? 0.12 : 0.55;
      const x = p.trunk >= 0 ? lerp(hang, lift, clamp(p.trunk)) : lerp(hang, reach, clamp(-p.trunk));
      g.rotation.x = damp(g.rotation.x, x + Math.sin(this.t * 1.1 + i * 0.7) * 0.06, 5, dt); g.rotation.z = Math.sin(this.t * 0.7 + i * 0.6) * 0.05;
    });
  }
  headPos(v = new Vector3()) { return this.skull.getWorldPosition(v); }
}

const wolfP: Paint = (x, y, z) => mix('#4f4a42', '#a99d86', 0.45 - y * 2.6 + noise(z * 8, x * 8) * 0.35);
const hyenaP: Paint = (x, y, z) => mix('#8f7350', '#38281b', noise(z * 15 + 4, y * 15 + x * 4) > 0.22 ? 0.75 : 0.12 - y * 0.4);
const catP: Paint = (x, y, z) => mix('#b48d58', '#e2cfa8', 0.25 - y * 2.4 + noise(z * 9, x * 9) * 0.25);
const deerP: Paint = (_x, y, z) => (z < -0.5 && y > -0.05 ? mix('#dbc49a', '#c7a878', 0.3) : mix('#8a5733', '#c39a6c', 0.2 - y * 1.8));
const mooseP: Paint = (_x, y, z) => mix('#33221a', '#6d5138', 0.35 + y * 0.6 + noise(z * 5, y * 5) * 0.4);
const mamP: Paint = (x, y, z) => mix('#3a2314', '#744827', 0.35 + y * 0.35 + noise(z * 3, x * 3 + y * 3) * 0.4);
const bearP: Paint = (_x, y, z) => mix('#2f2018', '#6b4d35', 0.3 + y * 0.7 + noise(z * 6, y * 6) * 0.35);
const lionP: Paint = (x, y, z) => mix('#a98350', '#e0cda4', 0.2 - y * 1.8 + noise(z * 7, x * 7) * 0.2);
const horseP: Paint = (_x, y, z) => mix('#a07f52', '#dccaa2', 0.1 - y * 2 + noise(z * 6, 2) * 0.1);
const rhinoP: Paint = (_x, y, z) => mix('#3c2a1e', '#7a5b40', 0.4 + y * 0.35 + noise(z * 4, y * 4) * 0.35);
const bisonP: Paint = (_x, y, z) => mix(z > 0.1 ? '#2a1b12' : '#4a3020', z > 0.1 ? '#5a3a24' : '#7d5838', 0.35 + y * 0.6 + noise(z * 5, y * 5) * 0.3);
const ibexP: Paint = (_x, y, z) => mix('#8a7252', '#cbb994', 0.15 - y * 2.2 + noise(z * 8, y * 6) * 0.2);
const HEADPAINT: Record<string, Paint> = {
  wolf: (x, y, z) => mix('#6a6254', '#cbbfa6', z > 0.12 && y < 0.03 ? 0.8 : Math.abs(x) * 6),
  hyena: (_x, y, z) => mix('#7d6242', '#2c1f16', z > 0.15 ? 0.7 : 0.2 - y),
  cat: (_x, y, z) => mix('#b48d58', '#e6d6b2', z > 0.14 && y < 0.04 ? 0.8 : 0.1),
  deer: (_x, y, z) => mix('#835233', '#b99269', z > 0.2 ? 0.6 : 0.2 - y * 2),
  moose: (_x, _y, z) => mix('#3b281c', '#5e4735', z > 0.4 ? 0.8 : 0.2),
  bear: (_x, _y, z) => mix('#38271c', '#7d6046', z > 0.2 ? 0.75 : 0.25),
  lion: (_x, y, z) => mix('#ab8552', '#eadbb8', z > 0.15 && y < 0.05 ? 0.85 : 0.12),
  horse: (_x, _y, z) => mix('#96754a', '#3a2a20', z > 0.33 ? 0.8 : 0.05),
  rhino: (_x, y, z) => mix('#3c2a1e', '#6d5340', 0.35 + y + z * 0.3),
  bison: (_x, y, z) => mix('#22160f', '#4a3222', z > 0.32 ? 0 : 0.3 + y * 2), ibex: (_x, y, z) => mix('#83694a', '#bfa880', z > 0.2 ? 0.6 : 0.2 - y * 2),
  mammoth: (x, y) => mix('#3a2314', '#6e4526', 0.4 + y * 0.5 + noise(x * 5, y * 5) * 0.4),
};
const SHAPES: Record<Exclude<Kind, 'calf'>, Shape> = {
  bear: {
    legTop: 0.8, torso: [[0, 0.02, -0.92, 0.12, 0.14], [0, 0.03, -0.78, 0.3, 0.32], [0, 0.06, -0.42, 0.39, 0.42], [0, 0.08, 0.0, 0.4, 0.44], [0, 0.17, 0.42, 0.37, 0.48], [0, 0.19, 0.68, 0.27, 0.36], [0, 0.18, 0.86, 0.16, 0.2]],
    neckAt: [0, 0.16, 0.62], neck: [[0, -0.02, -0.12, 0.25, 0.3], [0, 0.04, 0.14, 0.22, 0.25], [0, 0.08, 0.34, 0.17, 0.19], [0, 0.09, 0.45, 0.11, 0.12]], headAt: [0, 0.08, 0.36],
    head: [[0, 0.06, -0.1, 0.1, 0.1], [0, 0.08, 0.0, 0.185, 0.17], [0, 0.075, 0.13, 0.165, 0.15], [0, 0.03, 0.23, 0.095, 0.085], [0, 0.012, 0.36, 0.072, 0.062], [0, 0.01, 0.43, 0.048, 0.045]],
    legs: { f: [0.24, 0.48], b: [0.24, -0.62], r: 0.115, foot: 0.19 }, tail: [[0, 0.02, 0.02, 0.05], [0, -0.05, -0.06, 0.05], [0, -0.14, -0.07, 0.015]], tailAt: [0, 0.12, -0.9],
    paint: bearP, legPaint: (_x, y) => mix('#2a1c14', '#4d3626', 0.4 + y), fur: 0.7, stride: 1.05, headRest: 0.12,
  },
  lion: {
    legTop: 0.74, torso: [[0, 0.03, -0.72, 0.07, 0.08], [0, 0.04, -0.6, 0.155, 0.18], [0, 0.03, -0.34, 0.165, 0.2], [0, 0.02, 0.02, 0.18, 0.225], [0, 0.03, 0.34, 0.205, 0.265], [0, 0.08, 0.55, 0.165, 0.21], [0, 0.13, 0.66, 0.1, 0.13]],
    neckAt: [0, 0.1, 0.52], neck: [[0, -0.02, -0.08, 0.15, 0.19], [0, 0.07, 0.1, 0.14, 0.165], [0, 0.14, 0.26, 0.12, 0.135], [0, 0.16, 0.35, 0.08, 0.09]], headAt: [0, 0.15, 0.29],
    head: [[0, 0.03, -0.09, 0.07, 0.07], [0, 0.05, 0.0, 0.125, 0.11], [0, 0.05, 0.1, 0.115, 0.1], [0, 0.03, 0.19, 0.08, 0.068], [0, 0.022, 0.27, 0.062, 0.054], [0, 0.018, 0.31, 0.04, 0.034]],
    legs: { f: [0.14, 0.4], b: [0.13, -0.5], r: 0.068, foot: 0.135 }, tail: [[0, 0.02, 0.03, 0.035], [0, -0.16, -0.22, 0.03], [0, -0.42, -0.36, 0.024], [0, -0.52, -0.5, 0.045], [0, -0.55, -0.6, 0.01]], tailAt: [0, 0.08, -0.7],
    paint: lionP, legPaint: (_x, y) => mix('#b08c58', '#ddc79a', 0.3 - y * 0.6), fur: 0.35, stride: 1.12, headRest: 0.08,
  },
  horse: {
    legTop: 0.84, torso: [[0, 0.08, -0.74, 0.08, 0.1], [0, 0.07, -0.6, 0.21, 0.23], [0, 0.03, -0.3, 0.235, 0.26], [0, 0.0, 0.05, 0.245, 0.285], [0, 0.03, 0.36, 0.225, 0.28], [0, 0.1, 0.55, 0.16, 0.2], [0, 0.16, 0.66, 0.1, 0.12]],
    neckAt: [0, 0.12, 0.48], neck: [[0, -0.05, -0.1, 0.16, 0.22], [0, 0.16, 0.1, 0.12, 0.17], [0, 0.37, 0.26, 0.09, 0.125], [0, 0.48, 0.34, 0.065, 0.08]], headAt: [0, 0.46, 0.3],
    head: [[0, 0.04, -0.07, 0.06, 0.07], [0, 0.05, 0.02, 0.085, 0.105], [0, 0.03, 0.14, 0.078, 0.092], [0, 0.0, 0.28, 0.054, 0.064], [0, -0.01, 0.4, 0.056, 0.062], [0, -0.012, 0.46, 0.04, 0.046]],
    legs: { f: [0.13, 0.4], b: [0.13, -0.5], r: 0.052, foot: 0.085 }, tail: [[0, 0.02, 0.02, 0.04], [0, -0.14, -0.1, 0.055], [0, -0.44, -0.13, 0.06], [0, -0.66, -0.12, 0.012]], tailAt: [0, 0.16, -0.72],
    paint: horseP, legPaint: (_x, y) => mix('#2a1e16', '#a07f52', 0.75 + y * 1.4), fur: 0.3, stride: 1.05, headRest: 0.05,
  },
  rhino: {
    legTop: 1.12, torso: [[0, 0.08, -1.4, 0.16, 0.2], [0, 0.1, -1.2, 0.5, 0.52], [0, 0.14, -0.6, 0.64, 0.68], [0, 0.22, 0.0, 0.66, 0.76], [0, 0.42, 0.55, 0.6, 0.88], [0, 0.34, 0.95, 0.46, 0.66], [0, 0.2, 1.24, 0.28, 0.38]],
    neckAt: [0, 0.2, 0.95], neck: [[0, 0, -0.16, 0.42, 0.52], [0, -0.05, 0.2, 0.33, 0.38], [0, -0.1, 0.46, 0.22, 0.25]], headAt: [0, -0.1, 0.4],
    head: [[0, 0.06, -0.16, 0.17, 0.2], [0, 0.07, 0.04, 0.235, 0.26], [0, 0.03, 0.3, 0.2, 0.21], [0, -0.05, 0.58, 0.155, 0.15], [0, -0.1, 0.8, 0.13, 0.12], [0, -0.11, 0.88, 0.08, 0.08]],
    legs: { f: [0.34, 0.68], b: [0.34, -0.9], r: 0.165, foot: 0.25 }, tail: [[0, 0.02, 0.03, 0.05], [0, -0.25, -0.08, 0.04], [0, -0.6, -0.1, 0.05], [0, -0.7, -0.1, 0.01]], tailAt: [0, 0.28, -1.36],
    paint: rhinoP, legPaint: (_x, y) => mix('#33241a', '#5e4735', 0.5 + y * 0.5), fur: 0.65, stride: 0.75, headRest: 0.14,
  },
  wolf: {
    legTop: 0.52, torso: [[0, 0.05, -0.5, 0.05, 0.06], [0, 0.045, -0.43, 0.115, 0.14], [0, 0.035, -0.25, 0.13, 0.155], [0, 0.03, 0, 0.14, 0.18], [0, 0.01, 0.22, 0.155, 0.215], [0, 0.05, 0.38, 0.13, 0.18], [0, 0.11, 0.48, 0.08, 0.11]],
    neckAt: [0, 0.07, 0.36], neck: [[0, -0.03, -0.06, 0.12, 0.15], [0, 0.07, 0.08, 0.105, 0.13], [0, 0.17, 0.2, 0.085, 0.1], [0, 0.21, 0.27, 0.06, 0.07]], headAt: [0, 0.2, 0.22],
    head: [[0, 0.03, -0.06, 0.05, 0.05], [0, 0.04, 0.0, 0.083, 0.078], [0, 0.04, 0.08, 0.075, 0.068], [0, 0.018, 0.14, 0.043, 0.042], [0, 0.008, 0.22, 0.032, 0.03], [0, 0.004, 0.29, 0.022, 0.02]],
    legs: { f: [0.095, 0.26], b: [0.09, -0.36], r: 0.042, foot: 0.085 }, tail: [[0, 0.02, 0.03, 0.03], [0, -0.1, -0.1, 0.06], [0, -0.28, -0.19, 0.066], [0, -0.45, -0.22, 0.012]], tailAt: [0, 0.08, -0.48],
    paint: wolfP, legPaint: (_x, y) => mix('#8d8371', '#beb29a', 0.3 - y), fur: 0.6, stride: 1.55, headRest: 0.0,
  },
  hyena: {
    legTop: 0.58, torso: [[0, -0.03, -0.48, 0.06, 0.07], [0, -0.03, -0.4, 0.125, 0.14], [0, 0.0, -0.2, 0.15, 0.17], [0, 0.04, 0.05, 0.17, 0.205], [0, 0.07, 0.28, 0.18, 0.24], [0, 0.12, 0.44, 0.145, 0.19], [0, 0.18, 0.54, 0.09, 0.12]],
    neckAt: [0, 0.14, 0.42], neck: [[0, -0.02, -0.06, 0.13, 0.17], [0, 0.07, 0.1, 0.12, 0.145], [0, 0.13, 0.24, 0.1, 0.115], [0, 0.16, 0.32, 0.07, 0.08]], headAt: [0, 0.14, 0.26],
    head: [[0, 0.03, -0.07, 0.06, 0.06], [0, 0.045, 0.0, 0.105, 0.095], [0, 0.045, 0.09, 0.09, 0.08], [0, 0.025, 0.16, 0.06, 0.055], [0, 0.015, 0.23, 0.048, 0.042], [0, 0.01, 0.275, 0.034, 0.03]],
    legs: { f: [0.115, 0.32], b: [0.1, -0.34], r: 0.05, foot: 0.09 }, tail: [[0, 0.02, 0.03, 0.025], [0, -0.12, -0.06, 0.035], [0, -0.3, -0.08, 0.045], [0, -0.38, -0.08, 0.01]], tailAt: [0, 0.0, -0.46],
    paint: hyenaP, legPaint: hyenaP, fur: 0.55, stride: 1.4, headRest: 0.12,
  },
  cat: {
    legTop: 0.64, torso: [[0, -0.02, -0.6, 0.07, 0.08], [0, -0.02, -0.5, 0.135, 0.155], [0, 0.0, -0.28, 0.14, 0.17], [0, 0.02, 0.02, 0.155, 0.2], [0, 0.05, 0.3, 0.19, 0.25], [0, 0.11, 0.48, 0.15, 0.2], [0, 0.17, 0.58, 0.095, 0.12]],
    neckAt: [0, 0.14, 0.46], neck: [[0, -0.02, -0.06, 0.13, 0.17], [0, 0.08, 0.1, 0.12, 0.14], [0, 0.15, 0.24, 0.1, 0.115], [0, 0.18, 0.32, 0.07, 0.08]], headAt: [0, 0.16, 0.27],
    head: [[0, 0.03, -0.08, 0.06, 0.06], [0, 0.045, 0.0, 0.11, 0.095], [0, 0.045, 0.09, 0.1, 0.085], [0, 0.03, 0.17, 0.07, 0.058], [0, 0.02, 0.23, 0.054, 0.045], [0, 0.015, 0.265, 0.034, 0.028]],
    legs: { f: [0.13, 0.34], b: [0.115, -0.42], r: 0.06, foot: 0.115 }, tail: [[0, 0.02, 0.03, 0.035], [0, -0.08, -0.12, 0.035], [0, -0.17, -0.24, 0.03], [0, -0.19, -0.33, 0.012]], tailAt: [0, 0.02, -0.58],
    paint: catP, legPaint: (_x, y) => mix('#b9945f', '#d9c49a', 0.3 - y * 0.6), fur: 0.35, stride: 1.25, headRest: 0.1,
  },
  deer: {
    legTop: 0.82, torso: [[0, 0.09, -0.66, 0.06, 0.07], [0, 0.08, -0.56, 0.15, 0.17], [0, 0.05, -0.32, 0.17, 0.2], [0, 0.02, 0, 0.18, 0.225], [0, 0.03, 0.3, 0.175, 0.24], [0, 0.1, 0.48, 0.13, 0.18], [0, 0.17, 0.58, 0.08, 0.11]],
    neckAt: [0, 0.12, 0.44], neck: [[0, -0.04, -0.08, 0.13, 0.17], [0, 0.17, 0.1, 0.095, 0.12], [0, 0.38, 0.22, 0.07, 0.085], [0, 0.5, 0.27, 0.055, 0.065]], headAt: [0, 0.49, 0.25],
    head: [[0, 0.03, -0.06, 0.045, 0.05], [0, 0.04, 0, 0.068, 0.074], [0, 0.03, 0.09, 0.06, 0.063], [0, 0.012, 0.18, 0.04, 0.042], [0, 0.0, 0.28, 0.032, 0.032], [0, -0.002, 0.33, 0.022, 0.022]],
    legs: { f: [0.1, 0.34], b: [0.1, -0.46], r: 0.042, foot: 0.07 }, tail: [[0, 0.02, 0.02, 0.03], [0, -0.06, -0.05, 0.03], [0, -0.16, -0.05, 0.008]], tailAt: [0, 0.14, -0.64],
    paint: deerP, legPaint: (_x, y) => (y < -0.33 ? mix('#2a1d14', '#4a3526', 0.5) : mix('#7d5234', '#a37a52', 0.5 + y)), fur: 0.3, stride: 1.15, headRest: 0,
  },
  moose: {
    legTop: 1.32, torso: [[0, 0.1, -1.08, 0.1, 0.12], [0, 0.08, -0.94, 0.26, 0.3], [0, 0.07, -0.55, 0.32, 0.37], [0, 0.08, -0.05, 0.35, 0.43], [0, 0.16, 0.42, 0.34, 0.52], [0, 0.18, 0.72, 0.25, 0.38], [0, 0.18, 0.94, 0.15, 0.22]],
    neckAt: [0, 0.2, 0.72], neck: [[0, -0.06, -0.12, 0.24, 0.32], [0, 0.05, 0.18, 0.19, 0.25], [0, 0.15, 0.42, 0.15, 0.19], [0, 0.19, 0.56, 0.1, 0.12]], headAt: [0, 0.18, 0.48],
    head: [[0, 0.04, -0.08, 0.09, 0.09], [0, 0.06, 0.02, 0.135, 0.13], [0, 0.05, 0.16, 0.115, 0.12], [0, 0.02, 0.34, 0.08, 0.095], [0, -0.01, 0.54, 0.09, 0.1], [0, -0.05, 0.7, 0.075, 0.08]],
    legs: { f: [0.2, 0.52], b: [0.2, -0.78], r: 0.08, foot: 0.13 }, tail: [[0, 0.02, 0.02, 0.05], [0, -0.1, -0.04, 0.05], [0, -0.2, -0.04, 0.012]], tailAt: [0, 0.18, -1.05],
    paint: mooseP, legPaint: (_x, y) => mix('#2b1d15', '#a08a70', y < -0.25 ? 0.72 : 0.1), fur: 0.5, stride: 0.78, headRest: 0.05,
  },
  bison: {
    legTop: 0.92, torso: [[0, 0.08, -1.0, 0.09, 0.12], [0, 0.07, -0.86, 0.26, 0.3], [0, 0.06, -0.5, 0.31, 0.36], [0, 0.12, -0.05, 0.35, 0.45], [0, 0.27, 0.38, 0.36, 0.62], [0, 0.26, 0.64, 0.28, 0.5], [0, 0.14, 0.84, 0.18, 0.28]],
    neckAt: [0, 0.12, 0.62], neck: [[0, 0.04, -0.12, 0.27, 0.42], [0, -0.03, 0.14, 0.22, 0.3], [0, -0.09, 0.34, 0.17, 0.21], [0, -0.1, 0.44, 0.11, 0.13]], headAt: [0, -0.1, 0.36],
    head: [[0, 0.03, -0.09, 0.1, 0.11], [0, 0.05, 0.02, 0.165, 0.16], [0, 0.02, 0.17, 0.14, 0.14], [0, -0.03, 0.32, 0.095, 0.1], [0, -0.05, 0.45, 0.075, 0.07], [0, -0.055, 0.49, 0.045, 0.045]],
    legs: { f: [0.19, 0.46], b: [0.19, -0.7], r: 0.074, foot: 0.11 }, tail: [[0, 0.02, 0.02, 0.03], [0, -0.2, -0.07, 0.025], [0, -0.46, -0.08, 0.035], [0, -0.56, -0.08, 0.008]], tailAt: [0, 0.2, -0.97],
    paint: bisonP, legPaint: (_x, y) => mix('#21160f', '#4a3222', 0.4 + y), fur: 0.65, stride: 0.95, headRest: 0.3,
  },
  ibex: {
    legTop: 0.6, torso: [[0, 0.06, -0.52, 0.05, 0.06], [0, 0.05, -0.44, 0.14, 0.16], [0, 0.03, -0.24, 0.16, 0.19], [0, 0.01, 0.02, 0.17, 0.21], [0, 0.03, 0.26, 0.165, 0.22], [0, 0.09, 0.42, 0.12, 0.17], [0, 0.14, 0.5, 0.08, 0.1]],
    neckAt: [0, 0.1, 0.38], neck: [[0, -0.03, -0.07, 0.12, 0.16], [0, 0.12, 0.08, 0.095, 0.12], [0, 0.26, 0.17, 0.075, 0.09], [0, 0.33, 0.21, 0.055, 0.065]], headAt: [0, 0.33, 0.19],
    head: [[0, 0.03, -0.06, 0.045, 0.05], [0, 0.04, 0, 0.066, 0.072], [0, 0.028, 0.08, 0.057, 0.06], [0, 0.01, 0.17, 0.04, 0.042], [0, 0.0, 0.25, 0.032, 0.032], [0, -0.002, 0.29, 0.02, 0.02]],
    legs: { f: [0.095, 0.28], b: [0.095, -0.36], r: 0.044, foot: 0.07 }, tail: [[0, 0.02, 0.02, 0.028], [0, 0.0, -0.06, 0.025], [0, -0.06, -0.1, 0.006]], tailAt: [0, 0.14, -0.5],
    paint: ibexP, legPaint: (_x, y) => mix('#4a3a2a', '#a89270', 0.6 + y), fur: 0.4, stride: 1.4, headRest: 0,
  },
  mammoth: {
    legTop: 2.05, torso: [[0, 0.05, -1.95, 0.2, 0.3], [0, 0.12, -1.75, 0.68, 0.8], [0, 0.25, -1.1, 0.88, 1.0], [0, 0.36, -0.3, 0.96, 1.1], [0, 0.5, 0.55, 0.92, 1.18], [0, 0.6, 1.1, 0.74, 1.05], [0, 0.65, 1.5, 0.48, 0.7]],
    neckAt: [0, 0.8, 1.35], neck: [[0, -0.05, -0.2, 0.62, 0.8], [0, 0.05, 0.25, 0.52, 0.62], [0, 0.12, 0.55, 0.36, 0.42]], headAt: [0, 0.15, 0.55],
    head: [[0, 0.1, -0.25, 0.3, 0.42], [0, 0.16, 0.02, 0.45, 0.58], [0, 0.18, 0.26, 0.42, 0.55], [0, 0.02, 0.45, 0.33, 0.44], [0, -0.12, 0.58, 0.22, 0.28]],
    legs: { f: [0.52, 0.95], b: [0.52, -1.25], r: 0.33, foot: 0.4 }, tail: [[0, 0.03, 0.05, 0.08], [0, -0.35, -0.12, 0.06], [0, -0.8, -0.16, 0.07], [0, -1.05, -0.16, 0.015]], tailAt: [0, 0.45, -1.88],
    paint: mamP, legPaint: mamP, fur: 0.75, stride: 0.5, headRest: 0.05,
  },
};
