import { BufferGeometry, InstancedBufferGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, Vector2, Vector3, BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../core/math';
import { Mold, ball, loft, mix, spike } from '../actors/mold';
import { Rig, geometry, open, shells } from './rig';
import { tex } from './shade';
import url from './data/wolf.bin?url';

import { pelt } from './pelt';
export const lod = (o: Mesh, n: number) => { const g = o.geometry as InstancedBufferGeometry; g.instanceCount = n; return o; };
export async function makeWolf() {
  const [p, c, nm] = await Promise.all([open(url), tex('wolf_c', true, false), tex('wolf_n', false, false)]), rig = new Rig(p); c.flipY = nm.flipY = true;
  const g = geometry(p); rig.skin(g, new MeshStandardMaterial({ map: c, normalMap: nm, normalScale: new Vector2(1.1, 1.1), roughness: 0.82 }));
  const N = 18, f = rig.skin(shells(g, N), pelt(c, N), false); f.receiveShadow = true;
  // Eyes: amber, wet, set under a dark lid.
  const E = p.joints[p.bones.indexOf('lidL')], H = p.joints[p.bones.indexOf('head')], s = 0.0118;
  for (const q of [1, -1]) {
    const e = new SphereGeometry(s, 24, 18), n = e.attributes.position.count, col = new Float32Array(n * 3), dir = new Vector3(q * 0.42, 0.02, 0.9).normalize(), v = new Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(e.attributes.position, i).normalize(); const a = Math.acos(Math.min(1, v.dot(dir))), k = a < 0.24 ? mix('#050403', '#050403', 0) : a < 0.72 ? mix('#e0a040', '#8a4a12', smooth(0.3, 0.7, a) + 0.18 * Math.sin(Math.atan2(v.y, v.x) * 23)) : mix('#1b120c', '#0d0806', smooth(0.72, 0.85, a)); col.set([k.r, k.g, k.b], i * 3); }
    e.setAttribute('color', new BufferAttribute(col, 3)); const m = new Mesh(e, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 })); m.position.set(q * E[0] - H[0], E[1] - H[1], E[2] - H[2]); rig.hang(m, 'head');
    const lid = new Mesh(new SphereGeometry(s * 1.12, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), new MeshStandardMaterial({ color: '#241b15', roughness: 0.9 })); lid.rotation.set(-0.2, 0, q * -0.34); rig.hang(lid, q > 0 ? 'lidL' : 'lidR');
    // Ear: a cupped leaf, thick at the root, thin at the rim.
    const h = 0.086, w = 0.034, le = loft([[0, -0.018, 0, w * 1.02, 0.024], [q * 0.003, h * 0.16, -0.001, w * 1.04, 0.019], [q * 0.006, h * 0.42, -0.005, w * 0.86, 0.013], [q * 0.011, h * 0.7, -0.009, w * 0.53, 0.0085], [q * 0.014, h * 0.9, -0.011, w * 0.23, 0.005], [q * 0.0155, h, -0.012, w * 0.05, 0.002]], 20), P = le.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), W = w * (1.05 - (y / h) * 0.9), k = Math.max(0, 1 - Math.abs(x - q * y * 0.13) / W); if (z > -0.0035 - y * 0.045) P.setZ(i, z - 0.024 * Math.sqrt(k) * smooth(-0.012, 0.018, y) * (1 - (y / h) * 0.55)); else P.setZ(i, z - 0.006 * k); } le.computeVertexNormals();
    const nn = le.attributes.normal; let i = 0; const mo = new Mold().add(le, (x, y) => { const front = nn.getZ(i++) > 0.12, W = w * (1.05 - (y / h) * 0.9), k = Math.abs(x - q * y * 0.13) / W; return front ? mix('#c9b79a', '#4a3d31', smooth(0.5, 0.95, k) * 0.9) : mix('#7d6a54', '#2b2520', smooth(0.35, 1, y / h) * 0.8 + 0.3 * smooth(0.6, 1, k)); }), eg = mergeGeometries(mo.parts) as BufferGeometry, fl = new Float32Array(eg.attributes.position.count), fd = new Float32Array(fl.length * 3); for (let j = 0; j < fl.length; j++) { const y = eg.attributes.position.getY(j), front = eg.attributes.normal.getZ(j) > 0.12; fl[j] = (front ? 0.022 * smooth(0.07, 0.0, y) + 0.004 : 0.01 + 0.012 * smooth(0.03, 0, y)) / 0.12; fd.set(front ? [-q * 0.2, 0.9, 0.3] : [0, 0.95, -0.2], j * 3); } eg.setAttribute('aL', new BufferAttribute(fl, 1)); eg.setAttribute('aD', new BufferAttribute(fd, 3));
    const em = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), ear = new Mesh(eg, em); ear.castShadow = true; rig.hang(ear, q > 0 ? 'earL' : 'earR'); const ep = pelt(null, 8, 9); ep.vertexColors = true; const es = new Mesh(shells(eg, 8, 0.01), ep); es.frustumCulled = false; rig.hang(es, q > 0 ? 'earL' : 'earR');
  }
  const J = p.joints[p.bones.indexOf('jaw')], mouth = new Mold().add(loft([[0, -0.004, 0.03, 0.013, 0.004], [0, 0.001, 0.1, 0.0125, 0.0045], [0, 0.002, 0.15, 0.0105, 0.004], [0, -0.001, 0.158, 0.004, 0.002]], 10), '#a8524e'); for (const q of [-1, 1]) mouth.add(spike([q * 0.0088, -0.004, 0.152], [q * 0.0096, 0.012, 0.155], 0.003), '#e9dfca'); void J; void ball; const mm = new Mesh(mergeGeometries(mouth.parts), new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35 })); rig.hang(mm, 'jaw'); return rig;
}
