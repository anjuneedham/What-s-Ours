import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, FrontSide, CanvasTexture, SRGBColorSpace, type Texture, Euler, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, fbm, lerp, noise, rng, smooth } from '../core/math';
import { caveClamp, rockSnow } from './cave';
import { CAIRNS, WONDERS } from './wonders';
import { CAVE, P } from './places';
import { GLSL_NOISE, SEASONS, U, type Season } from './season';
import { G, HALF, REG, TEXEL, heightTexture, riverZ, slope, woods } from './terrain';
import { bed as ground } from './terrain';

const paint = (g: BufferGeometry, f: (x: number, y: number, z: number) => Color) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
};
const flat = (g: BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };

function leafMat(sway: number, map: Texture | null = null, both = false) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: map || both ? DoubleSide : FrontSide, map, alphaTest: map ? 0.42 : 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;uniform vec2 uDir;varying float vUp;varying float vDz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDz=-mvPosition.z;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 ph=instanceMatrix[3].xz*.13;
      float sw=(sin(uTime*1.3+ph.x+ph.y)+.4*sin(uTime*3.7+ph.x*3.+position.y))*uWind*${sway.toFixed(3)}*position.y*position.y*.02;
      transformed.xz+=uDir*sw*1.17;
      vUp=normalize(mat3(instanceMatrix)*normal).y;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;varying float vDz;uniform float uSnow;')
      // Leaves in front of the lens dissolve instead of filling the screen.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vDz<5.2&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>smoothstep(3.,5.2,vDz)-.001)discard;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),smoothstep(.12,.55,vUp)*smoothstep(.15,.9,uSnow));');
  };
  return m;
}


/** Foliage is painted at load: a spray of leaves, or a fir bough, on a small transparent canvas. */
function foliage(kind: 'leaf' | 'fir' | 'fern') {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, r = rng(kind === 'fir' ? 7 : kind === 'leaf' ? 21 : 33); g.lineCap = 'round';
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v * 0.94})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * 0.42, 0, -l); g.quadraticCurveTo(-w, -l * 0.42, 0, 0); g.fill(); g.strokeStyle = `rgba(0,0,0,.2)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.86); g.stroke(); g.restore(); };
  if (kind === 'leaf') { g.strokeStyle = 'rgb(96,84,66)'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.stroke(); } for (let i = 0; i < 74; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 96; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + 1.57 + (r() - 0.5) * 1.9, 25 + r() * 14, 13 + r() * 5, 150 + r() * 105); } }
  if (kind === 'fir') { const twig = (x0: number, y0: number, a: number, len: number, n: number) => { g.strokeStyle = 'rgb(92,74,56)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * len, y0 + Math.sin(a) * len); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + Math.cos(a) * len * t, y = y0 + Math.sin(a) * len * t; for (const s of [-1, 1]) { const q = a + s * (0.95 - t * 0.35), l = 24 * (1 - t * 0.45) * (0.8 + r() * 0.4), v = 135 + r() * 85 + t * 35; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 3.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke(); } } };
    twig(128, 254, -Math.PI / 2, 240, 42); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const t = 0.06 + i * 0.108; twig(128, 254 - t * 240, -Math.PI / 2 + s * 1.02, 116 * (1 - t * 0.8), 22); } }
  if (kind === 'fern') for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42, L = 218 - Math.abs(k - 3) * 22; let x = 128, y = 252; for (let i = 0; i < 26; i++) { const t = i / 26, q = a + (k - 3) * 0.16 * t * 2; x += Math.cos(q) * L / 26; y += Math.sin(q) * L / 26; for (const s of [-1, 1]) leaf(x, y, q + 1.57 + s * 1.15, 32 * Math.sin((1 - t) * 2.6 + 0.35) + 5, 5.5, 145 + r() * 90); } }
  // Bleed colour under the transparent edge so distant leaves don't pick up a dark halo.
  const im = g.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = 165; d[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
function cards(list: { p: Vector3[]; n: Vector3; c: Color }[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], U4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const q of list) for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q.p[k].x, q.p[k].y, q.p[k].z); nor.push(q.n.x, q.n.y, q.n.z); col.push(q.c.r, q.c.g, q.c.b); uv.push(...U4[k]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); return g;
}
/** Whorls of drooping boughs, dark near the trunk and light at the tips. */
function spruceBoughs(r: () => number) {
  const list: { p: Vector3[]; n: Vector3; c: Color }[] = [], L = 13;
  for (let l = 0; l < L; l++) {
    const t = l / (L - 1), len = lerp(2.35, 0.55, t ** 0.85), y = lerp(1.25, 8.9, t), n = Math.round(lerp(9, 5, t)), droop = lerp(0.5, 0.05, t);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + l * 0.9 + (r() - 0.5) * 0.35, k = len * (0.82 + r() * 0.32), w = k * 0.44, cx = Math.cos(a), cz = Math.sin(a), y0 = y + (r() - 0.5) * 0.25;
      const at = (u: number, v: number) => new Vector3(cx * u - cz * v, y0 - droop * u * u * 0.32 + 0.12 * u, cz * u + cx * v);
      const m = new Color('#35573a').lerp(new Color('#5d8048'), r() * 0.75).multiplyScalar(0.86 + t * 0.35);
      list.push({ p: [at(0.02, -w), at(0.02, w), at(k, w * 0.95), at(k, -w * 0.95)], n: new Vector3(cx * 0.75, 0.75, cz * 0.75).normalize(), c: m });
      if (i % 2) { const h = k * 0.36; list.push({ p: [at(0.02, 0).add(new Vector3(0, -h, 0)), at(0.02, 0).add(new Vector3(0, h, 0)), at(k * 0.92, 0).add(new Vector3(0, h, 0)), at(k * 0.92, 0).add(new Vector3(0, -h, 0))], n: new Vector3(cx, 0.45, cz).normalize(), c: m.clone().multiplyScalar(0.8) }); }
    }
  }
  for (const a of [0, 1.57]) { const x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42; list.push({ p: [new Vector3(-x, 8.5, -z), new Vector3(x, 8.5, z), new Vector3(x, 10.3, z), new Vector3(-x, 10.3, -z)], n: new Vector3(0, 1, 0), c: new Color('#5d8048') }); }
  return cards(list);
}
/** Sprays of leaves with outward normals: soft light, broken silhouette. */
function leaves(r: () => number, n: number, size: number, at: () => [Vector3, Vector3]) {
  const list: { p: Vector3[]; n: Vector3; c: Color }[] = [], q = new Quaternion(), e = new Euler();
  for (let i = 0; i < n; i++) { const [p, out] = at(), s = size * (0.72 + r() * 0.6), shade = 0.62 + r() * 0.42 + out.y * 0.16; q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)); list.push({ p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(x * s, y * s, 0).applyQuaternion(q).add(p)), n: out, c: new Color(shade, shade, shade) }); }
  return cards(list);
}
/** A clump of fern fronds, or a scatter of flowers, standing in the ground. */
function clump(r: () => number, n: number, w: number, h: number) { const list: { p: Vector3[]; n: Vector3; c: Color }[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + r() * 0.3, x = Math.cos(a) * w, z = Math.sin(a) * w, lx = -Math.sin(a) * 0.12, lz = Math.cos(a) * 0.12, v = 0.85 + r() * 0.25; list.push({ p: [new Vector3(-x, 0, -z), new Vector3(x, 0, z), new Vector3(x + lx, h, z + lz), new Vector3(-x + lx, h, -z + lz)], n: new Vector3(0, 1, 0), c: new Color(v, v, v) }); } return cards(list); }
function flowers(r: () => number) {
  const parts: BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 1.1, h = 0.17 + r() * 0.24; parts.push(paint(new CylinderGeometry(0.007, 0.01, h, 3).translate(x, h / 2, z).toNonIndexed(), () => new Color('#5d7a34'))); const f = new ConeGeometry(0.075, 0.04, 6, 1, true).rotateX(Math.PI).translate(x, h, z).toNonIndexed(); parts.push(paint(f, () => new Color(3, 3, 3))); }
  const g = mergeGeometries(parts), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g;
}
const branchy = (r: () => number, h: number, w: number, c: (x: number, y: number, z: number) => Color, n: number, len: number, up: number) => {
  const parts = [paint(new CylinderGeometry(w * 0.3, w, h, 7, 8).translate(0, h / 2, 0), c)];
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (0.66 * i) / n, l = len * (1.15 - t) * (0.7 + r() * 0.5), a = i * 2.4;
    parts.push(paint(new CylinderGeometry(0.012, w * 0.28, l, 4).translate(0, l / 2, 0).rotateZ(-up).rotateY(a).translate(0, h * t, 0), c));
  }
  return mergeGeometries(parts);
};

/** Summer in the valley, in five colours. */
const FLOWERS: [string, string][] = [['fl0', '#f3f0e2'], ['fl1', '#e8c23c'], ['fl2', '#8a6bd0'], ['fl3', '#d8567a'], ['fl4', '#6fa0e0']];
interface Kind { list: Matrix4[]; geo: BufferGeometry; mat: MeshLambertMaterial | MeshStandardMaterial; shadow: boolean; season?: 'birch' | 'larch' | 'bush' | 'flower' }

export class Flora {
  group = new Group();
  private tinted: { mesh: InstancedMesh; key: 'birch' | 'larch' | 'bush' | 'flower'; hue: string }[] = [];
  private trunks = new Map<number, { x: number; z: number; r: number }[]>();
  grass: Mesh;

  private cells: { mesh: InstancedMesh; x: number; z: number; far: number; on: boolean }[] = [];

  constructor(grassCount: number) {
    const reg = REG, r = rng(reg ? Math.round(reg.lat * 97 + reg.lon) : 4242), kinds: Record<string, Kind> = {};
    const bark = (_x: number, y: number, z: number) => new Color(Math.sin(y * 9 + z * 20) + Math.sin(y * 23) > 1.0 ? '#3b352f' : '#ddd6c6');
    const brown = () => new Color('#5d4632');
    const blob = (cy: number, ry: number, rx: number) => (): [Vector3, Vector3] => {
      const d = new Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); const k = 0.45 + r() * 0.6;
      const p = new Vector3(d.x * rx * k, cy + d.y * ry * k, d.z * rx * k); d.y += 0.35; return [p, d.normalize()];
    };
    const cone = (): [Vector3, Vector3] => {
      const t = r() ** 0.8, a = r() * TAU, rad = lerp(1.9, 0.1, t) * (0.3 + r() * 0.8);
      const out = new Vector3(Math.cos(a), 0.5, Math.sin(a)).normalize(); return [new Vector3(Math.cos(a) * rad, lerp(2.2, 9.3, t), Math.sin(a) * rad), out];
    };
    const def = (k: string, geo: BufferGeometry, mat: Kind['mat'], shadow = true, season?: Kind['season']) => (kinds[k] = { list: [], geo, mat, shadow, season });
    const leafT = foliage('leaf'), firT = foliage('fir'), fernT = foliage('fern');
    def('spruceT', paint(new CylinderGeometry(0.05, 0.24, 9.4, 7).translate(0, 4.7, 0), () => new Color('#54402f')), leafMat(0.5));
    def('spruceL', spruceBoughs(r), leafMat(0.5, firT));
    def('birchT', branchy(r, 7.6, 0.17, bark, 9, 2.4, 0.75), leafMat(0.5));
    def('birchL', leaves(r, 96, 0.62, blob(5.9, 2.5, 1.6)), leafMat(0.7, leafT), true, 'birch');
    def('larchT', branchy(r, 9.4, 0.2, brown, 20, 2.2, 1.45), leafMat(0.5));
    def('larchL', leaves(r, 120, 0.5, cone), leafMat(0.7, firT), true, 'larch');
    def('bush', leaves(r, 34, 0.36, () => { const [p, d] = blob(0.45, 0.55, 0.85)(); p.y = Math.max(0.05, p.y); return [p, d]; }), leafMat(3, leafT), false, 'bush');
    def('fern', clump(r, 5, 0.62, 0.72), leafMat(6, fernT), false, 'bush');
    for (const k of FLOWERS) def(k[0], flowers(r), leafMat(9, null, true), false, 'flower');
    const rock = new SphereGeometry(1, 8, 6); const rp = rock.attributes.position;
    for (let i = 0; i < rp.count; i++) { const f = 0.72 + 0.6 * (0.5 + fbm(rp.getX(i) * 1.7 + 3, rp.getZ(i) * 1.7 + rp.getY(i) * 1.3)); rp.setXYZ(i, rp.getX(i) * f, rp.getY(i) * f * 0.75, rp.getZ(i) * f); }
    const rm = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }); rockSnow(rm);
    def('rock', paint(flat(rock), () => new Color('#8a8071')), rm);

    const M = (x: number, z: number, s: number, sy = s, sink = 0.15) => new Matrix4().compose(new Vector3(x, ground(x, z) - sink, z), new Quaternion().setFromEuler(new Euler((r() - 0.5) * 0.08, r() * TAU, (r() - 0.5) * 0.08)), new Vector3(s, sy, s));
    if (reg) {
      const S = 1130, R = () => (r() - 0.5) * S, dune = (x: number, z: number) => reg.sand ? 1 - smooth(150, 250, Math.hypot(x - 60, z - 70)) : 0, sum = reg.spruce + reg.larch + reg.birch;
      for (let i = 0; i < 17000; i++) {
        const x = R(), z = R(), h = ground(x, z), sl = slope(x, z); if (h < 0.9 || h > reg.line || sl > 1.05) continue;
        if (r() > woods(x, z) * Math.min(1, sum) * smooth(reg.line, reg.line * 0.75, h) * (1 - dune(x, z) * 0.96)) continue;
        // Short and crooked near the cold edge of what a tree can bear.
        const s = (0.7 + r() * 0.6) * lerp(1, 0.55, smooth(reg.line * 0.6, reg.line, h)), m = M(x, z, s, s * (0.9 + r() * 0.3)), q = (noise(x * 0.018 + 9, z * 0.018) * 0.5 + 0.5) * 0.7 + r() * 0.3, k = q * sum < reg.spruce ? 'spruce' : q * sum < reg.spruce + reg.larch ? 'larch' : 'birch';
        kinds[k + 'T'].list.push(m); kinds[k + 'L'].list.push(m); this.block(x, z, (k === 'birch' ? 0.24 : 0.32) * s); if (r() < 0.4) kinds.fern.list.push(M(x + (r() - 0.5) * 5, z + (r() - 0.5) * 5, 0.7 + r() * 0.7, 0.8, 0.04));
      }
      for (let i = 0; i < 5200; i++) {
        const x = R(), z = R(), h = ground(x, z); if (h < 0.7 || slope(x, z) > 0.95 || dune(x, z) > 0.5) continue;
        if (r() < 0.4 * reg.rock) { const s = 0.25 + r() ** 5 * 3.4; kinds.rock.list.push(M(x, z, s, s * (0.7 + r() * 0.5), s * 0.2)); if (s > 0.7) this.block(x, z, s * 0.95); } else if (r() < reg.bush && fbm(x * 0.03, z * 0.03 + 50) > -0.1) kinds.bush.list.push(M(x, z, 0.6 + r() * 0.8, 0.6 + r() * 0.6, 0.05));
      }
      if (reg.flower) for (let i = 0; i < 15000; i++) { const x = R(), z = R(), h = ground(x, z); if (h < 1 || h > reg.line || slope(x, z) > 0.7 || dune(x, z) > 0.3) continue; const d = noise(x * 0.03 + 300, z * 0.03); if (d < 0.2 || r() > d * 1.4 * reg.flower) continue; kinds[FLOWERS[Math.floor((noise(x * 0.012 + 60, z * 0.012 + 9) * 0.5 + 0.5) * 4.99) % 5][0]].list.push(M(x, z, 0.75 + r() * 0.6, 0.75 + r() * 0.6, 0.02)); }
    } else {
    const clear: { x: number; z: number }[] = [...Object.values(P), ...Object.values(WONDERS)]; const stones = CAIRNS;
    const free = (x: number, z: number, rad: number) => {
      if (Math.abs(z - riverZ(x)) < 11 || Math.hypot(x - CAVE.x, z - CAVE.z) < 30 || (Math.abs(x) < 11 && z > CAVE.z && z < -118)) return false;
      return stones.every((c) => Math.hypot(c.x - x, c.z - z) > 3.5) && clear.every((c) => Math.hypot(c.x - x, c.z - z) > rad);
    };
    for (let i = 0; i < 9000; i++) {
      const x = (r() * 2 - 1) * (HALF - 14), z = (r() * 2 - 1) * (HALF - 14), h = ground(x, z);
      if (h < 1 || h > 52 || slope(x, z) > 0.95) continue;
      const wood = fbm(x * 0.013 + 70, z * 0.013) + 0.12 - smooth(95, 150, z) * 0.75 - (h < 2.2 ? 0.3 : 0) + smooth(215, 260, Math.max(Math.abs(x), Math.abs(z))) * 0.35;
      const grove = Math.exp(-((x - P.birches.x) ** 2 + (z - P.birches.z) ** 2) / 1500);
      if (r() > smooth(-0.02, 0.4, wood + grove * 0.6) * 0.62 || !free(x, z, 10)) continue;
      const s = 0.72 + r() * 0.62, m = M(x, z, s, s * (0.9 + r() * 0.3));
      const mix = noise(x * 0.02 + 9, z * 0.02) + (r() - 0.5) * 0.7;
      let tr = 0.32;
      if (grove > 0.25 || (mix > 0.28 && h < 22)) { kinds.birchT.list.push(m); kinds.birchL.list.push(m); tr = 0.24; }
      else if (mix < -0.22) { kinds.larchT.list.push(m); kinds.larchL.list.push(m); }
      else { kinds.spruceT.list.push(m); kinds.spruceL.list.push(m); }
      if (r() < 0.75) { const fx = x + (r() - 0.5) * 5, fz = z + (r() - 0.5) * 5; if (free(fx, fz, 4)) kinds.fern.list.push(M(fx, fz, 0.7 + r() * 0.7, 0.7 + r() * 0.6, 0.04)); }
      this.block(x, z, tr * s);
    }
    for (let i = 0; i < 1500; i++) {
      const x = (r() * 2 - 1) * 285, z = (r() * 2 - 1) * 285;
      if (ground(x, z) < 1 || slope(x, z) > 0.7 || !free(x, z, 5)) continue;
      if (r() < 0.42) { const s = 0.25 + r() ** 4 * 2.6; if (r() < 0.4) { kinds.rock.list.push(M(x, z, s, s * (0.7 + r() * 0.5), s * 0.2)); if (s > 0.7) this.block(x, z, s * 0.95); } }
      else if (fbm(x * 0.03, z * 0.03 + 50) > -0.05) kinds.bush.list.push(M(x, z, 0.6 + r() * 0.8, 0.6 + r() * 0.6, 0.05));
    }
    // Drifts of flowers, one colour at a time, where the ground is open.
    for (let i = 0; i < 9000; i++) {
      const x = (r() * 2 - 1) * 250, z = (r() * 2 - 1) * 250, h = ground(x, z); if (h < 1.6 || h > 30 || slope(x, z) > 0.6) continue; const d = noise(x * 0.045 + 300, z * 0.045); if (d < 0.22 || r() > d * 1.5 || Math.hypot(x, z + 171) < 26) continue;
      const f = FLOWERS[Math.floor((noise(x * 0.017 + 60, z * 0.017 + 9) * 0.5 + 0.5) * 4.99) % 5]; kinds[f[0]].list.push(M(x, z, 0.75 + r() * 0.6, 0.75 + r() * 0.6, 0.02));
    }
    // The flint outcrop.
    for (let i = 0; i < 16; i++) { const a = i * 1.1, d = 5 + r() * 6, x = P.flint.x + Math.cos(a) * d, z = P.flint.z + Math.sin(a) * d, s = 1 + r() * 2.6; if (Math.cos(a) < -0.2 && Math.abs(Math.sin(a)) < 0.95) continue; kinds.rock.list.push(M(x, z, s, s * 1.3, s * 0.3)); this.block(x, z, s * 0.95); }

    for (const [id, r0] of [['larch', 1.6], ['honey', 1], ['star', 1.8], ['hide', 2.2], ['crag', 3.4]] as const) this.block(WONDERS[id].x, WONDERS[id].z, r0);
    for (const s of [-1, 1]) this.block(WONDERS.arch.x + s * 3.3, WONDERS.arch.z, 1.6);
    for (let i = 0; i < 9; i++) this.block(WONDERS.ochre.x + (i - 4) * 2.4, WONDERS.ochre.z - 4, 2.4);

    }
    // Split into cells so whole patches of forest can be culled.
    const CELLS = reg ? 14 : 9, size = (HALF * 2) / CELLS;
    for (const [name, k] of Object.entries(kinds)) {
      const far = /^fl|fern/.test(name) ? 95 : name === 'bush' ? 150 : name === 'rock' ? 210 : reg ? 270 : 300; const cell = new Map<number, Matrix4[]>();
      for (const m of k.list) { const c = Math.floor((m.elements[12] + HALF) / size) * 20 + Math.floor((m.elements[14] + HALF) / size); if (!cell.has(c)) cell.set(c, []); cell.get(c)!.push(m); }
      for (const list of cell.values()) {
        const mesh = new InstancedMesh(k.geo, k.mat, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.castShadow = k.shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere();
        if (k.season) this.tinted.push({ mesh, key: k.season, hue: FLOWERS.find((f) => kinds[f[0]] === k)?.[1] ?? '' });
        this.group.add(mesh); const b = mesh.boundingSphere!.center; this.cells.push({ mesh, x: b.x, z: b.z, far: far + size * 0.5, on: true });
      }
    }
    this.grass = this.makeGrass(grassCount); this.group.add(this.grass);
  }
  /** Far patches are only colour on the hill; near ones are leaves. Called each frame with the eye. */
  cull(e: Vector3, k = 1) { for (const c of this.cells) { const on = Math.hypot(c.x - e.x, c.z - e.z) < c.far * k; if (on !== c.on) { c.on = on; if (on) this.group.add(c.mesh); else this.group.remove(c.mesh); } } }
  /** Let go of everything this planting put on the graphics card. */
  dispose() { const seen = new Set<{ dispose(): void }>(); for (const c of this.cells) { c.mesh.dispose(); seen.add(c.mesh.geometry); const m = c.mesh.material as MeshLambertMaterial; seen.add(m); if (m.map) seen.add(m.map); } seen.add(this.grass.geometry); seen.add(this.grass.material as MeshLambertMaterial); seen.add(this.hm.value); seen.forEach((x) => x.dispose()); }
  private hm = { value: null as unknown as ReturnType<typeof heightTexture> };
  block(x: number, z: number, r: number) { const k = this.key(x, z); if (!this.trunks.has(k)) this.trunks.set(k, []); this.trunks.get(k)!.push({ x, z, r }); }
  private key(x: number, z: number) { return Math.floor((x + 800) / 8) * 400 + Math.floor((z + 800) / 8); }

  /** Push a circle out of trunks, boulders and the cave wall. */
  collide(p: { x: number; z: number }, rad: number) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.trunks.get(this.key(p.x + i * 8, p.z + j * 8)) ?? []) {
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = t.r + rad;
      if (d < m && d > 1e-4) { p.x = t.x + (dx / d) * m; p.z = t.z + (dz / d) * m; }
    }
    return REG ? false : caveClamp(p, rad);
  }
  season(s: Season) {
    const pal = SEASONS[s], c = new Color(), b = new Color(), r = rng(5);
    for (const { mesh, key, hue } of this.tinted) {
      b.set(key === 'flower' ? hue : pal[key]); if (key === 'flower') { b.multiplyScalar(0.34); mesh.visible = s === 'summer' || s === 'spring'; if (mesh.visible) { for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, b); mesh.instanceColor!.needsUpdate = true; } continue; }
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.copy(b).offsetHSL((r() - 0.5) * 0.045, 0, (r() - 0.5) * 0.09));
      mesh.instanceColor!.setUsage(DynamicDrawUsage); mesh.instanceColor!.needsUpdate = true;
      mesh.visible = key === 'birch' ? pal.leaf > 0 : key === 'larch' ? pal.larchLeaf > 0 : true;
    }
  }

  /** One patch of blades that wraps endlessly around the camera, planted by a height texture. */
  private makeGrass(count: number) {
    const S = 64, g = new InstancedBufferGeometry(), r = rng(99);
    const pos: number[] = [];
    for (let b = 0; b < 6; b++) {
      const a = b * 1.6, w = 0.021, lean = 0.13 + b * 0.03, ox = Math.cos(a * 2) * (0.08 + b * 0.03), oz = Math.sin(a * 2) * (0.08 + b * 0.03);
      const cx = Math.cos(a), cz = Math.sin(a), h = 0.75 + (b % 3) * 0.2;
      const q = (u: number, y: number) => [ox + cx * u * w - cz * lean * y * y, y * h, oz + cz * u * w + cx * lean * y * y];
      pos.push(...q(-1, 0), ...q(1, 0), ...q(0.75, 0.55), ...q(-1, 0), ...q(0.75, 0.55), ...q(-0.75, 0.55), ...q(-0.75, 0.55), ...q(0.75, 0.55), ...q(0, 1));
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4);
    g.setAttribute('aO', new InstancedBufferAttribute(o, 4)); g.instanceCount = count;
    const m = new MeshLambertMaterial({ side: DoubleSide });
    const hm = this.hm; hm.value = heightTexture();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, G, { hm });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aO;uniform sampler2D hm;uniform float uTime,uWind,uSnow;uniform vec2 uDir,uDrift;uniform vec3 uEye;uniform float uHalf,uStep,uHome,uDry,uSand,uPeak;varying float vT;varying vec2 vR;${GLSL_NOISE}
        float hat(vec2 p){return texture2D(hm,((p+uHalf)/uStep+.5)/${(TEXEL.N + 1).toFixed(1)}).r;}`)
        .replace('#include <begin_vertex>', `
        vec2 w=mod(aO.xy-uEye.xz+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)}+uEye.xz;
        float d=distance(w,uEye.xz),y=hat(w);
        float sl=length(vec2(hat(w+vec2(1.5,0.))-hat(w-vec2(1.5,0.)),hat(w+vec2(0.,1.5))-hat(w-vec2(0.,1.5))))/3.;
        float dens=smoothstep(.18,.5,vn(w*.16)+.35*vn(w*.9));
        float sc=(.32+.5*aO.w)*dens*(1.-smoothstep(${(S * 0.33).toFixed(1)},${(S * 0.49).toFixed(1)},d))*smoothstep(1.,1.8,y)*(1.-smoothstep(.5,.75,sl))*(1.-smoothstep(uPeak-6.,uPeak+6.,y))*step(uDry,vn(w*.5+20.)*.999)*(1.-uSand*(1.-smoothstep(170.,260.,length(w-vec2(60.,70.)))));
        sc*=smoothstep(.7,2.7,d);sc*=max(1.-uHome,smoothstep(16.,30.,length(w-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)}))))*(1.-uSnow*.35);
        float ca=cos(aO.z),sa=sin(aO.z);vec3 q=position*vec3(1.25,1.,1.25)*sc;q.xz=mat2(ca,-sa,sa,ca)*q.xz;
        float g=vn(w*.07-uDrift*.66)*2.-.35;
        q.xz+=uDir*.95*position.y*position.y*sc*(g+.22*sin(uTime*5.+aO.z*3.))*(.25+uWind);
        vT=position.y;vR=vec2(aO.w,smoothstep(.25,.7,fb(w*.035)));
        vec3 transformed=vec3(w.x+q.x,y+q.y-.03,w.y+q.z);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;varying vec2 vR;uniform vec3 uGrassA,uGrassB;uniform float uSnow;')
        .replace('#include <color_fragment>', `
        vec3 c=mix(mix(uGrassA,uGrassB,vR.y)*.5,mix(uGrassA*1.15,uGrassB*1.2,vR.y)*(1.+.35*fract(vR.x*7.)),vT);
        if(vR.x>.93&&vT>.8)c=vec3(.62,.5,.27);
        diffuseColor.rgb=mix(c,vec3(.85,.89,.94),uSnow*smoothstep(.35,1.,vT)*.75);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
    return mesh;
  }
}
