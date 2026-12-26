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
const view = (r: Ref) => { const o = base + r[0], n = r[1]; return r[2] === 'u8' ? new Uint8Array(raw, o, n) : r[2] === 'i16' ? new Int16Array(raw, o, n) : r[2] === 'u16' ? new Uint16Array(raw, o, n) : new Uint32Array(raw, o, n); };
const metres = (r: Ref) => { const v = view(r), f = new Float32Array(v.length); for (let i = 0; i < f.length; i++) f[i] = v[i] / 20000; return f; };
const attrs = new Map<Ref, BufferAttribute>();
const once = (r: Ref, make: () => BufferAttribute) => { if (!attrs.has(r)) attrs.set(r, make()); return attrs.get(r)!; };
const uvs = (r: Ref) => once(r, () => { const v = view(r), f = new Float32Array(v.length); for (let i = 0; i < f.length; i++) f[i] = v[i] / 8000; return new BufferAttribute(f, 2); });
function rig(g: BufferGeometry, q: { wi: Ref; wv: Ref }) { g.setAttribute('skinIndex', once(q.wi, () => new BufferAttribute(view(q.wi), 4))); g.setAttribute('skinWeight', once(q.wv, () => new BufferAttribute(view(q.wv), 4, true))); }
const TWIN: Record<Base, Base> = { girl: 'woman', woman: 'girl', boy: 'man', man: 'boy' };
const shapes = new Map<string, BufferGeometry>();

/** Skin, drifted toward the other body of the same sex so no two faces are alike. */
export function bodyGeo(b: Base, drift: number) {
  const key = b + drift.toFixed(2); if (shapes.has(key)) return shapes.get(key)!;
  const B = H.bodies[b], g = new BufferGeometry(), p = metres(B.p), hb = H.bones.indexOf('head'), nb = H.bones.indexOf('neck'); const wi = view(H.skin.wi), wv = view(H.skin.wv);
  if (drift) { const q = metres(H.bodies[TWIN[b]].p), a = B.j.head, c = H.bodies[TWIN[b]].j.head; for (let i = 0; i < p.length / 3; i++) { let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k] / 255; else if (wi[i * 4 + k] === nb) w += (wv[i * 4 + k] / 255) * 0.15; for (let k = 0; k < 3; k++) p[i * 3 + k] += (q[i * 3 + k] - c[k] / 10 - p[i * 3 + k] + a[k] / 10) * drift * w; } }
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(view(B.n), 3, true)); g.setAttribute('uv', uvs(H.skin.uv)); rig(g, H.skin); g.setIndex(once(H.skin.i, () => new BufferAttribute(view(H.skin.i), 1)));
  const mi = view(B.mi), morph = (r: Ref) => { const d = metres(r), f = new Float32Array(p.length); for (let i = 0; i < mi.length; i++) for (let k = 0; k < 3; k++) f[mi[i] * 3 + k] = d[i * 3 + k]; return new BufferAttribute(f, 3); };
  g.morphAttributes.position = [morph(B.blink), morph(B.talk)]; g.morphTargetsRelative = true; shapes.set(key, g); return g;
}
/** Hides in this person's colours: 0 tunic, 1 mantle and boots, 2 fur, 3 straps. */
export function clothGeo(b: Base, part: 'cloth' | 'fur', cols: string[], seed: number) {
  const key = part + b + cols.join() + seed; if (shapes.has(key)) return shapes.get(key)!; const B = H.bodies[b][part], g = new BufferGeometry(), p = metres(B.p), c = view(B.c!), k = cols.map((s) => new Color(s)), out = new Float32Array(p.length), r = rng(seed + 3), t = new Color();
  for (let i = 0; i < c.length; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; t.copy(k[c[i]]); if (part === 'fur') { if (i % 6 === 0) r(); { const e = noise(Math.floor(i / 6) * 1.7, 3); t.lerp(k[0], 0.4 + e * 0.35).multiplyScalar(3.1 + e * 1.1); } } else t.lerp(k[1], Math.max(0, fbm(x * 7 + seed, y * 6 + z * 5) * 0.7)).multiplyScalar(2.8 + noise(x * 16, y * 14 + z * 9) * 0.16); out.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('position', once(B.p, () => new BufferAttribute(p, 3))); g.setAttribute('uv', uvs(B.uv!)); g.setAttribute('color', new BufferAttribute(out, 3)); rig(g, B);
  if (B.i) { g.setIndex(once(B.i, () => new BufferAttribute(view(B.i!), 1))); g.computeVertexNormals(); weld(g); } else { const n = new Float32Array(p.length); for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(p[i], p[i + 2]) || 1; n[i] = (p[i] / l) * 0.8; n[i + 1] = 0.6; n[i + 2] = (p[i + 2] / l) * 0.8; } g.setAttribute('normal', new BufferAttribute(n, 3)); }
  shapes.set(key, g); return g;
}
/** Average normals across the seam where a loft closes on itself. */
function weld(g: BufferGeometry) { const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!m.has(k)) m.set(k, []); m.get(k)!.push(i); } const v = new Vector3(); for (const l of m.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i))); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); } }
export function hairGeo(b: Base, id: string) {
  const key = 'h' + b + id; if (shapes.has(key)) return shapes.get(key)!; const s = H.bodies[b].hair[id], t = H.hair[id], g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(metres(s.p), 3)); g.setAttribute('uv', uvs(t.uv)); g.setIndex(once(t.i, () => new BufferAttribute(view(t.i), 1))); rig(g, s); g.computeVertexNormals();
  if (!id.startsWith('@')) { const p = g.attributes.position, n = g.attributes.normal, c = H.bodies[b].j.head; for (let i = 0; i < p.count; i++) { const v = new Vector3(p.getX(i) - c[0] / 10, p.getY(i) - c[1] / 10 - 0.08, p.getZ(i) - c[2] / 10 - 0.02).normalize(), q = new Vector3(n.getX(i), n.getY(i), n.getZ(i)); if (q.dot(v) < 0) q.negate(); q.lerp(v, 0.55).normalize(); n.setXYZ(i, q.x, q.y, q.z); } }
  shapes.set(key, g); return g;
}
/** A mane nobody has ever cut: locks grown from the scalp, over whatever lies beneath. `len` in metres. */
export function maneGeo(b: Base, col: string, len: number, thick: number, seed: number) {
  const key = 'm' + b + col + len + thick + seed; if (shapes.has(key)) return shapes.get(key)!; const B = H.bodies[b], p = metres(B.p), n = view(B.n), c = B.j.head, hy = c[1] / 10, hz = c[2] / 10, hb = H.bones.indexOf('head'), cb = H.bones.indexOf('chest'), wi = view(H.skin.wi), wv = view(H.skin.wv), r = rng(seed + 31), pos: number[] = [], uv: number[] = [], nor: number[] = [], cl: number[] = [], w1: number[] = [], e = eyeAt(b), t = new Color(), tone = new Color(col), seen = new Set<string>();
  const N = new Vector3(), T = new Vector3(), D = new Vector3(), Q = new Vector3();
  for (let i = 0; i < p.length / 3; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (wi[i * 4 + k] === hb) w += wv[i * 4 + k]; if (w < 200) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], dz = z - hz; const line = dz > 0.03 ? e.y + 0.062 + Math.max(0, dz - 0.06) * 0.25 : dz > 0.005 ? e.y + 0.022 : e.y - 0.075; if (y < line || (Math.abs(x) > 0.066 && y < e.y + 0.012 && dz > -0.022)) continue;
    const id = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; if (seen.has(id)) continue; seen.add(id); if (r() > thick) continue; N.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).normalize(); if (N.z > 0.75 && y < e.y + 0.05) continue;
    const back = Math.min(1, Math.max(0, (0.05 - dz) / 0.12)), L = len * (0.4 + 0.6 * back) * (0.5 + r() * 0.75), W = 0.015 + r() * 0.013, v = Math.floor(r() * 4) / 4; t.copy(tone).multiplyScalar(1.35 + r() * 1.0); if (r() < 0.2) t.lerp(new Color('#d9843f'), 0.18);
    // Three segments: out of the scalp, over the curve of the skull, then down.
    D.copy(N).multiplyScalar(0.34).add(Q.set(Math.sign(x || r() - 0.5) * 0.3, -0.15, -0.75 + back * 0.4)); D.x += (r() - 0.5) * 0.5; D.normalize(); T.set(-D.z, (r() - 0.5) * 0.5, D.x).normalize(); if (Math.abs(N.dot(T)) > 0.5) T.crossVectors(N, D).normalize(); Q.set(x, y, z).addScaledVector(N, -0.003); let pA = Q.clone(), wa = W;
    for (let s = 0; s < 3; s++) { const D2 = D.clone().lerp(DN, [0.38, 0.86, 1][s]).normalize(), pB = pA.clone().addScaledVector(D2, L / 3), hd = Math.hypot(pB.x, pB.z - hz + 0.01), rad = pB.y > e.y - 0.09 ? 0.079 : 0.058; const lim = rad + 0.012 + (s === 2 ? 0.022 : 0.012) + (i % 7) * 0.0022, k = hd < rad ? rad / hd : hd > lim ? lim / hd : 1; if (k !== 1) { pB.x *= k; pB.z = hz - 0.01 + (pB.z - hz + 0.01) * k; } const wb = W * [1.1, 0.95, 0.55][s]; for (const [q, a, f] of [[pA, -wa, s / 3], [pA, wa, s / 3], [pB, wb, (s + 1) / 3], [pA, -wa, s / 3], [pB, wb, (s + 1) / 3], [pB, -wb, (s + 1) / 3]] as [Vector3, number, number][]) { pos.push(q.x + T.x * a, q.y + T.y * a, q.z + T.z * a); uv.push(v + (a / W / 2.4 + 0.5) * 0.25, f); nor.push(N.x, N.y * 0.6 + 0.4, N.z); cl.push(t.r, t.g, t.b); w1.push(Math.min(0.85, Math.max(0, (e.y - 0.13 - q.y) / 0.1))); } pA = pB; wa = wb; }
  }
  const g = new BufferGeometry(), m = w1.length; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cl), 3)); const si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { si[i * 4] = hb; si[i * 4 + 1] = cb; sw[i * 4 + 1] = w1[i] * 255; sw[i * 4] = 255 - sw[i * 4 + 1]; } g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4, true)); void hy; shapes.set(key, g); return g;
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
export const clothMat = () => mat('cloth', () => { if (!hideT) paintHide(); return rim(new MeshStandardMaterial({ map: hideT, bumpMap: hideT, bumpScale: 2.2, vertexColors: true, roughness: 0.94, side: DoubleSide }), 0.35, 'c'); });
export const furMat = () => mat('fur', () => { if (!furT) paintHide(); return rim(new MeshStandardMaterial({ map: furT, vertexColors: true, roughness: 1, side: DoubleSide, alphaTest: 0.34 }), 0.5, 'f'); });
export const hairMat = (id: string, col: string) => mat('hair' + id + col, () => rim(new MeshStandardMaterial({ map: tex.get('hair_' + id)!, color: new Color(col).multiplyScalar(2.3), roughness: 0.55, side: DoubleSide, alphaTest: 0.38 }), 0.7, 'h'));
export const smallMat = (id: string, col = '#ffffff') => mat(id + col, () => new MeshStandardMaterial({ map: tex.get(id)!, color: col, roughness: id.startsWith('eye') ? 0.12 : 0.8, side: id.startsWith('eye') ? 0 : DoubleSide, alphaTest: id.startsWith('eye') ? 0 : 0.25 }));
function rim(m: MeshStandardMaterial, k: number, id: string) { m.customProgramCacheKey = () => 'rim' + id; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*rm*${k.toFixed(2)}*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03)));\n#include <opaque_fragment>`); }; return m; }
/** Skin: real pores and creases from the baked map, light bleeding red at the edges, ochre where she has painted it. */
export const skinMat = (b: Base, col: string, ochre: boolean) => mat('skin' + b + col + ochre, () => {
  const e = eyeAt(b), sx = b === 'girl' || b === 'woman' ? 'f' : 'm', m = new MeshStandardMaterial({ map: tex.get('skin_' + sx)!, color: new Color(col).multiplyScalar(1.42), roughness: 0.6 }); m.customProgramCacheKey = () => 'skin3' + b + ochre;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <color_fragment>', `#include <color_fragment>
      ${ochre ? `{vec3 q=vP-vec3(0.,${e.y.toFixed(4)},${e.z.toFixed(4)});float ax=abs(q.x);float w=fract(sin(dot(floor(vP.xy*900.),vec2(12.9,78.2)))*43758.5);float a=smoothstep(.0,.004,ax-.021)*smoothstep(.0,.004,.056-ax);float l=max(1.-smoothstep(.0026,.004,abs(q.y+.024+ax*.12)),1.-smoothstep(.0026,.004,abs(q.y+.037+ax*.12)));if(q.z>-.06)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.045,.012),l*a*(.65+.3*w));}` : ''}`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);outgoingLight+=diffuseColor.rgb*vec3(1.1,.42,.26)*rm*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03)))*.55+reflectedLight.directDiffuse*vec3(.13,.03,.0);\n#include <opaque_fragment>`);
  }; return m;
});
export { Bone, Matrix4 };
