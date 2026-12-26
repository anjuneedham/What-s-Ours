import { BufferAttribute, BufferGeometry, Group, Mesh, Object3D, Vector3 } from 'three';
import { clamp, damp, lerp, noise, rng } from '../core/math';
import { Mold, ball, loft, mix, spike, type Ring } from './mold';

export interface Look {
  height: number; width: number; skin: string; hair: string; hairLen: number; beard: boolean; brow: number; hide: string; hide2: string; female: boolean; seed: number; ochre?: boolean; tied?: boolean;
}
/** Denny: her mother's people gave her dark skin, hair and eyes; her father gave her the brow, the breadth and the rust in her hair. */
const DENNY: Look = { height: 1.42, width: 0.96, skin: '#8a5a3c', hair: '#33190f', hairLen: 0.3, beard: false, brow: 0.45, hide: '#a5794b', hide2: '#6d4a2c', female: true, seed: 3 };
const NEANDER: Look = { height: 1.48, width: 1.1, skin: '#c4916b', hair: '#8a3f1b', hairLen: 0.2, beard: false, brow: 0.7, hide: '#6f5a45', hide2: '#46362a', female: false, seed: 8 };
/** They grow up over the story: one look per year, from fourteen to seventeen. */
export const GROW: [Look, Look][] = [
  [DENNY, NEANDER],
  [{ ...DENNY, height: 1.5, width: 1, hairLen: 0.35, brow: 0.52, ochre: true }, { ...NEANDER, height: 1.55, width: 1.15, hairLen: 0.23, brow: 0.8 }],
  [{ ...DENNY, height: 1.56, width: 1.03, hairLen: 0.4, brow: 0.6, ochre: true, tied: true, hide: '#94704a' }, { ...NEANDER, height: 1.61, width: 1.2, hairLen: 0.26, brow: 0.9, hide: '#7a5f42' }],
  [{ ...DENNY, height: 1.6, width: 1.05, hairLen: 0.44, brow: 0.66, ochre: true, tied: true, hide: '#8a6540', hide2: '#4f3522' }, { ...NEANDER, height: 1.66, width: 1.24, hairLen: 0.29, brow: 1, beard: true, hide: '#6b523a' }],
];

export function makeSpear() {
  const m = new Mold();
  m.add(loft([[0, -0.95, 0, 0.012], [0.006, -0.4, 0, 0.018], [-0.004, 0.3, 0, 0.019], [0, 0.85, 0, 0.016], [0, 1.0, 0, 0.012]], 6), (_x, y) => mix('#8a6a44', '#c2a070', 0.5 + noise(y * 9, 2) * 0.5));
  m.add(loft([[0, 0.98, 0, 0.013], [0, 1.08, 0, 0.012], [0, 1.2, 0, 0.001]], 6), '#2c211a');
  const s = m.build(0.3); s.name = 'spear'; return s;
}

type J = 'hips' | 'spine' | 'head' | 'armL' | 'armR' | 'foreL' | 'foreR' | 'legL' | 'legR' | 'shinL' | 'shinR';
export type Pose = { aim?: boolean; throwT?: number; jabT?: number; dodgeT?: number; down?: boolean; sit?: boolean; point?: number | null; crouch?: boolean; reach?: boolean; carry?: boolean; stagger?: boolean; torch?: boolean; pitch?: number };

const curve = (p: number[][], y: number) => { let i = 0; while (i < p.length - 2 && y > p[i + 1][0]) i++; const t = clamp((y - p[i][0]) / (p[i + 1][0] - p[i][0])); return lerp(p[i][1], p[i + 1][1], t * t * (3 - 2 * t) * 0.5 + t * 0.5); };
const FRONT = [[0, 0.055], [0.012, 0.08], [0.035, 0.084], [0.06, 0.09], [0.09, 0.086], [0.13, 0.084], [0.16, 0.088], [0.19, 0.078], [0.22, 0.052], [0.24, 0.022], [0.252, 0]];
const BACK = [[0, 0.0], [0.03, 0.045], [0.07, 0.082], [0.11, 0.108], [0.15, 0.118], [0.19, 0.11], [0.22, 0.082], [0.24, 0.045], [0.252, 0]];
const WIDE = [[0, 0.03], [0.012, 0.044], [0.035, 0.058], [0.07, 0.068], [0.11, 0.075], [0.15, 0.08], [0.18, 0.079], [0.21, 0.066], [0.235, 0.042], [0.252, 0]];
/** One continuous sculpted head: long low skull, forward face, heavy brow, broad nose. */
function headAt(y: number, f: number, b: number, v: Vector3) {
  const c = Math.cos(f), s = Math.sin(f), w = curve(WIDE, y);
  const x = Math.sign(s) * Math.abs(s) ** 0.92 * w; let z = c > 0 ? c ** 0.72 * curve(FRONT, y) : -((-c) ** 0.9) * curve(BACK, y);
  if (c > 0) {
    const g = (x0: number, y0: number, sx: number, sy: number, a: number) => a * (Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2) + (x0 ? Math.exp(-(((x + x0) / sx) ** 2) - ((y - y0) / sy) ** 2) : 0));
    z += c ** 0.4 * (g(0, 0.094, 0.0125 + b * 0.003, 0.0125, 0.027) + g(0, 0.122, 0.0095, 0.021, 0.018) + g(0.0155 + b * 0.002, 0.088, 0.007, 0.008, 0.012)
      + g(0.032, 0.159, 0.026, 0.0095, 0.004 + b * 0.009) + g(0, 0.158, 0.02, 0.01, 0.003 + b * 0.004) - g(0.034, 0.136, 0.016, 0.0095, 0.013) + g(0.05, 0.104, 0.016, 0.014, 0.008)
      + g(0, 0.0605, 0.021, 0.005, 0.0042) + g(0, 0.048, 0.018, 0.005, 0.0042) - g(0, 0.0545, 0.024, 0.0028, 0.004) - g(0, 0.037, 0.02, 0.005, 0.004) + g(0, 0.018, 0.018, 0.01, 0.005));
  }
  return v.set(x, y, z);
}

export class HumanModel {
  root = new Group();
  j = {} as Record<J, Object3D>;
  hand = new Object3D(); handL = new Object3D();
  spearHand = makeSpear(); spearWrap = makeSpear();
  cloak: Mesh;
  private ph = 0; private t = Math.random() * 9;
 

  constructor(readonly look: Look) {
    const L = look, W = L.width, r = rng(L.seed), j = this.j;
    const grp = (n: J, parent: Object3D, x: number, y: number, z: number) => { const g = new Group(); g.position.set(x, y, z); parent.add(g); g.rotation.order = 'YXZ'; j[n] = g; return g; };
    const sk = L.skin, dark = '#' + mix(L.skin, '#2a120a', 0.35).getHexString(), pale = '#' + mix(L.skin, '#ffd9b8', 0.2).getHexString();
    const hide = (_x: number, y: number, z: number) => mix(L.hide, L.hide2, 0.5 + noise(y * 11 + z * 6, z * 9 + L.seed) * 0.9);
    const body = new Group(); this.root.add(body); body.scale.setScalar(L.height / 1.6);

    const hips = grp('hips', body, 0, 0.86, 0);
    const pel = new Mold();
    pel.add(loft([[0, -0.1, 0, 0.1 * W, 0.09], [0, 0, 0, 0.165 * W, 0.125], [0, 0.1, 0, 0.15 * W, 0.115], [0, 0.2, 0, 0.135 * W, 0.105]], 12), sk);
    // Hide wrap with a ragged hem.
    const wrap = loft([[0, 0.17, 0, 0.152 * W, 0.128], [0, 0.05, 0, 0.187 * W, 0.155], [0, -0.14, 0.005, 0.212 * W, 0.182], [0, -0.34, 0.005, 0.226 * W, 0.2], [0, -0.33, 0.005, 0.2 * W, 0.175]], 18);
    const wp = wrap.attributes.position;
    for (let i = 18 * 3; i < 18 * 5; i++) wp.setY(i, wp.getY(i) + Math.sin(i * 2.7) * 0.035 + Math.sin(i * 1.1) * 0.03);
    wrap.computeVertexNormals(); pel.add(wrap, hide);
    pel.add(loft([[0, 0.12, 0, 0.176 * W, 0.148], [0, 0.155, 0, 0.17 * W, 0.142]], 14), '#3a2718');
    pel.add(ball(0.17 * W, 0.08, 0.08, 0.05, 0.07, 0.04), '#5b3f28');
    hips.add(pel.build(0.45));

    const spine = grp('spine', hips, 0, 0.17, 0);
    const tor = new Mold();
    const sh = L.female ? 0.168 : 0.19;
    tor.add(loft([[0, -0.03, 0, 0.132 * W, 0.1], [0, 0.1, 0.005, 0.142 * W, 0.112], [0, 0.23, 0.01, 0.168 * W, 0.128], [0, 0.33, 0, sh * W, 0.122], [0, 0.4, -0.012, 0.145 * W, 0.095], [0, 0.43, -0.014, 0.082 * W, 0.075], [0, 0.5, 0.002, 0.064 * W, 0.066]], 14), sk);
    const top = loft([[0, 0.02, 0, 0.143 * W, 0.114], [0, 0.12, 0.006, 0.156 * W, 0.128], [0, 0.24, 0.016, 0.182 * W, 0.15], [0, 0.32, 0.008, (sh + 0.013) * W, 0.14], [0, 0.375, -0.004, 0.166 * W, 0.115], [0, 0.4, -0.01, 0.12 * W, 0.092]], 16);
    if (!L.female) { const p = top.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.04 && p.getY(i) > 0.27) { p.setY(i, p.getY(i) - 0.05 - (p.getX(i)) * 0.5); p.setX(i, p.getX(i) * 0.93); p.setZ(i, p.getZ(i) * 0.94); } top.computeVertexNormals(); }
    tor.add(top, hide);
    // Fur collar and lacing.
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, x = Math.sin(a) * 0.13 * W, z = Math.cos(a) * 0.098 - 0.008; if (!L.female && x > 0.05) continue; tor.add(spike([x, 0.4, z], [x * 1.45, 0.35 - r() * 0.05, z * 1.5], 0.026), mix(L.hide2, '#c9a87a', r() * 0.55).getStyle()); }
    if (L.ochre) { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.24; tor.add(ball(Math.sin(a) * 0.115, 0.385 - Math.cos(a) * 0.045, Math.cos(a) * 0.112 + 0.012, 0.011, 0.016, 0.008, 6), i === 3 ? '#a63d1c' : '#e6dcc4'); } }
    spine.add(tor.build(0.42));

    const head = grp('head', spine, 0, 0.462, 0.004); head.scale.setScalar(1.1);
    const hd = new Mold(), b = L.brow;
    const skull = (grow: number, keep: (x: number, y: number, z: number) => boolean) => {
      const R = 64, S = 60, pos: number[] = [], idx: number[] = [], v = new Vector3();
      for (let i = 0; i <= R; i++) for (let k = 0; k < S; k++) {
        const u = (k / S) * 2 - 1, f = Math.sign(u) * Math.PI * Math.abs(u) ** 1.5; headAt((i / R) * 0.252, f, b, v);
        const g = keep(v.x, v.y, v.z) ? grow : grow ? -0.012 : 0, l = Math.hypot(v.x, v.y - 0.13, v.z) || 1;
        pos.push(v.x * (1 + g / l), v.y + ((v.y - 0.13) * g) / l, v.z * (1 + g / l));
      }
      for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const q = (k + 1) % S, A = i * S + k, B = i * S + q; idx.push(A, B, A + S, B, B + S, A + S); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const lip = L.female ? '#74382a' : '#9c5a48', blush = '#a8543a';
    hd.add(skull(0, () => true), (x, y, z) => {
      if (z > 0.06 && Math.abs(x) < 0.031 - Math.abs(y - 0.054) * 1.6 && Math.abs(y - 0.054) < 0.0082) return mix(lip, dark, Math.abs(y - 0.0545) < 0.002 ? 0.9 : 0);
      if (L.ochre && z > 0.03 && Math.abs(x) > 0.036 && Math.abs(x) < 0.07 && (Math.abs(y - 0.107) < 0.0032 || Math.abs(y - 0.092) < 0.0032)) return mix('#a02f14', sk, 0.1);
      const sock = Math.exp(-(((Math.abs(x) - 0.034) / 0.02) ** 2) - ((y - 0.137) / 0.012) ** 2) * (z > 0 ? 1 : 0);
      const ck = Math.exp(-(((Math.abs(x) - 0.046) / 0.02) ** 2) - ((y - 0.1) / 0.016) ** 2) * (z > 0 ? 1 : 0);
      return mix(sk, dark, sock * 0.55 + (y < 0.03 ? 0.4 : 0)).lerp(mix(blush, blush, 0), ck * 0.2);
    });
    for (const s of [-1, 1]) {
      hd.add(ball(s * 0.0335, 0.1335, 0.0655, 0.0145, 0.0115, 0.0135, 12), '#ddd3c2');
      hd.add(ball(s * 0.0332, 0.1335, 0.0752, 0.0072, 0.0078, 0.0046, 10), L.female ? '#2f1a10' : '#5b6440');
      hd.add(ball(s * 0.0332, 0.1337, 0.0788, 0.0034, 0.0037, 0.0018, 8), '#050303');
      hd.add(ball(s * 0.0345, 0.1405, 0.0645, 0.0168, 0.0068, 0.0155, 12), pale);
      hd.add(ball(s * 0.0345, 0.1262, 0.064, 0.0155, 0.0042, 0.0142, 12), sk);
      hd.add(loft([[s * 0.013, 0.1545, 0.0915 + b * 0.004, 0.003, 0.003], [s * 0.034, 0.1605, 0.0885 + b * 0.005, 0.005, 0.0036], [s * 0.06, 0.1545, 0.066, 0.002, 0.002]], 6, 'z'), L.hair);
      hd.add(loft([[s * 0.075, 0.142, 0.0, 0.006, 0.012], [s * 0.084, 0.13, -0.004, 0.007, 0.018], [s * 0.078, 0.105, 0.002, 0.005, 0.009]], 8, 'z'), sk);
    }
    // Hair: a cap that follows the skull, then overlapping locks.
    const hairC = () => mix(L.hair, L.female ? '#7a3a1c' : '#c9702f', r() ** 2 * 0.7).getStyle();
    const line = (x: number, z: number) => (z > 0 ? lerp(0.128, 0.2, clamp(z / 0.055)) : lerp(0.128, 0.05, clamp(-z / 0.09))) + Math.abs(x) * 0.05;
    hd.add(skull(0.0085, (x, y, z) => y > line(x, z)), L.hair);
    const N = L.female ? 92 : 84, hv = new Vector3();
    for (let i = 0; i < N; i++) {
      const f = (r() < 0.5 ? -1 : 1) * lerp(1.25, Math.PI, r() ** 0.8), y0 = lerp(0.12, 0.235, r()); headAt(y0, f, b, hv);
      const back = clamp(-Math.cos(f) * 0.6 + 0.5), len = L.hairLen * (0.5 + r() * 0.5) * (0.35 + back * 0.65), out = L.tied ? 0.9 : 1.22;
      const x1 = hv.x * out * (1 + r() * 0.12), z1 = Math.min(hv.z, 0.02) * (L.tied ? 1.05 : 1.15) - 0.012 - r() * 0.02;
      hd.add(loft([[hv.x * 0.94, y0 + 0.004, hv.z * 0.94, 0.014, 0.01], [hv.x * 1.09 + Math.sign(hv.x) * 0.004, y0 - len * 0.3, hv.z * 1.05 - 0.008, 0.019, 0.011], [x1, y0 - len * 0.72, z1 - 0.004, 0.015, 0.009], [x1 * 0.97, y0 - len, z1, 0.002, 0.002]], 6), hairC());
    }
    // Swept-back locks from the hairline.
    for (let i = 0; i < 21; i++) {
      const f = ((i - 10) / 10) * 1.35, pts: Ring[] = [], bk = Math.PI * Math.sign(f || 1) - f * 0.75;
      for (const [y, a, w] of [[0.196, f, 0.004], [0.222, f, 0.012], [0.246, f, 0.014], [0.246, bk, 0.014], [0.215, bk, 0.013], [0.17, bk, 0.004]]) { headAt(y, a, b, hv); pts.push([hv.x * 1.06, hv.y + (y > 0.24 ? 0.008 : 0), hv.z * 1.07, w, w * 0.75]); }
      hd.add(loft(pts, 6), hairC());
    }
    if (L.tied) { hd.add(loft([[0, 0.12, -0.112, 0.06, 0.03], [0, 0.095, -0.122, 0.056, 0.03]], 10), '#a8482a'); hd.add(spike([0.05, 0.12, -0.12], [0.075, 0.0, -0.135], 0.009), '#e6dcc4'); }
    if (L.beard) for (let i = 0; i < 120; i++) {
      const f = (r() * 2 - 1) * 1.45, y0 = lerp(0.008, 0.045, r()) + Math.abs(f) * 0.038; headAt(y0, f, b, hv); const l = 0.035 + r() * 0.05 * Math.cos(f * 0.8);
      hd.add(loft([[hv.x * 0.95, y0 + 0.006, hv.z * 0.95, 0.007], [hv.x * 1.07, y0 - l * 0.45, hv.z * 1.06, 0.0095, 0.007], [hv.x * 0.96, y0 - l, hv.z * 1.05, 0.0012]], 5), hairC());
    }
    if (L.beard) for (const q of [-1, 1]) for (let i = 0; i < 6; i++) hd.add(loft([[q * 0.003 * i, 0.07, 0.096 - i * 0.0015, 0.004], [q * (0.012 + i * 0.004), 0.066, 0.096 - i * 0.003, 0.005], [q * (0.022 + i * 0.004), 0.046 - i * 0.003, 0.084 - i * 0.003, 0.001]], 5, 'z'), hairC());
    head.add(hd.build(0.3, 0.85));

    for (const s of [-1, 1] as const) {
      const S = s < 0 ? 'R' : 'L';
      const arm = grp(`arm${S}`, spine, s * (sh * W - 0.004), 0.365, -0.008);
      const am = new Mold();
      am.add(loft([[-s * 0.02, 0.058, 0, 0.01], [-s * 0.006, 0.044, 0, 0.036 * W], [0, 0, 0, 0.054 * W, 0.056 * W], [0, -0.09, 0, 0.049 * W, 0.053 * W], [0, -0.2, 0, 0.039 * W], [0, -0.275, 0, 0.036 * W]], 10), sk);
      if (!(s > 0 && !L.female)) am.add(loft([[-s * 0.02, 0.066, 0, 0.012], [-s * 0.006, 0.052, 0, 0.042 * W], [0, 0.005, 0, 0.064 * W, 0.066 * W], [0, -0.075, 0, 0.06 * W, 0.063 * W], [0, -0.07, 0, 0.045 * W]], 10), hide);
      if (L.ochre && s > 0) am.add(loft([[0, -0.15, 0, 0.0465 * W], [0, -0.17, 0, 0.0455 * W]], 10), '#a02f14');
      arm.add(am.build(0.25, 0.8));
      const fore = grp(`fore${S}`, arm, 0, -0.27, 0);
      const fm = new Mold();
      fm.add(loft([[0, 0.02, 0, 0.034 * W], [0, -0.05, 0, 0.041 * W, 0.039 * W], [0, -0.15, 0, 0.032 * W], [0, -0.23, 0, 0.024 * W, 0.022 * W]], 10), sk);
      fm.add(loft([[0, -0.1, 0, 0.043 * W], [0, -0.17, 0, 0.036 * W], [0, -0.21, 0, 0.032 * W]], 10), hide);
      fm.add(loft([[0, -0.22, 0, 0.02, 0.024], [0, -0.26, 0.004, 0.02, 0.038], [0, -0.3, 0.008, 0.018, 0.036], [0, -0.335, 0.016, 0.012, 0.026]], 8), sk);
      fm.add(spike([0, -0.25, 0.03], [-s * 0.012, -0.3, 0.052], 0.013), sk);
      fore.add(fm.build(0.25, 0.8));
      const h = s < 0 ? this.hand : this.handL; h.position.set(0, -0.285, 0.018); fore.add(h);

      const leg = grp(`leg${S}`, hips, s * 0.09 * W, -0.03, 0);
      const lm = new Mold();
      lm.add(loft([[0, 0.05, 0, 0.07 * W, 0.08 * W], [0, -0.06, 0, 0.082 * W, 0.09 * W], [0, -0.22, 0.004, 0.066 * W, 0.074 * W], [0, -0.36, 0.004, 0.05 * W, 0.053 * W], [0, -0.42, 0.004, 0.048 * W]], 12), sk);
      leg.add(lm.build(0.2, 0.8));
      const shin = grp(`shin${S}`, leg, 0, -0.4, 0.002);
      const sm = new Mold();
      sm.add(loft([[0, 0.02, 0.004, 0.047 * W], [0, -0.1, -0.012, 0.054 * W, 0.058 * W], [0, -0.22, -0.006, 0.041 * W], [0, -0.34, 0, 0.033 * W], [0, -0.38, 0, 0.034 * W]], 10), sk);
      sm.add(loft([[0, -0.12, -0.012, 0.062 * W, 0.066 * W], [0, -0.24, -0.006, 0.052 * W], [0, -0.35, 0, 0.049 * W], [0, -0.39, 0.004, 0.052 * W, 0.058 * W]], 10), hide);
      for (const y of [-0.16, -0.24, -0.32]) sm.add(loft([[0, y, -0.008, 0.061 * W, 0.063 * W], [0, y - 0.014, -0.008, 0.06 * W, 0.062 * W]], 10), '#2f2015');
      sm.add(loft([[0, -0.395, -0.055, 0.032, 0.028], [0, -0.39, 0, 0.044, 0.042], [0, -0.402, 0.08, 0.048, 0.03], [0, -0.41, 0.145, 0.04, 0.02], [0, -0.415, 0.17, 0.02, 0.011]], 10), hide);
      shin.add(sm.build(0.4));
    }
    // The great moose cloak: only worn once it has been earned.
    const cl = new Mold();
    const cg = loft([[0, 0.42, -0.02, 0.13 * W, 0.11], [0, 0.37, -0.03, 0.225 * W, 0.15], [0, 0.22, -0.055, 0.245 * W, 0.165], [0, -0.05, -0.085, 0.25 * W, 0.16], [0, -0.42, -0.12, 0.27 * W, 0.16], [0, -0.44, -0.12, 0.24 * W, 0.13]], 20);
    const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i), y = cp.getY(i); if (z > 0.02 && y < 0.34) cp.setXYZ(i, Math.sign(cp.getX(i) || 1) * Math.max(Math.abs(cp.getX(i)), 0.13 * W), y, Math.min(z, 0.03)); if (y < -0.35) cp.setY(i, y + Math.sin(i * 2.3) * 0.04); }
    cg.computeVertexNormals(); cl.add(cg, (_x, y, z) => mix('#4a3222', '#7b5a3c', 0.5 + noise(y * 10, z * 14) * 0.8));
    for (let i = 0; i < 54; i++) { const a = (i / 54) * Math.PI * 2, k = 0.8 + r() * 0.5, x = Math.sin(a) * 0.16 * W, z = Math.cos(a) * 0.12 - 0.02; cl.add(spike([x, 0.4, z], [x * 1.65 * k, 0.33 - r() * 0.09, z * 1.65 * k], 0.034), mix('#2e1f15', '#a08058', r()).getStyle()); }
    this.cloak = cl.build(0.6); this.cloak.visible = false; spine.add(this.cloak);

    this.spearHand.position.set(0, 0, 0); this.spearHand.rotation.x = Math.PI / 2; this.hand.add(this.spearHand); this.spearHand.visible = false;
    this.spearWrap.position.set(-0.2 * W, 0.1, -0.09); this.spearWrap.rotation.set(-0.5, 0, 0.16); this.spearWrap.scale.setScalar(0.82); hips.add(this.spearWrap); this.spearWrap.visible = false;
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
    if (p.stagger) { lean = -0.3; aL = [-0.8, 0, 0.9]; aR = [-0.8, 0, -0.9]; }
    if (p.down) { hipY = 0.16; roll = 0; lean = 0.1; lt = [-0.2, 0.15]; kn = [0.4, 0.25]; aL = [-0.3, 0, 1.0]; aR = [0.1, 0, -0.8]; headX = -0.1; }
    let tip = p.down ? -1.45 : 0, ds = 0;
    if (p.dodgeT !== undefined && p.dodgeT < 0.55) { const t = p.dodgeT / 0.55; ds = Math.sin(t * Math.PI); hipY -= ds * 0.42; lean += ds * 1.0; tip = t * Math.PI * 2; lt = [-1.7 * ds, -1.6 * ds]; kn = [2 * ds, 2 * ds]; aL = [-1.1, 0, 0]; aR = [-1.1, 0, 0]; }
    j.hips.position.y = damp(j.hips.position.y, hipY, 16, dt);
    const hr = j.hips.rotation;
    if (ds) hr.x = tip; else { if (hr.x > Math.PI) hr.x -= Math.PI * 2; hr.x = damp(hr.x, tip, 8, dt); }
    hr.y = damp(hr.y, -spineY * 0.35, k, dt); hr.z = damp(hr.z, roll + s * 0.03 * mv, k, dt);
    set('spine', lean + br, spineY, 0); set('head', headX, headY, 0, 9);
    set('armL', ...aL, kArm); set('armR', ...aR, kArm); set('foreL', fL, 0, 0, kArm); set('foreR', fR, 0, 0, kArm);
    set('legL', lt[0]); set('legR', lt[1]); set('shinL', kn[0]); set('shinR', kn[1]);
    this.spearHand.rotation.x = damp(this.spearHand.rotation.x, spear, 18, dt);
  }
  headPos(v = new Vector3()) { return this.j.head.getWorldPosition(v).add(new Vector3(0, 0.12, 0)); }
}
