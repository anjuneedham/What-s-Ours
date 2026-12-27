import { BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3, type MeshLambertMaterial } from 'three';
import { clamp, lerp, noise, smooth } from '../core/math';
import { here, url } from './look';

/** Everything past the edge of the map in the new look: open country, water and mountains cut by real erosion (scripts/look/mountains.mjs). Nobody ever walks here. */
const L = 2400, S = 256; let tile: Float32Array | null = null;
export async function loadMount() {
  const b = new Uint8Array(await new Response((await fetch(url('mount.bin'))).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = S * S; tile = new Float32Array(n);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0, h = 0; i < S; i++, k++) { const v = b[k] | (b[k + n] << 8); h += (v >>> 1) ^ -(v & 1); tile[k] = h / 4; }
}
/** `amp` how high, `wide` how broad the mountains are; they begin `d0` metres past the map and stand full height at `d1`. `low` is the rolling ground before them. `dir` is where they stand highest (radians, 0 is south, clockwise from above is east) and `side` how high the other side is. */
export interface Back { amp: number; wide: number; d0: number; d1: number; low: number; ease: number; dir?: number; side?: number; seed: number; line?: number; /** Reshape: gets the ground so far and returns it with rivers, lakes or islands cut in. */ cut?: (x: number, z: number, h: number) => number; open?: boolean; /** Height of the steps the mountains are cut into. */ stair?: number }
const bank = (d: number, w: number) => smooth(w, w * 0.55, Math.abs(d));
/** Yenisei: the great river lies north of the rocks, in its own valley. */
export const bigRiver = (x: number) => -905 + 70 * Math.sin(x * 0.0021 + 0.6) + 34 * Math.sin(x * 0.0057);
/** Baikal: which side of the shore a point is on; more than 0 is lake. */
const lakeSide = (x: number, z: number) => { const s = 0.7071, u = (x - z) * s, v = (x + z) * s; return -(v - (u * 0.0 + 95 - 40 * Math.sin(u * 0.004) - 0.00006 * u * u)); };
/** Lena: how far north-west of the bluffs a point is. */
export const overLena = (x: number, z: number) => -0.494 * x - 0.87 * z - 4 + 18 * Math.sin((x * 0.87 - z * 0.494) * 0.006);
export const BACK: Record<string, Back> = {
  home: { amp: 1.55, wide: 1.25, d0: 0, d1: 420, low: 34, ease: 90, seed: 3 },
  charysh: { amp: 0.62, wide: 1.1, d0: 40, d1: 900, low: 42, ease: 120, seed: 21, dir: 2.6, side: 0.5 },
  teletskoye: { amp: 1.35, wide: 1.2, d0: 0, d1: 480, low: 40, ease: 90, seed: 33 },
  kurai: { amp: 1.5, wide: 1.35, d0: 330, d1: 950, low: 26, ease: 320, seed: 41, dir: 0.35, side: 0.22, open: true },
  belukha: { amp: 2.05, wide: 1.4, d0: -20, d1: 420, low: 50, ease: 90, seed: 52, dir: 2.5, side: 0.7 },
  yenisei: { amp: 0.42, wide: 0.95, d0: 60, d1: 700, low: 46, ease: 160, seed: 64, open: true, cut: (x, z, h) => { const r = z - bigRiver(x); return lerp(h, -7, bank(r, 175)); } },
  baikal: { amp: 1.15, wide: 1.3, d0: 520, d1: 1150, low: 30, ease: 260, seed: 77, open: true, cut: (x, z, h) => { const k = lakeSide(x, z), far = smooth(1330, 1500, Math.hypot(x, z)); return lerp(h, -7, smooth(-20, 60, k) * (1 - far)); } },
  chara: { amp: 1.7, wide: 1.3, d0: 130, d1: 760, low: 24, ease: 240, seed: 85, dir: 3.75, side: 0.3, open: true },
  lena: { amp: 0.3, wide: 1, d0: 200, d1: 900, low: 58, ease: 90, seed: 92, open: true, cut: (x, z, h) => { const v = overLena(x, z); if (v < -10) return h; const g = lerp(h, 1.6, smooth(-6, 22, v)); return lerp(lerp(g, -7, bank(v - 1010, 350)), h + 34, smooth(1356, 1385, v)); } },
  batagay: { amp: 0.34, wide: 1.25, d0: 120, d1: 900, low: 58, ease: 260, seed: 101, open: true },
  edge: { amp: 0.95, wide: 1.2, d0: 160, d1: 1000, low: 7, ease: 300, seed: 127, dir: 0.75, side: 0, open: true },
  putorana: { amp: 1.05, wide: 1.25, d0: 0, d1: 420, low: 46, ease: 90, seed: 113, stair: 36 },
};
export const back = () => BACK[here.id];
const rot = (B: Back) => { const a = B.seed * 1.7; return [Math.cos(a), Math.sin(a), (B.seed * 0.377) % 1, (B.seed * 0.713) % 1] as const; };
/** Height of the eroded square under a point, metres. */
function peaks(x: number, z: number, B: Back) {
  const [c, s, ox, oz] = rot(B), k = 1 / (L * B.wide), u = ((x * c - z * s) * k + ox) * S, v = ((x * s + z * c) * k + oz) * S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, M = S - 1, g = (I: number, J: number) => tile![(J & M) * S + (I & M)];
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
/** How high the mountains are allowed to be here, 0 on the plain. */
function reach(x: number, z: number, half: number, B: Back) { const m = Math.max(Math.abs(x), Math.abs(z)) * 0.7 + Math.hypot(x, z) * 0.3 - half, e = smooth(B.d0, B.d1, m + 60 * noise(x * 0.004 + B.seed, z * 0.004)); let k = 1; if (B.dir !== undefined) { const q = 0.5 + 0.5 * Math.cos(Math.atan2(x, z) - B.dir); k = lerp(B.side ?? 1, 1, smooth(0.15, 0.85, q)); } return B.amp * k * e; }
const hills = (x: number, z: number, half: number, B: Back) => { const d = Math.max(0, Math.hypot(x, z) - half * 0.95); return B.low * (0.45 + 0.75 * smooth(0, 500, d)) * (0.62 + 0.55 * noise(x * 0.0031 + B.seed, z * 0.0031) + 0.28 * noise(x * 0.0083, z * 0.0083 + B.seed)) + 6; };
/** The land beyond, and what the picture of the slopes needs to know of it. */
export function beyond(x: number, z: number, half: number, B: Back) { let h = hills(x, z, half, B) + reach(x, z, half, B) * peaks(x, z, B); if (B.stair) { const q = h / B.stair, l = Math.floor(q); h = lerp(h, (l + smooth(0.55, 0.95, q - l)) * B.stair, 0.85); } return B.cut ? B.cut(x, z, h) : h; }

/** A ring of it out to the horizon, in eight pieces. `edge` gives the height where the map ends. */
export function ranges2(m: MeshLambertMaterial, half: number, edge: (x: number, z: number) => number, wood: (x: number, z: number, h: number) => number) {
  const B = back(), A = 640, R = 46, far = 1500, w = A + 1, P = new Float32Array(w * (R + 1) * 3), W = new Float32Array(w * (R + 1)), F = new Float32Array(w * (R + 1) * 3), o = new Group(), [c, s] = rot(B);
  for (let j = 0, k = 0; j <= R; j++) for (let i = 0; i <= A; i++, k++) {
    const a = (i / A) * Math.PI * 2, X = Math.sin(a), Z = Math.cos(a), sq = 1 / Math.max(Math.abs(X), Math.abs(Z)), t = j / R, r = half - 9 + far * t ** 1.55, q = lerp(sq * r, r * 1.12, smooth(0, 0.5, t)), x = X * q, z = Z * q, e = smooth(0, B.ease, r - half), eh = e < 1 ? edge(clamp(x, -half, half), clamp(z, -half, half)) : 0;
    let h = beyond(x, z, half, B); if (e < 1) { const wet = B.cut && B.cut(x, z, 50) < 20 ? 1 : 0; h = lerp(eh, h, wet ? smooth(0, 60, r - half) : e); } if (j === 0) h = eh - 5; if (j === R) h = -60;
    P[k * 3] = x; P[k * 3 + 1] = h; P[k * 3 + 2] = z; W[k] = wood(x, z, h); const am = reach(x, z, half, B) * e, tl = peaks(x, z, B), f = (dx: number, dz: number) => hills(x + dx, z + dz, half, B) * e + reach(x + dx, z + dz, half, B) * e * tl; F[k * 3] = (f(6, 0) - f(-6, 0)) / 12; F[k * 3 + 1] = (f(0, 6) - f(0, -6)) / 12; F[k * 3 + 2] = am / B.wide;
  }
  const pos = new BufferAttribute(P, 3), aw = new BufferAttribute(W, 1), af = new BufferAttribute(F, 3), nn = new BufferAttribute(new Float32Array(P.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3), Q = 8, st = A / Q;
  for (let q = 0; q < Q; q++) {
    const ix: number[] = []; for (let j = 0; j < R; j++) for (let i = q * st; i < (q + 1) * st; i++) { const a = j * w + i, b = a + w; if (P[a * 3 + 1] < -4 && P[b * 3 + 1] < -4 && P[a * 3 + 4] < -4 && P[b * 3 + 4] < -4) continue; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nn); g.setAttribute('aWood', aw); g.setAttribute('aFar', af); g.setIndex(ix); const a = ((q + 0.5) / Q) * Math.PI * 2, d = half + far * 0.5; g.boundingSphere = new Sphere(new Vector3(Math.sin(a) * d, 150, Math.cos(a) * d), 1060); const M = new Mesh(g, m); o.add(M);
  }
  void c; void s; o.name = 'ranges'; o.userData.free = () => (o.children as Mesh[]).forEach((p) => p.geometry.dispose()); return o;
}
/** For the shader: turn and shift of the square. */
export const farU = () => { const B = back(), [c, s, x, z] = rot(B); return { uFarR: { value: [c, s, x, z] }, uFarW: { value: 1 / (L * B.wide) }, uStair: { value: B.stair ?? 0 } }; };

let safe: { d: Uint8Array; w: number; step: number; half: number } | null = null;
/** Metres from the nearest spot where anyone can stand, for open places; counts no further than about sixty. */
export const away = (x: number, z: number) => { if (!safe) return 0; const i = Math.round((x + safe.half) / safe.step), j = Math.round((z + safe.half) / safe.step); return i < 0 || j < 0 || i >= safe.w || j >= safe.w ? 60 : Math.min(12, safe.d[j * safe.w + i]) * safe.step; };
/** The ground as drawn, for places that are open to the horizon. Wherever anyone can stand it is the walked ground, to the last triangle; past the foot of the unclimbable wall the wall is taken away and the measured land goes on. */
export function openUp(H: Float32Array, src: Float32Array, N: number, step: number, half: number, limit: number) {
  const w = N + 1, B = back(), out = new Float32Array(H), lvl = new Float32Array(H), dist = new Uint8Array(w * w).fill(255), been = new Uint8Array(N * N * 2), q: number[] = [], at = (i: number) => -half + i * step;
  // Step from triangle to triangle, across shared sides, over everything gentle enough to stand on.
  const steepness = (i: number, j: number, u: number) => { const a = H[j * w + i], b = H[(j + 1) * w + i], c = H[(j + 1) * w + i + 1], d = H[j * w + i + 1]; return (u ? Math.hypot(c - b, c - d) : Math.hypot(d - a, b - a)) / step; };
  const push = (i: number, j: number, u: number) => { if (i < 0 || j < 0 || i >= N || j >= N) return; const k = (j * N + i) * 2 + u; if (been[k]) return; const m = Math.max(Math.min(Math.abs(at(i)), Math.abs(at(i + 1))), Math.min(Math.abs(at(j)), Math.abs(at(j + 1)))); if (m > limit + 1 || (m > limit - 60 && steepness(i, j, u) > 1.3)) return; been[k] = 1; q.push(k); };
  push(N / 2, N / 2, 0); while (q.length) { const k = q.pop()!, u = k & 1, i = (k >> 1) % N, j = ((k >> 1) / N) | 0; for (const [a, b] of u ? [[1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [0, 1]]) dist[(j + b) * w + i + a] = 0; push(i, j, 1 - u); if (u) { push(i + 1, j, 0); push(i, j + 1, 0); } else { push(i - 1, j, 1); push(i, j - 1, 1); } }
  // At the foot of a wall feet feel the slope over a stride, not triangle by triangle, so any square beside the reached land that has one spot they could hold counts as well.
  const high = (x: number, z: number) => { const gx = clamp(x, 0, N - 0.001), gz = clamp(z, 0, N - 0.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, k = j * w + i; return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + w] - H[k]) * v : H[k + w + 1] + (H[k + w] - H[k + w + 1]) * (1 - u) + (H[k + 1] - H[k + w + 1]) * (1 - v); }, e = 0.7 / step;
  const holds = (i: number, j: number) => { for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const x = i + a / 4, z = j + b / 4; if (Math.max(Math.abs(at(x)), Math.abs(at(z))) <= limit + 1 && Math.hypot(high(x + e, z) - high(x - e, z), high(x, z + e) - high(x, z - e)) / 1.4 < 1.2) return true; } return false; };
  const tried = new Uint8Array(N * N), edge: number[] = [], beside = (i: number, j: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= N || J >= N || tried[J * N + I]) continue; const k = J * w + I; if (dist[k] === 0 && dist[k + 1] === 0 && dist[k + w] === 0 && dist[k + w + 1] === 0) continue; tried[J * N + I] = 1; edge.push(J * N + I); } };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (been[(j * N + i) * 2] || been[(j * N + i) * 2 + 1]) beside(i, j); while (edge.length) { const c = edge.pop()!, i = c % N, j = (c / N) | 0; if (!holds(i, j)) continue; const k = j * w + i; dist[k] = dist[k + 1] = dist[k + w] = dist[k + w + 1] = 0; beside(i, j); }
  for (let r = 1; r < 12; r++) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (dist[k] !== 255) continue; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < w && J < w && dist[J * w + I] === r - 1) { dist[k] = r; lvl[k] = lvl[J * w + I]; a = 2; break; } } }
  safe = { d: dist, w, step, half };
  for (let j = 0, k = 0; j < w; j++) for (let i = 0; i < w; i++, k++) if (dist[k] > 0) { const x = at(i), z = at(j), h = B.cut ? B.cut(x, z, src[k]) : src[k]; out[k] = dist[k] === 255 ? h : lerp(Math.min(H[k], lvl[k] + 1.6), h, smooth(0.5, 6, dist[k])); }
  return out;
}
