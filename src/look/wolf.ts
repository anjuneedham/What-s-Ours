import { BufferGeometry, DataTexture, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RGBAFormat, RepeatWrapping, SphereGeometry, Texture, Vector2, Vector3, BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, smooth } from '../core/math';
import { Mold, ball, loft, mix, spike } from '../actors/mold';
import { U } from '../world/season';
import { Rig, geometry, open, shells } from './rig';
import { tex } from './shade';
import url from './data/wolf.bin?url';

/** Little hairs seen end on: r how far each reaches, g its own shade, b locks. */
let hair: DataTexture | null = null;
export function hairs() {
  if (hair) return hair; const S = 256, H = new Float32Array(S * S), T = new Float32Array(S * S), d = new Uint8Array(S * S * 4), r = rng(9); for (let k = 0; k < 7600; k++) { const x = r() * S, y = r() * S, h = 0.42 + 0.58 * r(), w = 1.15 + r() * 0.85, t = r(); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = Math.hypot(i + Math.floor(x) - x + 0.5, j + Math.floor(y) - y + 0.5) / w; if (q >= 1) continue; const a = ((Math.floor(y) + j) & 255) * S + ((Math.floor(x) + i) & 255), v = h * (1 - q * q * 0.8); if (v > H[a]) { H[a] = v; T[a] = t; } } }
  for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0, f = Math.PI / 128; d.set([H[i] * 255, T[i] * 255, 127 + 42 * Math.sin(x * f * 5 + 2 * Math.sin(y * f * 3)) + 42 * Math.sin(y * f * 6 + 2 * Math.cos(x * f * 4)) + 42 * Math.sin((x + y) * f * 9), 255], i * 4); }
  hair = new DataTexture(d, S, S, RGBAFormat); hair.wrapS = hair.wrapT = RepeatWrapping; hair.magFilter = LinearFilter; hair.minFilter = LinearMipmapLinearFilter; hair.generateMipmaps = true; hair.anisotropy = 8; hair.needsUpdate = true; return hair;
}
/** Fur over a baked skin: colour from the skin's own picture, combed the way it was sculpted. */
export function pelt(map: Texture | null, n: number, dens = 4.6, tint = '1.') {
  const m = new MeshStandardMaterial({ map, roughness: 0.86, vertexColors: false }); m.customProgramCacheKey = () => `pelt${n}${dens}${tint}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tH: { value: hairs() }, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL;attribute vec3 aD;varying float vH,vL;varying vec3 vO,vA;uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat h=(float(gl_InstanceID)+1.)/${n}.;float L=aL*.12;vH=h;vL=L;vO=position;vA=normal;
      vec3 sw=vec3(sin(uTime*2.1+position.z*7.),0.,cos(uTime*1.7+position.y*6.))*.06;transformed+=L*(normal*h*(.72-.3*h)+(aD*.95+sw)*h*h*.8);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH,vL;varying vec3 vO,vA;uniform sampler2D tH;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 an=abs(normalize(vA));vec2 vT=an.x>.62?vec2(vO.z*.5,vO.y):an.y>.62?vec2(vO.z*.5,vO.x):vO.xy;vec3 fo=fwidth(vO);
      vec4 k=mix(texture2D(tH,vT*${(dens * 2.7).toFixed(2)}),texture2D(tH,vT*${dens.toFixed(2)}),smoothstep(.012,.03,vL));float lk=texture2D(tH,vT*1.1).b*.6+texture2D(tH,vT*2.7+.3).b*.4,fr=clamp(length(fo)*${(dens * 60).toFixed(1)}-.25,0.,1.);
      if(vL<.0015||mix(k.r,.62,fr*.6)*(.42+1.0*lk)<vH*1.0)discard;
      diffuseColor.rgb*=${tint}*mix(.34+1.05*vH,1.02,fr*.3)*(.7+.6*k.g)*(.55+.9*lk);`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);outgoingLight+=diffuseColor.rgb*vH*(rm*.9*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03))+pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),4.)*directionalLights[0].color*.08);\n#include <opaque_fragment>`);
  };
  return m;
}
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
