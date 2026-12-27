import { Bone, BufferGeometry, Group, Material, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { clamp, damp, lerp, noise, rng, smooth } from '../core/math';
import { Mold, ball, loft, mix, type Ring } from './mold';
import { coat, furred, thin } from './fur';
import { clothe, wear, type Wear } from './wardrobe';
import { lightGeo, plain, shade } from './light';
import { ground } from '../world/terrain';
import { Lead, packOf, type Who } from './lead';
import { H, beardGeo, bodyGeo, clothMat, furMat, hairGeo, hairMat, maneGeo, skinMat, smallMat, type Base } from './people';

export interface Look {
  height: number; width: number; skin: string; hair: string; hairLen: number; beard: boolean; brow: number; hide: string; hide2: string; female: boolean; seed: number; ochre?: boolean; tied?: boolean; base?: Base; style?: string; wear?: Wear; /** One of the two whose story it is, and how old: they have models of their own. */ lead?: Who; age?: number;
}
export type Mood = 'calm' | 'glad' | 'sad' | 'stern' | 'afraid';
/** Smile, scowl, raised brows, worry. */
export const MOODS: Record<Mood, [number, number, number, number]> = { calm: [0.12, 0, 0, 0], glad: [1, 0, 0.25, 0], sad: [0, 0, 0.1, 1], stern: [0, 0.9, 0, 0], afraid: [0, 0, 0.9, 0.6] };
/** Hers is light and lopsided, one pale pelt off the left shoulder and paint at the hem; his is dark, heavy and buttoned up to the ears. */
const DW: Wear = { pelt: 'left', fur: '#a98a62', mark: 0, pale: 0.6, len: 0.034, sleeve: 'half', hide: '#b08c64', legs: '#7a5536', boots: '#6d4a2c', trim: 1, paint: '#7a2f18' };
const NW: Wear = { pelt: 'ruff', fur: '#5a4632', mark: 1, pale: 0.5, len: 0.052, sleeve: 'long', hide: '#76614c', legs: '#54432f', boots: '#46362a', trim: 0, paint: '#2e2016' };
/** Denny: her mother's people gave her dark skin, hair and eyes; her father gave her the brow, the breadth and the rust in her hair. */
const DENNY: Look = { height: 1.42, width: 0.96, skin: '#8a5a3c', hair: '#33190f', hairLen: 0.3, beard: false, brow: 0.45, hide: '#a5794b', hide2: '#6d4a2c', female: true, seed: 3, base: 'girl', style: 'long01', wear: DW, lead: 'denny', age: 14 };
const NEANDER: Look = { height: 1.48, width: 1.1, skin: '#b8805a', hair: '#8a3f1b', hairLen: 0.2, beard: false, brow: 0.7, hide: '#6f5a45', hide2: '#46362a', female: false, seed: 8, base: 'boy', style: 'short04', wear: NW, lead: 'neander', age: 14 };
/** They grow up over the story: one look per year, from fourteen to seventeen. */
export const GROW: [Look, Look][] = [
  [DENNY, NEANDER],
  [{ ...DENNY, age: 15, height: 1.5, width: 1, hairLen: 0.35, brow: 0.52, ochre: true, wear: { ...DW, trim: 2, paint: '#9c2f14' } }, { ...NEANDER, age: 15, height: 1.55, width: 1.15, hairLen: 0.23, brow: 0.8, wear: { ...NW, pelt: 'both', trim: 4 } }],
  [{ ...DENNY, age: 16, height: 1.56, width: 1.03, hairLen: 0.4, brow: 0.6, ochre: true, tied: true, style: 'ponytail01', hide: '#94704a', wear: { ...DW, sleeve: 'long', fur: '#bda581', len: 0.038, trim: 2, paint: '#9c2f14', hide: '#a3805a' } }, { ...NEANDER, age: 16, height: 1.61, width: 1.2, hairLen: 0.26, brow: 0.9, hide: '#7a5f42', wear: { ...NW, pelt: 'both', fur: '#6b4a30', mark: 0, len: 0.058, trim: 1, hide: '#80684c', tall: true } }],
  [{ ...DENNY, age: 17, height: 1.6, width: 1.05, hairLen: 0.44, brow: 0.66, ochre: true, tied: true, style: 'braid01', hide: '#8a6540', hide2: '#4f3522', wear: { ...DW, sleeve: 'long', fur: '#d2c2a2', len: 0.04, trim: 2, paint: '#9c2f14', hide: '#94704c', boots: '#4f3522', tall: true } }, { ...NEANDER, age: 17, height: 1.66, width: 1.24, hairLen: 0.29, brow: 1, beard: true, hide: '#6b523a', wear: { ...NW, pelt: 'long', fur: '#4a3426', mark: 4, len: 0.066, trim: 4, paint: '#8c3a1e', hide: '#735a40', tall: true } }],
];

export function makeSpear() {
  const m = new Mold();
  m.add(loft([[0, -0.95, 0, 0.012], [0.006, -0.4, 0, 0.018], [-0.004, 0.3, 0, 0.019], [0, 0.85, 0, 0.016], [0, 1.0, 0, 0.012]], 6), (_x, y) => mix('#8a6a44', '#c2a070', 0.5 + noise(y * 9, 2) * 0.5));
  m.add(loft([[0, 0.98, 0, 0.013], [0, 1.08, 0, 0.012], [0, 1.2, 0, 0.001]], 6), '#2c211a');
  const s = m.build(0.3); s.name = 'spear'; return s;
}

/** A pine branch bound with resin and bark at the top. */
function makeTorch() { const m = new Mold(); m.add(loft([[0, -0.14, 0, 0.012], [0.003, 0.04, 0, 0.014], [0, 0.17, 0, 0.016]], 7), '#6a4a30'); m.add(loft([[0, 0.15, 0, 0.018], [0, 0.18, 0, 0.032], [0, 0.24, 0, 0.034], [0, 0.29, 0, 0.012]], 8), (_x, y) => mix('#2a1a10', '#7a3a14', 0.5 + noise(y * 60, 3) * 0.5)); return m.build(0.4); }

/** What they have in their arms when nothing better is said: something rolled in a hide and tied twice. */
function makeBundle() { const m = new Mold(); m.add(loft([[-0.2, 0, 0, 0.03, 0.03], [-0.17, 0, 0, 0.075, 0.07], [-0.06, 0.004, 0, 0.09, 0.085], [0.07, 0, 0, 0.088, 0.08], [0.17, 0, 0, 0.07, 0.066], [0.2, 0, 0, 0.028, 0.028]], 14, 'z'), (x, y, z) => mix('#6d5033', '#a5825a', 0.5 + noise(x * 24 + z * 9, y * 30) * 0.8)); for (const q of [-0.09, 0.1]) m.add(loft([[q - 0.011, 0.002, 0, 0.086, 0.082], [q, 0.002, 0, 0.096, 0.091], [q + 0.011, 0.002, 0, 0.086, 0.082]], 14, 'z'), '#35231a'); return m.build(0.5); }

type J = 'hips' | 'spine' | 'head' | 'armL' | 'armR' | 'foreL' | 'foreR' | 'legL' | 'legR' | 'shinL' | 'shinR';
export type Pose = { aim?: boolean; throwT?: number; jabT?: number; dodgeT?: number; down?: boolean; sit?: boolean; point?: number | null; crouch?: boolean; reach?: boolean; carry?: boolean; stagger?: boolean; torch?: boolean; pitch?: number; /** 0 leaving the ground, 1 about to land. */ hop?: number; landed?: number; swim?: boolean; /** Hands at a job: how many strokes a second, near enough. */ work?: number; /** On something that is not the ground. */ deck?: boolean; /** Carrying somebody who can be seen, so no bundle is shown. */ load?: boolean };

const DOWN = new Vector3(0, -1, 0), RIGHT = new Vector3(1, 0, 0), Q1 = new Quaternion(), Q2 = new Quaternion(), Q3 = new Quaternion();
export class HumanModel {
  root = new Group(); j = {} as Record<J, Object3D>; hand = new Object3D(); handL = new Object3D(); spearHand = makeSpear(); spearWrap = makeSpear(); cloak: Mesh; talk = 0;
  /** Set by a scene to hold an expression; left empty, the face follows what the body is doing. */
  mood: Mood | null = null; private brow!: SkinnedMesh; private lead: Lead | null = null; private own = new Set<Object3D>(); private gait = { at: new Vector3(), vx: 0, vz: 0, ph: 0, ik: 0, y: [0, 0], live: false }; private size = 1; private bone = {} as Record<string, Vector3>; private stick: Object3D | null = null; private pack: Object3D | null = null; private aloft = false; private dart = [0, 0, 0]; private gaze = 0; private seed = Math.random() * 99;
  private x = {} as Record<string, Object3D>; private ph = 0; private t = Math.random() * 9; private k = 1; private face!: SkinnedMesh; private blinkT = 2 + Math.random() * 3; private grip: { o: Object3D; ax: Vector3; q: number }[] = []; private curl = 0;
  private fine: Object3D[] = []; private rough!: SkinnedMesh; private stand!: { o: Object3D; seen: boolean }; private far = false;

  constructor(readonly look: Look) {
    const L = look, r = rng(L.seed), base: Base = L.base ?? (L.female ? (L.height > 1.5 ? 'woman' : 'girl') : L.beard || L.height > 1.63 ? 'man' : 'boy'), B = H.bodies[base], x = this.x, j = this.j, pk = L.lead ? packOf(L.lead, L.age ?? 14) : undefined;
    const J = (n: string) => (pk ? (n.startsWith('knuckle') ? new Vector3(...(pk.knuck as [number, number, number][])[n.endsWith('L') ? 0 : 1]) : new Vector3(...pk.joints[pk.bones.indexOf(n)])) : new Vector3(...B.j[n]).multiplyScalar(0.1)), order = pk ? [...pk.bones, 'eyeL', 'eyeR'] : H.bones; const body = new Group(); this.root.add(body); body.scale.setScalar((L.height * 1.1) / (B.h / 10)); body.scale.x *= 0.5 + 0.5 * L.width / (L.female ? 0.98 : 1.14); body.scale.z = body.scale.x; if (pk) body.scale.setScalar(this.size = (L.height * 1.1) / (pk.h as number)); this.k = J('hips').y / 0.86;
    // Each joint is a straight-limbed frame the poses are written in, with a bone inside it that remembers how the body was sculpted.
    const bones: Bone[] = [], inv: Matrix4[] = []; const joint = (n: string, parent: Object3D, at: Vector3, align = new Quaternion()) => { const g = new Group(); g.position.copy(at); g.rotation.order = 'YXZ'; parent.add(g); const b = new Bone(); b.quaternion.copy(align); g.add(b); const i = order.indexOf(n); bones[i] = b; const w = n.startsWith('eye') ? eye(n) : J(n); inv[i] = new Matrix4().makeTranslation(-w.x, -w.y, -w.z); x[n] = g; return g; };
    const eye = (n: string) => { const e = pk!.eye as number[]; return new Vector3(n === 'eyeL' ? e[0] : -e[0], e[1], e[2]); };
    if (pk) joint('root', body, J('root')); const dir = (a: string, b: string) => J(b).sub(J(a)), down = (a: string, b: string) => new Quaternion().setFromUnitVectors(dir(a, b).normalize(), DOWN);
    const hips = joint('hips', body, J('hips')), spine = joint('spine', hips, dir('hips', 'spine')), chest = joint('chest', spine, dir('spine', 'chest')), neck = joint('neck', chest, dir('chest', 'neck')), head = joint('head', neck, dir('neck', 'head'));
    Object.assign(j, { hips, spine, head }); if (pk) for (const n of ['eyeL', 'eyeR']) joint(n, head, eye(n).sub(J('head')));
    for (const S of ['L', 'R'] as const) {
      const clav = joint('clav' + S, chest, dir('chest', 'clav' + S)), qa = down('arm' + S, 'fore' + S), qf = down('fore' + S, 'hand' + S), arm = joint('arm' + S, clav, dir('clav' + S, 'arm' + S), qa), fore = joint('fore' + S, arm, new Vector3(0, -dir('arm' + S, 'fore' + S).length(), 0), qf), hand = joint('hand' + S, fore, new Vector3(0, -dir('fore' + S, 'hand' + S).length(), 0), qf);
      const v = (a: string, b: string) => dir(a + S, b + S).applyQuaternion(qf), fin = joint('fin' + S, hand, v('hand', 'fin'), qf), tip = joint('tip' + S, fin, v('fin', 'tip'), qf), th = joint('thumb' + S, hand, v('hand', 'thumb'), qf), ax = J('knuckle' + S).applyQuaternion(qf).normalize(), inward = S === 'L' ? -1 : 1;
      if (v('fin', 'tip').applyAxisAngle(ax, 0.4).x * inward < v('fin', 'tip').x * inward) ax.negate(); this.grip.push({ o: fin, ax, q: 1.25 }, { o: tip, ax, q: 1.7 }, { o: th, ax, q: 0.35 });
      const h = S === 'R' ? this.hand : this.handL; h.position.copy(v('hand', 'fin')).multiplyScalar(0.92); h.position.x += inward * 0.028; hand.add(h);
      const leg = joint('leg' + S, hips, dir('hips', 'leg' + S), down('leg' + S, 'shin' + S)), shin = joint('shin' + S, leg, new Vector3(0, -dir('leg' + S, 'shin' + S).length(), 0), down('shin' + S, 'foot' + S)); joint('foot' + S, shin, new Vector3(0, -dir('shin' + S, 'foot' + S).length(), 0)); if (pk) { for (const n of ['skF', 'skB']) joint(n + S, hips, dir('hips', 'leg' + S)); for (const n of ['leg', 'shin', 'foot']) this.bone[n + S] = J(n + S); }
      Object.assign(j, { ['arm' + S]: arm, ['fore' + S]: fore, ['leg' + S]: leg, ['shin' + S]: shin });
    }
    const sk = new Skeleton(bones, inv), ball0 = new Sphere(new Vector3(0, 0.85, 0), 1.7), put = (g: BufferGeometry, m: Material, shadow = true) => { const s = new SkinnedMesh(g, m); s.bind(sk, new Matrix4()); s.boundingSphere = ball0; s.castShadow = shadow; s.receiveShadow = true; body.add(s); return s; };
    if (pk) { this.lead = new Lead(L.lead!, L.age ?? 14, pk, put); this.rough = this.lead.far; this.rough.visible = false; this.stand = shade(this.rough); this.fine = [...this.lead.fine]; for (const q of this.fine) q.castShadow = false; }
    else {
      const drift = L.base ? 0 : 0.12 + r() * 0.62; this.face = put(bodyGeo(base, drift, L.seed), skinMat(base, L.skin, !!L.ochre, L.beard && L.height < 1.68, L.hair));
      const on = clothe(base, L), W0 = wear(L); put(on.cloth, clothMat(W0.paint)); if (on.fur) thin(put(on.fur, coat(), false));
      const styles = Object.keys(B.hair).filter((h) => !h.startsWith('@')), style = L.style && B.hair[L.style] ? L.style : L.tied ? styles.find((s) => s.startsWith('ponytail')) ?? styles[1] : styles[Math.floor(r() * styles.length)];
      const sx = L.female ? 'f' : 'm'; if (!W0.hood) { put(hairGeo(base, style), hairMat(style, L.hair)); if (L.hairLen) put(maneGeo(base, L.hair, L.tied ? 0.09 : L.hairLen, L.tied ? 0.2 : L.female ? 0.6 : 0.95, L.seed, !L.female), furMat()); }
      put(hairGeo(base, '@eyes'), smallMat('eye_' + sx), false); this.brow = put(hairGeo(base, L.female ? '@browf' : '@brow'), smallMat('brow_' + sx, L.hair), false); if (L.female) put(hairGeo(base, '@lash'), smallMat('lash'), false); if (L.beard && L.height >= 1.68) put(beardGeo(base, L.hair, 0.5), furMat(), false);
      this.rough = put(lightGeo(base, L.seed + JSON.stringify(W0) + L.height, on.cloth, L.skin, L.hair, W0.hood ? null : style), plain()); this.rough.visible = false; this.stand = shade(this.rough);
    }
    const W = L.width;
    if (L.ochre && !pk) { const nk = new Mold(), e = J('neck'); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27; nk.add(ball(Math.sin(a) * 0.082, -0.035 - Math.cos(a) * 0.05, Math.cos(a) * 0.088 + 0.028, 0.0085, 0.014, 0.007, 6), i === 4 ? '#a63d1c' : '#e6dcc4'); } const m = nk.build(0.2); m.position.copy(e).sub(J('chest')); chest.add(m); }
    if (!pk) { const pouch = new Mold().add(ball(0, 0, 0, 0.055, 0.07, 0.036), '#5b3f28').add(ball(0, 0.045, 0.012, 0.05, 0.02, 0.034), '#3a2718').build(0.4); pouch.position.set(0.15, 0.03, 0.085); pouch.castShadow = false; hips.add(pouch);
    this.fine = [...body.children.filter((q) => q !== this.rough && (q as Mesh).isMesh), pouch]; for (const q of this.fine) q.castShadow = false; }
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
    if (pk) { this.stick = makeTorch(); this.handL.add(this.stick); this.stick.visible = false; this.pack = makeBundle(); chest.add(this.pack); this.pack.position.set(0, -0.01, 0.25); this.pack.visible = false; }
    this.root.traverse((o) => this.own.add(o));
  }
  /** Things others have tied on (a splint, a strip of hide) go over to the body that takes this one's place. */
  handOn(to: HumanModel) { for (const k of Object.keys(this.j) as J[]) for (const o of [...this.j[k].children]) if (!this.own.has(o)) to.j[k].add(o); to.mood = this.mood; to.talk = this.talk; to.cloak.visible = this.cloak.visible; to.root.visible = this.root.visible; to.root.position.copy(this.root.position); to.root.rotation.copy(this.root.rotation); this.lead?.free(); }

  /** Blend the whole skeleton toward whatever the actor is doing. */
  animate(dt: number, speed: number, p: Pose) {
    const j = this.j; this.t += dt;
    const run = clamp((speed - 2.2) / 3), mv = clamp(speed / 1.4);
    this.ph += dt * (speed < 0.1 ? 0 : 3.4 + speed * 1.55);
    if (this.lead) { speed = this.stride(dt, speed); const r = this.root.position; this.aloft = !p.deck && !p.swim && p.hop === undefined && !p.down && r.y - ground(r.x, r.z) > 0.2 && r.y > -0.3; } const s = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(this.t * 1.7) * 0.02;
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
    if (p.carry) { aL = [-0.75, 0, -0.15]; aR = [-0.75, 0, 0.15]; fL = fR = -1.05; if (this.lead && p.load) { aL = [0.45, 0, 0.12]; aR = [0.45, 0, -0.12]; fL = fR = -1.25; lean += 0.22; } }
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
    if (this.lead && p.sit) hipY = 0.165; if (this.aloft) { lt = [-1.15, -1.15]; kn = [1.25, 1.25]; aL = [-1.25, 0.25, 0.05]; aR = [-1.25, -0.25, -0.05]; fL = fR = -0.55; lean = 0.18; } let tip = p.down ? this.lead ? -1.52 : -1.45 : 0, ds = 0; if (this.lead && p.down) hipY = 0.105;
    if (p.swim && !p.down) { const w = this.t * (3 + speed * 1.6), a = Math.sin(w), b = Math.cos(w); hipY = 0.36 + Math.sin(this.t * 1.9) * 0.03; tip = mv > 0.25 ? 1.22 : 0.35; lean = 0; headX = mv > 0.25 ? -0.85 : -0.2; aL = [-2.35 + a * 0.65, 0, 0.25 + b * 0.2]; aR = [-2.35 - a * 0.65, 0, -0.25 + b * 0.2]; if (mv <= 0.25) { const k = Math.sin(this.t * 2.6); aL = [-1.15 + k * 0.12, 0, 0.5 + k * 0.3]; aR = [-1.15 + k * 0.12, 0, -0.5 - k * 0.3]; fL = fR = -0.5; } fL = -0.75 - b * 0.55; fR = -0.75 + b * 0.55; const q = Math.sin(this.t * 7) * 0.3; lt = [q, -q]; kn = [0.35 - q * 0.6, 0.35 + q * 0.6]; roll = a * 0.06; }
    if (p.dodgeT !== undefined && p.dodgeT < 0.55) { const t = p.dodgeT / 0.55; ds = Math.sin(t * Math.PI); hipY -= ds * 0.42; if (this.lead) hipY -= 0.27 * Math.exp(-(((t - 0.74) / 0.15) ** 2)); lean += ds * 1.0; tip = t * Math.PI * 2; lt = [-1.7 * ds, -1.6 * ds]; kn = [2 * ds, 2 * ds]; aL = [-1.1, 0, 0]; aR = [-1.1, 0, 0]; }
    j.hips.position.y = damp(j.hips.position.y, hipY * this.k, 16, dt);
    const hr = j.hips.rotation;
    if (ds) hr.x = tip; else { if (hr.x > Math.PI) hr.x -= Math.PI * 2; hr.x = damp(hr.x, tip, 8, dt); }
    hr.y = damp(hr.y, -spineY * 0.35, k, dt); hr.z = damp(hr.z, roll + s * 0.03 * mv, k, dt);
    const ex = (n: string, rx: number, ry = 0, rz = 0, kk = k) => { const q = this.x[n].rotation; q.x = damp(q.x, rx, kk, dt); q.y = damp(q.y, ry, kk, dt); q.z = damp(q.z, rz, kk, dt); };
    set('spine', (lean + br) * 0.5, spineY * 0.45, -s * 0.03 * mv); ex('chest', (lean + br) * 0.5, spineY * 0.55, -s * 0.02 * mv); ex('neck', headX * 0.45, headY * 0.4, 0, 9); set('head', headX * 0.55, headY * 0.6, 0, 9);
    // Feet stay flat while they carry weight and roll through at the toe; hands close on what they hold.
    for (const [S, i] of [['L', 0], ['R', 1]] as const) { const flat = -(lt[i] + kn[i]), lift = clamp(kn[i] - 0.35); ex('foot' + S, p.down ? 0.4 : lerp(flat, 0.35, lift * mv), 0, 0, 18); ex('clav' + S, 0, 0, 0); }
    const hold = this.spearHand.visible || p.aim || p.torch || (p.carry && !this.lead) ? 1 : p.carry ? 0.5 : 0.28; this.curl = damp(this.curl, hold, 12, dt); { const tw = this.lead && hold < 0.3 && !p.reach && p.point == null ? 0.6 : 0; ex('handL', 0, -tw); ex('handR', 0, tw); } for (const q of this.grip) q.o.quaternion.setFromAxisAngle(q.ax, q.q * this.curl);
    if (this.lead) this.feel(dt, p, run); else {
    this.blinkT -= dt; if (this.blinkT < -0.14) this.blinkT = 1.8 + Math.random() * 3.6; const mi = this.face.morphTargetInfluences!; mi[0] = p.down ? 1 : this.blinkT < 0 ? Math.max(0.1, Math.sin((-this.blinkT / 0.14) * Math.PI)) : 0.1; this.talk -= dt; mi[1] = this.talk > 0 ? 0.28 + 0.26 * Math.sin(this.t * 13) + 0.16 * Math.sin(this.t * 21.7) : damp(mi[1], 0, 14, dt);
    const m0 = this.mood ? MOODS[this.mood] : p.stagger ? MOODS.afraid : p.aim || (p.jabT ?? 9) < 0.5 || (p.throwT ?? 9) < 0.5 ? MOODS.stern : p.sit ? ([0.45, 0, 0, 0] as const) : run > 0.6 ? ([0, 0.35, 0, 0] as const) : MOODS.calm, bi = this.brow.morphTargetInfluences!, say = this.talk > 0 ? Math.max(0, Math.sin(this.t * 2.6)) * 0.45 : 0;
    for (let i = 0; i < 4; i++) mi[i + 2] = bi[i + 2] = p.down ? 0 : damp(mi[i + 2], Math.min(1.1, m0[i] + (i === 2 ? say : 0)), 7, dt);
    }
    set('armL', ...aL, kArm); set('armR', ...aR, kArm); set('foreL', fL, 0, 0, kArm); set('foreR', fR, 0, 0, kArm);
    set('legL', lt[0]); set('legR', lt[1]); set('shinL', kn[0]); set('shinR', kn[1]); if (this.lead) this.tread(dt, p, run);
    if (this.lead && this.spearHand.visible) this.level(dt, p); else this.spearHand.rotation.x = damp(this.spearHand.rotation.x, spear, 18, dt);
  }
  /** The step comes from how fast the ground really goes by, whichever way they face. */
  private stride(dt: number, speed: number) {
    const G = this.gait, r = this.root, k = Math.min(1, dt * 12), dx = r.position.x - G.at.x, dz = r.position.z - G.at.z, a = r.rotation.y; G.at.copy(r.position); if (Math.hypot(dx, dz) > 1.2 || !G.live) { G.live = true; G.vx = 0; G.vz = speed; }
    else { const x = dx / Math.max(dt, 1e-3), z = dz / Math.max(dt, 1e-3), moved = Math.hypot(x, z) > 0.02 || speed < 0.1; G.vx = lerp(G.vx, moved ? x * Math.cos(a) - z * Math.sin(a) : 0, k); G.vz = lerp(G.vz, moved ? x * Math.sin(a) + z * Math.cos(a) : speed, k); }
    const v = Math.min(9, Math.hypot(G.vx, G.vz)); if (v > 0.06) G.ph = (G.ph + dt * this.beat(v)) % 1; this.ph = (G.ph + 0.25) * Math.PI * 2; return speed < 0.05 ? 0 : speed;
  }
  /** Strides a second. */
  private beat(v: number) { return (1 + 0.32 * Math.min(v, 2) + 0.13 * Math.max(0, v - 2)) / Math.sqrt(this.size); }
  /** Feet that stay where they are put: each is given a place on the ground, and the leg is bent to reach it. */
  private tread(dt: number, p: Pose, run: number) {
    const G = this.gait, on = !(this.aloft || p.swim || p.hop !== undefined || p.down || (p.dodgeT !== undefined && p.dodgeT < 0.55)); G.ik = damp(G.ik, on ? 1 : 0, on ? 16 : 30, dt); const j = this.j, h = j.hips, z = this.size, v = Math.hypot(G.vx, G.vz), go = clamp((v - 0.06) / 0.35), beta = lerp(0.62, 0.31, run), half = (beta * v) / this.beat(Math.max(v, 0.1)) / 2 / z, ux = v > 0.01 ? G.vx / v : 0, uz = v > 0.01 ? G.vz / v : 1;
    const land = on && !p.deck && !p.sit ? 1 : 0, r = this.root, ca = Math.cos(r.rotation.y), sa = Math.sin(r.rotation.y), y0 = r.position.y, want = [0, 0], T: Vector3[] = [], pitch = [0, 0]; const hq = h.quaternion.clone().invert();
    for (const [S, i, sg] of [['L', 0, 1], ['R', 1, -1]] as const) {
      const f = this.bone['foot' + S], ph = (G.ph + i * 0.5) % 1; let fx = sg * 0.082, fz = 0.006, fy = f.y;
      if (p.sit) { fz = i ? 0.25 : 0.33; fx = sg * 0.1; } else if (p.aim || (p.throwT ?? 9) < 0.45) { fz += i ? -0.15 : 0.17; fx *= 1.25; } else if ((p.jabT ?? 9) < 0.42) fz += i ? -0.17 : 0.2; else if (p.crouch) fz += (i ? -0.12 : 0.14) * (1 - go * 0.6); else fz += (i ? -0.02 : 0.025) * (1 - go);
      if (go > 0 && !p.sit) {
        let q: number, up = 0; if (ph < beta) { const t = ph / beta; q = 1 - 2 * t - run * 0.25; const e = smooth(0.62, 1, t); pitch[i] = e * lerp(0.55, 0.8, run) - (1 - smooth(0, 0.18, t)) * lerp(0.22, 0.05, run); } else { const t = (ph - beta) / (1 - beta); q = -1 + 2 * smooth(0, 1, t) - run * 0.25; up = Math.sin(Math.PI * Math.pow(t, 0.8)) * lerp(0.055, 0.2, run) * (0.4 + 0.6 * go); pitch[i] = lerp(lerp(0.55, 0.8, run) * (1 - smooth(0, 0.55, t)), -lerp(0.22, 0.05, run), smooth(0.6, 1, t)) + run * 0.5 * Math.sin(Math.PI * t); }
        // Rolling up on to the ball of the foot: the ball stays, the ankle rises over it.
        const e = Math.max(0, pitch[i]) * go; fy += up * go + Math.sin(e) * 0.085; fz += (1 - Math.cos(e)) * 0.085 + q * half * uz * go; fx = lerp(fx, sg * lerp(0.07, 0.04, run), go) + q * half * ux * go; pitch[i] *= go;
      }
      if (land) want[i] = clamp((ground(r.position.x + (fx * ca + fz * sa) * z, r.position.z + (fz * ca - fx * sa) * z) - y0) / z, -0.3, 0.3); G.y[i] = damp(G.y[i], want[i], 22, dt); T.push(new Vector3(fx, fy + G.y[i], fz));
    }
    // On a slope the hips come down to the lower foot; they never sink so far that a leg folds.
    const low = (Math.min(0, G.y[0], G.y[1]) - (p.sit ? 0 : go * lerp(0.03, 0.05, run))) * G.ik; h.position.y += low - this.sunk; this.sunk = low; const s = this.x;
    for (const [S, i] of [['L', 0], ['R', 1]] as const) {
      const A = this.bone['leg' + S], K = this.bone['shin' + S], F = this.bone['foot' + S], l1 = A.distanceTo(K), l2 = K.distanceTo(F), leg = j[('leg' + S) as J], shin = j[('shin' + S) as J], foot = s['foot' + S], d = T[i].sub(h.position).applyQuaternion(hq).sub(leg.position), D = clamp(d.length(), 0.12, (l1 + l2) * 0.998), k = Math.acos(clamp((D * D - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)); d.setLength(D);
      const Y = l1 + l2 * Math.cos(k), b = Math.asin(clamp(d.x / Y, -0.9, 0.9)), y1 = -Math.cos(b) * Y, z1 = -l2 * Math.sin(k); let a = Math.atan2(d.z, d.y) - Math.atan2(z1, y1); while (a > 1.7) a -= Math.PI * 2; while (a < -4.5) a += Math.PI * 2;
      const w = G.ik; leg.rotation.x = lerp(leg.rotation.x, a, w); leg.rotation.z = lerp(leg.rotation.z, b, w); shin.rotation.x = lerp(shin.rotation.x, k, w); if (this.aloft) leg.rotation.z = (i ? -1 : 1) * 0.5; foot.rotation.x = lerp(foot.rotation.x, -(a + k) - h.rotation.x + pitch[i], w); foot.rotation.z = lerp(foot.rotation.z, -b - h.rotation.z, w);
      // The skirt: a thigh coming up carries the front of it, a leg going back pushes the back, and it never swings through.
      const L = leg.rotation.x, f = s['skF' + S].rotation, g = s['skB' + S].rotation; f.x = damp(f.x, L < 0 ? L * 0.96 : L * 0.3, 26, dt); g.x = damp(g.x, p.sit ? 0.3 : L > 0 ? L * 0.95 : L * 0.1 + (p.crouch ? 0.25 : 0), 26, dt); f.z = g.z = leg.rotation.z * 0.5; s['skB' + S].scale.y = damp(s['skB' + S].scale.y, p.sit ? 0.5 : 1, 12, dt);
    }
  }
  private sunk = 0; private way = 0.5;
  /** The spear lies the way it is meant, whatever the wrist is doing: up and forward in the hand, level when it is meant for somebody. */
  private level(dt: number, p: Pose) {
    const jab = (p.jabT ?? 9) < 0.42; this.way = damp(this.way, p.aim ? Math.PI / 2 - (p.pitch ?? 0) : jab ? 1.62 : 0.42, 20, dt); this.root.updateWorldMatrix(true, true);
    this.spearHand.quaternion.copy(this.hand.getWorldQuaternion(Q1).invert()).multiply(this.root.getWorldQuaternion(Q2)).multiply(Q3.setFromAxisAngle(RIGHT, this.way));
  }
  /** What the face does: blinking, talking, looking about, and a mood that follows the body unless a scene holds one. */
  private feel(dt: number, p: Pose, run: number) {
    const l = this.lead!, f = this.now, him = l.who === 'neander'; this.blinkT -= dt; if (this.blinkT < -0.15) this.blinkT = 1.8 + Math.random() * 3.6; this.talk -= dt;
    const m = this.mood ? MOODS[this.mood] : p.stagger ? MOODS.afraid : p.aim || (p.jabT ?? 9) < 0.5 || (p.throwT ?? 9) < 0.5 ? MOODS.stern : p.sit ? ([0.45, 0, 0, 0] as const) : run > 0.6 ? ([0.05, 0.35, 0, 0] as const) : ([0.18, 0, 0, 0] as const), say = this.talk > 0 ? Math.max(0, Math.sin(this.t * 2.6)) * 0.4 : 0, still = p.down ? 0 : 1;
    const to: Record<string, number> = { smile: (m[0] * (him ? 0.75 : 0.85) - m[1] * 0.35) * still, raise: (m[2] + say - m[1] * 0.75) * still, worry: (m[3] - m[1] * 0.6) * still, open: (m === MOODS.afraid ? 0.22 : 0) + (this.talk > 0 ? 0.26 + 0.24 * Math.sin(this.t * 13) + 0.14 * Math.sin(this.t * 21.7) : 0), round: this.talk > 0 ? Math.max(0, Math.sin(this.t * 7.3)) * 0.35 : 0 }; for (const k of Object.keys(to)) { f[k] = damp(f[k] ?? 0, to[k], k === 'open' || k === 'round' ? 18 : 7, dt); l.set(k, f[k]); }
    const d = this.dart; if ((d[2] -= dt) < 0) { d[2] = 0.7 + Math.random() * 1.8; d[0] = (Math.random() - 0.5) * 0.16; d[1] = (Math.random() - 0.5) * 0.07; } for (const e of ['eyeL', 'eyeR']) { const r = this.x[e].rotation; r.y = damp(r.y, d[0] + this.gaze * 0.25, 22, dt); r.x = damp(r.x, d[1], 22, dt); }
    l.set('blink', p.down ? 1 : clamp(Math.max(this.blinkT < 0 ? Math.sin((-this.blinkT / 0.15) * Math.PI) : 0, (him ? 0.13 : 0.02) + m[1] * 0.16 - m[2] * 0.1)));
    if (this.pack) this.pack.visible = !!p.carry && !p.load; if (this.stick) { this.stick.visible = !!p.torch && !p.down; if (this.stick.visible) { this.root.updateWorldMatrix(true, true); this.stick.quaternion.copy(this.handL.getWorldQuaternion(new Quaternion()).invert()).multiply(this.root.getWorldQuaternion(new Quaternion())); } }
  }
  private now: Record<string, number> = {};
  /** Far off, the light body; close to, everything. */
  detail(far: boolean) { if (far === this.far) return; this.far = far; for (const q of this.fine) q.visible = !far; this.rough.visible = this.stand.seen = far; }
  headPos(v = new Vector3()) { return this.j.head.getWorldPosition(v).add(new Vector3(0, 0.1, 0)); }
}
