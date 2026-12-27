import { AnimationClip, AnimationMixer, Bone, BufferAttribute, BufferGeometry, DataTexture, Group, InstancedBufferGeometry, InstancedMesh, LinearFilter, Matrix4, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, QuaternionKeyframeTrack, RGBAFormat, Skeleton, SkinnedMesh, Sphere, Vector3, VectorKeyframeTrack, type Material } from 'three';

type Ref = [number, number, string];
export interface Pack { s: number; bones: string[]; par: number[]; joints: [number, number, number][]; clips: Record<string, { n: number; fps: number; speed: number; dur: number }>; a: Record<string, Ref>; raw: ArrayBuffer; at: number; [k: string]: unknown }
const KIND = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array, f4: Float32Array, u4: Uint32Array } as const;
/** Out of the page itself where everything is one file: nothing is asked of any server. */
async function blob(url: string) { if (!url.startsWith('data:')) return (await fetch(url)).blob(); const b = atob(url.slice(url.indexOf(',') + 1)), z = new Uint8Array(b.length); for (let i = 0; i < z.length; i++) z[i] = b.charCodeAt(i); return new Blob([z]); }
/** Files written by scripts/blender/pack.py. */
export async function open(url: string): Promise<Pack> {
  const z = new Response((await blob(url)).stream().pipeThrough(new DecompressionStream('gzip'))), raw = await z.arrayBuffer(), n = new DataView(raw).getUint32(0, true); return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), raw, at: 4 + n } as Pack;
}
export const read = (p: Pack, k: string) => { const [o, n, t] = p.a[k]; return new KIND[t as keyof typeof KIND](p.raw, p.at + o, n); };
/** Index lists are packed as steps from the triangle before (scripts/look/light.mjs). */
export function steps(p: Pack, k: string) { const s = read(p, k) as Uint16Array; if (!p.d) return s; const a = s.slice(); for (let i = 0; i < a.length; i++) a[i] += i % 3 ? a[i - 1] : i ? a[i - 3] : 0; return a; }
export function geometry(p: Pack, pre = '') {
  const g = new BufferGeometry(), a = (k: string) => read(p, pre + k), q = a('p'), f = new Float32Array(q.length); for (let i = 0; i < f.length; i++) f[i] = q[i] / p.s;
  g.setAttribute('position', new BufferAttribute(f, 3)); g.setAttribute('normal', new BufferAttribute(a('n'), 3, true)); g.setAttribute('uv', new BufferAttribute(a('uv'), 2, true)); g.setAttribute('skinIndex', new BufferAttribute(a('bi'), 4)); g.setAttribute('skinWeight', new BufferAttribute(a('bw'), 4, true)); g.setIndex(new BufferAttribute(steps(p, pre + 'i'), 1));
  if (p.a[pre + 'fur']) { g.setAttribute('aL', new BufferAttribute(a('fur'), 1, true)); g.setAttribute('aD', new BufferAttribute(a('fl'), 3, true)); } return g;
}
/** The same skin again and again, a little further out each time: only triangles that carry hair. */
export function shells(g: BufferGeometry, n: number, min = 0.03) {
  const s = new InstancedBufferGeometry(); s.instanceCount = n; for (const k of Object.keys(g.attributes)) s.setAttribute(k, g.attributes[k]); const L = g.attributes.aL as BufferAttribute, src = g.index!, keep: number[] = []; for (let i = 0; i < src.count; i += 3) { const a = src.getX(i), b = src.getX(i + 1), c = src.getX(i + 2); if (Math.max(L.getX(a), L.getX(b), L.getX(c)) > min) keep.push(a, b, c); } s.setIndex(keep); return s;
}
export class Rig {
  root = new Group(); bones: Record<string, Bone> = {}; mixer: AnimationMixer; clips: Record<string, AnimationClip> = {}; private sk: Skeleton; private now = '';
  constructor(readonly pack: Pack, private ball = new Sphere(new Vector3(0, 0.8, 0), 1.6)) {
    const B = pack.bones.map((n, i) => { const b = new Bone(); b.name = n; const p = pack.par[i], j = pack.joints[i], o = p < 0 ? [0, 0, 0] : pack.joints[p]; b.position.set(j[0] - o[0], j[1] - o[1], j[2] - o[2]); return b; }); B.forEach((b, i) => { this.bones[b.name] = b; if (pack.par[i] < 0) this.root.add(b); else B[pack.par[i]].add(b); }); this.root.updateMatrixWorld(true); this.sk = new Skeleton(B); this.mixer = new AnimationMixer(this.root);
    for (const [k, c] of Object.entries(pack.clips)) {
      const q = read(pack, 'q_' + k), h = read(pack, 'h_' + k), t = Float32Array.from({ length: c.n }, (_, i) => i / c.fps * (c.dur / ((c.n - 1) / c.fps))), tr: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = pack.bones.map((n, b) => { const v = new Float32Array(c.n * 4); for (let i = 0; i < c.n; i++) for (let j = 0; j < 4; j++) v[i * 4 + j] = q[(i * pack.bones.length + b) * 4 + j] / 32767; return new QuaternionKeyframeTrack(`${n}.quaternion`, Array.from(t), v); }); tr.push(new VectorKeyframeTrack('hips.position', Array.from(t), Float32Array.from(h, (x) => x / pack.s))); this.clips[k] = new AnimationClip(k, c.dur, tr);
    }
  }
  skin(g: BufferGeometry, m: Material, shadow = true) { const s = new SkinnedMesh(g, m); s.bind(this.sk, new Matrix4()); s.boundingSphere = this.ball; s.castShadow = shadow; s.receiveShadow = true; this.root.add(s); return s; }
  hang(o: Object3D, bone: string) { this.bones[bone].add(o); return o; }
  play(k: string, fade = 0.5) { if (k === this.now) return; const a = this.mixer.clipAction(this.clips[k]); a.reset().play(); if (this.now) this.mixer.clipAction(this.clips[this.now]).crossFadeTo(a, fade, false); this.now = k; }
  get speed() { return this.pack.clips[this.now].speed; }
}
/** The soft dark under a foot, which is what makes it stand. One draw call for everybody. */
export function contacts(feet: { bone: Object3D; r: number; lift: number; fwd: number }[], h: (x: number, z: number) => number) {
  const S = 64, d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const q = Math.hypot((i % S) / 31.5 - 1, ((i / S) | 0) / 31.5 - 1); d[i * 4 + 3] = 255 * Math.max(0, 1 - q) ** 1.5; } const t = new DataTexture(d, S, S, RGBAFormat); t.magFilter = LinearFilter; t.needsUpdate = true;
  const m = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: t, color: '#120d08', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), feet.length), v = new Vector3(), f = new Vector3(), n = new Vector3(), q = new Quaternion(), M = new Matrix4(), s = new Vector3(), Y = new Vector3(0, 1, 0); m.frustumCulled = false; m.renderOrder = 1;
  return { mesh: m, tick() { feet.forEach(({ bone, r, lift, fwd }, i) => { v.setFromMatrixPosition(bone.matrixWorld); f.setFromMatrixColumn(bone.matrixWorld, 2).setY(0).normalize(); v.addScaledVector(f, fwd); const y = h(v.x, v.z), k = Math.max(0, 1 - Math.max(0, v.y - y - lift) / 0.12); n.set(h(v.x - 0.2, v.z) - h(v.x + 0.2, v.z), 0.4, h(v.x, v.z - 0.2) - h(v.x, v.z + 0.2)).normalize(); v.y = y + 0.012; m.setMatrixAt(i, M.compose(v, q.setFromUnitVectors(Y, n), s.setScalar(r * k + 1e-4))); }); m.instanceMatrix.needsUpdate = true; } };
}
