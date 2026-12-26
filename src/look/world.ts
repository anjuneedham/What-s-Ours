import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fbm, rng, smooth } from '../core/math';
import { U } from '../world/season';
import { ground, riverZ } from '../world/terrain';
import cliffUrl from './data/cliff.glb?url';
import peaksUrl from './data/peaks.bin?url';
import { larches } from './larch';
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
  const cg = (await new GLTFLoader().loadAsync(cliffUrl)).scene; let cliff!: Mesh; cg.traverse((o) => { if ((o as Mesh).isMesh) cliff = o as Mesh; }); const g = cliff.geometry; { const u = g.attributes.uv as BufferAttribute, q = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) q.set([u.getX(i), 1 - u.getY(i)], i * 2); g.setAttribute('uv1', new BufferAttribute(q, 2)); g.deleteAttribute('uv'); }
  const wall = new Mesh(g, rock(M, 'cliff')); wall.castShadow = wall.receiveShadow = true; wall.position.y = 10; G.add(wall);
  { const b = new Uint16Array(await (await fetch(peaksUrl)).arrayBuffer()), nx = 220, nz = 72, xs = span(-900, 1000, 1900 / (nx - 1)), zs = span(0, 1, 1 / (nz - 1)); const pk = new Mesh(sheet(xs.slice(0, nx), zs.map((v) => -330 - v * 700).reverse(), (x, z) => { const i = Math.round((x + 900) / 1900 * (nx - 1)), j = Math.round((-330 - z) / 700 * (nz - 1)); return b[j * nx + i] / 50 - 15; }), rock(M, 'peak')); G.add(pk); }
  // Scree: broken blocks, biggest where they roll furthest.
  const r = rng(12), sm = rock(M, 'stone'), scree: InstancedMesh[] = []; for (let k = 0; k < 3; k++) {
    const s = stone(r, k), n = [620, 380, 46][k], im = new InstancedMesh(s, sm, n), m = new Matrix4(), q = new Quaternion(), e = new Vector3(), v = new Vector3(); for (let i = 0; i < n; i++) { const x = at.x - 95 + r() * 150, u = r() ** 0.6, z = FOOT - 6 + u * (k === 2 ? 17 : 14) + 3 * fbm(x * 0.05, 7), sc = [0.22, 0.5, 1.0][k] * (0.5 + r() * r() * 1.7); q.setFromAxisAngle(e.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6); m.compose(v.set(x, land(x, z) + sc * 0.12, z), q, e.set(sc * (0.8 + r() * 0.6), sc * (0.75 + r() * 0.5), sc * (0.8 + r() * 0.5))); im.setMatrixAt(i, m); } im.castShadow = im.receiveShadow = true; G.add(im); scree.push(im);
  }
  const tr = await larches(([[-7.6, -8.4, 0.92, 1], [6.4, -12.6, 0.8, 4], [-15.5, -13, 1.05, 2.4], [-24, -10, 0.85, 5.2], [-31, -15, 1.12, 0.4], [-38, -11, 0.95, 3.3], [-46, -14, 1.08, 1.9], [-52, -8, 0.8, 4.6], [24, -8, 1, 2.2]] as const).map(([x, z, s, a]) => [at.x + x, land(at.x + x, at.z + z), at.z + z, s, a])); G.add(tr);
  const gr = grass(at), full = gr.map((g) => g.count); G.add(...gr); void riverZ;
  return { group: G, quality: (k: number) => { gr.forEach((g, i) => { g.count = Math.round(full[i] * [0.35, 0.65, 1][k]); }); scree.forEach((s, i) => { s.castShadow = i > 0 && (k > 0 || i > 1); }); scree[0].count = [200, 400, 620][k]; } };
}
/** A block split off a cliff: flat faces and worn edges. */
function stone(r: () => number, k: number) {
  const N = [5, 7, 10][k], v: number[] = [], idx: number[] = [], pl = Array.from({ length: 17 }, () => { const a = r() * 6.283, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.66 + r() * 0.3]; });
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N * 2; i++) { const a = (i % (N * 2)) / (N * 2) * 6.283, t = (j / N) * Math.PI, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; let R = 1.25; for (const p of pl) { const c = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (c > 0.05) R = Math.min(R, p[3] / c); } R *= 1 + 0.05 * fbm(d[0] * 3 + k, d[1] * 3 + d[2] * 2); v.push(d[0] * R, d[1] * R, d[2] * R); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N * 2; i++) { const a = j * (N * 2 + 1) + i, b = a + N * 2 + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Dry autumn grass: tufts of bent blades, dark at the root, light through the tips. */
function grass(at: { x: number; z: number }) {
  const r = rng(77), out: Mesh[] = [], S = [[5000, 15, 0.42, 12], [5600, 46, 0.5, 7]] as const;
  for (const [n, R, tall, blades] of S) {
    const p: number[] = [], u: number[] = [], nn: number[] = [], idx: number[] = []; for (let b = 0; b < blades; b++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.2, x = Math.cos(a) * d, z = Math.sin(a) * d, f = r() * 6.283, l = (0.45 + r() * 0.75) * tall, w = (blades < 10 ? 0.012 : 0.0068) * (0.8 + r() * 0.5), lean = 0.2 + r() * r() * 1.1, o = p.length / 3, dx = Math.cos(f), dz = Math.sin(f), sh = r(); const SG = blades < 10 ? 1 : 2; for (let k = 0; k <= SG; k++) { const t = k / SG, y = l * t * (1 - lean * 0.25 * t * t), q = l * lean * t * t, ww = w * (1 - t * t * 0.96); for (const s of [-1, 1]) { p.push(x + dx * q - dz * ww * s, y, z + dz * q + dx * ww * s); u.push(t, sh); nn.push(dx * 0.25 - dz * s * 0.5, 0.85, dz * 0.25 + dx * s * 0.5); } if (k) idx.push(o + k * 2 - 2, o + k * 2 - 1, o + k * 2, o + k * 2 - 1, o + k * 2 + 1, o + k * 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3)); g.setAttribute('aU', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(idx);
    const list: Matrix4[] = [], tint: number[] = [], q = new Quaternion(), Y = new Vector3(0, 1, 0); for (let i = 0; i < n * 3 && list.length < n; i++) { const a = r() * 6.283, d = (blades < 10 ? 0.36 + 0.64 * Math.sqrt(r()) : Math.sqrt(r())) * R, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d; if (z < FOOT + 5) continue; const h = 0.5 + 0.5 * fbm(x * 0.11 + 40, z * 0.11); if (r() > smooth(0.22, 0.6, h)) continue; const s = (0.45 + r() * 0.6) * (0.35 + h * 1.15); list.push(new Matrix4().compose(new Vector3(x, land(x, z) - 0.02, z), q.setFromAxisAngle(Y, r() * 6.283).clone(), new Vector3(s, s * (0.8 + r() * 0.5), s))); tint.push(r(), h); }
    g.setAttribute('aT', new InstancedBufferAttribute(new Float32Array(tint), 2)); const m = new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide }); m.customProgramCacheKey = () => 'look-grass';
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU,aT;varying vec3 vG;uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=vec3(aU.x,aU.y,aT.x);vec3 wo=instanceMatrix[3].xyz;float g=sin(uTime*1.3+wo.x*.35+wo.z*.22)*.5+sin(uTime*3.1+wo.x*1.7)*.2;transformed.xz+=vec2(.8,.35)*(g+.45)*aU.x*aU.x*.09;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'vec3 dry=mix(vec3(.40,.25,.075),vec3(.62,.46,.19),vG.y);vec3 grn=vec3(.19,.21,.05);diffuseColor.rgb=mix(dry,grn,smoothstep(.55,1.,vG.z)*.8*(1.-vG.x*.5))*mix(.38,1.12,vG.x);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', `float bk=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*bk*.28*vG.x;\n#include <opaque_fragment>`); };
    const im = new InstancedMesh(g, m, list.length); list.forEach((q2, i) => im.setMatrixAt(i, q2)); im.receiveShadow = true; im.frustumCulled = false; out.push(im);
  }
  return out;
}
