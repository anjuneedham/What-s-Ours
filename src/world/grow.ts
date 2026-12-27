import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Frustum, FrontSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3, type Camera, type Texture } from 'three';
import { TAU, lerp, rng } from '../core/math';
import { cover } from './land';
import { N as NU, look, own, pics, tones } from './look';
import { GLSL_CLOUD, detail } from './paint';
import { CAVE } from './places';
import { GLSL_NOISE, U, type Season } from './season';
import { G, TEXEL, hm } from './terrain';

/* ---------- shapes: one mesh a plant, wood and leaves together; `aLeaf` tells them apart ---------- */
const UP = new Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
class Plant {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; l: number[] = []; i: number[] = [];
  private v(p: Vector3, n: Vector3, u: number, w: number, c: Color, leaf: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, w); this.c.push(c.r, c.g, c.b); this.l.push(leaf); }
  limb(pts: Vector3[], rad: number[], seg: number, vs: number, c: Color, root = 0) {
    const o = this.p.length / 3; let len = 0; pts.forEach((p, i) => { const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), a = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1) : UP).normalize(), b = V().crossVectors(a, d); if (i) len += p.distanceTo(pts[i - 1]);
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * TAU, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), R = rad[i] * (root && i < 2 ? 1 + root * Math.sin(t * 5 + 1) * (1 - i * 0.5) : 1); this.v(p.clone().addScaledVector(n, R), n, k / seg, len * vs, c, 0); if (i && k < seg) { const q = o + i * (seg + 1) + k, w = q - seg - 1; this.i.push(w, w + 1, q, w + 1, q + 1, q); } } });
  }
  /** A flat spray from `o` along `d`, bent down by `sag` over its length. */
  card(o: Vector3, d: Vector3, side: Vector3, l: number, w: number, n: Vector3, shade: number, sag = 0, cut = 1) {
    const k = this.p.length / 3, c = new Color(shade, shade, shade); for (let j = 0; j <= cut; j++) for (const s of [-1, 1]) { const t = j / cut, p = o.clone().addScaledVector(d, t * l).addScaledVector(side, s * w); p.y -= sag * l * t * t; this.v(p, n, s * 0.5 + 0.5, t, c, 1); }
    for (let j = 0; j < cut; j++) { const q = k + j * 2; this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  geo() { const g = new BufferGeometry(), f = (k: string, a: number[], s: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), s)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('aLeaf', this.l, 1); g.setIndex(this.i); return g; }
}
const out = (p: Vector3, y0: number, lift = 0.7) => V(p.x, (p.y - y0) * 0.16 + lift, p.z).normalize();
/** Siberian larch: open, light, a haze of soft tufts along thin drooping limbs. */
export function larch(lod: number) {
  const P = new Plant(), r = rng(21), H = 10, bark = new Color('#c9b7a6'), bend = (t: number) => V(0.16 * Math.sin(t * 5), t * H, 0.12 * Math.sin(t * 4 + 1)), n = lod ? 5 : 9, tp = Array.from({ length: n }, (_, i) => bend((i / (n - 1)) ** 1.25)); tp[0].y = -0.4; P.limb(tp, tp.map((_, i) => (i ? 0.185 * (1 - (i / (n - 1)) ** 1.25) ** 0.85 + 0.008 : 0.29)), lod ? 5 : 9, 0.5, bark, lod ? 0 : 0.16);
  const L0 = lod ? 38 : 62; for (let i = 0; i < L0; i++) {
    const t = Math.min(0.985, 0.13 + 0.85 * (i / L0) ** 0.9 + (r() - 0.5) * 0.03), o = bend(t), a = i * 2.4 + r() * 1.3, L = (2.3 * (1 - t) ** 0.75 + 0.24) * (0.5 + r() * 0.7), bare = t < 0.22 && r() < 0.6, d = V(Math.cos(a), 0, Math.sin(a)), s2 = V(-d.z, 0, d.x), m = 3, up = 0.02 + 0.3 * Math.sin(i * 7.7), at = (s: number) => o.clone().addScaledVector(d, L * s).add(V(0, L * (up * s * 0.6 - 0.42 * s * s + 0.26 * s ** 4), 0));
    if (!lod) P.limb([0, 0.34, 0.68, 1].map(at), [1, 0.72, 0.45, 0.2].map((k) => (0.012 + 0.016 * L) * k), 3, 1, bark); if (bare) continue; void m;
    if (lod) { const q = at(0.1), e = at(1.05).sub(q), l = e.length(), dd = e.normalize(), nn = out(at(0.8), 4); P.card(q, dd, s2, l, 0.26 + l * 0.2, nn, 0.9); P.card(q, dd, V().crossVectors(dd, s2), l, 0.24 + l * 0.12, nn, 0.72); continue; }
    const k0 = Math.max(3, Math.round(L * 5.2)); for (let k = 0; k < k0; k++) { const s = 0.18 + 0.8 * ((k + r() * 0.6) / k0), q = at(s), y = a + (k % 2 ? 1 : -1) * (0.5 + r() * 0.7) * (1.15 - s * 0.7), dd = V(Math.cos(y), -0.05 - r() * 0.3, Math.sin(y)).normalize(), sd = V(-Math.sin(y), (r() - 0.5) * 1.5, Math.cos(y)).normalize(), l = (0.52 + r() * 0.4) * (0.75 + 0.15 * L), v = 0.62 + 0.4 * s + (r() - 0.5) * 0.2; P.card(q, dd, sd, l, l * 0.27, out(q, 4, 0.9), v, 0.16); if (r() < 0.5) P.card(q, dd, V().crossVectors(dd, sd).normalize(), l * 0.9, l * 0.24, out(q, 4, 0.9), v * 0.85, 0.16); }
  } return P.geo();
}
/** Siberian spruce: a dark narrow spire, boughs hanging and lifting at the tips. */
export function spruce(lod: number) {
  const P = new Plant(), r = rng(7), H = 10.4, bark = new Color('#a08c7c'), n = lod ? 2 : 4; P.limb(Array.from({ length: n }, (_, i) => V(0, (i / (n - 1)) * (H - 0.4) - (i ? 0 : 0.4), 0)), Array.from({ length: n }, (_, i) => 0.23 * (1 - i / (n - 1)) + 0.012), lod ? 5 : 8, 0.5, bark, 0.1);
  const L0 = lod ? 40 : 74; for (let i = 0; i < L0; i++) {
    const t = (i + r() * 0.8) / L0, y = lerp(0.95, H - 0.9, t ** 0.86), a = i * 2.4 + r() * 0.9, L = (2.05 * (1 - t) ** 0.82 + 0.34) * (0.74 + r() * 0.46), d = V(Math.cos(a), lerp(-0.42, 0.55, t), Math.sin(a)).normalize(), s = V(-Math.sin(a), (r() - 0.5) * 0.4, Math.cos(a)).normalize(), o = V(0, y, 0), nn = V(d.x, 0.62, d.z).normalize(), v = 0.62 + 0.3 * r() + 0.14 * t;
    P.card(o, d, s, L, L * (lod ? 0.5 : 0.4) + 0.06, nn, v, -0.1, lod ? 1 : 2); if (lod) { P.card(o, d, V().crossVectors(d, s), L * 0.96, L * 0.3 + 0.06, nn, v * 0.7, 0); continue; }
    // Twigs that hang from the bough, darker inside.
    for (let k = 0; k < 5; k++) { const f = 0.22 + k * 0.16, e = o.clone().addScaledVector(d, L * f); e.y += 0.1 * L * f * f; const q = a + (k % 2 ? 1 : -1) * (0.55 + r() * 0.5), dd = V(Math.cos(q), -0.55 - r() * 0.5, Math.sin(q)).normalize(), l = L * (0.46 - f * 0.18) + 0.12; P.card(e, dd, V(-Math.sin(q), 0.3, Math.cos(q)).normalize(), l, l * 0.36, nn, v * (0.55 + f * 0.35), 0); }
  }
  for (const a of [0, 1.05, 2.1]) P.card(V(0, H - 1.25, 0), UP, V(Math.cos(a), 0, Math.sin(a)), 1.35, 0.3, V(0.3, 0.9, 0), 0.95); return P.geo();
}
/** A birch: white bark with black scars, a loose crown hung on fine branches. */
export function birch(lod: number) {
  const P = new Plant(), r = rng(44), H = 8.4, white = new Color(1, 1, 1), dark = new Color('#5b4b40'), bend = (t: number) => V(0.35 * Math.sin(t * 2.6), t * H, 0.22 * Math.sin(t * 3.4 + 1) - 0.18), n = lod ? 5 : 9; P.limb(Array.from({ length: n }, (_, i) => bend(i / (n - 1) - 0.03)), Array.from({ length: n }, (_, i) => 0.135 * (1 - i / n) ** 0.8 + 0.008), lod ? 5 : 8, 0.42, white);
  const L0 = lod ? 18 : 32; for (let i = 0; i < L0; i++) { const t = 0.26 + 0.7 * (i / L0), o = bend(t), a = i * 2.4 + r() * 1.2, L = (0.7 + 1.5 * Math.sin(Math.PI * Math.min(1, (1 - t) * 1.25 + 0.12))) * (0.6 + r() * 0.55), d = V(Math.cos(a), 0, Math.sin(a)), at = (s: number) => o.clone().addScaledVector(d, L * s * 0.85).add(V(0, L * (0.95 * s - 0.6 * s * s), 0)); if (!lod) P.limb([0, 0.35, 0.7, 1].map(at), [1, 0.7, 0.4, 0.15].map((k) => 0.028 * k + 0.004), 3, 1, dark);
    for (let k = 0; k < (lod ? 4 : 10); k++) { const s = 0.25 + 0.75 * r(), q = at(s).add(V(r() - 0.5, r() - 0.6, r() - 0.5).multiplyScalar(0.5)), u = V(r() - 0.5, -0.3 + r() * 0.8, r() - 0.5).normalize(), sd = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(u).normalize(), l = (lod ? 0.95 : 0.5) + r() * 0.26, e = q.clone().sub(V(0, H * 0.55, 0)).multiply(V(1, 0.5, 1)), v = Math.min(1.05, 0.55 + e.length() * 0.3); P.card(q.addScaledVector(u, -l * 0.4), u, sd, l, l * 0.5, e.normalize().add(V(0, 0.35, 0)).normalize(), v); } } return P.geo();
}
/** Dwarf birch: low mounds that go scarlet before anything else. */
export function shrub(lod: number) {
  const P = new Plant(), r = rng(31); for (let k = 0; k < (lod ? 26 : 96); k++) { const a = r() * TAU, e = Math.acos(1 - r() * 0.92), R = 0.35 + 0.4 * Math.sqrt(r()), d = V(Math.sin(e) * Math.cos(a), Math.cos(e) * 0.8, Math.sin(e) * Math.sin(a)), u = d.clone().add(V((r() - 0.5) * 0.8, 0.5, (r() - 0.5) * 0.8)).normalize(), sd = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(u).normalize(), l = (0.28 + r() * 0.14) * (lod ? 1.9 : 1); P.card(d.clone().multiply(V(R * 1.15, R * 0.95, R * 1.15)).addScaledVector(u, -l * 0.5), u, sd, l, l * 0.5, d.add(V(0, 0.45, 0)).normalize(), Math.min(1.05, 0.45 + R * 0.6 + r() * 0.12)); } return P.geo();
}
/** Low things: a few upright sprays crossed in a clump. */
export function tuft(seed: number, n: number, w: number, h: number, lean: number) { const P = new Plant(), r = rng(seed); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + r() * 0.5, s = V(Math.cos(a), 0, Math.sin(a)), k = i % 2 ? 1 : -1, u = V(-Math.sin(a) * lean * k, 1, Math.cos(a) * lean * k).normalize(); P.card(V((r() - 0.5) * w * 0.7, -0.03, (r() - 0.5) * w * 0.7), u, s, h * (0.8 + r() * 0.35), w, V(u.x, 1, u.z).normalize(), 0.82 + r() * 0.3); } return P.geo(); }

/* ---------- leaves, painted at load in greys: every plant brings its own colour ---------- */
type Leaf = 'larch' | 'fir' | 'sprig' | 'bare';
const made: Partial<Record<Leaf | 'birchbark', CanvasTexture>> = {};
export function leaves(kind: Leaf): CanvasTexture {
  if (made[kind]) return made[kind]!; const S = kind === 'sprig' || kind === 'larch' || kind === 'bare' ? 256 : 256, H = 512, c = document.createElement('canvas'); c.width = S; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!, r = rng({ larch: 5, fir: 9, sprig: 15, bare: 25 }[kind]); g.lineCap = 'round'; const grey = (v: number) => `rgb(${v | 0},${v | 0},${(v * 0.97) | 0})`, W = '#5a4a40', line = (x: number, y: number, X: number, Y: number, w: number, s: string, b = 0) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + b, (y + Y) / 2, X, Y); g.stroke(); };
  // Every spray grows from the bottom middle of the picture to the top.
  if (kind === 'larch') { const tuft = (x: number, y: number, l: number, k: number) => { for (let i = 0; i < 30; i++) { const a = r() * TAU, L = l * (0.55 + r() * 0.5); line(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1.6 + r(), grey((120 + r() * 130) * k)); } }, shoot = (x: number, y: number, X: number, Y: number, w: number, n: number) => { line(x, y, X, Y, w, W); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const t = (i + r()) / n; tuft(x + (X - x) * t + (r() - 0.5) * 6, y + (Y - y) * t + (r() - 0.5) * 6, 18 + r() * 10, k ? 1 : 0.66); } }; shoot(128, 508, 128, 16, 5, 16); for (const [t, d] of [[0.14, -1], [0.25, 1], [0.38, -1], [0.5, 1], [0.64, -1], [0.76, 1]]) shoot(128, 508 - 490 * t, 128 + d * 92 * (1.1 - t * 0.5), 508 - 490 * t - 100 * (1.1 - t * 0.6), 3, 7); }
  if (kind === 'fir') { const twig = (x: number, y: number, a: number, L: number, nl: number) => { line(x, y, x + Math.sin(a) * L, y - Math.cos(a) * L, 3.5, W); const n = Math.round(L / 4.6); for (let i = 0; i < n; i++) { const t = i / n, X = x + Math.sin(a) * L * t, Y = y - Math.cos(a) * L * t; for (const s of [-1, 1]) { const b = a + s * (0.85 - t * 0.3 + (r() - 0.5) * 0.3), l = nl * (1 - t * 0.4) * (0.7 + r() * 0.5); line(X, Y, X + Math.sin(b) * l, Y - Math.cos(b) * l, 2.6, grey(95 + r() * 95 + t * 60)); } } }; for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const t = 0.03 + i * 0.07 + r() * 0.02, L = (128 * (1 - t) ** 0.7 + 14) * (0.8 + r() * 0.3); twig(128, 508 - t * 490, s * (1.0 - t * 0.35), L, 19); } twig(128, 510, 0, 488, 22); }
  if (kind === 'sprig' || kind === 'bare') for (let k = 0; k < (kind === 'bare' ? 5 : 7); k++) { const a = (k - (kind === 'bare' ? 2 : 3)) * 0.17 + (r() - 0.5) * 0.12, X = 128 + Math.sin(a) * 190, Y = 508 - Math.cos(a) * (360 + r() * 120), q = (t: number): [number, number] => [128 + (X - 128) * t * t, 508 + (Y - 508) * t]; for (let i = 0; i < 9; i++) line(...q(i / 9), ...q((i + 1) / 9), 4.2 - i * 0.38, kind === 'bare' ? '#b09c8a' : W);
    if (kind === 'bare') for (let i = 0; i < 8; i++) { const [x, y] = q(0.2 + r() * 0.75), b = a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.5), L = 26 + r() * 56; line(x, y, x + Math.sin(b) * L, y - Math.cos(b) * L, 1.8, '#b09c8a'); }
    else for (let i = 0; i < 19; i++) { const [x0, y0] = q(0.16 + 0.84 * r()), x = x0 + (r() - 0.5) * 34, y = y0 + (r() - 0.5) * 34, v = 105 + r() * 140; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = grey(v); g.beginPath(); g.moveTo(-14, 0); g.quadraticCurveTo(-2, -12 - r() * 4, 13, 0); g.quadraticCurveTo(-2, 12 + r() * 4, -14, 0); g.fill(); g.strokeStyle = 'rgba(50,50,50,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-14, 0); g.lineTo(12, 0); g.stroke(); g.restore(); } }
  const im = g.getImageData(0, 0, S, H), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = kind === 'bare' ? 165 : 160; d[i + 3] = 1; } g.putImageData(im, 0, 0); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return (made[kind] = t);
}
export function birchBark() {
  if (made.birchbark) return made.birchbark; const r = rng(3), c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${120 + r() * 90},${105 + r() * 80},${90 + r() * 70},.25)`; g.fillRect(r() * 128, r() * 256, 8 + r() * 40, 1 + r() * 2); } for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(28,24,22,${0.55 + r() * 0.4})`; g.beginPath(); g.ellipse(10 + r() * 118, r() * 256, 5 + r() * 24, 1.2 + r() * 3.4, (r() - 0.5) * 0.25, 0, 6.3); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return (made.birchbark = t);
}
/** Leaves and wood in one material. Leaves take the colour of the plant and the season; light comes through them; snow lies on them. */
export function plantMat(o: { map?: Texture | null; bark?: Texture; sway: number; glow?: number; flip?: boolean }) {
  const map = o.map ?? null, m = new MeshLambertMaterial({ vertexColors: true, side: map ? DoubleSide : FrontSide, map, alphaTest: map ? 0.4 : 0 }), bark = { value: o.bark ?? pics.bark_c }; m.customProgramCacheKey = () => `plant${o.sway}${!!map}${o.glow}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, detail(), { uBark: bark });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aLeaf;uniform float uTime,uWind,uSun;uniform vec2 uDir;uniform sampler2D uSoil;varying float vUp,vDz,vLeaf,vShade;varying vec2 vB;varying vec3 vO;${GLSL_CLOUD}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDz=-mvPosition.z;')
      .replace('#include <color_vertex>', 'vColor=color;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=mix(vec3(1.),instanceColor.rgb,aLeaf);\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLeaf=aLeaf;vO=position;vB=uv;vShade=1.;
      #ifdef USE_INSTANCING
      vec2 ph=instanceMatrix[3].xz*.13;float sw=(sin(uTime*1.3+ph.x+ph.y)+.4*sin(uTime*3.7+ph.x*3.+position.y))*uWind*${o.sway.toFixed(3)}*position.y*position.y*.02;
      transformed.xz+=uDir*sw*1.17;transformed+=aLeaf*uWind*uv.y*.05*vec3(sin(uTime*3.9+position.y*7.+position.x*5.),sin(uTime*3.1+position.z*6.),cos(uTime*3.5+position.x*7.));
      vUp=normalize(mat3(instanceMatrix)*normal).y;vShade=cloudy(instanceMatrix[3].xz,uSoil,uTime,uSun);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp,vDz,vLeaf,vShade;varying vec2 vB;varying vec3 vO;uniform float uSnow,uSun;uniform sampler2D uSoil,uBark;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vDz<4.6&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>smoothstep(2.4,4.6,vDz)-.001)discard;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <map_fragment>', `float lum=.6;${map ? `if(vLeaf>.5){vec4 tx=texture2D(map,vMapUv);vec2 tw=vMapUv*vec2(256.,512.);float lod=.5*log2(max(1.,max(dot(dFdx(tw),dFdx(tw)),dot(dFdy(tw),dFdy(tw)))));tx.a*=1.+lod*.3;lum=tx.r;diffuseColor*=vec4(vec3(dot(tx.rgb,vec3(.35,.45,.2)))*1.75+.04,tx.a);}` : ''}
      if(vLeaf<.5)diffuseColor.rgb*=texture2D(uBark,vB).rgb*2.2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sn=texture2D(uSoil,vO.xz*.23+vO.y*.31).r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.81,.87),smoothstep(.2,.62,vUp*.8+(sn-.5)*.9+(lum-.5)*.45)*smoothstep(.15,.9,uSnow)*(vLeaf<.5?.5:.88));diffuseColor.rgb*=vShade;`)
      .replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      float thru=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.);outgoingLight+=diffuseColor.rgb*vec3(1.1,1.02,.6)*directionalLights[0].color*(.05+${(o.glow ?? 0.26).toFixed(2)}*thru*thru*thru)*vLeaf*uSun;
      #endif
      #include <opaque_fragment>`);
  }; return m;
}

/* ---------- far trees: one picture each, turned to face you ---------- */
export const CELL = { w: 5.4, h: 10.8, n: 5 } as const;
/** Which picture in far.webp: spruce, larch, birch, then larch and birch without their leaves. */
const PIC: Record<string, [number, number]> = { spruce: [0, 0], larch: [1, 3], birch: [2, 4] };
function farMat() {
  const m = new MeshLambertMaterial({ alphaTest: 0.45, side: DoubleSide }); m.customProgramCacheKey = () => 'far-tree'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, detail(), { uFar: { value: pics.far } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aP,aC;attribute vec2 aH;uniform vec3 uEye;uniform float uTime,uSun;uniform sampler2D uSoil;varying vec3 vC;varying vec2 vF,vQ;varying float vShade;${GLSL_CLOUD}`)
      .replace('#include <beginnormal_vertex>', 'vec2 fw=normalize(uEye.xz-aP.xz+vec2(1e-3));vec3 rt=vec3(fw.y,0.,-fw.x),objectNormal=normalize(vec3(fw.x,.42,fw.y)*.8+rt*position.x*1.7+vec3(0.,position.y*.3,0.));')
      .replace('#include <begin_vertex>', `vec3 transformed=aP.xyz+rt*position.x*${CELL.w.toFixed(1)}*aP.w+vec3(0.,position.y*${CELL.h.toFixed(1)}*aH.x-.1,0.);vC=aC.rgb;vQ=vec2(position.x*aH.y+.5,position.y);vF=vec2((aC.a+vQ.x)/${CELL.n.toFixed(1)},vQ.y);vShade=cloudy(aP.xz,uSoil,uTime,uSun);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying vec2 vF,vQ;varying float vShade;uniform sampler2D uFar,uSoil;uniform float uSnow,uSun;').replace('#include <map_fragment>', `
      vec3 tx=texture2D(uFar,vF).rgb;vec2 tw=vF*vec2(1280.,512.);float lod=.5*log2(max(1.,max(dot(dFdx(tw),dFdx(tw)),dot(dFdy(tw),dFdy(tw)))));diffuseColor.a=tx.b*(1.+lod*.32);float lum=tx.r*tx.r*1.25;
      diffuseColor.rgb=mix(vec3(.62,.55,.48),vC*1.5,tx.g)*lum*vShade;float sn=texture2D(uSoil,vQ*vec2(.35,.8)+vC.rg).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.86),smoothstep(.35,.7,lum*.7+sn*.5)*smoothstep(.15,.9,uSnow)*tx.g*.85);`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      float thru=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),bk=max(0.,-dot(normal,directionalLights[0].direction));outgoingLight+=diffuseColor.rgb*vec3(1.1,1.02,.6)*directionalLights[0].color*(.05+.2*thru*thru+.12*bk)*tx.g*uSun;
      #endif
      #include <opaque_fragment>`);
  }; return m;
}

/* ---------- who is drawn, and how finely ---------- */
export interface Level { geo: BufferGeometry; to: [number, number, number]; shadow?: boolean }
export interface Sort { list: Matrix4[]; mat: MeshLambertMaterial | import('three').MeshStandardMaterial; levels: Level[]; /** Beyond the last level: a flat picture, out to here. */ far?: [number, number, number]; tint?: 'birch' | 'larch' | 'bush' | 'heath' | 'reed' | 'spruce' | 'flower'; hue?: number[]; size: number }
interface Row extends Sort { name: string; n: number; x: Float32Array; y: Float32Array; z: Float32Array; s: Float32Array; m: Float32Array; col: Float32Array; mesh: InstancedMesh[]; off: boolean }
/** Every plant decides for itself, from where you stand, whether it is a real tree, a plain one or a picture. So a forest costs the same however it is planted. */
export class Stand {
  group = new Group(); private rows: Row[] = []; private far: Mesh; private fp: InstancedBufferAttribute[]; private at = new Vector3(1e9); private turn = new Quaternion(); private fov = 0; private q = -1; private bare = false; private fr = new Frustum(); private pm = new Matrix4();
  constructor(kinds: Record<string, Sort>) {
    let trees = 0; for (const [name, k] of Object.entries(kinds)) {
      const n = k.list.length; if (!n) { k.levels.forEach((l) => l.geo.dispose()); k.mat.dispose(); continue; } if (k.far) trees += n;
      const R: Row = { ...k, name, n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), s: new Float32Array(n), m: new Float32Array(n * 16), col: new Float32Array(n * 3).fill(1), mesh: [], off: false };
      k.list.forEach((m, i) => { const e = m.elements; R.m.set(e, i * 16); R.x[i] = e[12]; R.y[i] = e[13]; R.z[i] = e[14]; R.s[i] = Math.hypot(e[4], e[5], e[6]); });
      R.mesh = k.levels.map((l) => { const im = new InstancedMesh(l.geo, k.mat, n); im.frustumCulled = false; im.castShadow = !!l.shadow; im.receiveShadow = true; im.count = 0; im.visible = false; im.instanceMatrix.setUsage(DynamicDrawUsage); if (k.tint) { im.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage); } this.group.add(im); return im; }); this.rows.push(R);
    }
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); this.fp = [4, 4, 2].map((c, i) => { const a = new InstancedBufferAttribute(new Float32Array(Math.max(1, trees) * c), c).setUsage(DynamicDrawUsage); g.setAttribute(['aP', 'aC', 'aH'][i], a); return a; }); g.instanceCount = 0; this.far = new Mesh(g, farMat()); this.far.frustumCulled = false; this.far.receiveShadow = false; this.group.add(this.far);
  }
  season(s: Season) {
    const t = tones(s), a = new Color(), b = new Color(), c = new Color(), r = rng(5); this.bare = s === 'winter';
    for (const R of this.rows) { const k = R.tint; if (!k) continue; if (k === 'flower') { R.off = s !== 'summer' && s !== 'spring'; const F = own().flowers ?? ['#f3f0e2', '#e8c23c', '#8a6bd0', '#d8567a', '#6fa0e0']; for (let i = 0; i < R.n; i++) { c.set(F[R.hue![i]]).multiplyScalar(0.34); R.col.set([c.r, c.g, c.b], i * 3); } continue; }
      a.set(t[k]); b.set(k === 'bush' ? t.bush2 : t[k]); const wide = k === 'heath' ? 1.8 : 1; for (let i = 0; i < R.n; i++) { const q = r(); c.copy(a).lerp(b, k === 'bush' ? (q < 0.55 ? 0 : q < 0.8 ? 0.5 : 1) : 0).offsetHSL((r() - 0.5) * 0.045 * wide, (r() - 0.5) * 0.12, (r() - 0.5) * 0.08); R.col.set([c.r, c.g, c.b], i * 3); }
      if (R.far && k !== 'spruce') { const m = R.mat as MeshLambertMaterial; m.map = leaves(this.bare ? 'bare' : k === 'larch' ? 'larch' : 'sprig'); } }
    this.q = -1;
  }
  look(cam: Camera & { fov?: number }) {
    const e = cam.position; if (this.q === look.q && this.at.distanceToSquared(e) < 4 && this.fov === (cam.fov ?? 0) && Math.abs(this.turn.dot(cam.quaternion)) > 0.9994) return;
    this.q = look.q; this.at.copy(e); this.turn.copy(cam.quaternion); this.fov = cam.fov ?? 0; const q = look.q, zoom = Math.max(1, 50 / (cam.fov ?? 60)); this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); const P = this.fr.planes, [fp, fc, fh] = this.fp.map((a) => a.array as Float32Array); let f = 0;
    for (const R of this.rows) {
      const L = R.levels.length, cnt = R.mesh.map(() => 0), lim = R.levels.map((l) => l.to[q] * zoom), end = Math.max(R.far ? R.far[q] : 0, lim[L - 1]), pic = PIC[R.name]?.[this.bare ? 1 : 0] ?? 0;
      if (!R.off) for (let i = 0; i < R.n; i++) {
        const dx = R.x[i] - e.x, dz = R.z[i] - e.z, d = Math.sqrt(dx * dx + dz * dz); if (d > end) continue; let k = 0; while (k < L && d > lim[k]) k++;
        const h = R.size * R.s[i] * 0.5, rad = h * 1.25 + 0.6 + d * 0.045; if (d > 30 || !R.levels[Math.min(k, L - 1)].shadow) { let ok = true; for (let p = 0; p < 6; p++) { const n = P[p].normal; if (n.x * R.x[i] + n.y * (R.y[i] + h) + n.z * R.z[i] + P[p].constant < -rad) { ok = false; break; } } if (!ok) continue; }
        if (k < L) { const im = R.mesh[k], c = cnt[k]++, a = im.instanceMatrix.array as Float32Array; a.set(R.m.subarray(i * 16, i * 16 + 16), c * 16);
          // Small things shrink away at the edge of sight rather than blink out.
          if (!R.far && d > end * 0.82) { const z = Math.max(0.02, (end - d) / (end * 0.18)); for (let j = 0; j < 12; j++) a[c * 16 + j] *= z; }
          if (im.instanceColor) (im.instanceColor.array as Float32Array).set(R.col.subarray(i * 3, i * 3 + 3), c * 3); }
        else { fp[f * 4] = R.x[i]; fp[f * 4 + 1] = R.y[i]; fp[f * 4 + 2] = R.z[i]; const m = R.m, o = i * 16; fp[f * 4 + 3] = Math.hypot(m[o], m[o + 1], m[o + 2]); fc[f * 4] = R.col[i * 3]; fc[f * 4 + 1] = R.col[i * 3 + 1]; fc[f * 4 + 2] = R.col[i * 3 + 2]; fc[f * 4 + 3] = pic; fh[f * 2] = R.s[i]; fh[f * 2 + 1] = i % 2 ? 1 : -1; f++; }
      }
      R.mesh.forEach((im, k) => { im.count = cnt[k]; im.visible = cnt[k] > 0; if (!cnt[k]) return; for (const [a, s] of [[im.instanceMatrix, 16], [im.instanceColor, 3]] as const) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, cnt[k] * s); a.needsUpdate = true; } });
    }
    (this.far.geometry as InstancedBufferGeometry).instanceCount = f; this.far.visible = f > 0; this.fp.forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, f * a.itemSize); a.needsUpdate = true; });
  }
  dispose() { for (const R of this.rows) { R.levels.forEach((l) => l.geo.dispose()); R.mat.dispose(); R.mesh.forEach((m) => m.dispose()); } this.far.geometry.dispose(); (this.far.material as MeshLambertMaterial).dispose(); }
}

/* ---------- grass ---------- */
/** Two rings that travel with the eye: real tufts close by, plain blades beyond. Tall stands with trodden, short ground between. */
export function meadow() {
  const q = look.q, near = blades([4200, 6200, 9500][q], 30, 7, 2, 0.0085, 0), far = blades([8200, 12500, 19000][q], 88, 5, 1, 0.022, 11); near.add(far, pebbles([2200, 3600, 6000][q])); return near;
}
/** Loose stones that travel with the eye like the grass does: cobbles along every shore, and more wherever ice, flood or wind has left the ground stony. */
function pebbles(count: number) {
  const S = 40, r = rng(808), ball = new IcosahedronGeometry(1, 0), P = ball.attributes.position, seen = new Map<string, number>(), g = new InstancedBufferGeometry(), pos: number[] = [], ix: number[] = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) { seen.set(k, pos.length / 3); const f = 0.8 + r() * 0.4; pos.push(P.getX(i) * f * 1.25, P.getY(i) * f * 0.62, P.getZ(i) * f * 0.95); } ix.push(seen.get(k)!); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); { const f = new BufferGeometry(); f.setAttribute('position', g.attributes.position); f.setIndex(ix); f.computeVertexNormals(); g.setAttribute('normal', f.attributes.normal); } const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4); g.setAttribute('aO', new InstancedBufferAttribute(o, 4)); g.instanceCount = count; g.userData.full = count;
  const m = new MeshLambertMaterial({ flatShading: true }); m.customProgramCacheKey = () => 'pebbles'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, NU, detail(), { hm, uCover: cover });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aO;uniform sampler2D hm,uSoil,uCover;uniform float uTime,uHalf,uStep,uTill,uSun,uSand;uniform vec3 uEye;varying vec4 vR;varying vec3 vL;${GLSL_CLOUD}
      float hat(vec2 p){return texture2D(hm,((p+uHalf)/uStep+.5)/${(TEXEL.N + 1).toFixed(1)}).r;}`)
      .replace('#include <beginnormal_vertex>', 'float ca=cos(aO.z),sa=sin(aO.z);vec3 objectNormal=normal;objectNormal.xz=mat2(ca,-sa,sa,ca)*objectNormal.xz;')
      .replace('#include <begin_vertex>', `
      vec2 w=mod(aO.xy-uEye.xz+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)}+uEye.xz;float d=distance(w,uEye.xz),y=hat(w);vec4 g1=texture2D(uSoil,w/53.+.31),g2=texture2D(uSoil,w/13.+.17),g0=texture2D(uSoil,w/230.);
      float bank=smoothstep(-.9,.2,y)*(1.-smoothstep(1.1,2.1,y+g1.r*.7)),stony=max(bank*.8,uTill*smoothstep(.42,.6,g1.g*.45+g2.r*.35+.25*(g0.r-.4)+.06)*.8+uTill*.05);
      float sz=(.022+.17*pow(fract(aO.w*17.31),9.)+.045*fract(aO.w*5.7))*step(aO.w,stony*.9+.03)*(1.-smoothstep(${(S * 0.36).toFixed(1)},${(S * 0.49).toFixed(1)},d))*(1.-uSand);
      vec3 q=position*sz;q.xz=mat2(ca,-sa,sa,ca)*q.xz;vL=position;vR=vec4(aO.w,fract(aO.w*91.7),cloudy(w,uSoil,uTime,uSun)*(1.-.4*texture2D(uCover,(w+uHalf)/(2.*uHalf)).r),smoothstep(-.05,.35,y));vec3 transformed=vec3(w.x+q.x,y+q.y+sz*.12,w.y+q.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vR;varying vec3 vL;uniform vec3 uRockA,uRockB,uEarth;uniform float uSnow;uniform sampler2D uSoil;')
      .replace('#include <color_fragment>', `vec3 c=mix(uRockA,uRockB,.25+.75*vR.y);c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.,.93),fract(vR.x*37.)*.6);c*=(.55+.45*smoothstep(-.5,.5,vL.y))*mix(.5,.95,vR.w)*(.6+.8*texture2D(uSoil,vL.xz*.3+vL.y*.2+vR.xy).g);diffuseColor.rgb=mix(c,vec3(.74,.79,.85),smoothstep(.15,.5,vL.y)*smoothstep(.55,.9,uSnow)*step(.35,fract(vR.x*23.)))*vR.z;`);
  }; const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}
function blades(count: number, S: number, B: number, cut: number, wide: number, hole: number) {
  const g = new InstancedBufferGeometry(), r = rng(99 + S), pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (let b = 0; b < B; b++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (hole ? 0.34 : 0.2), ox = Math.cos(a) * d, oz = Math.sin(a) * d, f = r() * TAU, cx = Math.cos(f), cz = Math.sin(f), h = 0.5 + r() * 0.62, lean = 0.14 + r() * r() * 0.6, w = wide * (0.8 + r() * 0.5), sh = r();
    const P = (u: number, t: number) => { const k = w * (1 - t * t * 0.9) * u; pos.push(ox + cx * lean * t * t * h - cz * k, h * t * (1 - lean * 0.22 * t * t), oz + cz * lean * t * t * h + cx * k); nor.push(cx * 0.2 - cz * u * 0.35, 0.9, cz * 0.2 + cx * u * 0.35); uv.push(t, sh); };
    if (cut === 1) { P(-1, 0); P(1, 0); P(0, 1); } else { P(-1, 0); P(1, 0); P(1, 0.5); P(-1, 0); P(1, 0.5); P(-1, 0.5); P(-1, 0.5); P(1, 0.5); P(0, 1); }
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4); g.setAttribute('aO', new InstancedBufferAttribute(o, 4)); g.instanceCount = count; g.userData.full = count;
  const m = new MeshLambertMaterial({ side: DoubleSide }), f1 = (n: number) => n.toFixed(2); m.customProgramCacheKey = () => 'meadow' + S;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, NU, detail(), { hm, uCover: cover });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aO;uniform sampler2D hm,uSoil,uCover;uniform float uTime,uWind,uSnow,uHalf,uStep,uHome,uDry,uSand,uPeak,uSun;uniform vec2 uDir,uDrift;uniform vec3 uEye;varying float vT;varying vec4 vR;varying vec2 vK;${GLSL_NOISE}${GLSL_CLOUD}
      float hat(vec2 p){return texture2D(hm,((p+uHalf)/uStep+.5)/${(TEXEL.N + 1).toFixed(1)}).r;}`)
      .replace('#include <begin_vertex>', `
      vec2 w=mod(aO.xy-uEye.xz+${f1(S / 2)},${f1(S)})-${f1(S / 2)}+uEye.xz;float d=distance(w,uEye.xz),y=hat(w);
      float sl=length(vec2(hat(w+vec2(1.5,0.))-hat(w-vec2(1.5,0.)),hat(w+vec2(0.,1.5))-hat(w-vec2(0.,1.5))))/3.;vec3 cov=texture2D(uCover,(w+uHalf)/(2.*uHalf)).rgb;
      vec4 g0=texture2D(uSoil,w/230.),g1=texture2D(uSoil,w/53.+.31),g2=texture2D(uSoil,w/13.+.17);
      // Stands of tall grass, with short grass and gaps between.
      float st=vn(w*.21+3.)*.55+vn(w*.63)*.3+g1.r*.3,tall=smoothstep(.47,.68,st),dens=smoothstep(.2,.36,st+.12*aO.w)*(1.-.75*smoothstep(.68,.82,g1.r*.5+g2.r*.2+g0.g*.35));
      float sc=mix(.34,1.08,tall)*(.62+.6*aO.w)*dens*(1.-smoothstep(${f1(S * 0.36)},${f1(S * 0.49)},d))${hole ? `*smoothstep(${f1(hole)},${f1(hole + 3.5)},d)` : ''}*smoothstep(1.,1.8,y)*(1.-smoothstep(.55,.8,sl))*(1.-smoothstep(uPeak-6.,uPeak+6.,y))*step(uDry,vn(w*.5+20.)*.999)*(1.-uSand*(1.-smoothstep(170.,260.,length(w-vec2(60.,70.)))));
      sc*=(1.-.78*smoothstep(.15,.7,cov.r))*(1.-smoothstep(.15,.5,cov.b));sc*=smoothstep(.7,2.7,d);sc*=max(1.-uHome,smoothstep(16.,30.,length(w-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)}))))*(1.-uSnow*.35);
      float ca=cos(aO.z),sa=sin(aO.z);vec3 q=position*vec3(1.1,1.,1.1)*sc;q.xz=mat2(ca,-sa,sa,ca)*q.xz;float g=vn(w*.07-uDrift*.66)*2.-.35,t=uv.x;
      q.xz+=uDir*.8*t*t*sc*(g+.2*sin(uTime*4.6+aO.z*3.))*(.25+uWind);vT=t;vK=vec2(uv.y,tall);
      vR=vec4(aO.w,smoothstep(.28,.82,g0.r*.4+g1.r*.35+g2.r*.25),cloudy(w,uSoil,uTime,uSun)*(1.-.4*cov.r),smoothstep(.42,.66,g1.g*.45+g0.g*.3+g2.g*.25));vec3 transformed=vec3(w.x+q.x,y+q.y-.03,w.y+q.z);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;varying vec4 vR;varying vec2 vK;uniform vec3 uGrassA,uGrassB,uEarth;uniform float uSnow,uSun;')
      .replace('#include <color_fragment>', `
      float hu=fract(vR.x*7.+vK.x*3.);vec3 gb=mix(uGrassA,uGrassB,clamp(vR.y+.35*vK.y,0.,1.));gb=mix(gb,mix(uEarth,uGrassA,.5),vR.w*.55*(1.-.6*vK.y));gb=mix(gb,gb*vec3(1.28,1.08,.72),smoothstep(.55,1.,hu)*.7);
      vec3 c=mix(uEarth*.55,gb*(1.05+.35*vK.y*vT),smoothstep(-.05,.6,vT));c*=.86+.28*hu;c=mix(c,gb*1.35+vec3(.05,.035,.01),smoothstep(.8,1.,vT)*vK.y*.5);
      diffuseColor.rgb=mix(c*vR.z,vec3(.74,.78,.84),uSnow*smoothstep(.45,1.1,vT)*.6);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      float thru=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.03+.36*thru*thru*thru)*vT*uSun;
      #endif
      #include <opaque_fragment>`);
  };
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}
