import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, FrontSide, Euler, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, fbm, lerp, noise, rng, smooth } from '../core/math';
import { caveClamp, rockSnow } from './cave';
import { CAIRNS, WONDERS } from './wonders';
import { CAVE, P } from './places';
import { GLSL_NOISE, SEASONS, U, type Season } from './season';
import { HALF, TEXEL, ground, heightTexture, riverZ, slope } from './terrain';

const paint = (g: BufferGeometry, f: (x: number, y: number, z: number) => Color) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
};
const flat = (g: BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };

function leafMat(sway: number, doubleSide = false) {
  const m = new MeshLambertMaterial({ vertexColors: true, side: doubleSide ? DoubleSide : FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;varying float vUp;varying float vDz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDz=-mvPosition.z;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 ph=instanceMatrix[3].xz*.13;
      float sw=(sin(uTime*1.3+ph.x+ph.y)+.4*sin(uTime*3.7+ph.x*3.+position.y))*uWind*${sway.toFixed(3)}*position.y*position.y*.02;
      transformed.x+=sw;transformed.z+=sw*.6;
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

function spruce(r: () => number) {
  const parts: BufferGeometry[] = [];
  parts.push(paint(flat(new CylinderGeometry(0.1, 0.26, 3, 6).translate(0, 1.5, 0)), () => new Color('#4a3828')));
  const L = 7;
  for (let l = 0; l < L; l++) {
    const t = l / (L - 1), rad = lerp(2.15, 0.45, t), h = lerp(2.0, 1.5, t), y = lerp(1.5, 8.2, t);
    const c = new ConeGeometry(rad, h, 11, 2, true); const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const low = 0.5 - p.getY(i) / h;
      const a = Math.atan2(p.getZ(i), p.getX(i)), j = 1 + Math.sin(a * 5.5 + l * 2.1) * 0.2 * low + Math.sin(a * 3 + l) * 0.12 * low;
      p.setXYZ(i, p.getX(i) * j, p.getY(i) - low * low * 0.35 * (1 + Math.sin(a * 5.5 + l * 2.1)), p.getZ(i) * j);
    }
    c.translate(0, y, 0); c.rotateY(l * 0.7);
    const k = 0.85 + r() * 0.3;
    parts.push(paint(flat(c), (x, _y, z) => new Color('#2a4a30').lerp(new Color('#4a6f3e'), Math.min(1, Math.hypot(x, z) / rad)).multiplyScalar(k)));
  }
  return mergeGeometries(parts);
}
/** Little leaf cards with outward normals: soft light, crisp silhouette. */
function leaves(r: () => number, n: number, size: number, at: () => [Vector3, Vector3]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const q = new Quaternion(), e = new Euler(), a = new Vector3();
  for (let i = 0; i < n; i++) {
    const [p, out] = at(); const s = size * (0.6 + r() * 0.8), shade = 0.68 + r() * 0.5;
    q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6));
    const v = [[-1, -0.5], [0.1, -0.8], [1, 0.3], [-0.2, 0.9]].map(([x, y]) => a.set(x * s, y * s, 0).applyQuaternion(q).add(p).toArray());
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...v[k]); nor.push(out.x, out.y, out.z); col.push(shade, shade, shade); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return g;
}
const branchy = (r: () => number, h: number, w: number, c: (x: number, y: number, z: number) => Color, n: number, len: number, up: number) => {
  const parts = [paint(new CylinderGeometry(w * 0.3, w, h, 7, 8).translate(0, h / 2, 0), c)];
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (0.66 * i) / n, l = len * (1.15 - t) * (0.7 + r() * 0.5), a = i * 2.4;
    parts.push(paint(new CylinderGeometry(0.012, w * 0.28, l, 4).translate(0, l / 2, 0).rotateZ(-up).rotateY(a).translate(0, h * t, 0), c));
  }
  return mergeGeometries(parts);
};

interface Kind { list: Matrix4[]; geo: BufferGeometry; mat: MeshLambertMaterial | MeshStandardMaterial; shadow: boolean; season?: 'birch' | 'larch' | 'bush' }

export class Flora {
  group = new Group();
  private tinted: { mesh: InstancedMesh; key: 'birch' | 'larch' | 'bush' }[] = [];
  private trunks = new Map<number, { x: number; z: number; r: number }[]>();
  grass: Mesh;

  constructor(grassCount: number) {
    const r = rng(4242), kinds: Record<string, Kind> = {};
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
    def('spruce', spruce(r), leafMat(0.5));
    def('birchT', branchy(r, 7.6, 0.17, bark, 9, 2.4, 0.75), leafMat(0.5));
    def('birchL', leaves(r, 190, 0.34, blob(5.9, 2.5, 1.7)), leafMat(0.7, true), true, 'birch');
    def('larchT', branchy(r, 9.4, 0.2, brown, 20, 2.2, 1.45), leafMat(0.5));
    def('larchL', leaves(r, 210, 0.3, cone), leafMat(0.7, true), true, 'larch');
    def('bush', leaves(r, 90, 0.2, () => { const [p, d] = blob(0.45, 0.55, 0.85)(); p.y = Math.max(0.05, p.y); return [p, d]; }), leafMat(3, true), false, 'bush');
    const rock = new SphereGeometry(1, 8, 6); const rp = rock.attributes.position;
    for (let i = 0; i < rp.count; i++) { const f = 0.72 + 0.6 * (0.5 + fbm(rp.getX(i) * 1.7 + 3, rp.getZ(i) * 1.7 + rp.getY(i) * 1.3)); rp.setXYZ(i, rp.getX(i) * f, rp.getY(i) * f * 0.75, rp.getZ(i) * f); }
    const rm = new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }); rockSnow(rm);
    def('rock', paint(flat(rock), () => new Color('#8a8071')), rm);

    const clear: { x: number; z: number }[] = [...Object.values(P), ...Object.values(WONDERS)]; const stones = CAIRNS;
    const free = (x: number, z: number, rad: number) => {
      if (Math.abs(z - riverZ(x)) < 11 || Math.hypot(x - CAVE.x, z - CAVE.z) < 30 || (Math.abs(x) < 11 && z > CAVE.z && z < -118)) return false;
      return stones.every((c) => Math.hypot(c.x - x, c.z - z) > 3.5) && clear.every((c) => Math.hypot(c.x - x, c.z - z) > rad);
    };
    const M = (x: number, z: number, s: number, sy = s, sink = 0.15) => new Matrix4().compose(new Vector3(x, ground(x, z) - sink, z), new Quaternion().setFromEuler(new Euler((r() - 0.5) * 0.08, r() * TAU, (r() - 0.5) * 0.08)), new Vector3(s, sy, s));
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
      else kinds.spruce.list.push(m);
      this.block(x, z, tr * s);
    }
    for (let i = 0; i < 1500; i++) {
      const x = (r() * 2 - 1) * 285, z = (r() * 2 - 1) * 285;
      if (ground(x, z) < 1 || slope(x, z) > 0.7 || !free(x, z, 5)) continue;
      if (r() < 0.42) { const s = 0.25 + r() ** 4 * 2.6; if (r() < 0.4) { kinds.rock.list.push(M(x, z, s, s * (0.7 + r() * 0.5), s * 0.2)); if (s > 0.7) this.block(x, z, s * 0.95); } }
      else if (fbm(x * 0.03, z * 0.03 + 50) > -0.05) kinds.bush.list.push(M(x, z, 0.6 + r() * 0.8, 0.6 + r() * 0.6, 0.05));
    }
    // The flint outcrop.
    for (let i = 0; i < 16; i++) { const a = i * 1.1, d = 5 + r() * 6, x = P.flint.x + Math.cos(a) * d, z = P.flint.z + Math.sin(a) * d, s = 1 + r() * 2.6; kinds.rock.list.push(M(x, z, s, s * 1.3, s * 0.3)); this.block(x, z, s * 0.95); }

    for (const [id, r0] of [['larch', 1.6], ['honey', 1], ['star', 1.8], ['hide', 2.2], ['crag', 3.4]] as const) this.block(WONDERS[id].x, WONDERS[id].z, r0);
    for (const s of [-1, 1]) this.block(WONDERS.arch.x + s * 3.3, WONDERS.arch.z, 1.6);
    for (let i = 0; i < 9; i++) this.block(WONDERS.ochre.x + (i - 4) * 2.4, WONDERS.ochre.z - 4, 2.4);

    // Split into cells so whole patches of forest can be culled.
    const CELLS = 5, size = (HALF * 2) / CELLS;
    for (const k of Object.values(kinds)) {
      const cell = new Map<number, Matrix4[]>();
      for (const m of k.list) { const c = Math.floor((m.elements[12] + HALF) / size) * 10 + Math.floor((m.elements[14] + HALF) / size); if (!cell.has(c)) cell.set(c, []); cell.get(c)!.push(m); }
      for (const list of cell.values()) {
        const mesh = new InstancedMesh(k.geo, k.mat, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.castShadow = k.shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere();
        if (k.season) this.tinted.push({ mesh, key: k.season });
        this.group.add(mesh);
      }
    }
    this.grass = this.makeGrass(grassCount); this.group.add(this.grass);
  }
  private block(x: number, z: number, r: number) { const k = this.key(x, z); if (!this.trunks.has(k)) this.trunks.set(k, []); this.trunks.get(k)!.push({ x, z, r }); }
  private key(x: number, z: number) { return Math.floor((x + 400) / 8) * 200 + Math.floor((z + 400) / 8); }

  /** Push a circle out of trunks, boulders and the cave wall. */
  collide(p: { x: number; z: number }, rad: number) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.trunks.get(this.key(p.x + i * 8, p.z + j * 8)) ?? []) {
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = t.r + rad;
      if (d < m && d > 1e-4) { p.x = t.x + (dx / d) * m; p.z = t.z + (dz / d) * m; }
    }
    return caveClamp(p, rad);
  }
  season(s: Season) {
    const pal = SEASONS[s], c = new Color(), b = new Color(), r = rng(5);
    for (const { mesh, key } of this.tinted) {
      b.set(pal[key]);
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.copy(b).offsetHSL((r() - 0.5) * 0.045, 0, (r() - 0.5) * 0.09));
      mesh.instanceColor!.setUsage(DynamicDrawUsage); mesh.instanceColor!.needsUpdate = true;
      mesh.visible = key === 'birch' ? pal.leaf > 0 : key === 'larch' ? pal.larchLeaf > 0 : true;
    }
  }

  /** One patch of blades that wraps endlessly around the camera, planted by a height texture. */
  private makeGrass(count: number) {
    const S = 64, g = new InstancedBufferGeometry(), r = rng(99);
    const pos: number[] = [];
    for (let b = 0; b < 4; b++) {
      const a = b * 1.6, w = 0.032, lean = 0.13 + b * 0.03, ox = Math.cos(a * 2) * 0.09, oz = Math.sin(a * 2) * 0.09;
      const cx = Math.cos(a), cz = Math.sin(a), h = 0.75 + (b % 3) * 0.2;
      const q = (u: number, y: number) => [ox + cx * u * w - cz * lean * y * y, y * h, oz + cz * u * w + cx * lean * y * y];
      pos.push(...q(-1, 0), ...q(1, 0), ...q(0.75, 0.55), ...q(-1, 0), ...q(0.75, 0.55), ...q(-0.75, 0.55), ...q(-0.75, 0.55), ...q(0.75, 0.55), ...q(0, 1));
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4);
    g.setAttribute('aO', new InstancedBufferAttribute(o, 4)); g.instanceCount = count;
    const m = new MeshLambertMaterial({ side: DoubleSide });
    const hm = { value: heightTexture() };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { hm });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aO;uniform sampler2D hm;uniform float uTime,uWind,uSnow;uniform vec3 uEye;varying float vT;varying vec2 vR;${GLSL_NOISE}
        float hat(vec2 p){return texture2D(hm,((p+${HALF.toFixed(1)})/${TEXEL.STEP.toFixed(5)}+.5)/${(TEXEL.N + 1).toFixed(1)}).r;}`)
        .replace('#include <begin_vertex>', `
        vec2 w=mod(aO.xy-uEye.xz+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)}+uEye.xz;
        float d=distance(w,uEye.xz),y=hat(w);
        float sl=length(vec2(hat(w+vec2(1.5,0.))-hat(w-vec2(1.5,0.)),hat(w+vec2(0.,1.5))-hat(w-vec2(0.,1.5))))/3.;
        float dens=smoothstep(.3,.55,vn(w*.16)+.35*vn(w*.9));
        float sc=(.32+.5*aO.w)*dens*(1.-smoothstep(${(S * 0.33).toFixed(1)},${(S * 0.49).toFixed(1)},d))*smoothstep(1.,1.8,y)*(1.-smoothstep(.5,.75,sl))*(1.-smoothstep(28.,40.,y));
        sc*=smoothstep(16.,30.,length(w-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)})))*(1.-uSnow*.35);
        float ca=cos(aO.z),sa=sin(aO.z);vec3 q=position*vec3(1.25,1.,1.25)*sc;q.xz=mat2(ca,-sa,sa,ca)*q.xz;
        float g=vn(w*.07-uTime*vec2(.55,.3))*2.-.6;
        q.xz+=vec2(.8,.45)*position.y*position.y*sc*(g+.22*sin(uTime*5.+aO.z*3.))*(.25+uWind);
        vT=position.y;vR=vec2(aO.w,vn(w*.05));
        vec3 transformed=vec3(w.x+q.x,y+q.y-.03,w.y+q.z);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;varying vec2 vR;uniform vec3 uGrassA,uGrassB;uniform float uSnow;')
        .replace('#include <color_fragment>', `
        vec3 c=mix(uGrassA*.55,mix(uGrassB,uGrassA*1.25,vR.y)*1.2,vT);
        if(vR.x>.965&&vT>.72)c=mix(vec3(.85,.72,.3),vec3(.6,.35,.7),step(.982,vR.x));
        diffuseColor.rgb=mix(c,vec3(.85,.89,.94),uSnow*smoothstep(.35,1.,vT)*.75);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
    return mesh;
  }
}
