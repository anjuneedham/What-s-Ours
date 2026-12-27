import { BufferAttribute, CanvasTexture, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, SkinnedMesh, SRGBColorSpace, Texture, Vector2, Vector3, type BufferGeometry, type Object3D } from 'three';
import { rng, smooth } from '../core/math';
import { mix } from '../actors/mold';
import { Rig, geometry, open, read, shells, type Pack } from './rig';
import { tex } from './shade';
import { pelt } from './wolf';
import hers from './data/denny.bin?url';
import his from './data/neander.bin?url';
import lashUrl from '../actors/data/lash.webp?url';

export type Mood = Partial<Record<'smile' | 'raise' | 'worry' | 'open' | 'round', number>>;
/** A little light goes through skin and comes out red: edges glow, and the line between lit and unlit is soft. */
function flesh(m: MeshStandardMaterial) {
  m.customProgramCacheKey = () => 'look-flesh'; m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `vec3 V=normalize(vViewPosition);float nl=dot(normalize(vNormal),directionalLights[0].direction),rm=pow(1.-abs(dot(normal,V)),3.);
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.018,.007,.004)*smoothstep(-.4,.05,nl)*smoothstep(.45,.05,nl)+diffuseColor.rgb*vec3(1.1,.62,.45)*rm*.35*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03));\n#include <opaque_fragment>`); }; return m;
}
function morphs(g: BufferGeometry, p: Pack, pre: string) { g.morphAttributes.position = (p.faces as string[]).map((k) => { const q = read(p, pre + k), f = new Float32Array(q.length); for (let i = 0; i < f.length; i++) f[i] = q[i] / 160000; return new BufferAttribute(f, 3); }); g.morphTargetsRelative = true; return g; }
/** Fine strands, eight to a sheet: five full ribbons, three sparse wisps. Painted here, so they cost no file. */
function strands() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(4); g.lineCap = 'round'; const w = S / 8; for (let k = 0; k < 8; k++) { const n = k < 5 ? 46 : 9; g.save(); g.beginPath(); g.rect(k * w + 1, 0, w - 2, S); g.clip(); for (let i = 0; i < n; i++) { const x = k * w + w * (0.5 + (r() - 0.5) * 0.86 * (0.6 + 0.4 * r())), a = r() < 0.5 ? 0 : r() * 0.12, b = 0.6 + r() * 0.4, d = (r() - 0.5) * w * 0.3, l = 120 + r() * 135; for (let q = 0; q < 14; q++) { const t0 = a + (b - a) * (q / 14), t1 = a + (b - a) * ((q + 1.15) / 14), f = Math.sin(Math.min(1, (q + 0.7) / 3) * 1.57) * Math.min(1, (14 - q) / 4), X = (t: number) => x + d * t * t + Math.sin(t * 7 + i) * 1.6; g.strokeStyle = `rgba(${l},${l},${l},${0.85 * f})`; g.lineWidth = (k < 5 ? 1.9 : 1.5) * (1 - t0 * 0.5); g.beginPath(); g.moveTo(X(t0), t0 * S); g.lineTo(X(t1), t1 * S); g.stroke(); } } g.restore(); }
  const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
function loose(rig: Rig, p: Pack) {
  const [R, G, B] = (p.hair as number[]) ?? [0.105, 0.05, 0.026], g = geometry(p, 'k_'), s = read(p, 'k_sh'), c = new Float32Array(s.length * 3); for (let i = 0; i < s.length; i++) { const k = s[i] / 127; c.set([R * k, G * k * k ** 0.1, B * k], i * 3); } g.setAttribute('color', new BufferAttribute(c, 3)); const m = new MeshPhysicalMaterial({ map: strands(), vertexColors: true, transparent: true, alphaTest: 0.03, depthWrite: false, side: DoubleSide, roughness: 0.7, specularIntensity: 0.35 }); m.customProgramCacheKey = () => 'look-hair';
  // Light slides along hair instead of glinting off it, and comes through at the edges.
  m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', `float bk=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.),rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);outgoingLight+=diffuseColor.rgb*(directionalLights[0].color*(bk*.5+rm*.05)*vec3(1.2,.85,.6)+rm*.5*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02)));\n#include <opaque_fragment>`); };
  const h = rig.skin(g, m, false); h.renderOrder = 2;
}
export const makeDenny = () => makeLead('denny');
export async function makeLead(who: 'denny' | 'neander') {
  const maps = ['s_c', 's_n', 'c_c', 'c_n', 'h_c', 'h_n'].map((k) => `${who}_${k}`), [p, ...t] = await Promise.all([open(who === 'denny' ? hers : his), ...maps.map((k) => tex(k, k.endsWith('_c'), false))]) as [Pack, ...Texture[]], rig = new Rig(p); const N = (i: number, k: number) => ({ map: t[i], normalMap: t[i + 1], normalScale: new Vector2(k, k) });
  const face = rig.skin(morphs(geometry(p, 's_'), p, 'm_'), flesh(new MeshPhysicalMaterial({ ...N(0, 1), roughness: 0.52, specularIntensity: 0.55 }))); rig.skin(geometry(p, 'c_'), new MeshStandardMaterial({ ...N(2, 1.15), roughness: 0.9, side: DoubleSide }));
  rig.skin(geometry(p, 'h_'), new MeshPhysicalMaterial({ ...N(4, 1.1), roughness: 0.82, specularIntensity: 0.28, side: DoubleSide })); loose(rig, p); const S = 16, fur = rig.skin(shells(geometry(p, 'c_'), S), pelt(t[2], S, 4.2), false); fur.receiveShadow = true; void SRGBColorSpace;
  const im = new Image(); im.src = lashUrl; await im.decode(); const lt = new Texture(im); lt.needsUpdate = true; const lash = rig.skin(morphs(geometry(p, 'l_'), p, 'lm_'), new MeshStandardMaterial({ map: lt, color: (p.lash as string) ?? '#120a06', transparent: true, alphaTest: 0.04, opacity: 0.85, depthWrite: false, side: DoubleSide, roughness: 0.8 }), false); { const g = lash.geometry, P = g.attributes.position, i = g.index!, k: number[] = [], y = (p.eye as number[])[1]; for (let t = 0; t < i.count; t += 3) if (P.getY(i.getX(t)) + P.getY(i.getX(t + 1)) + P.getY(i.getX(t + 2)) > y * 3 + 0.003) k.push(i.getX(t), i.getX(t + 1), i.getX(t + 2)); g.setIndex(k); }
  const [i0, i1] = (p.iris as string[]) ?? ['#4e2c15', '#a56c30'], [ex, ey, ez, er] = p.eye as number[], H = p.joints[p.bones.indexOf('head')], eyes: Object3D[] = []; for (const q of [1, -1]) {
    const g = new SphereGeometry(er, 32, 24); g.rotateX(Math.PI / 2); const P = g.attributes.position, c = new Float32Array(P.count * 3), v = new Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const a = Math.acos(Math.min(1, Math.max(-1, v.z))), th = Math.atan2(v.y, v.x), k = a < 0.205 ? mix('#050302', '#050302', 0) : a < 0.43 ? mix(mix(i0, i1, smooth(0.38, 0.23, a) * (0.55 + 0.35 * Math.sin(th * 23 + 2 * Math.sin(th * 5)))).getStyle(), '#1a0d07', smooth(0.35, 0.43, a)) : mix('#cfc5ba', '#a87a6a', smooth(0.8, 1.35, a)); const sh = 0.55 + 0.45 * smooth(0.95, 0.1, v.y); c.set([k.r * sh, k.g * sh, k.b * sh], i * 3); if (a < 0.6) { const b = 1 + 0.035 * smooth(0.55, 0.1, a); P.setXYZ(i, P.getX(i) * b, P.getY(i) * b, P.getZ(i) * b); } }
    g.computeVertexNormals(); g.setAttribute('color', new BufferAttribute(c, 3)); const e = new Mesh(g, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 })); e.position.set(q * ex - H[0], ey - H[1], ez - H[2]); rig.hang(e, 'head'); eyes.push(e);
  }
  const names = p.faces as string[], inf = (k: string, v: number) => { const i = names.indexOf(k); (face as SkinnedMesh).morphTargetInfluences![i] = v; lash.morphTargetInfluences![i] = v; }, now: Record<string, number> = { smile: 0.3, raise: 0, worry: 0, open: 0, round: 0 }; let next = 1.4, shut = -1, dart = 0, dx = 0, dy = 0, tm = 0; const at = new Vector3(), v = new Vector3();
  return {
    rig, root: rig.root as Group, fur, mood: { smile: 0.3 } as Mood, gaze: at,
    tick(dt: number) {
      rig.mixer.update(dt); tm += dt; if (tm > next && shut < 0) { shut = 0; next = tm + 2.2 + Math.random() * 3.4; } let lid = 0; if (shut >= 0) { shut += dt / 0.17; lid = shut < 0.4 ? shut / 0.4 : Math.max(0, 1 - (shut - 0.4) / 0.6); if (shut >= 1) shut = -1; }
      for (const k of Object.keys(now)) { now[k] += (((this.mood as Record<string, number>)[k] ?? 0) - now[k]) * Math.min(1, dt * 4); inf(k, now[k]); } if ((dart -= dt) < 0) { dart = 0.7 + Math.random() * 1.8; dx = (Math.random() - 0.5) * 0.07; dy = (Math.random() - 0.5) * 0.04; }
      if (at.lengthSq()) { rig.root.updateMatrixWorld(true); v.copy(at); rig.bones.head.worldToLocal(v); v.y -= ey - H[1]; v.z -= ez - H[2]; } else v.set(0, 0, 1); const yaw = Math.max(-0.42, Math.min(0.42, Math.atan2(v.x, Math.max(0.05, v.z)))) + dx, up = Math.max(-0.35, Math.min(0.25, Math.atan2(v.y, Math.hypot(v.x, v.z)))) + dy; for (const e of eyes) { e.rotation.y += (yaw - e.rotation.y) * Math.min(1, dt * 22); e.rotation.x += (-up - e.rotation.x) * Math.min(1, dt * 22); } inf('blink', Math.min(1, Math.max(lid, who === 'neander' ? 0.15 : 0) + Math.max(0, -up) * 0.75));
    },
  };
}
