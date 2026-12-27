import { Bone, BufferGeometry, Group, Material, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { clamp, damp, lerp, noise, rng, smooth } from '../core/math';
import { Mold, ball, loft, mix, type Ring } from './mold';
import { coat, furred, thin } from './fur';
import { clothe, wear, type Wear } from './wardrobe';
import { lightGeo, plain, shade } from './light';
import { H, beardGeo, bodyGeo, clothMat, furMat, hairGeo, hairMat, maneGeo, skinMat, smallMat, type Base } from './people';

export interface Look {
  height: number; width: number; skin: string; hair: string; hairLen: number; beard: boolean; brow: number; hide: string; hide2: string; female: boolean; seed: number; ochre?: boolean; tied?: boolean; base?: Base; style?: string; wear?: Wear;
}
export type Mood = 'calm' | 'glad' | 'sad' | 'stern' | 'afraid';
/** Smile, scowl, raised brows, worry. */
export const MOODS: Record<Mood, [number, number, number, number]> = { calm: [0.12, 0, 0, 0], glad: [1, 0, 0.25, 0], sad: [0, 0, 0.1, 1], stern: [0, 0.9, 0, 0], afraid: [0, 0, 0.9, 0.6] };
/** Hers is light and lopsided, one pale pelt off the left shoulder and paint at the hem; his is dark, heavy and buttoned up to the ears. */
const DW: Wear = { pelt: 'left', fur: '#a98a62', mark: 0, pale: 0.6, len: 0.034, sleeve: 'half', hide: '#b08c64', legs: '#7a5536', boots: '#6d4a2c', trim: 1, paint: '#7a2f18' };
const NW: Wear = { pelt: 'ruff', fur: '#5a4632', mark: 1, pale: 0.5, len: 0.052, sleeve: 'long', hide: '#76614c', legs: '#54432f', boots: '#46362a', trim: 0, paint: '#2e2016' };
/** Denny: her mother's people gave her dark skin, hair and eyes; her father gave her the brow, the breadth and the rust in her hair. */
const DENNY: Look = { height: 1.42, width: 0.96, skin: '#8a5a3c', hair: '#33190f', hairLen: 0.3, beard: false, brow: 0.45, hide: '#a5794b', hide2: '#6d4a2c', female: true, seed: 3, base: 'girl', style: 'long01', wear: DW };
const NEANDER: Look = { height: 1.48, width: 1.1, skin: '#b8805a', hair: '#8a3f1b', hairLen: 0.2, beard: false, brow: 0.7, hide: '#6f5a45', hide2: '#46362a', female: false, seed: 8, base: 'boy', style: 'short04', wear: NW };
/** They grow up over the story: one look per year, from fourteen to seventeen. */
export const GROW: [Look, Look][] = [
  [DENNY, NEANDER],
  [{ ...DENNY, height: 1.5, width: 1, hairLen: 0.35, brow: 0.52, ochre: true, wear: { ...DW, trim: 2, paint: '#9c2f14' } }, { ...NEANDER, height: 1.55, width: 1.15, hairLen: 0.23, brow: 0.8, wear: { ...NW, pelt: 'both', trim: 4 } }],
  [{ ...DENNY, height: 1.56, width: 1.03, hairLen: 0.4, brow: 0.6, ochre: true, tied: true, style: 'ponytail01', hide: '#94704a', wear: { ...DW, sleeve: 'long', fur: '#bda581', len: 0.038, trim: 2, paint: '#9c2f14', hide: '#a3805a' } }, { ...NEANDER, height: 1.61, width: 1.2, hairLen: 0.26, brow: 0.9, hide: '#7a5f42', wear: { ...NW, pelt: 'both', fur: '#6b4a30', mark: 0, len: 0.058, trim: 1, hide: '#80684c', tall: true } }],
  [{ ...DENNY, height: 1.6, width: 1.05, hairLen: 0.44, brow: 0.66, ochre: true, tied: true, style: 'braid01', hide: '#8a6540', hide2: '#4f3522', wear: { ...DW, sleeve: 'long', fur: '#d2c2a2', len: 0.04, trim: 2, paint: '#9c2f14', hide: '#94704c', boots: '#4f3522', tall: true } }, { ...NEANDER, height: 1.66, width: 1.24, hairLen: 0.29, brow: 1, beard: true, hide: '#6b523a', wear: { ...NW, pelt: 'long', fur: '#4a3426', mark: 4, len: 0.066, trim: 4, paint: '#8c3a1e', hide: '#735a40', tall: true } }],
];

export function makeSpear() {
  const m = new Mold();
  m.add(loft([[0, -0.95, 0, 0.012], [0.006, -0.4, 0, 0.018], [-0.004, 0.3, 0, 0.019], [0, 0.85, 0, 0.016], [0, 1.0, 0, 0.012]], 6), (_x, y) => mix('#8a6a44', '#c2a070', 0.5 + noise(y * 9, 2) * 0.5));
  m.add(loft([[0, 0.98, 0, 0.013], [0, 1.08, 0, 0.012], [0, 1.2, 0, 0.001]], 6), '#2c211a');
  const s = m.build(0.3); s.name = 'spear'; return s;
}

type J = 'hips' | 'spine' | 'head' | 'armL' | 'armR' | 'foreL' | 'foreR' | 'legL' | 'legR' | 'shinL' | 'shinR';
export type Pose = { aim?: boolean; throwT?: number; jabT?: number; dodgeT?: number; down?: boolean; sit?: boolean; point?: number | null; crouch?: boolean; reach?: boolean; carry?: boolean; stagger?: boolean; torch?: boolean; pitch?: number; /** 0 leaving the ground, 1 about to land. */ hop?: number; landed?: number; swim?: boolean; /** Hands at a job: how many strokes a second, near enough. */ work?: number };

const DOWN = new Vector3(0, -1, 0);
export class HumanModel {
  root = new Group(); j = {} as Record<J, Object3D>; hand = new Object3D(); handL = new Object3D(); spearHand = makeSpear(); spearWrap = makeSpear(); cloak: Mesh; talk = 0;
  /** Set by a scene to hold an expression; left empty, the face follows what the body is doing. */
  mood: Mood | null = null; private brow: SkinnedMesh; private gaze = 0; private seed = Math.random() * 99;
  private x = {} as Record<string, Object3D>; private ph = 0; private t = Math.random() * 9; private k = 1; private face: SkinnedMesh; private blinkT = 2 + Math.random() * 3; private grip: { o: Object3D; ax: Vector3; q: number }[] = []; private curl = 0;
  private fine: Object3D[] = []; private rough!: SkinnedMesh; private stand!: { o: Object3D; seen: boolean }; private far = false;

  constructor(readonly look: Look) {
    const L = look, r = rng(L.seed), base: Base = L.base ?? (L.female ? (L.height > 1.5 ? 'woman' : 'girl') : L.beard || L.height > 1.63 ? 'man' : 'boy'), B = H.bodies[base], x = this.x, j = this.j;
    const J = (n: string) => new Vector3(...B.j[n]).multiplyScalar(0.1); const body = new Group(); this.root.add(body); body.scale.setScalar((L.height * 1.1) / (B.h / 10)); body.scale.x *= 0.5 + 0.5 * L.width / (L.female ? 0.98 : 1.14); body.scale.z = body.scale.x; this.k = J('hips').y / 0.86;
    // Each joint is a straight-limbed frame the poses are written in, with a bone inside it that remembers how the body was sculpted.
    const bones: Bone[] = [], inv: Matrix4[] = []; const joint = (n: string, parent: Object3D, at: Vector3, align = new Quaternion()) => { const g = new Group(); g.position.copy(at); g.rotation.order = 'YXZ'; parent.add(g); const b = new Bone(); b.quaternion.copy(align); g.add(b); const i = H.bones.indexOf(n); bones[i] = b; const w = J(n); inv[i] = new Matrix4().makeTranslation(-w.x, -w.y, -w.z); x[n] = g; return g; };
    const dir = (a: string, b: string) => J(b).sub(J(a)), down = (a: string, b: string) => new Quaternion().setFromUnitVectors(dir(a, b).normalize(), DOWN);
    const hips = joint('hips', body, J('hips')), spine = joint('spine', hips, dir('hips', 'spine')), chest = joint('chest', spine, dir('spine', 'chest')), neck = joint('neck', chest, dir('chest', 'neck')), head = joint('head', neck, dir('neck', 'head'));
    Object.assign(j, { hips, spine, head });
    for (const S of ['L', 'R'] as const) {
      const clav = joint('clav' + S, chest, dir('chest', 'clav' + S)), qa = down('arm' + S, 'fore' + S), qf = down('fore' + S, 'hand' + S), arm = joint('arm' + S, clav, dir('clav' + S, 'arm' + S), qa), fore = joint('fore' + S, arm, new Vector3(0, -dir('arm' + S, 'fore' + S).length(), 0), qf), hand = joint('hand' + S, fore, new Vector3(0, -dir('fore' + S, 'hand' + S).length(), 0), qf);
      const v = (a: string, b: string) => dir(a + S, b + S).applyQuaternion(qf), fin = joint('fin' + S, hand, v('hand', 'fin'), qf), tip = joint('tip' + S, fin, v('fin', 'tip'), qf), th = joint('thumb' + S, hand, v('hand', 'thumb'), qf), ax = J('knuckle' + S).applyQuaternion(qf).normalize(), inward = S === 'L' ? -1 : 1;
      if (v('fin', 'tip').applyAxisAngle(ax, 0.4).x * inward < v('fin', 'tip').x * inward) ax.negate(); this.grip.push({ o: fin, ax, q: 1.25 }, { o: tip, ax, q: 1.7 }, { o: th, ax, q: 0.35 });
      const h = S === 'R' ? this.hand : this.handL; h.position.copy(v('hand', 'fin')).multiplyScalar(0.92); h.position.x += inward * 0.028; hand.add(h);
      const leg = joint('leg' + S, hips, dir('hips', 'leg' + S), down('leg' + S, 'shin' + S)), shin = joint('shin' + S, leg, new Vector3(0, -dir('leg' + S, 'shin' + S).length(), 0), down('shin' + S, 'foot' + S)); joint('foot' + S, shin, new Vector3(0, -dir('shin' + S, 'foot' + S).length(), 0));
      Object.assign(j, { ['arm' + S]: arm, ['fore' + S]: fore, ['leg' + S]: leg, ['shin' + S]: shin });
    }
    const sk = new Skeleton(bones, inv), ball0 = new Sphere(new Vector3(0, 0.85, 0), 1.7), put = (g: BufferGeometry, m: Material, shadow = true) => { const s = new SkinnedMesh(g, m); s.bind(sk, new Matrix4()); s.boundingSphere = ball0; s.castShadow = shadow; s.receiveShadow = true; body.add(s); return s; };
    const drift = L.base ? 0 : Math.round((0.12 + r() * 0.62) * 8) / 8; this.face = put(bodyGeo(base, drift), skinMat(base, L.skin, !!L.ochre, L.beard && L.height < 1.68, L.hair));
    const on = clothe(base, L), W0 = wear(L); put(on.cloth, clothMat(W0.paint)); if (on.fur) thin(put(on.fur, coat(), false));
    const styles = Object.keys(B.hair).filter((h) => !h.startsWith('@')), style = L.style && B.hair[L.style] ? L.style : L.tied ? styles.find((s) => s.startsWith('ponytail')) ?? styles[1] : styles[Math.floor(r() * styles.length)];
    const sx = L.female ? 'f' : 'm'; if (!W0.hood) { put(hairGeo(base, style), hairMat(style, L.hair)); if (L.hairLen) put(maneGeo(base, L.hair, L.tied ? 0.09 : L.hairLen, L.tied ? 0.2 : L.female ? 0.6 : 0.95, L.seed, !L.female), furMat()); }
    put(hairGeo(base, '@eyes'), smallMat('eye_' + sx), false); this.brow = put(hairGeo(base, L.female ? '@browf' : '@brow'), smallMat('brow_' + sx, L.hair), false); if (L.female) put(hairGeo(base, '@lash'), smallMat('lash'), false); if (L.beard && L.height >= 1.68) put(beardGeo(base, L.hair, 0.5), furMat(), false);
    this.rough = put(lightGeo(base, L.seed + JSON.stringify(W0) + L.height, on.cloth, L.skin, L.hair, W0.hood ? null : style), plain()); this.rough.visible = false; this.stand = shade(this.rough);
    const W = L.width;
    if (L.ochre) { const nk = new Mold(), e = J('neck'); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27; nk.add(ball(Math.sin(a) * 0.082, -0.035 - Math.cos(a) * 0.05, Math.cos(a) * 0.088 + 0.028, 0.0085, 0.014, 0.007, 6), i === 4 ? '#a63d1c' : '#e6dcc4'); } const m = nk.build(0.2); m.position.copy(e).sub(J('chest')); chest.add(m); }
    const pouch = new Mold().add(ball(0, 0, 0, 0.055, 0.07, 0.036), '#5b3f28').add(ball(0, 0.045, 0.012, 0.05, 0.02, 0.034), '#3a2718').build(0.4); pouch.position.set(0.15, 0.03, 0.085); pouch.castShadow = false; hips.add(pouch);
    this.fine = [...body.children.filter((q) => q !== this.rough && (q as Mesh).isMesh), pouch]; for (const q of this.fine) q.castShadow = false;
    // The great moose cloak: only worn once it has been earned.
    const cl = new Mold();
    const key: Ring[] = [[0, 0.42, -0.02, 0.13 * W, 0.11], [0, 0.37, -0.03, 0.225 * W, 0.15], [0, 0.22, -0.055, 0.245 * W, 0.165], [0, -0.05, -0.085, 0.25 * W, 0.16], [0, -0.42, -0.12, 0.27 * W, 0.16], [0, -0.44, -0.12, 0.24 * W, 0.13]];
    const cg = loft(key.slice(1).flatMap((b, q) => { const a = key[q], n = [2, 4, 6, 8, 1][q]; return Array.from({ length: n }, (_, k) => a.map((v, i) => lerp(v!, b[i]!, k / n)) as unknown as Ring); }).concat([key[5]]), 32);
    const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i), y = cp.getY(i); if (z > 0.02 && y < 0.34) cp.setXYZ(i, Math.sign(cp.getX(i) || 1) * Math.max(Math.abs(cp.getX(i)), 0.13 * W), y, Math.min(z, 0.03)); if (y < -0.35) cp.setY(i, y + noise(cp.getX(i) * 16, L.seed) * 0.045); }
    cg.computeVertexNormals(); cl.add(cg, (_x, y, z) => mix('#4a3222', '#7b5a3c', 0.5 + noise(y * 10, z * 14) * 0.8));
    this.cloak = cl.build(0.6); this.cloak.visible = false;
    // Short hair down the back, and a deep ruff where the shoulders of the moose were.
    const fur = new Mesh(furred(this.cloak.geometry, (p, n, c) => { const ruff = smooth(0.24, 0.33, p.y + noise(p.x * 14, p.z * 14) * 0.03); if (p.z > 0.02 && p.y < 0.3 && Math.abs(n.x) < 0.5) return [0, 0, 0]; c.multiplyScalar(1 - 0.35 * ruff); return [0.022 + 0.052 * ruff + 0.02 * smooth(-0.34, -0.42, p.y), 4, 0.45 + 0.3 * ruff]; }, 1.1), coat()); thin(fur); this.cloak.add(fur); const cs = J('neck').y / 1.5; this.cloak.scale.setScalar(cs * 1.1); this.cloak.position.set(0, J('neck').y - J('chest').y - 0.42 * cs * 1.1, 0.01); chest.add(this.cloak);
    this.spearHand.rotation.x = Math.PI / 2; this.hand.add(this.spearHand); this.spearHand.visible = false;
    this.spearWrap.position.set(-0.19, 0.12, -0.13); this.spearWrap.rotation.set(-0.42, 0, 0.16); this.spearWrap.scale.setScalar(0.82); hips.add(this.spearWrap); this.spearWrap.visible = false;
  }

  /** Blend the whole skeleton toward whatever the actor is doing. */
  animate(dt: number, speed: number, p: Pose) {
    const j = this.j; this.t += dt;
    const run = clamp((speed - 2.2) / 3), mv = clamp(speed / 1.4);
    this.ph += dt * (speed < 0.1 ? 0 : 3.4 + speed * 1.55);
    const s = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(this.t * 1.7) * 0.02;
    const k = 14;
    const set = (n: J, x: number, y = 0, z = 0, kk = k) => { const r = j[n].rotation; r.x = damp(r.x, x, kk, dt); r.y = damp(r.y, y, kk, dt); r.z = damp(r.z, z, kk, dt); };
    const amp = lerp(0.52, 0.95, run) * mv, cr = p.crouch ? 1 : 0;
    let hipY = 0.86 - cr * 0.24 - Math.abs(c) * 0.035 * mv * (1 + run), lean = lerp(0.04, 0.3, run) * mv + cr * 0.55, roll = 0;
    let lt = [-s * amp, s * amp], kn = [Math.max(0, c) * lerp(0.7, 1.5, run) * mv + 0.08, Math.max(0, -c) * lerp(0.7, 1.5, run) * mv + 0.08];
    if (cr) { lt = lt.map((v) => v * 0.6 - 0.95); kn = kn.map((v) => v * 0.6 + 1.25); }
    let aL: [number, number, number] = [s * amp * 0.75 - cr * 0.3, 0, 0.13], aR: [number, number, number] = [-s * amp * 0.75 - cr * 0.3, 0, -0.13];
    let fL = -0.22 - run * mv * 1.15, fR = fL, spineY = s * 0.12 * mv, headX = -lean * 0.65 + br, headY = 0, spear = Math.PI / 2, kArm = k;
    if (this.spearHand.visible && !p.aim) { fR = -0.75; aR[0] = aR[0] * 0.4 + 0.18; spear = 1.2; }
    if (p.aim) { spineY = -0.55; aR = [-1.7 - (p.pitch ?? 0) * 0.6, 0, -0.75]; fR = -1.45; aL = [-1.35 - (p.pitch ?? 0), 0.3, 0.05]; fL = -0.15; headY = 0.5; spear = 1.75 + (p.pitch ?? 0) * 0.3; }
    if (p.throwT !== undefined && p.throwT < 0.45) { const t = p.throwT / 0.45; spineY = lerp(0.55, 0.1, t); lean += 0.38 * (1 - t); aR = [lerp(-1.95, -0.5, t), 0, -0.1]; fR = -0.12; aL = [0.4, 0, 0.3]; fL = -0.5; headY = -0.3 * (1 - t); kArm = 34; }
    if (p.jabT !== undefined && p.jabT < 0.42) { const t = p.jabT / 0.42, o = Math.sin(Math.min(1, t * 1.7) * Math.PI); spineY = 0.6 * o - 0.25; lean += 0.22 * o; aR = [-0.75 - 0.75 * o, 0, -0.1]; fR = -1.5 + 1.35 * o; spear = 1.35 + (1 - o) * 0.5; kArm = 36; }
    if (p.point != null) { aR = [-1.52 + p.point, 0, -0.02]; fR = -0.03; spineY = 0.14; headY = -0.05; }
    if (p.reach) { aR = [-1.0 - lean * 0.6, 0, 0.05]; fR = -0.4; lean += 0.35; }
    if (p.carry) { aL = [-0.75, 0, -0.15]; aR = [-0.75, 0, 0.15]; fL = fR = -1.05; }
    if (p.torch) { aL = [-1.25 + s * 0.05, 0, 0.35]; fL = -0.8; }
    if (p.sit) { hipY = 0.2; lt = [-1.5, -1.42]; kn = [1.75, 1.6]; lean = 0.24; aL = [-0.75, 0, -0.1]; aR = [-0.75, 0, 0.1]; fL = fR = -0.75; headX = 0.08 + br; }
    if (p.work && mv < 0.3) { const w = Math.sin(this.t * p.work), o = Math.max(0, w); aR = [-0.75 - o * 0.55, 0, 0.1]; fR = -1.15 + o * 0.35; aL = [-0.72, 0, -0.12]; fL = -0.85; lean += 0.1 - o * 0.05; headX = 0.3 + br; kArm = 22; }
    if (p.hop !== undefined) { const t = p.hop, tuck = Math.sin(Math.min(1, t * 1.15) * Math.PI); hipY = 0.87; lean += 0.12 + tuck * 0.12; lt = [-0.35 - tuck * 0.85, 0.35 - tuck * 0.75]; kn = [0.15 + tuck * 1.25, 0.35 + tuck * 1.15]; if (!p.aim) { aL = [-0.9 + t * 0.5, 0, 0.5 + tuck * 0.35]; fL = -0.7; if (!this.spearHand.visible) { aR = [-0.9 + t * 0.5, 0, -0.5 - tuck * 0.35]; fR = -0.7; } } }
    else if (p.landed !== undefined && p.landed < 0.22) { const o = Math.sin((p.landed / 0.22) * Math.PI); hipY -= 0.17 * o; lean += 0.2 * o; lt = lt.map((v) => v - 0.5 * o); kn = kn.map((v) => v + 0.85 * o); }
    if (p.stagger) { lean = -0.3; aL = [-0.8, 0, 0.9]; aR = [-0.8, 0, -0.9]; }
    if (p.down) { hipY = 0.16; roll = 0; lean = 0.1; lt = [-0.2, 0.15]; kn = [0.4, 0.25]; aL = [-0.3, 0, 1.0]; aR = [0.1, 0, -0.8]; headX = -0.1; }
    // Hands talk as much as mouths do here; standing people shift their weight and look about.
    const busy = p.aim || p.throwT !== undefined && p.throwT < 0.45 || p.jabT !== undefined && p.jabT < 0.42 || p.point != null || p.reach || p.carry || p.stagger || p.down || p.dodgeT !== undefined && p.dodgeT < 0.55 || p.hop !== undefined || !!p.swim, still = 1 - mv, T = this.t + this.seed;
    if (!busy && this.talk > 0 && mv < 0.4) { const g = 0.5 + 0.5 * Math.sin(T * 3.1) * Math.sin(T * 1.27 + 1), q = 0.5 + 0.5 * Math.sin(T * 2.3 + 2) * Math.cos(T * 1.7); if (!p.torch) { aL = [-0.45 - 0.4 * q, 0.15, 0.12 + 0.22 * q]; fL = -0.95 - 0.55 * q; } if (!this.spearHand.visible) { aR = [-0.5 - 0.5 * g, -0.15, -0.12 - 0.25 * g]; fR = -1.0 - 0.6 * g; } headX += 0.07 * Math.sin(T * 4.4); spineY += 0.06 * Math.sin(T * 1.6); }
    else if (!busy && !p.sit && !cr) { const w = Math.sin(T * 0.37) * still; roll += w * 0.035; lt[0] -= Math.max(0, w) * 0.16; kn[0] += Math.max(0, w) * 0.3; lt[1] -= Math.max(0, -w) * 0.16; kn[1] += Math.max(0, -w) * 0.3; }
    if (!busy) { const n = noise(T * 0.31, this.seed); this.gaze = damp(this.gaze, (Math.abs(n) > 0.18 ? n * 0.95 : 0) * still * (this.talk > 0 ? 0.3 : 1), 3, dt); headY += this.gaze; headX += noise(T * 0.23, this.seed + 5) * 0.12 * still; }
    let tip = p.down ? -1.45 : 0, ds = 0;
    if (p.swim && !p.down) { const w = this.t * (3 + speed * 1.6), a = Math.sin(w), b = Math.cos(w); hipY = 0.36 + Math.sin(this.t * 1.9) * 0.03; tip = mv > 0.25 ? 1.22 : 0.35; lean = 0; headX = mv > 0.25 ? -0.85 : -0.2; aL = [-2.35 + a * 0.65, 0, 0.25 + b * 0.2]; aR = [-2.35 - a * 0.65, 0, -0.25 + b * 0.2]; fL = -0.75 - b * 0.55; fR = -0.75 + b * 0.55; const q = Math.sin(this.t * 7) * 0.3; lt = [q, -q]; kn = [0.35 - q * 0.6, 0.35 + q * 0.6]; roll = a * 0.06; }
    if (p.dodgeT !== undefined && p.dodgeT < 0.55) { const t = p.dodgeT / 0.55; ds = Math.sin(t * Math.PI); hipY -= ds * 0.42; lean += ds * 1.0; tip = t * Math.PI * 2; lt = [-1.7 * ds, -1.6 * ds]; kn = [2 * ds, 2 * ds]; aL = [-1.1, 0, 0]; aR = [-1.1, 0, 0]; }
    j.hips.position.y = damp(j.hips.position.y, hipY * this.k, 16, dt);
    const hr = j.hips.rotation;
    if (ds) hr.x = tip; else { if (hr.x > Math.PI) hr.x -= Math.PI * 2; hr.x = damp(hr.x, tip, 8, dt); }
    hr.y = damp(hr.y, -spineY * 0.35, k, dt); hr.z = damp(hr.z, roll + s * 0.03 * mv, k, dt);
    const ex = (n: string, rx: number, ry = 0, rz = 0, kk = k) => { const q = this.x[n].rotation; q.x = damp(q.x, rx, kk, dt); q.y = damp(q.y, ry, kk, dt); q.z = damp(q.z, rz, kk, dt); };
    set('spine', (lean + br) * 0.5, spineY * 0.45, -s * 0.03 * mv); ex('chest', (lean + br) * 0.5, spineY * 0.55, -s * 0.02 * mv); ex('neck', headX * 0.45, headY * 0.4, 0, 9); set('head', headX * 0.55, headY * 0.6, 0, 9);
    // Feet stay flat while they carry weight and roll through at the toe; hands close on what they hold.
    for (const [S, i] of [['L', 0], ['R', 1]] as const) { const flat = -(lt[i] + kn[i]), lift = clamp(kn[i] - 0.35); ex('foot' + S, p.down ? 0.4 : lerp(flat, 0.35, lift * mv), 0, 0, 18); ex('clav' + S, 0, 0, 0); }
    const hold = this.spearHand.visible || p.aim || p.carry || p.torch ? 1 : 0.28; this.curl = damp(this.curl, hold, 12, dt); for (const q of this.grip) q.o.quaternion.setFromAxisAngle(q.ax, q.q * this.curl);
    this.blinkT -= dt; if (this.blinkT < -0.14) this.blinkT = 1.8 + Math.random() * 3.6; const mi = this.face.morphTargetInfluences!; mi[0] = p.down ? 1 : this.blinkT < 0 ? Math.max(0.1, Math.sin((-this.blinkT / 0.14) * Math.PI)) : 0.1; this.talk -= dt; mi[1] = this.talk > 0 ? 0.28 + 0.26 * Math.sin(this.t * 13) + 0.16 * Math.sin(this.t * 21.7) : damp(mi[1], 0, 14, dt);
    const m0 = this.mood ? MOODS[this.mood] : p.stagger ? MOODS.afraid : p.aim || (p.jabT ?? 9) < 0.5 || (p.throwT ?? 9) < 0.5 ? MOODS.stern : p.sit ? ([0.45, 0, 0, 0] as const) : run > 0.6 ? ([0, 0.35, 0, 0] as const) : MOODS.calm, bi = this.brow.morphTargetInfluences!, say = this.talk > 0 ? Math.max(0, Math.sin(this.t * 2.6)) * 0.45 : 0;
    for (let i = 0; i < 4; i++) mi[i + 2] = bi[i + 2] = p.down ? 0 : damp(mi[i + 2], Math.min(1.1, m0[i] + (i === 2 ? say : 0)), 7, dt);
    set('armL', ...aL, kArm); set('armR', ...aR, kArm); set('foreL', fL, 0, 0, kArm); set('foreR', fR, 0, 0, kArm);
    set('legL', lt[0]); set('legR', lt[1]); set('shinL', kn[0]); set('shinR', kn[1]);
    this.spearHand.rotation.x = damp(this.spearHand.rotation.x, spear, 18, dt);
  }
  /** Far off, the light body; close to, everything. */
  detail(far: boolean) { if (far === this.far) return; this.far = far; for (const q of this.fine) q.visible = !far; this.rough.visible = this.stand.seen = far; }
  headPos(v = new Vector3()) { return this.j.head.getWorldPosition(v).add(new Vector3(0, 0.1, 0)); }
}
