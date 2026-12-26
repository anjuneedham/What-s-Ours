import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, CanvasTexture, Raycaster, SphereGeometry, Vector3 } from 'three';
import { clamp, fbm, lerp, rng } from '../core/math';
import { REG } from './terrain';
import { CAVE } from './places';
import { GLYPHS } from '../game/words';
import { U, GLSL_NOISE } from './season';

const OUT = { x: 25, y: 17, z: 21 };
const IN = { x: 9.5, y: 6.4, z: 10.5 };
const MOUTH = 0.46;

let rock: Mesh | null = null;
/** A hollow limestone dome: two displaced shells stitched together around the mouth. */
export function makeCave() {
  const A = 150, E = 40;
  const pos: number[] = [], idx: number[] = [], col: number[] = [];
  const c1 = new Color('#8d8373'), c2 = new Color('#5c5449'), c3 = new Color('#c2b299'), tmp = new Color();
  const open = (i: number, j: number) => {
    const a = ((i + 0.5) / A) * Math.PI * 2; const w = Math.min(a, Math.PI * 2 - a);
    return w < MOUTH && (j / E) * (Math.PI / 2) < 0.6 - (w / MOUTH) ** 3 * 0.18;
  };
  for (const [s, inner] of [[OUT, false], [IN, true]] as const) {
    for (let j = 0; j <= E; j++) for (let i = 0; i <= A; i++) {
      const a = ((i % A) / A) * Math.PI * 2, e = (j / E) * (Math.PI / 2);
      const dx = Math.sin(a) * Math.cos(e), dz = Math.cos(a) * Math.cos(e), dy = Math.sin(e);
      const n = fbm(dx * 3.1 + dy * 2 + 5, dz * 3.1 - dy * 3 + (inner ? 30 : 0), 4);
      const f2 = fbm(dx * 11 + dy * 6, dz * 11 - dy * 9, 3); const k = inner ? 1 + n * 0.16 + f2 * 0.035 : 1 + n * 0.42 + f2 * 0.075 + (Math.abs(Math.sin(dy * 14 + n * 4)) - 0.5) * 0.05;
      pos.push(dx * s.x * k, dy * s.y * k - (j === 0 ? 1.5 : 0), dz * s.z * k);
      tmp.copy(c1).lerp(n > 0 ? c3 : c2, clamp(Math.abs(n) * 1.8 + 0.1)); if (inner) tmp.lerp(c3, 0.35);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  const bridges: number[][] = []; const W = A + 1, off = W * (E + 1);
  const v = (i: number, j: number, inn: boolean) => (inn ? off : 0) + j * W + i;
  for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) {
    if (open(i, j)) {
      // Wherever an open cell touches a solid one, bridge the two shells.
      const edge = (i0: number, j0: number, i1: number, j1: number) => bridges.push([v(i0, j0, false), v(i1, j1, false), v(i0, j0, true), v(i1, j1, true)]);
      if (!open((i + 1) % A, j)) edge(i + 1, j, i + 1, j + 1);
      if (!open((i + A - 1) % A, j)) edge(i, j, i, j + 1);
      if (!open(i, j + 1)) edge(i, j + 1, i + 1, j + 1);
      continue;
    }
    idx.push(v(i, j, false), v(i + 1, j, false), v(i, j + 1, false), v(i + 1, j, false), v(i + 1, j + 1, false), v(i, j + 1, false));
    idx.push(v(i, j, true), v(i, j + 1, true), v(i + 1, j, true), v(i + 1, j, true), v(i, j + 1, true), v(i + 1, j + 1, true));
  }
  // The lip between the shells is rough rock, not a clean tunnel.
  const LIP = 9, lip = (p: number, q: number) => { const at: number[] = []; const a = p * 3, b = q * 3; for (let k = 0; k <= LIP; k++) { const t = k / LIP, x = lerp(pos[a], pos[b], t), y = lerp(pos[a + 1], pos[b + 1], t), z = lerp(pos[a + 2], pos[b + 2], t), w = Math.sin(t * Math.PI); if (k === 0) { at.push(p); continue; } if (k === LIP) { at.push(q); continue; } const n1 = fbm(x * 0.34 + 9, z * 0.34 + y * 0.3, 4), n2 = fbm(z * 0.4 + 3, y * 0.5 + x * 0.2, 3); at.push(pos.length / 3); pos.push(x + n2 * w * 1.1 * Math.sign(x || 1), y + (y > 0.5 ? (n1 * 2.1 + 0.35) * w : 0), z); tmp.copy(c1).lerp(n1 > 0 ? c3 : c2, clamp(Math.abs(n1) * 1.8 + 0.1)); col.push(tmp.r, tmp.g, tmp.b); } return at; };
  const lips = new Map<string, number[]>(), rib = (p: number, q: number) => { const k = p + ',' + q; if (!lips.has(k)) lips.set(k, lip(p, q)); return lips.get(k)!; };
  for (const [a, b, c, d] of bridges) { const s = rib(a, c), t = rib(b, d); for (let k = 0; k < LIP; k++) idx.push(s[k], t[k], s[k + 1], t[k], t[k + 1], s[k + 1]); }
  let g: BufferGeometry = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals();
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide, flatShading: true });
  rockSnow(mat);
  const mesh = new Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true;

  const group = new Group(); group.position.set(CAVE.x, CAVE.y, CAVE.z); group.add(mesh); rock = mesh;
  // Fallen blocks that frame the mouth.
  const r = rng(11);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1, t = r();
    const b = new SphereGeometry(1, 7, 5); const p = b.attributes.position;
    for (let q = 0; q < p.count; q++) { const f = 0.75 + fbm(p.getX(q) * 2 + i * 9, p.getZ(q) * 2 + p.getY(q)) * 0.7; p.setXYZ(q, p.getX(q) * f, p.getY(q) * f, p.getZ(q) * f); }
    const nb = b.toNonIndexed(); nb.computeVertexNormals();
    const cc = new Float32Array(nb.attributes.position.count * 3); tmp.copy(c1).lerp(c3, r() * 0.5); for (let q = 0; q < cc.length; q += 3) cc.set([tmp.r, tmp.g, tmp.b], q);
    nb.setAttribute('color', new BufferAttribute(cc, 3));
    const m = new Mesh(nb, mat); const s = lerp(0.8, 3, r() * r());
    m.scale.set(s * 1.2, s, s); m.position.set(side * (9.5 + t * 9), s * 0.25, 20 - t * 7 + r() * 4); m.rotation.y = r() * 6; m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  return group;
}
export function rockSnow(mat: MeshStandardMaterial) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying float vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=normal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      vW=(modelMatrix*wq).xyz;vUp=normalize(mat3(modelMatrix)*wn).y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying float vUp;uniform float uSnow;${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float gr=fb(vec2(vW.x+vW.z*.7,vW.y*2.)*1.3),g2=vn(vec2(vW.x-vW.z,vW.y*1.4)*7.);
      diffuseColor.rgb*=.5+.7*gr+.28*g2;diffuseColor.rgb*=1.-.35*smoothstep(.62,.7,fb(vec2(vW.x+vW.z,vW.y*.4)*.9+7.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.23,.1),smoothstep(.55,.8,vn(vW.xz*.8+vW.y))*.45*(1.-uSnow));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.89,.95),smoothstep(.35,.75,vUp+gr*.3-.1)*smoothstep(.2,.9,uSnow));`);
  };
}

const inEll = (x: number, z: number, e: { x: number; z: number }, k = 1) => Math.hypot(x / (e.x * k), z / (e.z * k));
const mouthW = (z: number) => lerp(3.0, 8.2, clamp((z - 8.5) / 12));

/** Keep a walker out of the rock. Mutates p; returns true while under the roof. */
export function caveClamp(p: { x: number; z: number }, r = 0.4) {
  const x = p.x - CAVE.x, z = p.z - CAVE.z;
  const o = inEll(x, z, OUT, 1.06);
  if (o > 1) return false;
  const i = inEll(x, z, IN, 0.88);
  if (i <= 1) return true;
  if (z > 7.5) {
    const w = mouthW(z) - r;
    if (Math.abs(x) <= w) return z < 17;
    if (Math.abs(x) < w + 1.6) { p.x = CAVE.x + Math.sign(x) * w; return z < 17; }
  }
  if (i < 1.3) { p.x = CAVE.x + x / i; p.z = CAVE.z + z / i; return true; }
  p.x = CAVE.x + x / o; p.z = CAVE.z + z / o;
  return false;
}
/** Is this point inside solid rock? Used to pull the camera in. */
export function caveSolid(p: Vector3) {
  if (REG) return false;
  const x = p.x - CAVE.x, y = p.y - CAVE.y, z = p.z - CAVE.z;
  if (Math.hypot(x / OUT.x, y / OUT.y, z / OUT.z) > 1.12) return false;
  if (Math.hypot(x / (IN.x * 0.84), y / (IN.y * 0.84), z / (IN.z * 0.86)) < 1) return false;
  return !(z > 7 && Math.abs(x) < mouthW(z) - 0.3 && y < 3.4 + (z - 8) * 0.28);
}

/** Every coined word is painted on the back wall in ochre. */
export class Wall {
  group = new Group();
  private done = new Set<string>(); private hands = new Set<string>();
  constructor() { this.group.position.set(CAVE.x, CAVE.y, CAVE.z); }
  paint(id: string) {
    if (this.done.has(id) || !GLYPHS[id]) return;
    const n = this.done.size - this.hands.size; this.done.add(id);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; g.scale(2, 2); g.lineCap = g.lineJoin = 'round';
    for (let k = 0; k < 5; k++) {
      g.save(); g.translate(Math.sin(k * 9 + n) * 0.8, Math.cos(k * 5 + n) * 0.8);
      g.strokeStyle = ['#8e2f16cc', '#a63d1c99', '#7a2410aa', '#b9532688', '#5e1a0c66'][k]; g.lineWidth = 5 - k * 0.7;
      for (const d of GLYPHS[id]) g.stroke(new Path2D(d)); g.restore();
    }
    const t = new CanvasTexture(c); t.colorSpace = 'srgb';
    const m = new Mesh(new PlaneGeometry(1.5, 1.5), new MeshStandardMaterial({ map: t, transparent: true, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8 }));
    const slots = 8, col = n % slots, row = Math.floor(n / slots);
    this.stick(m, Math.PI + (col % 2 ? 1 : -1) * (0.46 + Math.floor(col / 2) * 0.24), 1.75 + row * 1.5);
  }
  /** Lay a painting on the rock itself, wherever the wall happens to be. */
  private stick(m: Mesh, a: number, y: number) {
    const o = new Vector3(CAVE.x, CAVE.y + y, CAVE.z), d = new Vector3(Math.sin(a), 0, Math.cos(a)); let at = o.clone().addScaledVector(d, IN.z * 0.8), n = d.clone().negate();
    if (rock) { rock.parent!.updateMatrixWorld(true); const h = new Raycaster(o, d, 1, 16).intersectObject(rock)[0]; if (h) { at = h.point; n = h.face!.normal.clone(); if (n.dot(d) > 0) n.negate(); n.addScaledVector(d, -1).normalize(); } }
    m.position.copy(at).addScaledVector(n, 0.12).sub(this.group.position); m.lookAt(m.position.clone().addScaledVector(n, 3)); this.group.add(m);
  }
  /** A blown hand stencil: bare rock where the hand was, red dust all round it. */
  hand(id: 'father' | 'denny' | 'neander') {
    if (this.done.has('hand-' + id)) return; this.hands.add(id);
    const wide = id === 'denny' ? 0.82 : 1.12, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.translate(128, 128);
    for (let i = 0; i < 900; i++) { const q = i * 2.399 + Math.sin(i * 7.7) * 0.5, t = Math.sqrt(i / 900) * (96 + Math.sin(i * 3.1) * 18), k = 1 - t / 118; g.fillStyle = `rgba(${150 + (i % 5) * 8},${44 + (i % 7) * 4},${22 + (i % 3) * 5},${0.5 * k ** 0.7})`; g.beginPath(); g.arc(Math.cos(q) * t, Math.sin(q) * t, 2 + (i % 4) * 2.4 * k + 1, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineWidth = 15 * wide; g.scale(id === 'neander' ? -1 : 1, 1);
    g.beginPath(); g.ellipse(0, 26, 27 * wide, 30, 0, 0, 7); g.fill(); g.fillRect(-19 * wide, 40, 38 * wide, 40);
    for (const [x, y, l, t] of [[-20, 8, 42, -0.24], [-7, 2, 54, -0.07], [7, 2, 52, 0.07], [20, 9, 40, 0.24], [23, 34, 40, 0.95]]) { g.beginPath(); g.moveTo(x * wide, y); g.lineTo(x * wide + Math.sin(t) * l, y - Math.cos(t) * l); g.stroke(); }
    const t = new CanvasTexture(c); t.colorSpace = 'srgb'; const m = new Mesh(new PlaneGeometry(0.9, 0.9), new MeshStandardMaterial({ map: t, transparent: true, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8 }));
    this.done.add('hand-' + id); this.stick(m, Math.PI + { father: 0.1, denny: -0.03, neander: -0.15 }[id], 1.6 + { father: 0.1, denny: -0.12, neander: 0.12 }[id]);
  }
}
