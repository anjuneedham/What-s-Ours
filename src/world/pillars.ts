import { BufferAttribute, BufferGeometry, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { TAU, clamp, fbm, lerp, noise, rng, smooth } from '../core/math';
import { rockSnow } from './cave';
import { away, back, beyond, overLena } from './far';
import type { Sort } from './grow';
import { HALF, REG, seen, seenSlope } from './terrain';

/** Standing rock. `stack` is granite split into rounded blocks, one on another; `spire` is old lime worn into thin towers with a bed standing proud every few metres. Radius 1 at the foot, height 1. */
export function tower(seed: number, seg: number, rings: number, kind: 'stack' | 'spire') {
  const r = rng(seed), J: number[] = [0], n = kind === 'stack' ? 3 + Math.floor(r() * 2) : 11; for (let i = 1; i < n; i++) J.push((i + (r() - 0.5) * 0.75) / n); J.push(1); const B = J.map(() => [(r() - 0.5) * (kind === 'stack' ? 0.1 : 0.2), (r() - 0.5) * (kind === 'stack' ? 0.1 : 0.2), kind === 'stack' ? 0.94 + r() * 0.12 : 0.86 + r() * 0.3, r() * TAU]), cr = Array.from({ length: kind === 'stack' ? 5 : 6 }, () => [r() * TAU, kind === 'stack' ? 0.26 + r() * 0.26 : 0.1 + r() * 0.14]), lean = (r() - 0.5) * 0.3, heads = cr.map(() => 0.62 + r() * 0.38), k1 = kind === 'stack' ? 0.45 : 1, p: number[] = [], ix: number[] = [], ex = kind === 'stack' ? 5 : 3;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const t = j / rings, a = (i / seg) * TAU, y = Math.min(1, t * 1.06), top = clamp((t * 1.06 - 1) / 0.06); let b = 0; while (b < n - 1 && y >= J[b + 1]) b++; const f = (y - J[b]) / (J[b + 1] - J[b]), q = B[b], c = Math.cos(a - q[3] * 0.25), s = Math.sin(a - q[3] * 0.25), sq = (Math.abs(c) ** ex + Math.abs(s) ** ex) ** (-1 / ex);
    const edge = Math.min(f, 1 - f), joint = kind === 'stack' ? 0.07 * (1 - smooth(0, 0.07, edge)) + 0.02 * (1 - smooth(0, 0.45, edge)) : 0.17 * smooth(0.45, 0.95, f); let R = sq * q[2] * (1 - joint) * (kind === 'stack' ? lerp(1.2, 0.66, y ** 1.2) : lerp(1.25, 0.3, y ** 0.8)); for (const [ca, cd] of cr) { const d = Math.abs(Math.atan2(Math.sin(a - ca - 0.25 * k1 * Math.sin(y * 5)), Math.cos(a - ca - 0.25 * k1 * Math.sin(y * 5)))); R *= 1 - cd * (1 - smooth(0.02, 0.3, d)); }
    // Granite splits from the top down: each buttress between two cracks ends at a height of its own.
    let up = 1; if (kind === 'stack') { let w = 0, h = 0; cr.forEach(([ca], m) => { const v = Math.exp(Math.cos(a - ca - 0.6) * 5); w += v; h += v * heads[m]; }); up = lerp(h / w, 1, top * 0.75); }
    const X = Math.cos(a), Z = Math.sin(a); R *= 1 + (kind === 'stack' ? 0.3 : 0.16) * fbm(X * 1.5 + seed, Z * 1.5 + y * 3, 3) + 0.05 * noise(X * 6 + seed, y * 22 + Z * 5); R *= Math.sqrt(Math.max(0, 1 - top * top)); p.push(X * R + q[0] * smooth(0, 0.2, y) + lean * y * y, y * up + top * 0.035 - (j ? 0 : 0.12), Z * R + q[1] * smooth(0, 0.2, y)); if (j < rings && i < seg) { const k = j * (seg + 1) + i, w = k + seg + 1; ix.push(k, w, k + 1, w, w + 1, k + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(p.length).fill(1), 3)); g.setIndex(ix); return g;
}
/** Normals have to be worked out at the shape the rock is drawn in, tall and narrow. */
const shaped = (g: BufferGeometry, tall: number) => { g.scale(1, tall, 1); g.computeVertexNormals(); return g; };
/** Rocks that stand like people. Large ones only where nobody can walk; small ones take the place, the foot and the collision of a boulder that was already there. */
export function pillars(rocks: Matrix4[]): { kinds: Record<string, Sort>; rocks: Matrix4[] } | null {
  const id = REG?.id, conf = ({ yenisei: { kind: 'stack', tall: 3.5, small: 2.9, n: 60, lo: 20, hi: 92 }, baikal: { kind: 'stack', tall: 1.7, small: 9, n: 7, lo: 12, hi: 30 }, lena: { kind: 'spire', tall: 4.2, small: 1.16, n: 210, lo: 18, hi: 58 } } as Record<string, { kind: 'stack' | 'spire'; tall: number; small: number; n: number; lo: number; hi: number }>)[id ?? '']; if (!conf) return null;
  const V = 3, lists: Matrix4[][] = Array.from({ length: V }, () => []), keep: Matrix4[] = [], r = rng(501), q = new Quaternion(), up = new Vector3(0, 1, 0), B = back()!;
  const put = (x: number, y: number, z: number, R: number, h: number) => lists[Math.floor(r() * V)].push(new Matrix4().compose(new Vector3(x, y, z), q.setFromAxisAngle(up, r() * TAU), new Vector3(R, h / conf.tall, R)));
  for (const m of rocks) { const e = m.elements, s = Math.hypot(e[0], e[1], e[2]); if (s < conf.small || (id === 'lena' && seenSlope(e[12], e[14]) < 0.24)) { keep.push(m); continue; } put(e[12], seen(e[12], e[14]) - 0.6, e[14], s * 0.82, s * (id === 'lena' ? 4 + r() * 4.5 : 2.1 + r() * 2.6)); }
  const high = (x: number, z: number) => (Math.max(Math.abs(x), Math.abs(z)) < HALF - 8 ? seen(x, z) : beyond(x, z, HALF, B));
  // The Shaman's rock: two marble heads joined at the foot, off the cape. A smaller pair stands off the other end of the shore.
  if (id === 'baikal') for (const [x, z, R, h] of [[652, -372, 27, 44], [622, -398, 21, 33], [634, -384, 24, 16], [-668, 352, 20, 30], [-690, 372, 25, 21]]) put(x, -4, z, R, h);
  // The pillars of the Lena stand in ranks along the bluffs, wherever the ground is too steep for anyone, and again on the far bank.
  if (id === 'lena') for (let i = 0; i < 2600 && lists[0].length + lists[1].length + lists[2].length < 230; i++) { const far = i % 3 === 0, u = (r() - 0.5) * (far ? 3000 : 2300), v = far ? 1366 + r() * 26 : -46 + r() * 62, x = 0.87 * u - 0.494 * (v + 4), z = -0.494 * u - 0.87 * (v + 4), dv = overLena(x, z) - v, X = x + 0.494 * dv, Z = z + 0.87 * dv, R = far ? 9 + r() * 9 : 3.2 + r() * 4.5, h = R * (2.6 + r() * 2.2), y = high(X, Z); if (Math.max(Math.abs(X), Math.abs(Z)) < 596 + R && away(X, Z) < R + 1) continue; if (!far && Math.max(Math.abs(X), Math.abs(Z)) > 640) { put(X, y - 5, Z, R * 1.7, h * 1.35); continue; } put(X, y - (far ? 8 : 3), Z, R, h); }
  let left = id === 'lena' ? 0 : conf.n; for (let i = 0; i < 6000 && left > 0; i++) {
    const a = r() * TAU, d = 612 + r() * (id === 'yenisei' ? 330 : 120), k = 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), x = Math.sin(a) * d * k, z = Math.cos(a) * d * k, h = high(x, z); if (id === 'baikal' ? h > 1 || r() < 0.5 : h < 16) continue; if (id === 'yenisei' && noise(x * 0.006 + 4, z * 0.006) < 0.12) continue;
    // They stand in families: one tall, others at its shoulder.
    const fam = 1 + Math.floor(r() * 3), H = lerp(conf.lo, conf.hi, r() ** 1.7); for (let f = 0; f < fam; f++) { const g = f ? 0.45 + r() * 0.35 : 1, t = r() * TAU, o = f ? (H / conf.tall) * 1.35 : 0, X = x + Math.sin(t) * o, Z = z + Math.cos(t) * o; if (Math.max(Math.abs(X), Math.abs(Z)) < 602 + (H * g) / conf.tall) continue; put(X, high(X, Z) - 3, Z, (H * g) / conf.tall, H * g); left--; }
  }
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 }); rockSnow(mat, 7, true); const kinds: Record<string, Sort> = {}; lists.forEach((list, i) => { kinds['pillar' + i] = { list, mat: i ? mat.clone() : mat, size: conf.tall, levels: [{ geo: shaped(tower(31 + i * 7, 26, 40, conf.kind), conf.tall), to: [90, 150, 260], shadow: true }, { geo: shaped(tower(31 + i * 7, 13, 22, conf.kind), conf.tall), to: [1500, 1700, 2000] }] }; if (i) rockSnow(kinds['pillar' + i].mat as MeshStandardMaterial, 7, true); }); return { kinds, rocks: keep };
}
