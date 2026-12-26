import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { fbm, rng, smooth } from '../core/math';
import { U } from '../world/season';
import { ground, riverZ } from '../world/terrain';
import cliffUrl from './data/cliff.bin?url';
import peaksUrl from './data/peaks.bin?url';
import { birches, larches, shrubs, type Spot } from './plants';
import { open, read } from './rig';
import { rock, type Maps } from './shade';

export const FOOT = -238;
/** What is drawn. The same as what is walked on, except behind the foot of the wall, where the old slope is hidden and scree piles up. */
export function land(x: number, z: number) {
  const h = ground(x, z), in_ = smooth(-215, -190, x) * smooth(275, 250, x); if (z > FOOT + 9) return h;
  const foot = ground(x, FOOT + 9), d = FOOT + 9 - z, fan = (0.42 + 0.5 * smooth(-0.15, 0.4, fbm(x * 0.03 + 5, 2))) * d + 0.5 * fbm(x * 0.4, z * 0.4) * Math.min(1, d / 4); return h + (Math.min(h + 1.2, foot + Math.min(fan, 9.5)) - h) * in_;
}
function sheet(xs: number[], zs: number[], y: (x: number, z: number) => number, skip?: (x: number, z: number) => boolean) {
  const nx = xs.length, nz = zs.length, p = new Float32Array(nx * nz * 3), idx: number[] = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) p.set([xs[i], y(xs[i], zs[j]), zs[j]], (j * nx + i) * 3);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (skip?.((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) continue; const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const span = (a: number, b: number, s: number) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + (b - a) * (i / Math.round((b - a) / s)));

export async function world(M: Maps, at: { x: number; z: number }) {
  const G = new Group(), gm = rock(M, 'ground'), N = 34, x0 = at.x - 78, x1 = at.x + 42, z0 = FOOT - 14, z1 = at.z + N;
  const near = new Mesh(sheet(span(x0, x1, 0.75), span(z0, z1, 0.75), land), gm), far = new Mesh(sheet([...span(-336, x0, 6), ...span(x0 + 6, x1, 6), ...span(x1 + 6, 336, 6)], [...span(-336, z0, 6), ...span(z0 + 6, z1, 6), ...span(z1 + 6, 336, 6)], (x, z) => land(x, z) - (x > x0 && x < x1 && z > z0 && z < z1 ? 1.5 : 0), (x, z) => x > x0 && x < x1 && z > z0 && z < z1), gm); near.receiveShadow = far.receiveShadow = true; G.add(far, near);
  const cp = await open(cliffUrl), g = new BufferGeometry(); { const q = read(cp, 'p'), f = new Float32Array(q.length); for (let i = 0; i < f.length; i++) f[i] = q[i] / cp.s; g.setAttribute('position', new BufferAttribute(f, 3)); g.setAttribute('uv1', new BufferAttribute(read(cp, 'uv'), 2, true)); g.setIndex(new BufferAttribute(read(cp, 'i'), 1)); g.computeVertexNormals(); }
  const wall = new Mesh(g, rock(M, 'cliff')); wall.castShadow = wall.receiveShadow = true; wall.position.y = 10; G.add(wall);
  { const b = new Uint16Array(await (await fetch(peaksUrl)).arrayBuffer()), nx = 220, nz = 72, xs = span(-900, 1000, 1900 / (nx - 1)), zs = span(0, 1, 1 / (nz - 1)); const pk = new Mesh(sheet(xs.slice(0, nx), zs.map((v) => -330 - v * 700).reverse(), (x, z) => { const i = Math.round((x + 900) / 1900 * (nx - 1)), j = Math.round((-330 - z) / 700 * (nz - 1)); return b[j * nx + i] / 50 - 15; }), rock(M, 'peak')); G.add(pk); }
  // Scree: broken blocks, biggest where they roll furthest.
  const r = rng(12), sm = rock(M, 'stone'), scree: InstancedMesh[] = []; for (let k = 0; k < 3; k++) {
    const s = stone(r, k), n = [620, 380, 46][k], im = new InstancedMesh(s, sm, n), m = new Matrix4(), q = new Quaternion(), e = new Vector3(), v = new Vector3(); for (let i = 0; i < n; i++) { const x = at.x - 95 + r() * 150, u = r() ** 0.6, z = FOOT - 6 + u * (k === 2 ? 17 : 14) + 3 * fbm(x * 0.05, 7), sc = [0.22, 0.5, 1.0][k] * (0.5 + r() * r() * 1.7); q.setFromAxisAngle(e.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6); m.compose(v.set(x, land(x, z) + sc * 0.12, z), q, e.set(sc * (0.8 + r() * 0.6), sc * (0.75 + r() * 0.5), sc * (0.8 + r() * 0.5))); im.setMatrixAt(i, m); } im.castShadow = im.receiveShadow = true; G.add(im); scree.push(im);
  }
  const put = (l: readonly (readonly [number, number, number, number, string])[]): Spot[] => l.map(([x, z, k, a, c]) => [at.x + x, land(at.x + x, at.z + z) - 0.05, at.z + z, k, a, c]), GOLD = '#f2a516', ORANGE = '#e27a0c', GREEN = '#3f5a33', RED = '#a43602', RUST = '#bd5a06', AMBER = '#dd8a1c';
  G.add(await larches(put([[-7.6, -8.4, 0.92, 1, GOLD], [6.4, -12.6, 0.8, 4, ORANGE], [-15.5, -13, 1.05, 2.4, ORANGE], [-24, -10, 0.85, 5.2, GOLD], [-31, -15, 1.12, 0.4, GREEN], [-38, -11, 0.95, 3.3, ORANGE], [-46, -14, 1.08, 1.9, GREEN], [-52, -8, 0.8, 4.6, GOLD], [24, -8, 1, 2.2, AMBER], [-19, -16, 1.2, 0.9, GREEN]])), birches(put([[-12.4, -6.2, 0.9, 0.6, '#f5b51c'], [-28, -7.5, 1, 2.9, '#f0a016'], [13.5, -9.5, 0.95, 4.4, '#f5b51c']])));
  { const q = rng(63), l: [number, number, number, number, string][] = [[-3.4, -4.6, 1.05, 1, RED], [-4.6, -5.3, 0.8, 3, RUST], [2.9, -5.6, 1.1, 2, RED], [-9.5, -3.2, 0.9, 5, RED], [4.3, -6.3, 0.75, 4, AMBER]]; for (let i = 0; i < 400 && l.length < 80; i++) { const x = -60 + q() * 95, z = -19 + q() * 34; if (fbm(x * 0.09 + 11, z * 0.09) < 0.12 || Math.hypot(x, z) < 4.5 || (x > -1 && x < 9 && z > -3)) continue; l.push([x, z, 0.55 + q() * 0.75, q() * 6.28, q() < 0.55 ? RED : q() < 0.6 ? RUST : AMBER]); } const sh = shrubs(put(l)); sh.castShadow = false; G.add(sh); }
  const gr = grass(at), full = gr.map((g) => g.count); G.add(...gr); void riverZ;
  return { group: G, quality: (k: number) => { gr.forEach((g, i) => { g.count = Math.round(full[i] * [0.35, 0.65, 1][k]); }); scree.forEach((s, i) => { s.castShadow = i > 0 && (k > 0 || i > 1); }); scree[0].count = [200, 400, 560][k]; } };
}
/** A block split off a cliff: flat faces and worn edges. */
function stone(r: () => number, k: number) {
  const N = [5, 7, 10][k], v: number[] = [], idx: number[] = [], pl = Array.from({ length: 17 }, () => { const a = r() * 6.283, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.66 + r() * 0.3]; });
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N * 2; i++) { const a = (i % (N * 2)) / (N * 2) * 6.283, t = (j / N) * Math.PI, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; let R = 1.25; for (const p of pl) { const c = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (c > 0.05) R = Math.min(R, p[3] / c); } R *= 1 + 0.05 * fbm(d[0] * 3 + k, d[1] * 3 + d[2] * 2); v.push(d[0] * R, d[1] * R, d[2] * R); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N * 2; i++) { const a = j * (N * 2 + 1) + i, b = a + N * 2 + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Dry autumn grass: tufts of bent blades, dark at the root, light through the tips. */
function grass(at: { x: number; z: number }) {
  const r = rng(77), out: Mesh[] = [], S = [[3600, 15, 0.52, 9], [4800, 46, 0.5, 6]] as const;
  for (const [n, R, tall, blades] of S) {
    const p: number[] = [], u: number[] = [], nn: number[] = [], idx: number[] = []; for (let b = 0; b < blades; b++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.2, x = Math.cos(a) * d, z = Math.sin(a) * d, f = r() * 6.283, l = (0.45 + r() * 0.75) * tall, w = (blades < 8 ? 0.012 : 0.0052) * (0.8 + r() * 0.5), lean = 0.2 + r() * r() * 0.85, o = p.length / 3, dx = Math.cos(f), dz = Math.sin(f), sh = r(); const SG = blades < 8 ? 1 : 3; for (let k = 0; k <= SG; k++) { const t = k / SG, y = l * t * (1 - lean * 0.25 * t * t), q = l * lean * t * t, ww = w * (1 - t * t * 0.96); for (const s of k === SG ? [0] : [-1, 1]) { p.push(x + dx * q - dz * ww * s, y, z + dz * q + dx * ww * s); u.push(t, sh); nn.push(dx * 0.25 - dz * s * 0.5, 0.85, dz * 0.25 + dx * s * 0.5); } if (k) idx.push(o + k * 2 - 2, o + k * 2 - 1, o + k * 2); if (k && k < SG) idx.push(o + k * 2 - 1, o + k * 2 + 1, o + k * 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3)); g.setAttribute('aU', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(idx);
    const list: Matrix4[] = [], tint: number[] = [], q = new Quaternion(), Y = new Vector3(0, 1, 0); for (let i = 0; i < n * 3 && list.length < n; i++) { const a = r() * 6.283, d = (blades < 8 ? 0.36 + 0.64 * Math.sqrt(r()) : Math.sqrt(r())) * R, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d; if (z < FOOT + 5) continue; const h = 0.5 + 0.5 * fbm(x * 0.11 + 40, z * 0.11); if (r() > smooth(0.22, 0.6, h)) continue; const s = (0.45 + r() * 0.6) * (0.35 + h * 1.15); list.push(new Matrix4().compose(new Vector3(x, land(x, z) - 0.02, z), q.setFromAxisAngle(Y, r() * 6.283).clone(), new Vector3(s, s * (0.8 + r() * 0.5), s))); tint.push(r(), h); }
    g.setAttribute('aT', new InstancedBufferAttribute(new Float32Array(tint), 2)); const m = new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide }); m.customProgramCacheKey = () => 'look-grass';
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU,aT;varying vec3 vG;uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=vec3(aU.x,aU.y,aT.x);vec3 wo=instanceMatrix[3].xyz;float g=sin(uTime*1.3+wo.x*.35+wo.z*.22)*.5+sin(uTime*3.1+wo.x*1.7)*.2;transformed.xz+=vec2(.8,.35)*(g+.45)*aU.x*aU.x*.09;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'vec3 dry=mix(vec3(.50,.25,.03),vec3(.78,.50,.11),vG.y);vec3 grn=vec3(.27,.24,.035);diffuseColor.rgb=mix(dry,grn,smoothstep(.55,1.,vG.z)*.8*(1.-vG.x*.5))*mix(.38,1.12,vG.x);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', `float bk=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*bk*.5*vG.x;\n#include <opaque_fragment>`); };
    const im = new InstancedMesh(g, m, list.length); list.forEach((q2, i) => im.setMatrixAt(i, q2)); im.receiveShadow = true; im.frustumCulled = false; out.push(im);
  }
  return out;
}
