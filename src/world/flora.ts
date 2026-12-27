import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, FrontSide, CanvasTexture, SRGBColorSpace, type Texture, Group, Euler, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';
import type { Camera } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, fbm, lerp, noise, rng, smooth } from '../core/math';
import { boulderGeo, caveClamp, rockSnow } from './cave';
import { CAIRNS, WONDERS } from './wonders';
import { GLSL_CLOUD, detail } from './paint';
import { gapClear } from './gap';
import { CAVE, P } from './places';
import { GLSL_NOISE, SEASONS, U, type Season } from './season';
import { G, HALF, LIMIT, REG, TEXEL, asWalked, hm, plan, planSlope, riverZ, seen, seenSlope, slope, woods } from './terrain';
import { bed as ground } from './terrain';
import { Stand, birch as birchN, birchBark, larch as larchN, leaves, meadow, plantMat, shrub, spruce as spruceN, tuft, type Sort } from './grow';
import { clearCover, paint } from './land';
import { isNew } from './look';
import { pillars } from './pillars';

/* Plants are one mesh each: wood and leaves together. `aLeaf` says which is which, so that only leaves take the season's colour. */
type Card = { p: Vector3[]; n: Vector3; c: Color; uv?: number[][] };
const U4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
function cards(list: Card[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [];
  for (const q of list) for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q.p[k].x, q.p[k].y, q.p[k].z); nor.push(q.n.x, q.n.y, q.n.z); col.push(q.c.r, q.c.g, q.c.b); uv.push(...(q.uv ?? U4)[k]); }
  return pack(pos, nor, col, uv, 1);
}
function pack(pos: number[], nor: number[], col: number[], uv: number[], leaf: number) {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aLeaf', new BufferAttribute(new Float32Array(pos.length / 3).fill(leaf), 1)); return g;
}
/** Anything woody: painted per vertex, bark added by the material. */
const wood = (g0: BufferGeometry, f: (x: number, y: number, z: number) => Color) => {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(p.count * 2).fill(0.012), 2)); g.setAttribute('aLeaf', new BufferAttribute(new Float32Array(p.count), 1)); return g;
};

function leafMat(sway: number, map: Texture | null = null, both = false) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: map || both ? DoubleSide : FrontSide, map, alphaTest: map ? 0.42 : 0 });
  m.customProgramCacheKey = () => 'leaf' + sway + !!map;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, detail());
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aLeaf;uniform float uTime,uWind,uSun;uniform vec2 uDir;uniform sampler2D uSoil;varying float vUp,vDz,vLeaf,vShade;varying vec3 vO;${GLSL_CLOUD}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDz=-mvPosition.z;')
      .replace('#include <color_vertex>', `vColor=color;
      #ifdef USE_INSTANCING_COLOR
      vColor.rgb*=mix(vec3(1.),instanceColor.rgb,aLeaf);
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLeaf=aLeaf;vO=position;vShade=1.;
      #ifdef USE_INSTANCING
      vec2 ph=instanceMatrix[3].xz*.13;
      float sw=(sin(uTime*1.3+ph.x+ph.y)+.4*sin(uTime*3.7+ph.x*3.+position.y))*uWind*${sway.toFixed(3)}*position.y*position.y*.02;
      transformed.xz+=uDir*sw*1.17;transformed+=aLeaf*uWind*.035*vec3(sin(uTime*4.1+position.y*7.+position.x*5.),sin(uTime*3.3+position.z*6.),cos(uTime*3.7+position.x*7.));
      vUp=normalize(mat3(instanceMatrix)*normal).y;vShade=cloudy(instanceMatrix[3].xz,uSoil,uTime,uSun);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp,vDz,vLeaf,vShade;varying vec3 vO;uniform float uSnow,uSun;uniform sampler2D uSoil,uRock;')
      // Leaves in front of the lens dissolve instead of filling the screen.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vDz<5.2&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>smoothstep(3.,5.2,vDz)-.001)discard;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <map_fragment>', map ? `vec4 tx=texture2D(map,vMapUv);vec2 tw=vMapUv*512.;float lod=.5*log2(max(1.,max(dot(dFdx(tw),dFdx(tw)),dot(dFdy(tw),dFdy(tw)))));
      tx.a*=1.+lod*.32;float lum=tx.r;tx=mix(vec4(1.),tx,vLeaf);diffuseColor*=tx;` : 'float lum=.7;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(vLeaf<.5){vec4 bk=texture2D(uRock,vec2(vO.y*.21,(vO.x*1.3+vO.z)*1.1));diffuseColor.rgb*=.45+1.*bk.b;}
      float sn=texture2D(uSoil,vO.xz*.23+vO.y*.31).r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.79,.86),smoothstep(.2,.62,vUp*.8+(sn-.5)*.9+(lum-.7)*.5)*smoothstep(.15,.9,uSnow)*(gl_FrontFacing||vLeaf<.5?.92:.35));
      diffuseColor.rgb*=vShade;`)
      .replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      // Light comes through leaves when the sun is behind them.
      float thru=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.);outgoingLight+=diffuseColor.rgb*vec3(1.05,1.1,.55)*directionalLights[0].color*(.05+.26*thru*thru*thru)*vLeaf*uSun;
      #endif
      #include <opaque_fragment>`);
  };
  return m;
}

/** Foliage is painted at load: sprays of small leaves, needle tufts, or a fir bough, on a transparent canvas. */
type Spray = 'leaf' | 'fir' | 'larch' | 'fern' | 'heath' | 'reed';
function foliage(kind: Spray) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true })!, r = rng({ fir: 7, leaf: 21, fern: 33, larch: 45, heath: 57, reed: 69 }[kind]); g.lineCap = 'round';
  const line = (x: number, y: number, a: number, l: number, w: number, v: number, bend = 0) => { g.strokeStyle = `rgb(${v | 0},${v | 0},${v * 0.96 | 0})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.quadraticCurveTo((x + X) / 2 - Math.sin(a) * bend, (y + Y) / 2 + Math.cos(a) * bend, X, Y); g.stroke(); };
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, `rgb(${v * 0.8 | 0},${v * 0.8 | 0},${v * 0.76 | 0})`); gr.addColorStop(0.5, `rgb(${v * 0.92 | 0},${v * 0.92 | 0},${v * 0.86 | 0})`); gr.addColorStop(0.52, `rgb(${v | 0},${v | 0},${v * 0.92 | 0})`); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 1.2, -l * 0.2, w * 0.8, -l * 0.62, 0, -l); g.bezierCurveTo(-w * 0.8, -l * 0.62, -w * 1.2, -l * 0.2, 0, 0); g.fill(); g.restore(); };
  if (kind === 'leaf') {
    // Fine hanging twigs, each with its own leaves, with sky between them.
    for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU + r() * 0.5, L = 130 + r() * 105; let x = N / 2, y = N / 2, q = a; const steps = 13; for (let k = 0; k < steps; k++) { q += (r() - 0.5) * 0.45; const nx = x + (Math.cos(q) * L) / steps, ny = y + (Math.sin(q) * L) / steps; g.strokeStyle = 'rgb(84,70,54)'; g.lineWidth = 3.4 - k * 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (k > 1) for (const s of [-1, 1]) if (r() < 0.86) leaf(x, y, q + 1.57 + s * (0.7 + r() * 0.8), 25 + r() * 16, 8.5 + r() * 4, 140 + r() * 112); } leaf(x, y, q + 1.57, 34, 11, 235); }
  }
  if (kind === 'fir') {
    const twig = (x0: number, y0: number, a: number, len: number, n: number, nl: number) => { line(x0, y0, a, len, 4, 78); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + Math.cos(a) * len * t, y = y0 + Math.sin(a) * len * t; for (const s of [-1, 1]) line(x, y, a + s * (0.9 - t * 0.3 + (r() - 0.5) * 0.25), nl * (1 - t * 0.35) * (0.7 + r() * 0.5), 2.5, 105 + r() * 90 + t * 55, s * 3); } line(x0 + Math.cos(a) * len * 0.94, y0 + Math.sin(a) * len * 0.94, a, nl * 0.8, 3, 235); };
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const t = 0.05 + i * 0.08 + r() * 0.02, L = (232 * (1 - t) ** 0.8 + 26) * (0.85 + r() * 0.25); twig(256, 506 - t * 470, -Math.PI / 2 + s * (1.12 - t * 0.25), L * 0.86, Math.round(L / 6), 25); } twig(256, 510, -Math.PI / 2, 470, 78, 27);
  }
  if (kind === 'larch') {
    // Soft tufts of needles strung along drooping twigs, no two alike.
    const strand = (x: number, y: number, a: number, L: number, n: number, sag: number, tw: number) => { for (let i = 0; i < n; i++) { a += Math.cos(a) * sag + (r() - 0.5) * 0.22; const nx = x + (Math.cos(a) * L) / n, ny = y + (Math.sin(a) * L) / n; g.strokeStyle = 'rgb(92,72,52)'; g.lineWidth = tw * (1 - i / n) + 1; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; for (let q = 0; q < 15; q++) line(x + (r() - 0.5) * 5, y + (r() - 0.5) * 5, r() * TAU, 6 + r() * 9, 1.7, 118 + r() * 125); if (i > 1 && i < n - 2 && r() < 0.42) strandlet(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), 30 + r() * 46); } };
    const strandlet = (x: number, y: number, a: number, L: number) => { const n = 5; for (let i = 0; i < n; i++) { a += Math.cos(a) * 0.1; x += (Math.cos(a) * L) / n; y += (Math.sin(a) * L) / n; for (let q = 0; q < 12; q++) line(x + (r() - 0.5) * 5, y + (r() - 0.5) * 5, r() * TAU, 5 + r() * 8, 1.6, 125 + r() * 125); } };
    line(256, 6, Math.PI / 2, 470, 6, 84); for (let k = 0; k < 17; k++) { const s = k % 2 ? 1 : -1, y0 = 14 + k * 26 + r() * 14, L = (120 + r() * 115) * (1 - Math.max(0, k - 10) * 0.06); strand(256, y0, s > 0 ? 0.1 + r() * 0.35 : Math.PI - 0.1 - r() * 0.35, L, 11, 0.04 + r() * 0.03, 2.4); }
  }
  if (kind === 'fern') for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.33, L = 445 - Math.abs(k - 4) * 42; let x = 256, y = 506; for (let i = 0; i < 40; i++) { const t = i / 40, q = a + (k - 4) * 0.13 * t * 2.4; x += (Math.cos(q) * L) / 40; y += (Math.sin(q) * L) / 40; if (i > 4) for (const s of [-1, 1]) leaf(x, y, q + 1.57 + s * 1.25, 58 * Math.sin((1 - t) * 2.5 + 0.4) + 6, 6, 120 + r() * 70 + t * 60); } }
  if (kind === 'heath') for (let k = 0; k < 46; k++) { let x = 256 + (r() - 0.5) * 300, y = 508, a = -Math.PI / 2 + (x - 256) / 330 + (r() - 0.5) * 0.4; const n = 4 + Math.floor(r() * 17 * Math.max(0.12, 1 - Math.abs(x - 256) / 165)); for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * 21, ny = y + Math.sin(a) * 21; g.strokeStyle = 'rgb(96,66,48)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 0.4; if (i > 1) for (const s of [-1, 1]) leaf(x, y, a + 1.57 + s * 1, 17 + r() * 9, 6.5, 158 + r() * 72 + i * 4); } }
  if (kind === 'reed') for (let k = 0; k < 40; k++) { const x = 256 + (r() - 0.5) * 330, h = 280 + r() * 200, l = (r() - 0.5) * 150 + (x - 256) * 0.3; g.fillStyle = `rgb(${[0, 0, 0].map(() => 130 + r() * 100 | 0).join()})`; { const v = 125 + r() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v * 0.93 | 0})`; } g.beginPath(); g.moveTo(x - 4, 510); g.quadraticCurveTo(x + l * 0.2, 510 - h * 0.6, x + l, 510 - h); g.quadraticCurveTo(x + l * 0.2 + 7, 510 - h * 0.55, x + 5, 510); g.fill(); }
  // Bleed colour under the transparent edge so distant leaves don't pick up a dark halo; keep one corner solid for wood.
  g.fillStyle = '#fff'; g.fillRect(0, N - 14, 14, 14);
  const im = g.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = 165; d[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Whorls of drooping boughs, dark near the trunk and light at the tips. `lod` 1 is for far hills. */
function spruce(r: () => number, lod: number) {
  const list: Card[] = [], L = lod ? 8 : 16, trunk = wood(new CylinderGeometry(0.03, 0.25, 9.6, lod ? 4 : 8, lod ? 1 : 3).translate(0, 4.8, 0), () => new Color('#5a4534'));
  for (let l = 0; l < L; l++) {
    const t = l / (L - 1), len = lerp(2.45, 0.42, t ** 0.8) * (0.9 + r() * 0.2), y = lerp(1.15, 9.2, t ** 0.94), n = lod ? Math.round(lerp(6, 3, t)) : Math.round(lerp(8, 4, t)), droop = lerp(0.62, -0.1, t);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + l * 0.9 + (r() - 0.5) * 0.4, k = len * (0.8 + r() * 0.36), w = k * (lod ? 0.62 : 0.46), cx = Math.cos(a), cz = Math.sin(a), y0 = y + (r() - 0.5) * 0.3;
      // Out and down, then the tip lifts.
      const at = (u: number, v: number) => { const q = u / k; return new Vector3(cx * u - cz * v, y0 - droop * k * (0.62 * q - 0.24 * q * q) - Math.abs(v) * 0.24, cz * u + cx * v); };
      const m = new Color('#2f4f35').lerp(new Color('#5f7f4a'), r() * 0.7).multiplyScalar(0.84 + t * 0.3), nn = new Vector3(cx * 0.7, 0.72, cz * 0.7).normalize();
      if (lod) { list.push({ p: [at(0.02, -w), at(0.02, w), at(k, w), at(k, -w)], n: nn, c: m }); continue; }
      list.push({ p: [at(0.02, -w), at(0.02, w), at(k * 0.55, w), at(k * 0.55, -w)], n: nn, c: m.clone().multiplyScalar(0.8), uv: [[0, 0], [1, 0], [1, 0.55], [0, 0.55]] }, { p: [at(k * 0.55, -w), at(k * 0.55, w), at(k, w), at(k, -w)], n: nn, c: m.clone().multiplyScalar(1.12), uv: [[0, 0.55], [1, 0.55], [1, 1], [0, 1]] });
    }
  }
  for (const a of [0, 1.57]) { const x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42; list.push({ p: [new Vector3(-x, 8.7, -z), new Vector3(x, 8.7, z), new Vector3(x, 10.4, z), new Vector3(-x, 10.4, -z)], n: new Vector3(0.3, 0.9, 0), c: new Color('#5d8048') }); }
  return [mergeGeometries([trunk, cards(list)]), trunk] as const;
}
/** Sprays of leaves around a set of clumps: soft light from outside, dark inside, sky between. */
function crown(r: () => number, clumps: [number, number, number, number, number][], per: number, size: number, core: Vector3) {
  const list: Card[] = [], q = new Quaternion(), e = new Euler();
  for (const [cx, cy, cz, rx, ry] of clumps) for (let i = 0; i < per; i++) {
    const d = new Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), k = 0.35 + r() * 0.68, p = new Vector3(cx + d.x * rx * k, Math.max(0.06, cy + d.y * ry * k), cz + d.z * rx * k), out = p.clone().sub(core).multiply(new Vector3(1, 0.8, 1)).normalize().lerp(d, 0.45); out.y += 0.28; out.normalize();
    const s = size * (0.75 + r() * 0.55), v = (0.5 + r() * 0.3 + k * 0.2 + out.y * 0.22) * (0.94 + 0.12 * r()); q.setFromEuler(e.set((r() - 0.5) * 2.4, r() * 6.28, (r() - 0.5) * 2.4)); list.push({ p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector3(x * s, y * s, 0).applyQuaternion(q).add(p)), n: out, c: new Color(v, v, v * 0.97) });
  }
  return cards(list);
}
const branch = (from: Vector3, to: Vector3, r0: number, r1: number, seg: number, c: (x: number, y: number, z: number) => Color) => { const d = to.clone().sub(from), l = d.length(); return wood(new CylinderGeometry(r1, r0, l, seg, 1).translate(0, l / 2, 0).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize())).translate(from.x, from.y, from.z), c); };
function birch(r: () => number) {
  const bark = (_x: number, y: number, z: number) => new Color(y < 0.5 ? '#6f6557' : Math.sin(y * 9 + z * 20) + Math.sin(y * 23) > 1.15 ? '#4a4238' : '#e4ddcf'), dark = () => new Color('#6a5a4c'), parts: BufferGeometry[] = [], clumps: [number, number, number, number, number][] = [];
  const tr = new CylinderGeometry(0.035, 0.19, 7.9, 8, 9).translate(0, 3.95, 0), p = tr.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (y < 0.4 ? 1.3 : 1) + Math.sin(y * 0.8) * 0.1); p.setZ(i, p.getZ(i) + Math.sin(y * 0.6 + 1) * 0.07); } tr.computeVertexNormals(); parts.push(wood(tr, bark));
  for (let i = 0; i < 13; i++) { const t = i / 13, y = 2.7 + t * 4.7, a = i * 2.4 + r() * 0.5, l = (1.85 - t * 1.05) * (0.8 + r() * 0.45), A = new Vector3(Math.sin(y * 0.8) * 0.1, y, Math.sin(y * 0.6 + 1) * 0.07), B = new Vector3(Math.cos(a) * l, y + l * 0.75, Math.sin(a) * l), C = new Vector3(Math.cos(a) * l * 1.45, y + l * 0.62, Math.sin(a) * l * 1.45); parts.push(branch(A, B, 0.05, 0.022, 5, t > 0.4 ? bark : dark), branch(B, C, 0.022, 0.006, 3, dark), branch(A.clone().lerp(B, 0.6), new Vector3(Math.cos(a + 0.7) * l * 1.15, y + l * 1.15, Math.sin(a + 0.7) * l * 1.15), 0.02, 0.005, 3, dark)); clumps.push([B.x * 1.12, B.y - 0.12, B.z * 1.12, 0.82, 0.72]); }
  clumps.push([0.1, 8.1, 0, 0.62, 0.8]); const bare = mergeGeometries(parts), core = new Vector3(0, 5.3, 0);
  return [mergeGeometries([bare, crown(r, clumps, 9, 0.62, core)]), mergeGeometries([wood(new CylinderGeometry(0.06, 0.18, 6.8, 4).translate(0, 3.4, 0), () => new Color('#d9d1c2')), crown(r, clumps.filter((_, i) => i % 2 === 0).map(([a, b, c, d, e]) => [a, b, c, d * 1.4, e * 1.4]), 5, 1.0, core)]), bare] as const;
}
function larch(r: () => number) {
  const col = () => new Color('#6b5240'), parts = [wood(new CylinderGeometry(0.025, 0.23, 9.9, 8, 4).translate(0, 4.95, 0), col)], list: Card[] = [], far: Card[] = [];
  for (let i = 0; i < 30; i++) {
    const t = i / 30, y = lerp(1.9, 9.4, t ** 0.92), a = i * 2.4 + (r() - 0.5) * 0.5, l = lerp(2.15, 0.32, t ** 0.9) * (0.75 + r() * 0.45), cx = Math.cos(a), cz = Math.sin(a), A = new Vector3(0, y, 0), B = new Vector3(cx * l, y - 0.1 + l * 0.08, cz * l); parts.push(branch(A, B, 0.032, 0.008, 4, col));
    const m = 0.74 + r() * 0.36, c = new Color(m, m, m * 0.97), w = 0.62 + l * 0.16, nn = new Vector3(cx * 0.75, 0.6, cz * 0.75).normalize(), up = new Vector3(0, 1, 0), at = (u: number, v: number, h: number) => new Vector3(cx * u - cz * v, y + l * 0.03 + h, cz * u + cx * v);
    // One spray lies along the branch, two hang from it.
    list.push({ p: [at(-0.05, -w * 0.62, 0.1), at(-0.05, w * 0.62, 0.1), at(l * 1.14, w * 0.62, -0.03), at(l * 1.14, -w * 0.62, -0.03)], n: nn.clone().lerp(up, 0.4).normalize(), c: c.clone().multiplyScalar(1.1) });
    for (const o of [-0.16, 0.18]) { const h = 0.52 * (0.8 + r() * 0.5); list.push({ p: [at(l * 0.06, o, -h), at(l * 1.12, o * 1.6, -h), at(l * 1.12, o * 0.6, h * 0.5), at(l * 0.06, o * 0.4, h * 0.5)], n: nn, c: c.clone().multiplyScalar(0.82) }); }
    if (i % 2 === 0) far.push({ p: [at(-0.1, -w, 0.1), at(-0.1, w, 0.1), at(l * 1.25, w, -0.2), at(l * 1.25, -w, -0.2)], n: nn, c }, { p: [at(-0.1, 0, -0.75), at(l * 1.2, 0, -0.75), at(l * 1.2, 0, 0.45), at(-0.1, 0, 0.45)], n: nn, c: c.clone().multiplyScalar(0.85) });
  }
  for (const a of [0, 1.57]) { const x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4; list.push({ p: [new Vector3(-x, 8.7, -z), new Vector3(x, 8.7, z), new Vector3(x, 10.2, z), new Vector3(-x, 10.2, -z)], n: up2, c: new Color(1, 1, 1) }); }
  const bare = mergeGeometries(parts); return [mergeGeometries([bare, cards(list)]), mergeGeometries([wood(new CylinderGeometry(0.05, 0.22, 9.4, 4).translate(0, 4.7, 0), col), cards(far)]), bare] as const;
}
const up2 = new Vector3(0.2, 0.95, 0.1).normalize();
/** A clump of fronds or stems, standing in the ground. */
function clump(r: () => number, n: number, w: number, h: number, lean = 0.12) { const list: Card[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + r() * 0.4, x = Math.cos(a) * w, z = Math.sin(a) * w, s = i % 2 ? 1 : -1, lx = -Math.sin(a) * lean * s, lz = Math.cos(a) * lean * s, v = 0.82 + r() * 0.3, o = (r() - 0.5) * 0.3 * w; list.push({ p: [new Vector3(-x + o, -0.02, -z), new Vector3(x + o, -0.02, z), new Vector3(x + lx + o, h, z + lz), new Vector3(-x + lx + o, h, -z + lz)], n: new Vector3(lx, 1, lz).normalize(), c: new Color(v, v, v) }); } return cards(list); }
/** Stems with real petals, several kinds of head; the instance gives the colour. */
function flowers(r: () => number) {
  const parts: BufferGeometry[] = [], stem = () => new Color('#56703a'), pet = (v: number) => () => new Color(3 * v, 3 * v, 3 * v);
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 1.15, z = (r() - 0.5) * 1.15, h = 0.15 + r() * 0.24; parts.push(wood(new CylinderGeometry(0.005, 0.009, h, 3).translate(x, h / 2, z), stem));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i, g = new BufferGeometry(), dx = Math.cos(a), dz = Math.sin(a), R = 0.058 + r() * 0.012; g.setAttribute('position', new BufferAttribute(new Float32Array([x, h, z, x + dx * R - dz * 0.03, h + 0.016, z + dz * R + dx * 0.03, x + dx * R + dz * 0.03, h + 0.016, z + dz * R - dx * 0.03]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2)); const w = wood(g, pet(k % 2 ? 1 : 0.86)); w.attributes.aLeaf.array.fill(1); parts.push(w); }
    parts.push(wood(new ConeGeometry(0.017, 0.02, 5).translate(x, h + 0.012, z), () => new Color('#d9a62e')));
  }
  for (const g of parts) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } return mergeGeometries(parts);
}
/** A trunk that fell years ago, broken and mossed. */
function fallen(r: () => number) {
  const c = (_x: number, y: number) => new Color('#5a4838').lerp(new Color(y > 0.22 ? '#5c6a3a' : '#7a6650'), 0.35 + noise(_x * 2, y * 9) * 0.35), g = new CylinderGeometry(0.17, 0.26, 4.6, 9, 6).rotateZ(Math.PI / 2 - 0.03).translate(0, 0.17, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) + Math.sin(x * 0.9) * 0.12); p.setY(i, p.getY(i) + noise(x * 3, p.getZ(i) * 6) * 0.03); } g.computeVertexNormals(); const parts = [wood(g, c)];
  for (let i = 0; i < 7; i++) { const x = -1.7 + i * 0.55, a = r() * 2.4 - 1.2; parts.push(branch(new Vector3(x, 0.25, 0), new Vector3(x - 0.3 - r() * 0.3, 0.4 + Math.cos(a) * 0.45, Math.sin(a) * 0.7), 0.045, 0.012, 4, c)); } return mergeGeometries(parts);
}

/** Summer in the valley, in five colours. */
const FLOWERS = ['#f3f0e2', '#e8c23c', '#8a6bd0', '#d8567a', '#6fa0e0'];
interface Kind { list: Matrix4[]; geo: BufferGeometry; far?: BufferGeometry; bare?: BufferGeometry; mat: MeshLambertMaterial | MeshStandardMaterial; shadow: boolean; season?: Tint; hue?: number[] }
type Tint = 'birch' | 'larch' | 'bush' | 'heath' | 'reed' | 'flower';
interface Cell { mesh: InstancedMesh; x: number; z: number; far: number; on: boolean; k: Kind; near: boolean }

export class Flora {
  group = new Group();
  private tinted: { mesh: InstancedMesh; key: Tint; hues: number[]; k: Kind }[] = [];
  private trunks = new Map<number, { x: number; z: number; r: number; low: boolean }[]>();
  grass!: Mesh;

  private cells: Cell[] = []; private bareNow = { birch: false, larch: false } as Record<string, boolean>;

  /** The new look keeps its own list of who is drawn and how. */
  private stand: Stand | null = null; private added: [number, number, number, boolean][] = []; private ready = false;

  constructor(grassCount: number) {
    const neu = isNew();
    const reg = REG, r = rng(reg ? Math.round(reg.lat * 97 + reg.lon) : 4242), kinds: Record<string, Kind> = {}, q0 = rng(77);
    const def = (k: string, geo: BufferGeometry, mat: Kind['mat'], o: Partial<Kind> = {}) => (kinds[k] = { list: [], geo, mat, shadow: true, ...o });
    if (neu) this.shapes(def as never); else {
    const leafT = foliage('leaf'), firT = foliage('fir'), fernT = foliage('fern'), larchT = foliage('larch'), heathT = foliage('heath'), reedT = foliage('reed');
    const sp = spruce(rng(5), 0), sf = spruce(rng(6), 1), bi = birch(rng(8)), la = larch(rng(9)), rg = rng(12);
    def('spruce', sp[0], leafMat(0.5, firT), { far: sf[0] });
    def('birch', bi[0], leafMat(0.7, leafT), { far: bi[1], bare: bi[2], season: 'birch' });
    def('larch', la[0], leafMat(0.6, larchT), { far: la[1], bare: la[2], season: 'larch' });
    const bushAt = (n: number): [number, number, number, number, number][] => Array.from({ length: n }, (_, i) => { const a = i * 2.4, d = 0.5 * Math.sqrt(i / n); return [Math.cos(a) * d, 0.34 + (1 - d) * 0.34, Math.sin(a) * d, 0.42, 0.38]; });
    def('bush', crown(rg, bushAt(6), 7, 0.33, new Vector3(0, 0.05, 0)), leafMat(3, leafT), { shadow: false, season: 'bush' });
    def('fern', clump(rg, 6, 0.6, 0.66), leafMat(6, fernT), { shadow: false, season: 'bush' });
    def('heath', clump(rg, 6, 0.62, 0.42, 0.08), leafMat(5, heathT), { shadow: false, season: 'heath' });
    def('reed', clump(rg, 5, 0.55, 1.15, 0.2), leafMat(5, reedT), { shadow: false, season: 'reed' });
    def('flower', flowers(rg), leafMat(9, null, true), { shadow: false, season: 'flower', hue: [] });
    def('log', fallen(rg), leafMat(0), { shadow: true });
    const rock = boulderGeo(4, 14), white = new Float32Array(rock.attributes.position.count * 3).fill(1); rock.setAttribute('color', new BufferAttribute(white, 3)); rock.scale(1, 0.8, 1); rock.computeVertexNormals();
    const rm = new MeshStandardMaterial({ vertexColors: true, roughness: 1 }); rockSnow(rm, 3.1, true); def('rock', rock, rm);
    }

    // The first planting drew this many numbers to shape its leaves before it set a single tree. Skip them, or every trunk in the world moves.
    for (let i = 0; i < 2668; i++) r();
    const M = (x: number, z: number, s: number, sy = s, sink = 0.15) => new Matrix4().compose(new Vector3(x, seen(x, z) - sink, z), new Quaternion().setFromEuler(new Euler((r() - 0.5) * 0.08, r() * TAU, (r() - 0.5) * 0.08)), new Vector3(s, sy, s));
    const M2 = (x: number, z: number, s: number, sy: number, sink: number) => new Matrix4().compose(new Vector3(x, seen(x, z) - sink, z), new Quaternion().setFromEuler(new Euler((q0() - 0.5) * 0.1, q0() * TAU, (q0() - 0.5) * 0.1)), new Vector3(s, sy, s));
    // Outside the walls the ground is newer than the planting: drop what would hang on a cliff there, then dress the foothills afresh.
    const open = (x: number, z: number) => !reg && gapClear(x, z), inside = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < LIMIT + 3 && asWalked(x, z), fits = (x: number, z: number) => !open(x, z) && (inside(x, z) || seenSlope(x, z) < 1);
    if (reg) {
      const S = 1130, R = () => (r() - 0.5) * S, dune = (x: number, z: number) => reg.sand ? 1 - smooth(150, 250, Math.hypot(x - 60, z - 70)) : 0, sum = reg.spruce + reg.larch + reg.birch;
      for (let i = 0; i < 17000; i++) {
        const x = R(), z = R(), h = plan(x, z), sl = planSlope(x, z); if (h < 0.9 || h > reg.line || sl > 1.05) continue;
        if (r() > woods(x, z) * Math.min(1, sum) * smooth(reg.line, reg.line * 0.75, h) * (1 - dune(x, z) * 0.96)) continue;
        // Short and crooked near the cold edge of what a tree can bear.
        const s = (0.7 + r() * 0.6) * lerp(1, 0.55, smooth(reg.line * 0.6, reg.line, h)), m = M(x, z, s, s * (0.9 + r() * 0.3)), q = (noise(x * 0.018 + 9, z * 0.018) * 0.5 + 0.5) * 0.7 + r() * 0.3, k = q * sum < reg.spruce ? 'spruce' : q * sum < reg.spruce + reg.larch ? 'larch' : 'birch';
        if (fits(x, z)) kinds[k].list.push(m); this.block(x, z, (k === 'birch' ? 0.24 : 0.32) * s); if (r() < 0.4) kinds.fern.list.push(M(x + (r() - 0.5) * 5, z + (r() - 0.5) * 5, 0.7 + r() * 0.7, 0.8, 0.04));
      }
      for (let i = 0; i < 5200; i++) {
        const x = R(), z = R(), h = plan(x, z); if (h < 0.7 || planSlope(x, z) > 0.95 || dune(x, z) > 0.5) continue;
        if (r() < 0.4 * reg.rock) { const s = 0.25 + r() ** 5 * 3.4; kinds.rock.list.push(M(x, z, s, s * (0.7 + r() * 0.5), s * 0.2)); if (s > 0.7) this.block(x, z, s * 0.95, s < 1.15); } else if (r() < reg.bush && fbm(x * 0.03, z * 0.03 + 50) > -0.1) kinds.bush.list.push(M(x, z, 0.6 + r() * 0.8, 0.6 + r() * 0.6, 0.05));
      }
      this.low(kinds, M2, S / 2, 5200, (x, z, h) => h > 0.7 && h < reg.line * 1.1 && slope(x, z) < 0.8 && dune(x, z) < 0.4, Math.min(1, sum));
      if (reg.flower) for (let i = 0; i < 15000; i++) { const x = R(), z = R(), h = plan(x, z); if (h < 1 || h > reg.line || planSlope(x, z) > 0.7 || dune(x, z) > 0.3) continue; const d = noise(x * 0.03 + 300, z * 0.03); if (d < 0.2 || r() > d * 1.4 * reg.flower) continue; kinds.flower.list.push(M(x, z, 0.75 + r() * 0.6, 0.75 + r() * 0.6, 0.02)); kinds.flower.hue!.push(Math.floor((noise(x * 0.012 + 60, z * 0.012 + 9) * 0.5 + 0.5) * 4.99) % 5); }
    } else {
    const clear: { x: number; z: number }[] = [...Object.values(P), ...Object.values(WONDERS)]; const stones = CAIRNS;
    const free = (x: number, z: number, rad: number) => {
      if (Math.abs(z - riverZ(x)) < 11 || Math.hypot(x - CAVE.x, z - CAVE.z) < 30 || (Math.abs(x) < 11 && z > CAVE.z && z < -118)) return false;
      return stones.every((c) => Math.hypot(c.x - x, c.z - z) > 3.5) && clear.every((c) => Math.hypot(c.x - x, c.z - z) > rad);
    };
    for (let i = 0; i < 9000; i++) {
      const x = (r() * 2 - 1) * (HALF - 14), z = (r() * 2 - 1) * (HALF - 14), h = plan(x, z);
      if (h < 1 || h > 52 || planSlope(x, z) > 0.95) continue;
      const wood = fbm(x * 0.013 + 70, z * 0.013) + 0.12 - smooth(95, 150, z) * 0.75 - (h < 2.2 ? 0.3 : 0) + smooth(215, 260, Math.max(Math.abs(x), Math.abs(z))) * 0.35;
      const grove = Math.exp(-((x - P.birches.x) ** 2 + (z - P.birches.z) ** 2) / 1500);
      if (r() > smooth(-0.02, 0.4, wood + grove * 0.6) * 0.62 || !free(x, z, 10)) continue;
      const s = 0.72 + r() * 0.62, m = M(x, z, s, s * (0.9 + r() * 0.3));
      const mix = noise(x * 0.02 + 9, z * 0.02) + (r() - 0.5) * 0.7;
      let tr = 0.32;
      if (grove > 0.25 || (mix > 0.28 && h < 22)) { if (fits(x, z)) kinds.birch.list.push(m); tr = 0.24; } else if (fits(x, z)) kinds[mix < -0.22 ? 'larch' : 'spruce'].list.push(m);
      if (r() < 0.75) { const fx = x + (r() - 0.5) * 5, fz = z + (r() - 0.5) * 5; if (free(fx, fz, 4)) kinds.fern.list.push(M(fx, fz, 0.7 + r() * 0.7, 0.7 + r() * 0.6, 0.04)); }
      if (!open(x, z)) this.block(x, z, tr * s);
    }
    for (let i = 0; i < 1500; i++) {
      const x = (r() * 2 - 1) * 285, z = (r() * 2 - 1) * 285;
      if (plan(x, z) < 1 || planSlope(x, z) > 0.7 || !free(x, z, 5)) continue;
      if (r() < 0.42) { const s = 0.25 + r() ** 4 * 2.6; if (r() < 0.4) { const m = M(x, z, s, s * (0.7 + r() * 0.5), s * 0.2); if (!open(x, z)) { kinds.rock.list.push(m); if (s > 0.7) this.block(x, z, s * 0.95, s < 1.15); } } }
      else if (fbm(x * 0.03, z * 0.03 + 50) > -0.05) kinds.bush.list.push(M(x, z, 0.6 + r() * 0.8, 0.6 + r() * 0.6, 0.05));
    }
    // Drifts of flowers, one colour at a time, where the ground is open.
    for (let i = 0; i < 9000; i++) {
      const x = (r() * 2 - 1) * 250, z = (r() * 2 - 1) * 250, h = plan(x, z); if (h < 1.6 || h > 30 || planSlope(x, z) > 0.6) continue; const d = noise(x * 0.045 + 300, z * 0.045); if (d < 0.22 || r() > d * 1.5 || Math.hypot(x, z + 171) < 26) continue;
      kinds.flower.list.push(M(x, z, 0.75 + r() * 0.6, 0.75 + r() * 0.6, 0.02)); kinds.flower.hue!.push(Math.floor((noise(x * 0.017 + 60, z * 0.017 + 9) * 0.5 + 0.5) * 4.99) % 5);
    }
    this.low(kinds, M2, 250, 3400, (x, z, h) => h > 0.45 && h < 40 && slope(x, z) < 0.75 && free(x, z, 5), 0.8);
    // The flint outcrop.
    for (let i = 0; i < 16; i++) { const a = i * 1.1, d = 5 + r() * 6, x = P.flint.x + Math.cos(a) * d, z = P.flint.z + Math.sin(a) * d, s = 1 + r() * 2.6; if (Math.cos(a) < -0.2 && Math.abs(Math.sin(a)) < 0.95) continue; kinds.rock.list.push(M(x, z, s, s * 1.3, s * 0.3)); this.block(x, z, s * 0.95); }

    for (const [id, r0] of [['larch', 1.6], ['honey', 1], ['star', 1.8], ['hide', 2.2], ['crag', 3.4]] as const) this.block(WONDERS[id].x, WONDERS[id].z, r0);
    for (const s of [-1, 1]) this.block(WONDERS.arch.x + s * 3.3, WONDERS.arch.z, 1.6);
    for (let i = 0; i < 9; i++) this.block(WONDERS.ochre.x + (i - 4) * 2.4, WONDERS.ochre.z - 4, 2.4);

    }
    for (let i = 0, n = reg ? 2600 : 3600, S = HALF - 14, top = reg ? reg.line : 58, thick = reg ? Math.min(1, reg.spruce + reg.larch + reg.birch) : 0.9; i < n; i++) {
      const x = (q0() * 2 - 1) * S, z = (q0() * 2 - 1) * S, u = q0(), v = q0(); if (inside(x, z) || open(x, z)) continue; const h = seen(x, z); if (h < 1 || h > top || seenSlope(x, z) > 0.9 || u > woods(x, z) * thick * smooth(top, top * 0.7, h)) continue;
      const s = 0.65 + v * 0.6; kinds[reg ? (v * thick < reg.spruce ? 'spruce' : v * thick < reg.spruce + reg.larch ? 'larch' : 'birch') : v < 0.7 ? 'spruce' : 'larch'].list.push(M2(x, z, s, s * (0.9 + u * 0.3), 0.2));
    }
    if (neu) { this.settle(kinds as never); this.ready = true; return; }
    // Split into cells so whole patches of forest can be culled.
    const CELLS = reg ? 14 : 9, size = (HALF * 2) / CELLS;
    for (const [name, k] of Object.entries(kinds)) {
      const far = /flower|fern|heath/.test(name) ? 85 : /bush|reed|log/.test(name) ? 125 : name === 'rock' ? 200 : reg ? 270 : 300; const cell = new Map<number, number[]>();
      k.list.forEach((m, i) => { const c = Math.floor((m.elements[12] + HALF) / size) * 20 + Math.floor((m.elements[14] + HALF) / size); if (!cell.has(c)) cell.set(c, []); cell.get(c)!.push(i); });
      for (const list of cell.values()) {
        const mesh = new InstancedMesh(k.geo, k.mat, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, k.list[m]));
        mesh.castShadow = k.shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere();
        if (k.season) this.tinted.push({ mesh, key: k.season, hues: list.map((i) => k.hue?.[i] ?? 0), k });
        this.group.add(mesh); const b = mesh.boundingSphere!.center; this.cells.push({ mesh, x: b.x, z: b.z, far: far + size * 0.5, on: true, k, near: true });
      }
      if (!k.list.length) { k.geo.dispose(); k.far?.dispose(); k.bare?.dispose(); k.mat.dispose(); }
    }
    this.grass = this.makeGrass(grassCount); this.group.add(this.grass); this.ready = true;
  }
  /** Shapes of the new look. The planting itself is the same for both, number for number. */
  private shapes(def: (k: string, geo: BufferGeometry, mat: Kind['mat'], o?: object) => Kind) {
    const put = (k: string, s: Omit<Sort, 'list'>) => def(k, s.levels[0].geo, s.mat as Kind['mat'], s), T = (a: BufferGeometry, b: BufferGeometry): Sort['levels'] => [{ geo: a, to: [15, 24, 36], shadow: true }, { geo: b, to: [46, 72, 105], shadow: true }];
    const far: Sort['far'] = [330, 400, 460]; put('spruce', { mat: plantMat({ map: leaves('fir'), sway: 0.5, glow: 0.2 }), levels: T(spruceN(0), spruceN(1)), far, tint: 'spruce', size: 10.4 }); put('birch', { mat: plantMat({ map: leaves('sprig'), bark: birchBark(), sway: 0.7 }), levels: T(birchN(0), birchN(1)), far, tint: 'birch', size: 9 }); put('larch', { mat: plantMat({ map: leaves('larch'), sway: 0.6 }), levels: T(larchN(0), larchN(1)), far, tint: 'larch', size: 10 });
    put('bush', { mat: plantMat({ map: leaves('sprig'), sway: 3 }), levels: [{ geo: shrub(0), to: [20, 34, 50] }, { geo: shrub(1), to: [95, 130, 170] }], tint: 'bush', size: 1 });
    const small = (k: string, t: Texture, sway: number, g: BufferGeometry, tint: Sort['tint'], to: [number, number, number]) => put(k, { mat: plantMat({ map: t, sway }), levels: [{ geo: g, to }], tint, size: 1 }); small('fern', foliage('fern'), 6, tuft(12, 6, 0.55, 0.6, 0.2), 'bush', [40, 60, 90]); small('heath', foliage('heath'), 5, tuft(13, 5, 0.6, 0.42, 0.12), 'heath', [42, 65, 95]); small('reed', foliage('reed'), 5, tuft(14, 5, 0.5, 1.15, 0.12), 'reed', [80, 110, 150]);
    const rg = rng(12); put('flower', { mat: leafMat(9, null, true), levels: [{ geo: flowers(rg), to: [36, 55, 85] }], tint: 'flower', hue: [], size: 0.5 }); put('log', { mat: leafMat(0), levels: [{ geo: fallen(rg), to: [70, 100, 130], shadow: true }], size: 1 });
    const stone = (seg: number, cuts: number) => { const g = boulderGeo(4, seg, cuts); g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); g.scale(1, 0.8, 1); g.computeVertexNormals(); return g; }, rm = new MeshStandardMaterial({ vertexColors: true, roughness: 1 }); rockSnow(rm, 3.1, true); put('rock', { mat: rm, levels: [{ geo: stone(18, 13), to: [26, 40, 60], shadow: true }, { geo: stone(8, 13), to: [150, 200, 240] }], size: 1 });
  }
  /** Everything planted: hand it to whoever draws it, and mark the ground with its shade and its fallen leaves. */
  private settle(kinds: Record<string, Sort>) {
    const st = pillars(kinds.rock.list); if (st) { kinds.rock.list = st.rocks; Object.assign(kinds, st.kinds); }
    clearCover(); const lo = REG ? 4.6 : 3.1; for (const [k, a, b] of [['spruce', 0.85, 0.06], ['larch', 0.72, 0.55], ['birch', 0.62, 1]] as const) for (const m of kinds[k].list) { const e = m.elements, s = Math.hypot(e[0], e[1], e[2]); paint(e[12], e[14], Math.max(lo, 3.9 * s), [a, b, 0]); } for (const m of kinds.bush.list) paint(m.elements[12], m.elements[14], REG ? 3 : 1.7, [0.4, 0.4, 0]);
    this.stand = new Stand(kinds); this.group.add(this.stand.group); this.grass = meadow(); this.group.add(this.grass);
  }
  /** Take over what the story has put in the way since the last planting. */
  keep(o: Flora) { for (const a of o.added) this.block(...a); }
  /** Small things underfoot: berry heath in the woods, reeds by water, old trunks. Nothing here gets in anyone's way. */
  private low(kinds: Record<string, Kind>, M: (x: number, z: number, s: number, sy: number, sink: number) => Matrix4, S: number, n: number, ok: (x: number, z: number, h: number) => boolean, dens: number) {
    const r = rng(31337); for (let i = 0; i < n; i++) {
      const x = (r() * 2 - 1) * S, z = (r() * 2 - 1) * S, q = r(), a = r(), h = ground(x, z); if (h > 0.05 && h < 1.05 && !REG?.ice) { if (q < 0.85 && noise(x * 0.05 + 7, z * 0.05) > -0.15) kinds.reed.list.push(M(x, z, 0.7 + a * 0.6, 0.6 + q * 0.7, 0.05)); continue; }
      if (!ok(x, z, h)) continue; const w = woods(x, z) * dens; if (q < 0.03 && w > 0.3) kinds.log.list.push(M(x, z, 0.6 + a * 0.5, 0.7 + a * 0.4, 0.06)); else if (q < 0.25 + w * 0.6 && noise(x * 0.06 + 20, z * 0.06) > -0.05) kinds.heath.list.push(M(x, z, 0.8 + a * 0.9, 0.75 + a * 0.6, 0.03));
    }
  }
  /** Far patches are only colour on the hill, nearer ones simple trees, and close ones have every twig. Called each frame with the eye. */
  cull(e: Vector3, k = 1, cam?: Camera) { if (this.stand) { if (cam) this.stand.look(cam as never); return; } for (const c of this.cells) { const d = Math.hypot(c.x - e.x, c.z - e.z), on = d < c.far * k; if (on !== c.on) { c.on = on; if (on) this.group.add(c.mesh); else this.group.remove(c.mesh); } if (!on || !c.k.far) continue; const bare = c.k.bare && this.bareNow[c.k.season!], g = bare ? c.k.bare! : d < (c.near ? 92 : 84) * k ? c.k.geo : c.k.far; c.near = g !== c.k.far; if (c.mesh.geometry !== g) { c.mesh.geometry = g; c.mesh.castShadow = c.near; } } }
  /** Let go of everything this planting put on the graphics card. */
  dispose() { if (this.stand) { this.stand.dispose(); this.grass.traverse((o) => { (o as Mesh).geometry.dispose(); ((o as Mesh).material as MeshLambertMaterial).dispose(); }); return; } const seen = new Set<{ dispose(): void }>(); for (const c of this.cells) { c.mesh.dispose(); for (const g of [c.k.geo, c.k.far, c.k.bare]) if (g) seen.add(g); const m = c.mesh.material as MeshLambertMaterial; seen.add(m); if (m.map) seen.add(m.map); } seen.add(this.grass.geometry); seen.add(this.grass.material as MeshLambertMaterial); seen.forEach((x) => x.dispose()); }
  block(x: number, z: number, r: number, low = false) { if (this.ready) { this.added.push([x, z, r, low]); if (this.stand) paint(x, z, r * 1.5 + 1.6, [0, 0, 0.75]); } const k = this.key(x, z); if (!this.trunks.has(k)) this.trunks.set(k, []); this.trunks.get(k)!.push({ x, z, r, low }); }
  private key(x: number, z: number) { return Math.floor((x + 800) / 8) * 400 + Math.floor((z + 800) / 8); }

  /** Push a circle out of trunks, boulders and the cave wall. */
  collide(p: { x: number; z: number }, rad: number, lift = 0) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.trunks.get(this.key(p.x + i * 8, p.z + j * 8)) ?? []) {
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = t.r + rad;
      if (t.low && lift > 0.3) continue; // a low stone is something to jump over
      if (t.low && d < m - 0.35 && d > 1e-4) { p.x += (dx / d) * 0.09; p.z += (dz / d) * 0.09; } else if (d < m && d > 1e-4) { p.x = t.x + (dx / d) * m; p.z = t.z + (dz / d) * m; }
    }
    return REG ? false : caveClamp(p, rad);
  }
  season(s: Season) {
    if (this.stand) { this.stand.season(s); return; }
    const pal = SEASONS[s], c = new Color(), b = new Color(), r = rng(5); this.bareNow = { birch: pal.leaf <= 0, larch: pal.larchLeaf <= 0 };
    for (const { mesh, key, hues } of this.tinted) {
      if (key === 'flower') { mesh.visible = s === 'summer' || s === 'spring'; if (mesh.visible) { for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, b.set(FLOWERS[hues[i]]).multiplyScalar(0.34)); mesh.instanceColor!.needsUpdate = true; } continue; }
      b.set(pal[key]); const wide = key === 'heath' ? 1.8 : 1; for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.copy(b).offsetHSL((r() - 0.5) * 0.045 * wide, (r() - 0.5) * 0.1, (r() - 0.5) * 0.09));
      mesh.instanceColor!.setUsage(DynamicDrawUsage); mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** One patch of blades that wraps endlessly around the camera, planted by a height texture. */
  private makeGrass(count: number) {
    const S = 64, g = new InstancedBufferGeometry(), r = rng(99);
    const pos: number[] = [];
    for (let b = 0; b < 6; b++) {
      const a = b * 1.6, w = 0.017 + (b % 2) * 0.006, lean = 0.16 + b * 0.045, ox = Math.cos(a * 2) * (0.08 + b * 0.03), oz = Math.sin(a * 2) * (0.08 + b * 0.03);
      const cx = Math.cos(a), cz = Math.sin(a), h = 0.62 + (b % 3) * 0.24;
      const q = (u: number, y: number) => [ox + cx * u * w - cz * lean * y * y, y * h, oz + cz * u * w + cx * lean * y * y];
      pos.push(...q(-1, 0), ...q(1, 0), ...q(0.75, 0.55), ...q(-1, 0), ...q(0.75, 0.55), ...q(-0.75, 0.55), ...q(-0.75, 0.55), ...q(0.75, 0.55), ...q(0, 1));
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4);
    g.setAttribute('aO', new InstancedBufferAttribute(o, 4)); g.instanceCount = count;
    const m = new MeshLambertMaterial({ side: DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, G, detail(), { hm });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aO;uniform sampler2D hm;uniform float uTime,uWind,uSnow;uniform vec2 uDir,uDrift;uniform vec3 uEye;uniform float uHalf,uStep,uHome,uDry,uSand,uPeak,uSun;uniform sampler2D uSoil;varying float vT;varying vec4 vR;${GLSL_NOISE}${GLSL_CLOUD}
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
        vec4 g0=texture2D(uSoil,w/230.),g1=texture2D(uSoil,w/53.+.31);vT=position.y;vR=vec4(aO.w,smoothstep(.3,.95,g0.r*.65+g1.r*.35),cloudy(w,uSoil,uTime,uSun),smoothstep(.5,.78,g1.g)*.5);
        vec3 transformed=vec3(w.x+q.x,y+q.y-.03,w.y+q.z);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;varying vec4 vR;uniform vec3 uGrassA,uGrassB;uniform float uSnow,uSun;')
        .replace('#include <color_fragment>', `
        vec3 gb=mix(uGrassA,uGrassB,vR.y);gb=mix(gb,uGrassA*vec3(.72,.86,.92),vR.w);float hu=fract(vR.x*7.);
        vec3 c=gb*mix(.5,1.12+.3*hu,smoothstep(0.,.9,vT));c=mix(c,c*vec3(1.22,1.02,.62),smoothstep(.55,1.,hu)*vT*.6);
        if(vR.x>.95&&vT>.72)c=vec3(.5,.39,.22);c*=vR.z;
        diffuseColor.rgb=mix(c,vec3(.74,.78,.84),uSnow*smoothstep(.45,1.1,vT)*.6);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
        float thru=max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.04+.34*thru*thru*thru)*vT*uSun;
        #endif
        #include <opaque_fragment>`);
    };
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
    return mesh;
  }
}
