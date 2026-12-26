import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU } from '../core/math';
import { GLSL_NOISE, U } from '../world/season';

/** x, y, z, half-width, half-height (defaults to half-width). */
export type Ring = [number, number, number, number, number?];
export type Paint = string | ((x: number, y: number, z: number) => Color);

/** Skin a run of elliptical rings into one smooth closed body. */
export function loft(rings: Ring[], seg = 10, ref: 'x' | 'z' = 'x') {
  const n = rings.length, pos: number[] = [], idx: number[] = [];
  const R = ref === 'x' ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  const C = rings.map((r) => new Vector3(r[0], r[1], r[2]));
  const t = new Vector3(), a = new Vector3(), b = new Vector3();
  for (let i = 0; i < n; i++) {
    t.subVectors(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
    b.crossVectors(t, R).normalize(); a.crossVectors(b, t);
    const rx = rings[i][3], ry = rings[i][4] ?? rx;
    for (let s = 0; s < seg; s++) {
      const p = (s / seg) * TAU, c = Math.cos(p) * rx, d = Math.sin(p) * ry;
      pos.push(C[i].x + a.x * c + b.x * d, C[i].y + a.y * c + b.y * d, C[i].z + a.z * c + b.z * d);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) {
    const q = (s + 1) % seg, A = i * seg + s, B = i * seg + q, D = A + seg, E = B + seg;
    idx.push(A, B, D, B, E, D);
  }
  const c0 = pos.length / 3; pos.push(...C[0].toArray(), ...C[n - 1].toArray());
  for (let s = 0; s < seg; s++) { const q = (s + 1) % seg; idx.push(c0, q, s, c0 + 1, (n - 1) * seg + s, (n - 1) * seg + q); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 10) => {
  const g = new SphereGeometry(1, seg, Math.max(5, seg - 3)); g.deleteAttribute('uv');
  return g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion(), new Vector3(rx, ry, rz)));
};
/** A tapering lock of hair, horn or claw. */
export const spike = (from: [number, number, number], to: [number, number, number], r: number, bend = 0, seg = 5) => {
  const m: Ring = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + bend, (from[2] + to[2]) / 2, r * 0.8];
  const flat = Math.abs(to[0] - from[0]) > 0.8 * Math.hypot(to[1] - from[1], to[2] - from[2]);
  return loft([[...from, r], m, [...to, r * 0.08]], seg, flat ? 'z' : 'x');
};

const cache = new Map<string, MeshStandardMaterial>();
/** Hide, hair and skin: vertex colour broken up with object-space streaks. `fur` sets streak strength. */
export function skin(fur = 0.35, rough = 0.95) {
  const key = fur + ':' + rough, hit = cache.get(key); if (hit) return hit;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: rough });
  m.customProgramCacheKey = () => 'skin' + key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSnow: U.uSnow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float st=vn(vec2(vO.x*34.+vO.z*30.,vO.y*7.))*.6+vn(vec2(vO.z*62.-vO.x*55.,vO.y*13.))*.4;
      diffuseColor.rgb*=1.+(st-.5)*${(fur * 1.7).toFixed(2)};`)
      .replace('#include <opaque_fragment>', `
      float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
      outgoingLight+=diffuseColor.rgb*rim*${(0.35 + fur * 0.5).toFixed(2)};
      #include <opaque_fragment>`);
  };
  cache.set(key, m); return m;
}

export class Mold {
  private parts: BufferGeometry[] = [];
  add(g: BufferGeometry, paint: Paint, at?: [number, number, number], rot?: [number, number, number]) {
    if (at || rot) g.applyMatrix4(new Matrix4().compose(new Vector3(...(at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(rot ?? [0, 0, 0]))), new Vector3(1, 1, 1)));
    g.deleteAttribute('uv');
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    const k = typeof paint === 'string' ? new Color(paint) : null;
    for (let i = 0; i < p.count; i++) { const q = k ?? (paint as (x: number, y: number, z: number) => Color)(p.getX(i), p.getY(i), p.getZ(i)); c.set([q.r, q.g, q.b], i * 3); }
    g.setAttribute('color', new BufferAttribute(c, 3)); this.parts.push(g); return this;
  }
  build(fur = 0.35, rough = 0.95) {
    const m = new Mesh(mergeGeometries(this.parts), skin(fur, rough)); m.castShadow = m.receiveShadow = true; return m;
  }
}
const ca = new Map<string, Color>();
const col = (s: string) => { if (!ca.has(s)) ca.set(s, new Color(s)); return ca.get(s)!; };
export const mix = (a: string, b: string, t: number) => new Color().copy(col(a)).lerp(col(b), t < 0 ? 0 : t > 1 ? 1 : t);
