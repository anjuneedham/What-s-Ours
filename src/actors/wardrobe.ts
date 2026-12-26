import { BufferAttribute, BufferGeometry, Color, InstancedBufferGeometry, Vector3 } from 'three';
import { clamp, fbm, noise, rng, smooth } from '../core/math';
import { REG } from '../world/terrain';
import type { Look } from './human';
import { SHELLS } from './fur';
import { H, bodyGeo, eyeAt, metres, view, type Base } from './people';

/** What a person has on. Cut at load from the baked body, so every seam bends the way they do. */
export interface Wear {
  /** The pelt: over both shoulders, over one, a ruff at the neck, a sleeveless fur body, a long one down the back, or none. */
  pelt: 'both' | 'left' | 'right' | 'ruff' | 'vest' | 'long' | 'none';
  fur: string; mark: number; pale: number; len: number;
  sleeve: 'long' | 'half'; hood?: boolean; tall?: boolean; hide: string; legs: string; boots: string;
  /** Worked into the hem: 0 plain, 1 fringe, 2 ochre points, 3 dots, 4 bands. */
  trim: number; paint: string;
}
/** Each people dresses for its own country. All invented: hides from this age have not lasted. */
type Kit = { furs: [string, number, number, number][]; hides: string[]; pelts: Wear['pelt'][]; trims: number[]; paint: string; hood: number; tall: number; half: number };
const KITS: Record<string, Kit> = {
  valley: { furs: [['#6f5a42', 1, 0.5, 0.045], ['#7d5a34', 0, 0.3, 0.04], ['#4d3a2a', 0, 0.2, 0.05]], hides: ['#9a7c58', '#87694c', '#ab8e69'], pelts: ['both', 'left', 'ruff', 'vest', 'right'], trims: [1, 0, 4], paint: '#7a2f18', hood: 0.1, tall: 0.3, half: 0.3 },
  charysh: { furs: [['#6a6560', 1, 0.6, 0.055], ['#7b766c', 1, 0.7, 0.05], ['#4b4138', 1, 0.3, 0.06]], hides: ['#7c6248', '#6b5440', '#8d7355'], pelts: ['long', 'both', 'left', 'vest'], trims: [1, 4, 0], paint: '#3b2a1e', hood: 0, tall: 0.5, half: 0.3 },
  teletskoye: { furs: [['#3c2a1c', 0, 0.35, 0.022], ['#4a3526', 0, 0.4, 0.024]], hides: ['#b9a582', '#a8977a', '#c4b492'], pelts: ['ruff', 'right', 'none', 'left'], trims: [3, 1], paint: '#3f5560', hood: 0.1, tall: 0.1, half: 0.5 },
  belukha: { furs: [['#cfc5b2', 0, 0.6, 0.075], ['#a4937a', 0, 0.7, 0.07], ['#dcd4c4', 0, 0.4, 0.08]], hides: ['#8a7458', '#7a664e'], pelts: ['long', 'both'], trims: [0, 4], paint: '#5a3a28', hood: 0.75, tall: 1, half: 0 },
  kurai: { furs: [['#a8824e', 0, 0.5, 0.03], ['#b89660', 2, 0.3, 0.026]], hides: ['#b58f5c', '#a57f50', '#c09c6a'], pelts: ['left', 'none', 'right', 'ruff'], trims: [2, 4], paint: '#8c2f16', hood: 0, tall: 0, half: 0.6 },
  yenisei: { furs: [['#b0824a', 2, 0.3, 0.024], ['#8f3f1c', 0, 0.6, 0.04]], hides: ['#7b7a50', '#8d7a50', '#6f6845'], pelts: ['ruff', 'none', 'vest', 'left'], trims: [1, 3], paint: '#d8c9a4', hood: 0, tall: 0, half: 0.8 },
  baikal: { furs: [['#7c7a74', 3, 0.35, 0.014], ['#5d5a54', 3, 0.3, 0.014]], hides: ['#6a6660', '#7b756b', '#5b554e'], pelts: ['vest', 'both', 'vest'], trims: [4, 0], paint: '#c9c2b0', hood: 0.7, tall: 1, half: 0 },
  chara: { furs: [['#c0a274', 0, 0.5, 0.03], ['#9a7c54', 1, 0.4, 0.035]], hides: ['#c6a878', '#b4966a', '#d0b68a'], pelts: ['long', 'right', 'ruff'], trims: [4, 1], paint: '#6d3a20', hood: 0.4, tall: 0.3, half: 0.1 },
  lena: { furs: [['#c9b899', 0, 0.5, 0.036], ['#8d7660', 0, 0.8, 0.04], ['#e0d5bf', 0, 0.3, 0.034]], hides: ['#a27d58', '#b0906a', '#8c6a4a'], pelts: ['left', 'both', 'ruff', 'right'], trims: [2, 3, 2], paint: '#9c2f14', hood: 0.1, tall: 0.6, half: 0.2 },
  batagay: { furs: [['#3a2b20', 4, 0.5, 0.085], ['#54402e', 4, 0.6, 0.08]], hides: ['#6f573f', '#7f6448'], pelts: ['long', 'both', 'vest'], trims: [1, 0], paint: '#a8432a', hood: 0.5, tall: 1, half: 0 },
  putorana: { furs: [['#4a3624', 4, 0.5, 0.08], ['#d8ccb4', 0, 0.4, 0.045]], hides: ['#8a6a48', '#6f5840'], pelts: ['both', 'long', 'left'], trims: [2, 1], paint: '#8c2f16', hood: 0.4, tall: 1, half: 0 },
};
export function wear(L: Look): Wear {
  if (L.wear) return L.wear; const r = rng(L.seed * 7 + 11), k = KITS[REG?.id ?? 'valley'] ?? KITS.valley, of = <T>(a: T[]) => a[Math.floor(r() * a.length)], [fur, mark, pale, len] = of(k.furs), hide = of(k.hides);
  return { pelt: of(k.pelts), fur, mark, pale, len, sleeve: r() < k.half ? 'half' : 'long', hood: r() < k.hood, tall: r() < k.tall, hide, legs: L.hide2, boots: r() < 0.5 ? L.hide2 : of(k.hides), trim: of(k.trims), paint: k.paint };
}

class Cut {
  p: number[] = []; u: number[] = []; c: number[] = []; i: number[] = []; si: number[] = []; sw: number[] = []; q: number[] = [];
  /** `q`: metres round, metres up from the edge, pattern, cover (nothing is drawn below 0). For fur: length, marking, pale, then unused. */
  add(x: number, y: number, z: number, u: number, v: number, c: Color, wi: ArrayLike<number>, wv: ArrayLike<number>, k: number, q: number[]) { this.p.push(x, y, z); this.u.push(u, v); this.c.push(c.r, c.g, c.b); for (let j = 0; j < 4; j++) { this.si.push(wi[k * 4 + j]); this.sw.push(wv[k * 4 + j]); } this.q.push(...q); return this.p.length / 3 - 1; }
  grid(b: number, rows: number, m: number, ok?: (r: number, k: number) => boolean) { for (let r = 0; r < rows - 1; r++) for (let k = 0; k < m - 1; k++) { if (ok && !ok(r, k)) continue; const a = b + r * m + k; this.i.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } }
  fill(g: BufferGeometry, nor?: number[]) {
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.si), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(this.sw), 4, true)); g.setIndex(this.i);
    if (nor) g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); else g.computeVertexNormals(); return g;
  }
}
const done = new Map<string, { cloth: BufferGeometry; fur: InstancedBufferGeometry | null }>();
/** Rows of the baked cloth: the tunic, belt and mantle go round in 33, the leg pieces in 17. */
const TUN = 25, M33 = 33, BELT = TUN * M33, MAN = BELT + 4 * M33, LEG = MAN + 9 * M33, SIDE = (9 + 9 + 11 + 5) * 17;
export function clothe(b: Base, L: Look) {
  const W = wear(L), key = b + L.seed + JSON.stringify(W) + L.height; if (done.has(key)) return done.get(key)!;
  const B = H.bodies[b], C = B.cloth, P = metres(C.p), wi = view(C.wi), wv = view(C.wv), J = (n: string) => new Vector3(...B.j[n]).multiplyScalar(0.1), cut = new Cut(), fur = new Cut(), fn: number[] = [], r = rng(L.seed + 3), t = new Color(), hide = new Color(W.hide), legs = new Color(W.legs), boots = new Color(W.boots), strap = new Color('#2e2016'), pelt = new Color(W.fur);
  const worn = (base: Color, x: number, y: number, z: number, k = 1) => t.copy(base).lerp(strap, clamp(fbm(x * 6 + L.seed, y * 5 + z * 4) * 0.55, 0, 0.5)).multiplyScalar((1.55 + noise(x * 13, y * 11 + z * 9) * 0.2) * k).clone();
  const at = (i: number) => new Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), hem = P[1], neck = J('neck').y, col = new Vector3();
  // Tunic: gathered at the belt, loose above and below it, with a worked hem.
  { const s0 = cut.p.length / 3; for (let q = 0; q < TUN; q++) { let c = new Vector3(); for (let k = 0; k < 32; k++) c.add(at(q * M33 + k)); c.multiplyScalar(1 / 32); for (let k = 0; k < M33; k++) { const i = q * M33 + k, v = at(i), a = (k / 32) * Math.PI * 2, f = Math.sin(a * 9 + L.seed) * 0.006 + Math.sin(a * 5 + q * 0.5 + L.seed) * 0.006, low = 1 - q / 9; col.copy(v).sub(c).setY(0).normalize(); v.addScaledVector(col, q < 9 ? f * (0.4 + low * 1.4) + low * 0.012 : q < 15 ? f * 0.7 : 0); const up = v.y - hem; cut.add(v.x, v.y, v.z, (k / 32) * 3, up / 0.6, worn(hide, v.x, v.y, v.z, 0.92 + 0.12 * smooth(0, 0.4, up)), wi, wv, i, [(k / 32) * 1.25, up, W.trim, 1]); } } cut.grid(s0, TUN, M33); }
  // Belt.
  { const s0 = cut.p.length / 3; for (let i = BELT; i < MAN; i++) { const v = at(i); cut.add(v.x, v.y, v.z, ((i - BELT) % M33) / 32 * 5, v.y * 3, worn(strap, v.x, v.y, v.z, 1.6), wi, wv, i, [0, 1, 0, 1]); } cut.grid(s0, 4, M33); }
  const furAt = (v: Vector3, n: Vector3, u: number, w: number, len: number, c: Color, WI: ArrayLike<number>, WV: ArrayLike<number>, k: number, mark = W.mark, pale = W.pale) => { fn.push(n.x, n.y, n.z); return fur.add(v.x, v.y, v.z, u, w, c, WI, WV, k, [len, mark, pale]); };
  const tone = (v: Vector3, back: number) => t.copy(pelt).multiplyScalar((0.82 + 0.4 * (0.5 + 0.5 * fbm(v.x * 5 + L.seed, v.y * 5 + v.z * 4))) * (1 - 0.28 * back)).clone();
  /** A sheet of pelt: hide underneath, hair on top. `cover` runs from below 0 (nothing) to 1 (full). */
  const sheet = (src: number, q0: number, q1: number, out: number, cover: (a: number, q: number, v: Vector3) => number, len: number, drop = 0) => {
    const s0 = cut.p.length / 3, f0 = fur.p.length / 3, rows = q1 - q0 + 1, V: Vector3[][] = [], N: Vector3[][] = [], K: number[][] = [];
    for (let q = q0; q <= q1; q++) { const c = new Vector3(), row: Vector3[] = []; for (let k = 0; k < 32; k++) c.add(at(src + q * M33 + k)); c.multiplyScalar(1 / 32); for (let k = 0; k < M33; k++) { const v = at(src + q * M33 + k); col.copy(v).sub(c).setY(0).normalize(); v.addScaledVector(col, out); if (q === q0) v.y -= drop * (0.5 + 0.5 * noise(k * 0.7, L.seed)); row.push(v); } V.push(row); }
    for (let q = 0; q < rows; q++) { N.push([]); K.push([]); for (let k = 0; k < M33; k++) { const a = V[q][(k + 1) % 32].clone().sub(V[q][(k + 31) % 32]), d = V[Math.min(rows - 1, q + 1)][k].clone().sub(V[Math.max(0, q - 1)][k]); N[q].push(a.cross(d).negate().normalize()); const o = new Vector3(V[q][k].x, 0, V[q][k].z); if (N[q][k].dot(o) < 0) N[q][k].negate(); { const cv = cover((k / 32) * Math.PI * 2, q + q0, V[q][k]); K[q].push(cv > 0.9 ? cv : cv + 0.12 * noise((k % 32) * 0.9 + L.seed, q * 1.1)); } } }
    for (let q = 0; q < rows; q++) for (let k = 0; k < M33; k++) { const i = src + (q + q0) * M33 + k, v = V[q][k], cv = K[q][k], back = smooth(0.6, -0.8, Math.cos((k / 32) * 6.283)), e = 0.75 + 0.35 * noise(k * 0.8 + L.seed, q * 0.9); cut.add(v.x, v.y, v.z, (k / 32) * 4, v.y * 3, worn(t.copy(pelt).lerp(strap, 0.35).clone(), v.x, v.y, v.z, 0.6), wi, wv, i, [0, 1, 0, cv]); furAt(v, N[q][k], (k / 32) * 1.3, v.y, len * e * Math.min(1, cv * 2.6), tone(v, back), wi, wv, i); }
    const ok = (q: number, k: number) => Math.max(K[q][k], K[q + 1][k], K[q][k + 1], K[q + 1][k + 1]) > 0; cut.grid(s0, rows, M33, ok); fur.grid(f0, rows, M33, ok);
  };
  const aY = J('armL').y, side = W.pelt === 'right' ? -1 : 1, F = Math.cos;
  if (W.pelt === 'both' || W.pelt === 'long') sheet(MAN, 0, 8, 0.004, (a, q) => clamp((1.05 - F(a)) * 7 - 0.2 + (q > 5 ? 0.5 : 0) - (q < 2 && F(a) > 0.7 ? 1.4 : 0), -1, 1), W.len, 0.05);
  if (W.pelt === 'left' || W.pelt === 'right') { sheet(MAN, 0, 8, 0.004, (a, q, v) => clamp(Math.sin(a) * side * 3.2 + (v.y - aY) * 9 + 1.3 - (q > 7 ? 0.6 : 0), -4, 1), W.len, 0.06); sheet(0, 13, 21, 0.018, (a, _q, v) => clamp(Math.sin(a) * side * 2.6 + (v.y - aY + 0.16) * 9, -4, 1), W.len * 0.8); }
  if (W.pelt === 'ruff') sheet(MAN, 4, 8, 0.006, (_a, q) => clamp((q - 4.1) * 0.8, -1, 1), W.len * 1.15);
  if (W.pelt === 'vest') { sheet(0, 9, 23, 0.012, (_a, q) => (q > 22 ? 0.3 : q < 10 ? 0.35 : 1), W.len * 0.8); sheet(MAN, 5, 8, 0.002, (_a, q) => clamp((q - 5) * 0.7, -1, 1), W.len); }
  if (W.pelt === 'long') sheet(0, 3, 22, 0.034, (a, q) => clamp((-F(a) - 0.05) * 3.4 + (q > 17 ? (q - 17) * 0.3 : 0), -1, 1), W.len, 0.05);
  // Boots, feet and bindings, with a fur turn-over at the top or, for deep cold, fur all the way down.
  for (let s = 0; s < 2; s++) {
    let o = LEG + s * SIDE; const piece = (rows: number, c: Color, k: number, up = 4) => { const s0 = cut.p.length / 3; for (let i = 0; i < rows * 17; i++) { const v = at(o + i); cut.add(v.x, v.y, v.z, ((i % 17) / 16) * 2, v.y * up + v.z * 3, worn(c, v.x, v.y, v.z, k), wi, wv, o + i, [0, 1, 0, 1]); } cut.grid(s0, rows, 17); o += rows * 17; };
    { const n = W.tall ? 8 : 2, f0 = fur.p.length / 3; for (let q = 0; q < n; q++) { const c = new Vector3(); for (let k = 0; k < 16; k++) c.add(at(o + q * 17 + k)); c.multiplyScalar(1 / 16); for (let k = 0; k < 17; k++) { const v = at(o + q * 17 + k), d = v.clone().sub(c).setY(0).normalize(); furAt(v, d, (k / 16) * 0.4, v.y, Math.min(W.len, 0.04) * (q === 0 ? 0.9 : q === n - 1 ? 0.25 : 0.7), tone(v, 0.2), wi, wv, o + q * 17 + k); } } fur.grid(f0, n, 17); }
    piece(9, boots, 1); for (let k = 0; k < 3; k++) piece(3, strap, 1.7); piece(11, boots, 0.85);
    if (W.sleeve === 'half') piece(5, boots, 1);
  }
  // Sleeves and leggings follow the body itself, a finger's width off it.
  { const bg = bodyGeo(b, 0), p = bg.attributes.position, n = bg.attributes.normal, ix = bg.index!, bi = view(H.skin.wi), bw = view(H.skin.wv), id = (k: string) => H.bones.indexOf(k), arm = ['armL', 'armR', 'clavL', 'clavR'].map(id), fore = ['foreL', 'foreR'].map(id), hand = ['handL', 'handR', 'finL', 'finR', 'tipL', 'tipR', 'thumbL', 'thumbR'].map(id), leg = ['legL', 'legR', 'shinL', 'shinR'].map(id), map = new Map<number, number>(), fm = new Map<number, number>();
    const w = (i: number, l: number[]) => { let s = 0; for (let k = 0; k < 4; k++) if (l.includes(bi[i * 4 + k])) s += bw[i * 4 + k] / 255; return s; };
    /** 0 at the shoulder, 1 at the elbow, 2 at the wrist. */
    const along = (v: Vector3) => { const S = v.x > 0 ? 'L' : 'R', A = J('arm' + S), E = J('fore' + S), Hn = J('hand' + S), d1 = E.clone().sub(A), d2 = Hn.clone().sub(E), u = v.clone().sub(A).dot(d1) / d1.lengthSq(); return u < 1 ? u : 1 + Math.max(0, v.clone().sub(E).dot(d2) / d2.lengthSq()); };
    const end = W.sleeve === 'long' ? 1.86 : 0.98, kind = new Uint8Array(p.count), al = new Float32Array(p.count), v = new Vector3(), m = new Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (w(i, arm) + w(i, fore) > 0.3 && w(i, hand) < 0.45 && v.y < neck + 0.005 && Math.abs(v.x) > 0.045) { al[i] = along(v); kind[i] = al[i] < end ? 1 : 0; } else if (w(i, leg) > 0.4) kind[i] = 2; }
    const push = (i: number) => { if (map.has(i)) return map.get(i)!; v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); const e = kind[i] === 1 ? 0.012 + 0.005 * noise(v.x * 18, v.y * 16 + L.seed) + 0.009 * smooth(end - 0.6, end, al[i]) : 0.008 + 0.003 * noise(v.x * 20, v.y * 22); v.addScaledVector(m, e); const c = worn(kind[i] === 1 ? hide : legs, v.x, v.y, v.z, kind[i] === 1 ? 0.95 - (al[i] > end - 0.12 ? 0.3 : 0) : 1.1), k = cut.add(v.x, v.y, v.z, v.x * 2.4 + v.z, v.y * 2.4 + v.z, c, bi, bw, i, [0, 1, 0, 1]); map.set(i, k); return k; };
    const cuff = (i: number) => { if (fm.has(i)) return fm.get(i)!; v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i).normalize(); v.addScaledVector(m, 0.018); const k = furAt(v, m, v.y + v.z, v.x, Math.min(W.len, 0.035) * 0.8 * smooth(end - 0.34, end - 0.2, al[i]), tone(v, 0), bi, bw, i); fm.set(i, k); return k; };
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), c = ix.getX(i + 1), d = ix.getX(i + 2); if (!kind[a] || kind[a] !== kind[c] || kind[a] !== kind[d]) continue; cut.i.push(push(a), push(c), push(d)); if (W.sleeve === 'long' && kind[a] === 1 && Math.max(al[a], al[c], al[d]) > end - 0.3) fur.i.push(cuff(a), cuff(c), cuff(d)); }
  }
  if (W.hood) hood(b, cut, fur, fn, worn, tone, hide, W, J);
  const cloth = cut.fill(new BufferGeometry()); cloth.setAttribute('uv', new BufferAttribute(new Float32Array(cut.u), 2)); cloth.setAttribute('aQ', new BufferAttribute(new Float32Array(cut.q), 4)); seam(cloth); (cloth.userData as { paint: string }).paint = W.paint;
  let fg: InstancedBufferGeometry | null = null; if (fur.i.length) { fg = new InstancedBufferGeometry(); fg.instanceCount = SHELLS; fur.fill(fg, fn); fg.setAttribute('aF', new BufferAttribute(new Float32Array(fur.q), 3)); fg.setAttribute('aT', new BufferAttribute(new Float32Array(fur.u), 2)); }
  void r; const out = { cloth, fur: fg }; done.set(key, out); return out;
}
/** A hood worn up, edged with long fur that breaks the wind. */
function hood(b: Base, cut: Cut, fur: Cut, fn: number[], worn: (c: Color, x: number, y: number, z: number, k?: number) => Color, tone: (v: Vector3, b: number) => Color, hide: Color, W: Wear, J: (n: string) => Vector3) {
  const e = eyeAt(b), h = J('head'), hb = H.bones.indexOf('head'), cb = H.bones.indexOf('chest'), R = 13, A = 24, c = new Vector3(0, e.y + 0.012, h.z + 0.012), s0 = cut.p.length / 3, f0 = fur.p.length / 3;
  for (let q = 0; q <= R; q++) for (let k = 0; k <= A; k++) {
    const f = (q / R) * 1.98, a = (k / A) * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), g = Math.sin(f), low = clamp(-cy), n = new Vector3(sx * g, cy * g, -Math.cos(f)), v = new Vector3(c.x + sx * g * (0.106 - low * 0.012), c.y + cy * g * (0.138 + low * 0.04), c.z - Math.cos(f) * 0.125 + (cy > 0 ? 0.012 * cy * g : -0.01 * low)); v.addScaledVector(n, 0.004 * Math.sin(a * 6 + q)); const cw = Math.round(255 * clamp(low * 0.8 * g)), wi = [hb, cb, 0, 0], wv = [255 - cw, cw, 0, 0];
    cut.add(v.x, v.y, v.z, (k / A) * 2, q / R, worn(hide, v.x, v.y, v.z, 0.9), wi, wv, 0, [0, 1, 0, 1]); fn.push(...n.clone().add(new Vector3(0, 0, q > R - 3 ? 0.35 : 0)).normalize().toArray()); fur.add(v.x, v.y, v.z, (k / A) * 0.7, v.z, tone(v, 0.1), wi, wv, 0, [q >= R - 2 ? Math.max(0.03, W.len * 0.85) * (q === R - 2 ? 0.5 : 1) : W.len > 0.05 ? W.len * 0.4 : 0, W.mark, W.pale]);
  }
  cut.grid(s0, R + 1, A + 1); fur.grid(f0, R + 1, A + 1, (q) => W.len > 0.05 || q >= R - 3);
}
function seam(g: BufferGeometry) { const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, number>(), s: number[][] = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, h = m.get(k); if (h === undefined) { m.set(k, s.length); s.push([i]); } else s[h].push(i); } const v = new Vector3(), w = new Vector3(); for (const l of s) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(w.fromBufferAttribute(n, i)); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); } }
