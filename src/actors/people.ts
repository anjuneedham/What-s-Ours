import { Bone, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Matrix4, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture, Vector3 } from 'three';
import { fbm, noise, rng } from '../core/math';
import binUrl from './data/people.bin?inline';

/** The four baked people (scripts/bake/people.py) and everything made from them. */
export type Base = 'girl' | 'woman' | 'boy' | 'man';
type Ref = [number, number, 'u8' | 'i16' | 'u16' | 'u32'];
interface Part { p: Ref; wi: Ref; wv: Ref; uv?: Ref; c?: Ref; i?: Ref }
export interface Body { p: Ref; n: Ref; mi: Ref; blink: Ref; talk: Ref; cloth: Part; fur: Part; j: Record<string, [number, number, number]>; h: number; hair: Record<string, Part> }
interface Head { bones: string[]; skin: { uv: Ref; wi: Ref; wv: Ref; i: Ref }; hair: Record<string, { uv: Ref; i: Ref }>; bodies: Record<Base, Body> }
export let H: Head; let raw: ArrayBuffer, base = 0;
const files = import.meta.glob('./data/*.webp', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
const tex = new Map<string, Texture>();

/** Everything is packed in the script itself, so it works offline and under a strict content policy. */
export async function loadPeople() {
  const b64 = atob((binUrl as string).slice((binUrl as string).indexOf(',') + 1)), z = new Uint8Array(b64.length); for (let i = 0; i < z.length; i++) z[i] = b64.charCodeAt(i);
  raw = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(raw).getUint32(0, true); H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as Head; base = 4 + n;
  await Promise.all(Object.entries(files).map(([k, url]) => new Promise<void>((res, rej) => { const im = new Image(); im.onload = () => { const t = new Texture(im); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; tex.set(k.slice(7, -5), t); res(); }; im.onerror = () => rej(new Error(k)); im.src = url; })));
}
export const view = (r: Ref) => { const o = base + r[0], n = r[1]; return r[2] === 'u8' ? new Uint8Array(raw, o, n) : r[2] === 'i16' ? new Int16Array(raw, o, n) : r[2] === 'u16' ? new Uint16Array(raw, o, n) : new Uint32Array(raw, o, n); };
export const metres = (r: Ref) => { const v = view(r), f = new Float32Array(v.length); for (let i = 0; i < f.length; i++) f[i] = v[i] / 20000; return f; };
const attrs = new Map<Ref, BufferAttribute>();
const once = (r: Ref, make: () => BufferAttribute) => { if (!attrs.has(r)) attrs.set(r, make()); return attrs.get(r)!; };
const uvs = (r: Ref) => once(r, () => { const v = view(r), f = new Float32Array(v.length); for (let i = 0; i < f.length; i++) f[i] = v[i] / 8000; return new BufferAttribute(f, 2); });
function rig(g: BufferGeometry, q: { wi: Ref; wv: Ref }) { g.setAttribute('skinIndex', once(q.wi, () => new BufferAttribute(view(q.wi), 4))); g.setAttribute('skinWeight', once(q.wv, () => new BufferAttribute(view(q.wv), 4, true))); }
const TWIN: Record<Base, Base> = { girl: 'woman', woman: 'girl', boy: 'man', man: 'boy' };
const shapes = new Map<string, BufferGeometry>();

/** Expressions the bake never had, pulled out of the face by hand: smile, scowl, raised brows, worry. Offsets are from between the eyes, in metres. */
export const FACES = ['smile', 'stern', 'raise', 'worry'] as const;
function express(k: number, x: number, y: number, z: number, e: Vector3, o: Float32Array, i: number) {
  if (z < e.z - 0.045) return; const s = Math.sign(x) || 1, ax = Math.abs(x), dy = y - e.y, my = dy + 0.071, b = (cx: number, cy: number, r: number) => Math.exp(-((ax - cx) ** 2 + (dy - cy) ** 2) / (r * r)), corner = b(0.027, -0.071, 0.013), brow = Math.exp(-(((dy - 0.022) / 0.011) ** 2)) * Math.min(1, Math.max(0, (0.062 - ax) / 0.015)), inner = brow * Math.exp(-((ax / 0.02) ** 2)); let X = 0, Y = 0, Z = 0;
  if (k === 0) { const ch = b(0.04, -0.04, 0.018), lid = b(e.x, -0.0125, 0.012); X = s * (corner * 0.0052 + ch * 0.0015); Y = corner * 0.0062 + ch * 0.0034 + lid * 0.0016; Z = -corner * 0.0032 + ch * 0.0022; }
  if (k === 1) { X = -s * inner * 0.0018; Y = -brow * 0.0026 - inner * 0.0036 - corner * 0.0024; Z = inner * 0.0016 + Math.exp(-((my / 0.008) ** 2)) * (ax < 0.025 ? -0.0008 : 0); }
  if (k === 2) Y = brow * 0.0062 + Math.exp(-(((dy - 0.045) / 0.016) ** 2)) * 0.0025;
  if (k === 3) { X = -s * inner * 0.001; Y = inner * 0.0066 - brow * 0.0014 - corner * 0.0042; Z = -corner * 0.001; }
  o[i] += X; o[i + 1] += Y; o[i + 2] += Z;
}
const faces = (p: ArrayLike<number>, b: Base) => { const e = eyeAt(b); return FACES.map((_, k) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) express(k, p[i], p[i + 1], p[i + 2], e, o, i); return new BufferAttribute(o, 3); }); };
/** Somebody's own nose, jaw, chin and cheeks: small moves, well clear of the eyes, that make a stranger out of a shared head. */
function own(p: Float32Array, b: Base, seed: number, weight: (i: number) => number) {
  const e = eyeAt(b), r = rng(seed * 2140 + 5), t = Array.from({ length: 6 }, () => (0.35 + 0.65 * r()) * (r() < 0.5 ? -1 : 1)), bell = (v: number, w: number) => Math.exp(-((v / w) ** 2));
  for (let i = 0; i < p.length / 3; i++) {
    const w = weight(i); if (w < 0.02) continue; const x = p[i * 3], dy = p[i * 3 + 1] - e.y, z = p[i * 3 + 2] - e.z; if (dy > 0.03 || dy < -0.17) continue; const front = z > -0.02 ? 1 : Math.max(0, 1 + (z + 0.02) / 0.03), nose = bell(dy + 0.036, 0.017) * bell(x, 0.017) * front, jaw = bell(dy + 0.095, 0.034), chin = bell(dy + 0.1, 0.02) * bell(x, 0.03) * front, cheek = bell(dy + 0.032, 0.018) * bell(Math.abs(x) - 0.045, 0.02) * front;
    p[i * 3] += w * (x * (t[1] * 0.3 * nose + t[2] * 0.11 * jaw) + Math.sign(x) * t[5] * 0.0045 * cheek); p[i * 3 + 1] -= w * (t[4] * 0.006 * chin + t[3] * 0.003 * nose); p[i * 3 + 2] += w * (t[0] * 0.007 * nose + t[3] * 0.007 * chin);
  }
}
const mine: string[] = [];
/** Skin, drifted toward the other body of the same sex, and then given its own features. A seed under 40 leaves the head as it was made. */
export function bodyGeo(b: Base, drift: number, seed = 0) {
  const key = b + drift.toFixed(3) + (seed < 40 ? '' : '#' + seed); if (shapes.has(key)) return shapes.get(key)!; if (seed >= 40) { mine.push(key); if (mine.length > 30) { const k = mine.shift()!; shapes.get(k)?.dispose(); shapes.delete(k); } }
  const B = H.bodies[b], g = new BufferGeometry(), p = metres(B.p), hb = H.bones.indexOf('head'), nb = H.bones.indexOf('neck'); const wi = view(H.skin.wi), wv = view(H.skin.wv);
  if (drift) { const q = metres(H.bodies[TWIN[b]].p), a = B.j.head, c = H.bodies[TWIN[b]].j.head; for (let i = 0; i < p.length / 3; i++) { let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k] / 255; else if (wi[i * 4 + k] === nb) w += (wv[i * 4 + k] / 255) * 0.15; for (let k = 0; k < 3; k++) p[i * 3 + k] += (q[i * 3 + k] - c[k] / 10 - p[i * 3 + k] + a[k] / 10) * drift * w; } }
  if (seed >= 40) own(p, b, seed, (i) => { let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k] / 255; return w; });
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(view(B.n), 3, true)); g.setAttribute('uv', uvs(H.skin.uv)); rig(g, H.skin); g.setIndex(once(H.skin.i, () => new BufferAttribute(view(H.skin.i), 1)));
  const mi = view(B.mi), morph = (r: Ref) => { const d = metres(r), f = new Float32Array(p.length); for (let i = 0; i < mi.length; i++) for (let k = 0; k < 3; k++) f[mi[i] * 3 + k] = d[i * 3 + k]; return new BufferAttribute(f, 3); };
  g.morphAttributes.position = [morph(B.blink), morph(B.talk), ...faces(p, b)]; g.morphTargetsRelative = true; shapes.set(key, g); return g;
}
export function hairGeo(b: Base, id: string) {
  const key = 'h' + b + id; if (shapes.has(key)) return shapes.get(key)!; const s = H.bodies[b].hair[id], t = H.hair[id], g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(metres(s.p), 3)); g.setAttribute('uv', uvs(t.uv)); g.setIndex(once(t.i, () => new BufferAttribute(view(t.i), 1))); rig(g, s); g.computeVertexNormals();
  if (!id.startsWith('@')) { const p = g.attributes.position, n = g.attributes.normal, c = H.bodies[b].j.head; for (let i = 0; i < p.count; i++) { const under = c[1] / 10 - 0.09 - p.getY(i); if (under > 0) { p.setY(i, c[1] / 10 - 0.09 - under * 0.42); if (p.getZ(i) < c[2] / 10) p.setZ(i, p.getZ(i) - 0.016 * Math.min(1, under / 0.12)); } const v = new Vector3(p.getX(i) - c[0] / 10, Math.max(p.getY(i) - c[1] / 10 - 0.08, -0.02), p.getZ(i) - c[2] / 10 - 0.02).normalize(), q = new Vector3(n.getX(i), n.getY(i), n.getZ(i)); if (q.dot(v) < 0) q.negate(); q.lerp(v, 0.55); q.y = Math.max(q.y, -0.1); q.normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
  if (id.startsWith('@brow')) { const p = g.attributes.position.array as Float32Array; g.morphAttributes.position = [new BufferAttribute(new Float32Array(p.length), 3), new BufferAttribute(new Float32Array(p.length), 3), ...faces(p, b)]; g.morphTargetsRelative = true; }
  shapes.set(key, g); return g;
}
/** A mane nobody has ever cut: tapering locks grown from the scalp, falling over the skull and on to the shoulders. `len` in metres. */
export function maneGeo(b: Base, col: string, len: number, thick: number, seed: number, fringe: boolean) {
  const key = 'm' + b + col + len + thick + seed; if (shapes.has(key)) return shapes.get(key)!; const B = H.bodies[b], p = metres(B.p), n = view(B.n), hz = B.j.head[2] / 10, hb = H.bones.indexOf('head'), cb = H.bones.indexOf('chest'), wi = view(H.skin.wi), wv = view(H.skin.wv), r = rng(seed + 31), e = eyeAt(b), tone = new Color(col), sun = tone.clone().lerp(new Color('#d08a4a'), 0.3), t = new Color(), seen = new Set<string>();
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], cl: number[] = [], w1: number[] = [], ix: number[] = [], N = new Vector3(), T = new Vector3(), D = new Vector3(), O = new Vector3(), Q = new Vector3(), SEG = 6;
  for (let i = 0; i < p.length / 3; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k]; if (w < 200) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], dz = z - hz, ax = Math.abs(x);
    const line = (dz > 0.03 ? e.y + (fringe ? 0.046 : 0.056) + Math.max(0, dz - 0.06) * 0.25 : dz > 0.005 ? e.y + 0.02 : e.y - 0.075) + noise(x * 90 + seed, z * 60) * 0.006; if (y < line || (ax > 0.066 && y < e.y + 0.012 && dz > -0.022)) continue;
    const id = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; if (seen.has(id)) continue; seen.add(id); if (r() > thick * 0.8) continue; N.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).normalize(); if (N.z > 0.75 && y < e.y + (fringe ? 0.043 : 0.05)) continue;
    const back = Math.min(1, Math.max(0, (0.05 - dz) / 0.12)), front = dz > 0.045 && y < e.y + 0.1, bang = fringe && front && r() < 0.6, L = bang ? 0.035 + r() * 0.035 : len * (0.55 + 0.45 * back) * (0.42 + 0.75 * r() ** 0.7), W = 0.0075 + r() * 0.007, v = Math.floor(r() * 4) / 4, sd = Math.sign(x + (r() - 0.5) * 0.02) || 1, off = 0.003 + r() * r() * 0.017, wave = 0.12 + r() * 0.3, ph = r() * 6.28, dark = 0.75 + r() * 0.75;
    if (bang) D.set((r() - 0.5) * 1.1 + 0.35, -0.5, 0.75).normalize(); else D.copy(N).multiplyScalar(0.45).add(Q.set(sd * (front ? 0.75 : 0.28), 0.05, -0.6 + back * 0.35)); D.x += (r() - 0.5) * 0.4; D.normalize(); Q.set(x, y, z).addScaledVector(N, -0.003); const s0 = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const f = s / SEG; O.set(Q.x, Math.max(-0.012, (Q.y - e.y - 0.02) * 0.55), Q.z - hz - 0.008).normalize(); T.crossVectors(D, O).normalize(); const wd = W * [0.7, 1, 1, 0.92, 0.75, 0.48, 0.1][s]; t.copy(tone).lerp(sun, f * f * 0.8).multiplyScalar(dark * (0.62 + 0.75 * f + 0.35 * Math.max(0, O.y)));
      for (const a of [-1, 1]) { pos.push(Q.x + T.x * wd * a, Q.y + T.y * wd * a, Q.z + T.z * wd * a); uv.push(v + (a * 0.36 + 0.5) * 0.25, 0.08 + f * 0.92); nor.push(O.x * 0.8 + T.x * a * 0.35, O.y * 0.8 + 0.3, O.z * 0.8 + T.z * a * 0.35); cl.push(t.r, t.g, t.b); w1.push(Math.min(0.55, Math.max(0, (e.y - 0.13 - Q.y) / 0.16))); }
      if (s < SEG) { const k = s0 + s * 2; ix.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      // Fall, wander a little, and never pass inside the head or the shoulders.
      D.lerp(DN, bang ? 0.25 : [0.16, 0.34, 0.5, 0.4, 0.3, 0.3][s] ?? 0).normalize(); Q.addScaledVector(D, L / SEG).addScaledVector(T, Math.sin(ph + s * 1.5) * wave * 0.009);
      const up = Q.y - e.y - 0.012, hx = 0.077 + off * 0.8, hy = 0.112 + off * 0.8, hd = 0.098 + off * 0.8, cz = hz + 0.004; if (up > -0.075) { const q = Math.sqrt((Q.x / hx) ** 2 + (up / hy) ** 2 + ((Q.z - cz) / hd) ** 2); if (q < 1 && !bang) { const k = 1 / Math.max(q, 0.2); Q.x *= k; Q.z = cz + (Q.z - cz) * k; Q.y = e.y + 0.012 + up * (1 + (k - 1) * 0.4); } else if (q > 1.2 && !bang) { const k = 1.2 / q; Q.x *= k; Q.z = cz + (Q.z - cz) * k; } }
      else { const drop = Math.min(1, (-0.075 - up) / 0.1), rad = 0.062 + off * 0.8 + drop * 0.022, q = Math.hypot(Q.x, Q.z - hz + 0.012); if (q < rad || q > rad + 0.03) { const k = (q < rad ? rad : rad + 0.03) / Math.max(q, 0.01); Q.x *= k; Q.z = hz - 0.012 + (Q.z - hz + 0.012) * k; } }
    }
  }
  return cards(key, pos, uv, nor, cl, w1, hb, cb, ix);
}
function cards(key: string, pos: number[], uv: number[], nor: number[], cl: number[], w1: number[] | null, hb: number, cb: number, ix?: number[]) {
  const g = new BufferGeometry(), m = pos.length / 3, si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cl), 3));
  for (let i = 0; i < m; i++) { si[i * 4] = hb; si[i * 4 + 1] = cb; const c = w1 ? w1[i] * 255 : 0; sw[i * 4 + 1] = c; sw[i * 4] = 255 - sw[i * 4 + 1]; } g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4, true)); if (ix) g.setIndex(ix); shapes.set(key, g); return g;
}
const DN = new Vector3(0, -1, 0);
/** Beard: tufts grown from the jaw of the face itself. */
export function beardGeo(b: Base, col: string, grey: number) {
  const key = 'b' + b + col; if (shapes.has(key)) return shapes.get(key)!; const B = H.bodies[b], p = metres(B.p), n = view(B.n), J = B.j, hy = J.head[1] / 10, hz = J.head[2] / 10, hb = H.bones.indexOf('head'), wi = view(H.skin.wi), wv = view(H.skin.wv), r = rng(12), pos: number[] = [], uv: number[] = [], nor: number[] = [], c: number[] = []; const eye = eyeAt(b), mouthY = eye.y - 0.071, tone = new Color(col), t = new Color();
  const seen = new Set<string>(); for (let i = 0; i < p.length / 3; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k]; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (w < 110 || z < hz + 0.022 || n[i * 3 + 2] < -16000) continue;
    const dy = y - mouthY, side = Math.abs(x); const chin = dy < -0.012 && dy > -0.062, jaw = side > 0.042 && dy < 0.04 - (0.075 - side) * 0.3 && z < hz + 0.085 && dy > -0.06, lip = dy > 0.0085 && dy < 0.021 && side < 0.034 && z > eye.z - 0.012; if (!(chin || jaw || lip) || y < hy - 0.02 - 1) continue; const id = `${x.toFixed(3)},${y.toFixed(3)}`; if (seen.has(id)) continue; seen.add(id);
    for (let q = 0; q < (lip ? 2 : 3); q++) { const N = new Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).normalize(), T = new Vector3(N.z, 0, -N.x).normalize(), L = (lip ? 0.02 : 0.05 + Math.max(0, -dy) * 0.35) * (0.7 + r() * 0.6), D = new Vector3(lip ? Math.sign(x) * 0.5 : 0, -1, 0).addScaledVector(N, 0.42 + r() * 0.2).addScaledVector(T, (r() - 0.5) * 0.5).normalize(), W = L * 0.24, v = Math.floor(r() * 4) / 4; t.copy(tone).lerp(new Color('#cfc6b8'), grey * r()).multiplyScalar(1.7 + r() * 1.3);
      for (const [a, d] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(x + T.x * W * a + D.x * L * d - N.x * 0.002, y + 0.004 + D.y * L * d, z + T.z * W * a + D.z * L * d - N.z * 0.002); uv.push(v + (a * 0.5 + 0.5) * 0.25, d); nor.push(N.x, N.y + 0.3, N.z); c.push(t.r, t.g, t.b); } }
  }
  const g = new BufferGeometry(), m = pos.length / 3; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); const si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { si[i * 4] = hb; sw[i * 4] = 255; } g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4, true)); shapes.set(key, g); return g;
}
export function eyeAt(b: Base) { const p = metres(H.bodies[b].hair['@eyes'].p), v = new Vector3(); let n = 0; for (let i = 0; i < p.length; i += 3) if (p[i] > 0) { v.x += p[i]; v.y += p[i + 1]; v.z = Math.max(v.z, p[i + 2]); n++; } v.x /= n; v.y /= n; return v; }

/* ---------- surfaces ---------- */
let hideT: Texture, furT: Texture;
function paintHide() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(77), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (x / S) * 6.283, b = (y / S) * 6.283, n = fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + Math.cos(b) * 1.6) * 0.6 + fbm(Math.sin(b) * 2.2 + 9, Math.cos(a) * 2.2, 3) * 0.5, v = 190 + n * 75 + (r() - 0.5) * 26; im.data.set([v, v * 0.99, v * 0.96, 255], (y * S + x) * 4); } g.putImageData(im, 0, 0);
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, l = 6 + r() * 14; g.strokeStyle = r() < 0.5 ? 'rgba(60,40,24,.12)' : 'rgba(255,244,224,.10)'; g.lineWidth = 0.8 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y + l); g.stroke(); }
  // Seams, sewn with sinew.
  for (const x of [128, 300, 430]) { g.strokeStyle = 'rgba(40,24,14,.5)'; g.lineWidth = 3; g.beginPath(); for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin((y / S) * 12.566) * 7, y); g.stroke(); g.strokeStyle = 'rgba(236,218,184,.75)'; g.lineWidth = 2; for (let y = 6; y < S; y += 17) { const q = x + Math.sin((y / S) * 12.566) * 7; g.beginPath(); g.moveTo(q - 7, y); g.lineTo(q + 7, y + 6); g.stroke(); } }
  hideT = new CanvasTexture(c); hideT.wrapS = hideT.wrapT = RepeatWrapping; hideT.colorSpace = SRGBColorSpace; hideT.anisotropy = 4;
  const f = document.createElement('canvas'); f.width = 1024; f.height = 256; const h = f.getContext('2d')!; h.lineCap = 'round'; for (let k = 0; k < 4; k++) for (let i = 0; i < 330; i++) { const mid = k * 256 + 128, x0 = mid + (r() - 0.5) * 214, x1 = x0 + (mid - x0) * (0.1 + r() * 0.5) + (r() - 0.5) * 50, l = 70 + r() ** 0.7 * 180, v = 95 + (i / 330) * 120 + r() * 40; h.strokeStyle = `rgb(${v},${v * 0.965},${v * 0.91})`; for (let q = 0; q < 5; q++) { const t0 = q / 5, t1 = (q + 1) / 5, X = (t: number) => x0 + (x1 - x0) * t * t; h.lineWidth = 3.4 * (1 - t0 * 0.75); h.beginPath(); h.moveTo(X(t0), l * t0); h.lineTo(X(t1), l * t1); h.stroke(); } }
  furT = new CanvasTexture(f); furT.flipY = false; furT.colorSpace = SRGBColorSpace;
}
const mats = new Map<string, MeshStandardMaterial>();
const mat = (k: string, make: () => MeshStandardMaterial) => { if (!mats.has(k)) mats.set(k, make()); return mats.get(k)!; };
/** Hide: seams, scuffs, a worked hem in this person's paint, and nothing at all where a pelt has been cut away. */
export const clothMat = (paint: string) => mat('cloth' + paint, () => {
  if (!hideT) paintHide(); const m = rim(new MeshStandardMaterial({ map: hideT, bumpMap: hideT, bumpScale: 1.6, vertexColors: true, roughness: 0.94, side: DoubleSide }), 0.35, 'c'), was = m.onBeforeCompile, pc = { value: new Color(paint) };
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uPaint = pc; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aQ;varying vec4 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=aQ;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vQ;uniform vec3 uPaint;').replace('#include <color_fragment>', `#include <color_fragment>
      if(vQ.w<.02)discard;
      if(vQ.y<.3&&vQ.z>-.5){float u=vQ.y,x=vQ.x,k=0.;float ed=.75+.25*fract(sin(floor(x*160.)*12.9)*437.5);
       if(vQ.z>.5&&vQ.z<1.5){float s=x*64.,id=floor(s);if(u<.05*(.75+.5*fract(sin(id*91.7)*437.5))&&abs(fract(s)-.5)>.36)discard;k=smoothstep(.004,.0,abs(u-.06))*.8;}
       else if(vQ.z>1.5&&vQ.z<2.5){float z=abs(fract(x*20.)-.5)*.055;k=step(abs(u-.055-z),.0055)+step(abs(u-.032),.0035)+step(abs(u-.112),.003);}
       else if(vQ.z>2.5&&vQ.z<3.5){vec2 q=vec2((fract(x*32.)-.5)/32.,u-.05);vec2 q2=vec2((fract(x*32.+.5)-.5)/32.,u-.078);k=max(step(length(q),.0062),step(length(q2),.0045));}
       else if(vQ.z>3.5)k=step(abs(u-.045),.009)+step(abs(u-.078),.004);
       diffuseColor.rgb=mix(diffuseColor.rgb,uPaint*1.3,clamp(k,0.,1.)*.86*ed);diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.022,u));}`); };
  return m; });
export const furMat = () => mat('fur', () => { if (!furT) paintHide(); return rim(new MeshStandardMaterial({ map: furT, vertexColors: true, roughness: 1, side: DoubleSide, alphaTest: 0.34 }), 0.5, 'f'); });
export const hairMat = (id: string, col: string) => mat('hair' + id + col, () => rim(new MeshStandardMaterial({ map: tex.get('hair_' + id)!, color: new Color(col).multiplyScalar(2.3), roughness: 0.55, side: DoubleSide, alphaTest: 0.38 }), 0.7, 'h'));
export const smallMat = (id: string, col = '#ffffff') => mat(id + col, () => new MeshStandardMaterial({ map: tex.get(id)!, color: col, roughness: id.startsWith('eye') ? 0.12 : 0.8, side: id.startsWith('eye') ? 0 : DoubleSide, alphaTest: id.startsWith('eye') ? 0 : 0.25 }));
function rim(m: MeshStandardMaterial, k: number, id: string): MeshStandardMaterial { m.customProgramCacheKey = () => 'rim' + id; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*rm*${k.toFixed(2)}*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03)));\n#include <opaque_fragment>`); }; return m; }
/** Skin: real pores and creases from the baked map, light bleeding red at the edges, ochre where she has painted it. */
export const skinMat = (b: Base, col: string, ochre: boolean, down = false, hair = '#2a1a10') => mat('skin' + b + col + ochre + down + hair, () => {
  const e = eyeAt(b), sx = b === 'girl' || b === 'woman' ? 'f' : 'm', m = new MeshStandardMaterial({ map: tex.get('skin_' + sx)!, color: new Color(col).multiplyScalar(1.66), roughness: 0.58 }); m.customProgramCacheKey = () => 'skin3' + b + ochre + down;
  const hc = { value: new Color(hair).multiplyScalar(0.55) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uHair = hc; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform vec3 uHair;').replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 q=vP-vec3(0.,${e.y.toFixed(4)},${e.z.toFixed(4)});float ax=abs(q.x);float sc=max(smoothstep(.066,.082,q.y),smoothstep(-.088,-.1,q.z)*smoothstep(-.075,-.05,q.y)*(1.-smoothstep(.064,.068,ax)*smoothstep(.035,.02,q.y)));diffuseColor.rgb=mix(diffuseColor.rgb,uHair,sc*.92);}
      ${ochre ? `{vec3 q=vP-vec3(0.,${e.y.toFixed(4)},${e.z.toFixed(4)});float ax=abs(q.x);float w=fract(sin(dot(floor(vP.xy*900.),vec2(12.9,78.2)))*43758.5);float a=smoothstep(.0,.004,ax-.021)*smoothstep(.0,.004,.056-ax);float l=max(1.-smoothstep(.0026,.004,abs(q.y+.024+ax*.12)),1.-smoothstep(.0026,.004,abs(q.y+.037+ax*.12)));if(q.z>-.06)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.045,.012),l*a*(.65+.3*w));}` : ''}
      ${down ? `{vec3 q=vP-vec3(0.,${e.y.toFixed(4)},${e.z.toFixed(4)});float ax=abs(q.x),g=fract(sin(dot(floor(vP*1400.),vec3(12.9,78.2,37.7)))*43758.5);float jaw=smoothstep(-.03,-.075,q.y-ax*.35)*smoothstep(-.125,-.1,q.y)*smoothstep(-.09,-.05,q.z);float lip=smoothstep(.007,.002,abs(q.y+.057))*smoothstep(.034,.026,ax);float mth=smoothstep(.012,.007,abs(q.y+.0735))*smoothstep(.033,.026,ax);diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.42,.33),clamp(max(jaw*(1.-mth),lip),0.,1.)*(.35+.5*g));}` : ''}`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);outgoingLight+=diffuseColor.rgb*vec3(1.1,.42,.26)*rm*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03)))*.55+reflectedLight.directDiffuse*vec3(.12,.03,.0)+reflectedLight.indirectDiffuse*vec3(.3,.2,.15);\n#include <opaque_fragment>`);
  }; return m;
});
export { Bone, Matrix4 };
