import { Group, Mesh, Vector3 } from 'three';
import { furred, coat, thin } from '../actors/fur';
import { Mold, ball, loft, mix, spike, type Ring } from '../actors/mold';
import { TAU, clamp, noise, rng, smooth } from '../core/math';

/** A tent of poles and stitched hides: sagging between the poles, smoke-black at the top, stones along the hem, a pelt over the door. */
export function tent(hide: string, s: number, seed: number) {
  const m = new Mold(), r = rng(seed), N = 9, rad = (y: number) => 1.75 * s * (1 - y / (2.62 * s)) ** 0.86 + 0.1 * s, rings: Ring[] = []; for (let i = 0; i <= 12; i++) { const y = (i / 12) * 2.4 * s; rings.push([0, y, 0, rad(y)]); }
  const g = loft(rings, 45), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.x, v.z), k = Math.abs(Math.cos((a * N) / 2)), y = v.y / (2.4 * s), sag = (1 - k ** 0.7) * 0.17 * s * Math.sin(Math.min(1, y * 1.25) * Math.PI) + 0.03 * noise(a * 5, y * 6 + seed), l = Math.hypot(v.x, v.z) || 1, d = 1 - sag / l * 1.2; p.setXYZ(i, v.x * d, v.y + (y < 0.02 ? 0.05 * noise(a * 7, seed) : 0), v.z * d); } g.computeVertexNormals();
  // Every hide is a different animal; dark thread where they meet.
  m.add(g, (x, y, z) => { const a = Math.atan2(x, z), u = (a / TAU) * N + 0.5 + noise(y * 1.7, a) * 0.2, q = y / (0.62 * s) + 0.4 * noise(Math.floor(u) * 3.1, seed), id = Math.floor(u) * 7 + Math.floor(q) * 13, f = Math.min(Math.abs(u - Math.round(u)), Math.abs(q - Math.round(q)) * 0.6); return mix(hide, id % 3 === 0 ? '#4a3524' : id % 3 === 1 ? '#c2a67c' : '#8a6a48', 0.18 + 0.32 * ((id * 0.37) % 1) + noise(x * 5, y * 5 + z * 4) * 0.12).multiplyScalar((0.6 + 0.4 * smooth(0.0, 0.05, f)) * (1 - 0.72 * smooth(1.6 * s, 2.4 * s, y)) * (0.72 + 0.28 * smooth(0, 0.3 * s, y))); });
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = rad(0) + 0.03, lean = 0.2 + r() * 0.12; m.add(loft([[Math.sin(a) * b, 0, Math.cos(a) * b, 0.045], [Math.sin(a) * b * 0.45, 1.55 * s, Math.cos(a) * b * 0.45, 0.04], [Math.sin(a) * -lean, (2.85 + r() * 0.3) * s, Math.cos(a) * -lean, 0.022]], 6), mix('#5a4230', '#8a7050', r()).getStyle()); }
  m.add(loft([[0, 2.32 * s, 0, 0.17 * s], [0, 2.38 * s, 0, 0.19 * s], [0, 2.44 * s, 0, 0.16 * s]], 12), '#3a2a1c');
  for (let i = 0; i < 17; i++) { const a = 0.34 + (i / 16) * (TAU - 0.68), d = rad(0) + 0.1, q = 0.12 + r() * 0.09; m.add(ball(Math.sin(a) * d, 0.05, Math.cos(a) * d, q, q * 0.7, q * 0.9, 8), mix('#5d574e', '#a39a8a', r()).getStyle()); }
  // The way in, and the pelt drawn half across it.
  const D = (y: number) => rad(y) * 0.985; m.add(loft([[0, 0, D(0) - 0.05, 0.4 * s, 0.13], [0, 0.55 * s, D(0.55 * s) - 0.05, 0.34 * s, 0.12], [0, 1.0 * s, D(1.0 * s) - 0.04, 0.2 * s, 0.1], [0, 1.22 * s, D(1.22 * s) - 0.04, 0.04, 0.05]], 12), '#0d0906');
  const o = new Group(); o.add(m.build(0.4)); const f = new Mold(); f.add(loft([[0.27 * s, 0.05, D(0) + 0.06, 0.2 * s, 0.035], [0.21 * s, 0.6 * s, D(0.6 * s) + 0.06, 0.18 * s, 0.035], [0.08 * s, 1.2 * s, D(1.2 * s) + 0.06, 0.14 * s, 0.03]], 12), mix('#5a4028', '#a89070', r()).getStyle()); f.add(ball(0, 0.02, D(0) + 0.62, 0.46 * s, 0.03, 0.34 * s, 14), mix('#4a3626', '#b7a488', r()).getStyle()); const fm = f.build(0.3); o.add(fm);
  const c = new Mesh(furred(fm.geometry, (q, n) => [0.05 * clamp(n.z + n.y + 0.4, 0, 1) + (q.y < 0.1 ? 0.01 : 0), 1, 0.5], 0.8), coat()); thin(c); o.add(c);
  // Living goes on outside too: firewood, a bone rack, a hide stretched to dry.
  const k = new Mold(); for (let i = 0; i < 9; i++) k.add(loft([[-0.42, 0, 0, 0.045], [0.42, 0.01, 0.02, 0.04]], 7, 'z'), mix('#4a3626', '#8a6a48', r()).getStyle(), [-(rad(0) + 0.5), 0.06 + Math.floor(i / 4) * 0.09 + (i % 2) * 0.01, 0.1 + ((i % 4) - 1.5) * 0.11 + Math.floor(i / 4) * 0.05], [0, r() * 0.12, 0]);
  if (seed % 2) { const X = rad(0) + 0.65; for (const z of [-0.55, 0.55]) k.add(spike([X, 0, z], [X - 0.12, 1.65, z * 1.04], 0.035), '#6a4f38'); k.add(loft([[X - 0.1, 1.5, -0.66, 0.026], [X - 0.1, 1.52, 0.66, 0.024]], 6), '#7a5e42'); k.add(loft([[X - 0.02, 0.32, 0, 0.018, 0.2], [X - 0.03, 0.55, 0, 0.02, 0.42], [X - 0.05, 0.95, 0, 0.02, 0.36], [X - 0.08, 1.3, 0, 0.018, 0.46], [X - 0.09, 1.44, 0, 0.015, 0.2]], 14), (_x, y, z) => mix('#b89a70', '#7a5634', 0.4 + noise(z * 6, y * 6) * 0.6)); }
  o.add(k.build(0.35)); o.traverse((q) => { if ((q as Mesh).isMesh && q !== c) q.castShadow = true; }); return o;
}
