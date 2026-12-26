import { Group, Object3D, Vector3 } from 'three';
import { clamp, damp, lerp, noise, rng } from '../core/math';
import { Mold, ball, loft, mix, spike, type Paint, type Ring } from './mold';

export type Kind = 'wolf' | 'hyena' | 'cat' | 'deer' | 'moose' | 'mammoth' | 'calf' | 'bear' | 'lion' | 'horse' | 'rhino';
export interface Stats { hp: number; walk: number; run: number; head: number; body: number; len: number; meat: number; name: string }
export const STATS: Record<Kind, Stats> = {
  wolf: { hp: 90, walk: 1.5, run: 7.4, head: 0.24, body: 0.36, len: 0.4, meat: 1, name: 'Wolf' },
  hyena: { hp: 62, walk: 1.6, run: 6.4, head: 0.28, body: 0.42, len: 0.42, meat: 1, name: 'Cave hyena' },
  cat: { hp: 130, walk: 1.7, run: 8, head: 0.32, body: 0.46, len: 0.5, meat: 2, name: 'Scimitar cat' },
  deer: { hp: 46, walk: 1.2, run: 8.2, head: 0.27, body: 0.42, len: 0.45, meat: 3, name: 'Red deer' },
  moose: { hp: 230, walk: 1.4, run: 8.6, head: 0.46, body: 0.78, len: 0.8, meat: 5, name: 'Broad-fronted moose' },
  bear: { hp: 495, walk: 1.3, run: 7, head: 0.38, body: 0.68, len: 0.65, meat: 5, name: 'Cave bear' },
  lion: { hp: 210, walk: 1.7, run: 8.4, head: 0.36, body: 0.54, len: 0.58, meat: 2, name: 'Cave lion' },
  horse: { hp: 66, walk: 1.4, run: 9, head: 0.29, body: 0.5, len: 0.55, meat: 4, name: 'Steppe horse' },
  rhino: { hp: 832, walk: 1.3, run: 8, head: 0.6, body: 1.1, len: 1.0, meat: 7, name: 'Elasmotherium' },
  mammoth: { hp: 1e9, walk: 1.5, run: 7.2, head: 0.95, body: 1.6, len: 1.3, meat: 0, name: 'Steppe mammoth' },
  calf: { hp: 1e9, walk: 1.5, run: 5, head: 0.4, body: 0.7, len: 0.55, meat: 0, name: 'Calf' },
};

interface Shape {
  legTop: number; torso: Ring[]; neckAt: [number, number, number]; neck: Ring[]; headAt: [number, number, number]; head: Ring[];
  legs: { f: [number, number]; b: [number, number]; r: number; foot: number }; tail: Ring[]; tailAt: [number, number, number];
  paint: Paint; legPaint: Paint; fur: number; stride: number; headRest: number;
}

export class BeastModel {
  root = new Group(); body = new Group(); neck = new Group(); head = new Group(); jaw = new Group(); tail = new Group();
  private legs: { up: Object3D; lo: Object3D; front: boolean; ph: number }[] = [];
  trunk: Object3D[] = [];
  /** Centre of the skull, for hit tests. */
  skull = new Object3D();
  private ph = Math.random() * 6; private t = Math.random() * 20;
  private sh: Shape; private flopNow = 0;
  pose = { crouch: 0, headDown: 0, headUp: 0, jaw: 0, lie: 0, flop: 0, rear: 0, limp: 0, trunk: 0, wag: 0, swing: 0 };

  constructor(readonly kind: Kind, seed = 1) {
    const r = rng(seed * 77 + kind.length);
    const sh = (this.sh = SHAPES[kind === 'calf' ? 'mammoth' : kind]);
    this.root.add(this.body); this.body.position.y = sh.legTop;
    const t = new Mold(); t.add(loft(sh.torso, 16), sh.paint);
    this.extras(t, r);
    this.body.add(t.build(sh.fur));
    this.neck.position.set(...sh.neckAt); this.body.add(this.neck); this.neck.rotation.order = 'YXZ'; this.head.rotation.order = 'YXZ';
    const n = new Mold(); n.add(loft(sh.neck, 12), sh.paint); this.neckExtras(n, r); this.neck.add(n.build(sh.fur));
    this.head.position.set(...sh.headAt); this.neck.add(this.head);
    const h = new Mold(); h.add(loft(sh.head, 12), HEADPAINT[kind === 'calf' ? 'mammoth' : kind]); this.headExtras(h, r); this.head.add(h.build(sh.fur * 0.7));
    this.jaw.position.set(0, -sh.head[1][3] * 0.28, 0.02); this.head.add(this.jaw); this.makeJaw();
    this.skull.position.set(0, 0.02, sh.head[Math.min(2, sh.head.length - 1)][2]); this.head.add(this.skull);
    this.tail.position.set(...sh.tailAt); const tl = new Mold(); tl.add(loft(sh.tail, 8), kind === 'horse' ? '#2b1f17' : sh.paint); this.tail.add(tl.build(sh.fur)); this.body.add(this.tail);
    const L = sh.legs, H = sh.legTop, q = L.r;
    for (const [front, side, ph] of [[true, 1, 0], [true, -1, 0.5], [false, 1, 0.5], [false, -1, 0]] as const) {
      const [x, z] = front ? L.f : L.b, up = new Group(), lo = new Group();
      const y0 = -0.02 * H, uL = H * 0.48;
      up.position.set(side * x, y0, z); this.body.add(up);
      const um = new Mold(), lm = new Mold(), P = sh.legPaint;
      const column = this.big;
      if (column) {
        um.add(loft([[0, 0.5, 0, q * 1.05, q * 1.35], [0, 0.1, 0, q * 1.2, q * 1.3], [0, -uL * 0.6, 0, q * 0.95], [0, -uL, 0, q * 0.82]], 12), P);
        lm.add(loft([[0, 0.1, 0, q * 0.82], [0, -H * 0.2, 0, q * 0.74], [0, -H * 0.42, 0, q * 0.8], [0, -H * 0.5, 0.02, q * 0.92], [0, -H * 0.505, 0.02, q * 0.8]], 12), P);
        for (let i = -1; i < 2; i++) lm.add(ball(i * q * 0.42, -H * 0.485, q * 0.82, q * 0.2, q * 0.17, q * 0.12, 7), '#8a7c68');
        for (let i = 0; i < 22; i++) { const a = r() * 6.28, y = 0.1 - r() * uL; um.add(spike([Math.sin(a) * q * 0.95, y, Math.cos(a) * q * 0.95], [Math.sin(a) * q * 1.12, y - 0.5, Math.cos(a) * q * 1.12], 0.09), mix('#3a2417', '#7a4a28', r()).getStyle()); }
      } else if (front) {
        um.add(loft([[-side * q * 1.1, H * 0.3, 0, q * 0.3, q * 0.6], [-side * q * 0.75, H * 0.2, 0, q * 1.1, q * 1.7], [-side * q * 0.3, 0, 0, q * 1.35, q * 2], [0, -uL * 0.55, 0.01, q * 0.95, q * 1.25], [0, -uL, 0.01, q * 0.72, q * 0.85]], 10), P);
        lm.add(loft([[0, 0.02, 0.01, q * 0.76, q * 0.86], [0, -H * 0.2, 0, q * 0.54, q * 0.6], [0, -H * 0.42, -0.005, q * 0.5, q * 0.6], [0, -H * 0.47, L.foot * 0.35, q * 0.72, L.foot * 0.42], [0, -H * 0.5, L.foot * 0.45, q * 0.75, L.foot * 0.45]], 10), P);
      } else {
        um.add(loft([[-side * q * 1.1, H * 0.27, 0.02, q * 0.3, q * 0.7], [-side * q * 0.7, H * 0.18, 0.02, q * 1.15, q * 2], [-side * q * 0.3, 0, 0.01, q * 1.5, q * 2.5], [0, -uL * 0.5, 0.02, q * 1.15, q * 1.7], [0, -uL, -0.02, q * 0.72, q * 1]], 10), P);
        lm.add(loft([[0, 0.03, -0.01, q * 0.72, q * 0.98], [0, -H * 0.13, -H * 0.1, q * 0.58, q * 0.72], [0, -H * 0.3, -H * 0.055, q * 0.5, q * 0.55], [0, -H * 0.43, -H * 0.03, q * 0.5, q * 0.6], [0, -H * 0.475, L.foot * 0.2, q * 0.72, L.foot * 0.42], [0, -H * 0.505, L.foot * 0.3, q * 0.75, L.foot * 0.45]], 10), P);
      }
      up.add(um.build(sh.fur)); lo.position.y = -uL; lo.add(lm.build(sh.fur * 0.8)); up.add(lo);
      this.legs.push({ up, lo, front, ph });
    }
    if (kind === 'calf') this.root.scale.setScalar(0.42);
  }
  private get big() { return this.kind === 'mammoth' || this.kind === 'calf'; }

  private extras(m: Mold, r: () => number) {
    const k = this.kind, T = this.sh.torso;
    if (this.big) {
      // The coat: long guard hair hung in overlapping curtains.
      for (let i = 0; i < 620; i++) {
        const z = lerp(-1.75, 1.55, r()), s = r() < 0.5 ? -1 : 1, a = 0.15 + r() * 1.75;
        const q = T.findIndex((g) => g[2] > z), A = T[Math.max(0, q - 1)], B = T[Math.max(1, q)], f = clamp((z - A[2]) / (B[2] - A[2] || 1));
        const rx = lerp(A[3], B[3], f), ry = lerp(A[4]!, B[4]!, f), cy = lerp(A[1], B[1], f);
        const x = s * Math.sin(a) * rx * 0.99, y = cy + Math.cos(a) * ry * 0.99, len = 0.45 + Math.max(0, a - 0.9) * 0.75;
        m.add(spike([x, y, z], [x * 1.05 + s * 0.05, y - len, z - 0.05 - r() * 0.12], 0.075), mix(a < 0.6 ? '#6a4124' : '#38210f', '#8f5a2f', r() * 0.8).getStyle());
      }
      for (let i = 0; i < 70; i++) { const z = 0.6 + r() * 0.9, x = (r() - 0.5) * 0.7; m.add(spike([x, 1.18 - Math.abs(z - 1.0) * 0.5, z], [x * 1.5, 0.85, z - 0.35], 0.1), mix('#4a2c18', '#9a6538', r()).getStyle()); }
    }
    if (k === 'hyena') {
      for (let i = 0; i < 90; i++) { const z = lerp(-0.3, 0.5, i / 90); m.add(spike([(r() - 0.5) * 0.06, 0.2 + z * 0.18, z], [(r() - 0.5) * 0.1, 0.29 + z * 0.2, z - 0.09], 0.012), i % 3 ? '#4d3a28' : '#7d6242'); }
    }
    if (k === 'wolf') {
      // Fine guard hair lying along the body.
      const [c1, c2] = ['#5d564b', '#b0a48c'];
      for (let i = 0; i < 330; i++) {
        const s = r() < 0.5 ? -1 : 1, z = lerp(-0.4, 0.44, r()), a = r() * 2.5, q = Math.max(1, T.findIndex((g) => g[2] > z)), A = T[q - 1], B = T[q], f = clamp((z - A[2]) / (B[2] - A[2]));
        const rx = lerp(A[3], B[3], f), ry = lerp(A[4]!, B[4]!, f), cy = lerp(A[1], B[1], f), x = s * Math.sin(a) * rx * 0.98, y = Math.cos(a) * ry * 0.98, l = 0.12;
        m.add(loft([[x, cy + y, z, 0.006, 0.004], [x * 1.045, cy + y * 1.04, z - l * 0.5, 0.012, 0.006], [x * 1.05, cy + y * 1.05 - 0.02, z - l, 0.001]], 4), mix(c1, c2, r() * 0.7 + (a > 1.5 ? 0.3 : 0)).getStyle());
      }
    }
    if (k === 'bear' || k === 'rhino') {
      const R = k === 'rhino', [z0, z1] = R ? [-1.25, 1.15] : [-0.75, 0.75];
      for (let i = 0; i < (R ? 420 : 300); i++) {
        const z = lerp(z0, z1, r()), s = r() < 0.5 ? -1 : 1, a = r() * 2, q = Math.max(1, T.findIndex((g) => g[2] > z)), A = T[q - 1], B = T[q], f = clamp((z - A[2]) / (B[2] - A[2])), rx = lerp(A[3], B[3], f), ry = lerp(A[4]!, B[4]!, f), cy = lerp(A[1], B[1], f);
        const x = s * Math.sin(a) * rx * 0.98, y = cy + Math.cos(a) * ry * 0.98, l = (R ? 0.3 : 0.2) + a * 0.06;
        m.add(loft([[x, y, z, 0.02], [x * 1.05, y - l * 0.45, z - l * 0.35, R ? 0.045 : 0.032, 0.02], [x * 1.05, y - l, z - l * 0.55, 0.003]], 4), mix(R ? '#4a3222' : '#38261b', R ? '#8d6a48' : '#7a5a3e', r() * 0.8).getStyle());
      }
    }
    if (k === 'horse') for (let i = 0; i < 40; i++) m.add(spike([(r() - 0.5) * 0.03, 0.26, 0.2 + r() * 0.35], [(r() - 0.5) * 0.12, 0.3, 0.1 + r() * 0.3], 0.02), '#2b1f17');
    if (k === 'moose') for (let i = 0; i < 80; i++) { const z = 0.15 + r() * 0.75, x = (r() - 0.5) * 0.36; m.add(spike([x, 0.55 - Math.abs(z - 0.5) * 0.35, z], [x * 1.4, 0.42, z - 0.28], 0.06), mix('#2c1c12', '#6b4a30', r()).getStyle()); }
  }
  private neckExtras(m: Mold, r: () => number) {
    if (this.kind === 'moose') { for (let i = 0; i < 16; i++) m.add(spike([(r() - 0.5) * 0.12, 0.0, 0.2 + r() * 0.25], [(r() - 0.5) * 0.14, -0.4 - r() * 0.15, 0.32 + r() * 0.2], 0.04), '#2a1b12'); }
    if (this.kind === 'horse') for (let i = 0; i < 60; i++) { const u = i / 60, y = lerp(0.12, 0.6, u), z = lerp(-0.02, 0.27, u); m.add(loft([[(r() - 0.5) * 0.03, y, z, 0.018], [(r() - 0.5) * 0.06, y + 0.07, z - 0.05, 0.022, 0.012], [(r() - 0.5) * 0.1, y + 0.1, z - 0.11, 0.003]], 4), i % 3 ? '#251a13' : '#4a3424'); }
    if (this.kind === 'wolf') for (let i = 0; i < 150; i++) { const a = r() * 6.28, z = r() * 0.22, x = Math.sin(a) * 0.105, y = Math.cos(a) * 0.125 + z * 0.8; m.add(loft([[x, y, z, 0.006], [x * 1.18, y * 1.05 - 0.01, z - 0.06, 0.014, 0.007], [x * 1.28, y - 0.03 + Math.cos(a) * 0.02, z - 0.13, 0.001]], 4), mix('#5e574c', '#b5a88f', r() * 0.6 + (a > 1.6 && a < 4.7 ? 0.4 : 0)).getStyle()); }
  }
  private headExtras(m: Mold, r: () => number) {
    const eye = (x: number, y: number, z: number, s: number, c: string) => { for (const q of [-1, 1]) { m.add(ball(q * x, y, z, s, s, s, 8), c); m.add(ball(q * (x + s * 0.55), y, z + s * 0.45, s * 0.55, s * 0.6, s * 0.55, 6), '#0a0605'); } };
    const ear = (x: number, y: number, z: number, h: number, w: number, c: string, out = 0.3) => { for (const q of [-1, 1]) m.add(loft([[q * x, y, z, w, w * 0.4], [q * (x + h * out * 0.5), y + h * 0.5, z - 0.01, w * 0.85, w * 0.32], [q * (x + h * out), y + h, z - 0.02, w * 0.1, w * 0.08]], 7), c); };
    switch (this.kind) {
      case 'wolf': eye(0.045, 0.045, 0.1, 0.014, '#d9a23a'); ear(0.055, 0.085, 0.01, 0.12, 0.042, '#5a5246'); m.add(ball(0, 0.012, 0.29, 0.024, 0.02, 0.02, 8), '#15100d'); break;
      case 'hyena': eye(0.06, 0.05, 0.11, 0.015, '#4a3018'); for (const q of [-1, 1]) m.add(ball(q * 0.085, 0.125, 0.0, 0.045, 0.055, 0.02, 9), '#5a4430'); m.add(ball(0, 0.02, 0.27, 0.036, 0.03, 0.025, 8), '#14100d'); break;
      case 'cat':
        eye(0.06, 0.05, 0.12, 0.018, '#c8b13c'); for (const q of [-1, 1]) m.add(ball(q * 0.085, 0.12, 0.0, 0.04, 0.045, 0.018, 9), '#8a6a40'); m.add(ball(0, 0.03, 0.262, 0.03, 0.022, 0.02, 8), '#6a4038');
        for (const q of [-1, 1]) { m.add(spike([q * 0.038, -0.02, 0.235], [q * 0.036, -0.145, 0.222], 0.015, 0), '#efe6d0'); m.add(ball(q * 0.045, -0.005, 0.225, 0.034, 0.032, 0.04, 8), '#d9c49c'); }
        break;
      case 'bear': eye(0.085, 0.085, 0.17, 0.018, '#2a170c'); for (const q of [-1, 1]) m.add(ball(q * 0.14, 0.2, 0.0, 0.055, 0.06, 0.025, 9), '#3a281c'); m.add(ball(0, 0.03, 0.42, 0.045, 0.036, 0.03, 8), '#120d0a'); break;
      case 'lion': eye(0.07, 0.06, 0.14, 0.02, '#c89a34'); for (const q of [-1, 1]) { m.add(ball(q * 0.1, 0.14, 0.0, 0.045, 0.05, 0.02, 9), '#a07b48'); m.add(ball(q * 0.045, 0.0, 0.26, 0.042, 0.036, 0.045, 8), '#eadbb8'); m.add(spike([q * 0.032, -0.02, 0.275], [q * 0.032, -0.065, 0.27], 0.01, 0), '#efe6d0'); } m.add(ball(0, 0.035, 0.305, 0.034, 0.025, 0.02, 8), '#5a342c');
        for (let i = 0; i < 60; i++) { const a = r() * 6.28; m.add(loft([[Math.sin(a) * 0.1, 0.05 + Math.cos(a) * 0.1, -0.05, 0.02], [Math.sin(a) * 0.17, 0.03 + Math.cos(a) * 0.15, -0.1, 0.024, 0.012], [Math.sin(a) * 0.2, 0.0 + Math.cos(a) * 0.16, -0.2, 0.003]], 4), mix('#8a6638', '#c7a468', r()).getStyle()); } break;
      case 'horse': eye(0.062, 0.06, 0.12, 0.019, '#1e120b'); ear(0.045, 0.1, -0.01, 0.12, 0.03, '#8d6f4b', 0.25); m.add(ball(0, -0.01, 0.43, 0.052, 0.055, 0.04, 9), '#3a2a20'); break;
      case 'rhino': {
        eye(0.2, 0.12, 0.3, 0.028, '#22140c'); ear(0.16, 0.24, -0.05, 0.2, 0.06, '#4d3626', 0.5); m.add(ball(0, -0.1, 0.78, 0.15, 0.13, 0.1, 10), '#4a382b');
        m.add(ball(0, 0.27, 0.3, 0.17, 0.12, 0.2, 10), '#3b2c22'); m.add(loft([[0, 0.28, 0.3, 0.155, 0.17], [0, 0.55, 0.37, 0.12, 0.13], [0, 0.95, 0.53, 0.085, 0.09], [0, 1.35, 0.78, 0.045, 0.05], [0, 1.62, 1.02, 0.008]], 12), (_x, y) => mix('#2e241d', '#8f7a5c', clamp(y / 1.6) + noise(y * 16, 3) * 0.12));
        break;
      }
      case 'deer': eye(0.052, 0.045, 0.1, 0.017, '#2a1a10'); ear(0.055, 0.08, -0.01, 0.15, 0.038, '#8a6242', 1.2); m.add(ball(0, 0.0, 0.33, 0.028, 0.022, 0.02, 8), '#1a1310');
        for (const q of [-1, 1]) { const c = '#a78a62'; m.add(loft([[q * 0.035, 0.09, 0, 0.018], [q * 0.12, 0.28, -0.1, 0.017], [q * 0.24, 0.52, -0.12, 0.014], [q * 0.22, 0.75, 0.0, 0.005]], 6), c); m.add(spike([q * 0.05, 0.13, -0.02], [q * 0.08, 0.26, 0.17], 0.013), c); m.add(spike([q * 0.15, 0.35, -0.11], [q * 0.2, 0.48, 0.1], 0.013), c); m.add(spike([q * 0.235, 0.55, -0.11], [q * 0.36, 0.72, -0.12], 0.012), c); }
        break;
      case 'moose': eye(0.095, 0.08, 0.16, 0.024, '#22140c'); ear(0.1, 0.12, -0.03, 0.24, 0.06, '#4a3424', 1.2); m.add(ball(0, -0.035, 0.66, 0.095, 0.1, 0.09, 10), '#4d3a2c'); for (const q of [-1, 1]) m.add(ball(q * 0.05, -0.01, 0.735, 0.02, 0.026, 0.015, 7), '#120c08');
        for (const q of [-1, 1]) {
          const c = (x: number, y: number) => mix('#7a6040', '#cbb48c', Math.abs(x) * 0.6 + noise(x * 8, y * 9) * 0.3);
          m.add(loft([[q * 0.07, 0.14, 0.02, 0.04], [q * 0.35, 0.2, -0.04, 0.038], [q * 0.72, 0.26, -0.06, 0.045, 0.05], [q * 0.95, 0.36, -0.06, 0.24, 0.035], [q * 1.2, 0.56, -0.04, 0.38, 0.03], [q * 1.38, 0.78, -0.02, 0.3, 0.022], [q * 1.45, 0.9, 0, 0.12, 0.012]], 12, 'z'), c);
          for (let i = 0; i < 8; i++) { const u = i / 7, z = lerp(-0.42, 0.4, u); m.add(spike([q * (1.3 + Math.sin(u * 3.1) * 0.12), 0.68 + Math.sin(u * 3.1) * 0.15, z], [q * (1.42 + Math.sin(u * 3.1) * 0.2), 1.02 + Math.sin(u * 3.1) * 0.24, z * 1.4], 0.034), '#d5c19c'); }
          for (let i = 0; i < 2; i++) m.add(spike([q * (0.85 + i * 0.15), 0.36 + i * 0.1, 0.18], [q * (0.95 + i * 0.12), 0.5 + i * 0.12, 0.55], 0.034), '#d5c19c');
        }
        break;
      case 'mammoth': case 'calf': {
        eye(0.4, 0.12, 0.34, 0.042, '#4a2c14');
        for (const q of [-1, 1]) {
          m.add(ball(q * 0.4, 0.2, 0.33, 0.1, 0.05, 0.1, 8), '#4a2f1c');
          m.add(loft([[q * 0.45, 0.32, 0, 0.13, 0.05], [q * 0.6, 0.18, -0.06, 0.18, 0.045], [q * 0.65, -0.05, -0.08, 0.13, 0.035], [q * 0.62, -0.2, -0.08, 0.03, 0.02]], 9, 'z'), '#4d3220');
          if (this.kind === 'mammoth') {
            const pts: Ring[] = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = u * 2.5; pts.push([q * (0.24 + Math.sin(u * Math.PI * 0.85) * 0.52), -0.38 - Math.sin(a * 0.95) * 0.95 + u * u * 1.05, 0.42 + Math.sin(a * 0.72) * 1.75, lerp(0.125, 0.02, u ** 1.6)]); }
            m.add(loft(pts, 10), (x, y) => mix('#e9dcc0', '#b69b6c', 0.35 + noise(x * 14, y * 14) * 0.4));
          }
        }
        for (let i = 0; i < 110; i++) { const a = (r() - 0.5) * 2.4, x = Math.sin(a) * 0.34, z = Math.cos(a) * 0.28 - 0.02, y = 0.62 - Math.abs(a) * 0.12 - r() * 0.16; m.add(spike([x, y, z], [x * 1.25, y - 0.34, z * 1.35], 0.07), mix('#3a2212', '#9a6233', r()).getStyle()); }
        let parent: Object3D = this.head; const seg = 6;
        for (let i = 0; i < seg; i++) {
          const g = new Group(); g.position.set(0, i ? -0.36 : -0.16, i ? 0 : 0.5); parent.add(g); parent = g; this.trunk.push(g);
          const a = lerp(0.23, 0.085, i / seg), b = lerp(0.23, 0.085, (i + 1) / seg), tm = new Mold();
          tm.add(loft([[0, 0.06, 0, a * 0.95, a], [0, 0, 0, a, a * 1.02], [0, -0.18, 0, (a + b) / 2, (a + b) / 2], [0, -0.38, 0, b * 0.97]], 12), (_x, y) => mix('#5a3d2a', '#33210f', 0.5 + Math.sin(y * 52) * 0.35));
          for (let k = 0; k < 9; k++) { const q = r() * 6.28; tm.add(spike([Math.sin(q) * a * 0.9, -r() * 0.2, Math.cos(q) * a * 0.9], [Math.sin(q) * a * 1.15, -0.4, Math.cos(q) * a * 1.15], 0.03), '#4a2c18'); }
          g.add(tm.build(0.5));
        }
      }
    }
  }
  private makeJaw() {
    const k = this.kind, m = new Mold();
    if (k === 'wolf') m.add(loft([[0, 0, 0, 0.045, 0.02], [0, -0.012, 0.12, 0.03, 0.018], [0, -0.008, 0.24, 0.014, 0.01]], 8), '#8f8470');
    else if (k === 'hyena') m.add(loft([[0, -0.01, 0, 0.065, 0.03], [0, -0.025, 0.13, 0.046, 0.028], [0, -0.02, 0.23, 0.026, 0.014]], 8), '#6d5338');
    else if (k === 'cat') m.add(loft([[0, -0.01, 0, 0.065, 0.03], [0, -0.035, 0.13, 0.05, 0.03], [0, -0.045, 0.215, 0.03, 0.028]], 8), '#d3bd94');
    else if (k === 'deer') m.add(loft([[0, 0, 0, 0.04, 0.02], [0, -0.01, 0.2, 0.022, 0.014], [0, -0.004, 0.29, 0.012, 0.008]], 8), '#a58562');
    else if (k === 'moose') m.add(loft([[0, -0.02, 0, 0.09, 0.05], [0, -0.07, 0.3, 0.055, 0.035], [0, -0.09, 0.58, 0.05, 0.03]], 8), '#5a4433');
    else if (k === 'bear') m.add(loft([[0, 0, 0, 0.12, 0.05], [0, -0.03, 0.2, 0.07, 0.035], [0, -0.02, 0.38, 0.04, 0.02]], 8), '#4a3425');
    else if (k === 'lion') m.add(loft([[0, -0.01, 0, 0.075, 0.035], [0, -0.035, 0.15, 0.058, 0.035], [0, -0.035, 0.265, 0.035, 0.024]], 8), '#e0cda4');
    else if (k === 'horse') m.add(loft([[0, 0, 0, 0.055, 0.04], [0, -0.03, 0.2, 0.034, 0.025], [0, -0.03, 0.41, 0.032, 0.02]], 8), '#8a6c49');
    else if (k === 'rhino') m.add(loft([[0, -0.05, 0, 0.18, 0.1], [0, -0.13, 0.35, 0.13, 0.08], [0, -0.17, 0.76, 0.12, 0.05]], 8), '#463429');
    else m.add(loft([[0, -0.15, 0.1, 0.2, 0.15], [0, -0.33, 0.32, 0.12, 0.12], [0, -0.4, 0.5, 0.06, 0.05]], 8), '#4a2f1c');
    if (k === 'wolf' || k === 'hyena' || k === 'cat' || k === 'lion') for (const q of [-1, 1]) m.add(spike([q * 0.018, 0, 0.2], [q * 0.018, 0.035, 0.205], 0.007), '#efe6d0');
    this.jaw.add(m.build(0.2));
  }

  animate(dt: number, speed: number) {
    const p = this.pose, S = this.sh; this.t += dt;
    const gallop = clamp((speed - (this.big ? 99 : 4)) / 2.5), mv = clamp(speed / (this.big ? 1.2 : 1));
    this.ph += dt * speed * S.stride + (speed > 0.05 ? dt * 1.2 : 0);
    const amp = lerp(0.42, 0.88, gallop) * mv * (this.big ? 0.75 : 1);
    this.flopNow = damp(this.flopNow, p.flop, 5, dt);
    const lie = Math.max(p.lie, this.flopNow), drop = lerp(0, 1, lie) * (S.legTop - S.legs.r * 2.2 - (this.kind === 'wolf' ? 0.06 : 0.1));
    const T = Math.PI * 2;
    for (const l of this.legs) {
      const ph = this.ph + lerp(l.ph, l.front ? 0.05 + l.ph * 0.25 : 0.5 + l.ph * 0.25, gallop) * T;
      const s = Math.sin(ph), c = Math.cos(ph); let u = -s * amp, k = Math.max(0, c) * amp * (l.front ? 1.35 : -0.55);
      if (l === this.legs[0] && p.limp) { u = u * 0.4 - 0.35 * p.limp; k = 0.9 * p.limp; }
      u += p.crouch * (l.front ? -0.75 : -0.55); k += p.crouch * (l.front ? 1.2 : 1.1);
      if (this.flopNow > 0.05) { u = lerp(u, (l.front ? -0.5 : 0.35) + Math.sin(this.t * 7 + l.ph * 9) * 0.12 * p.wag, this.flopNow); k = lerp(k, l.front ? 0.9 : -0.3, this.flopNow); }
      else if (p.lie) { u = lerp(u, l.front ? -1.42 : -1.15, p.lie); k = lerp(k, l.front ? 0.05 : 1.7, p.lie); }
      u -= p.rear * (l.front ? 0.9 : 0);
      l.up.rotation.x = damp(l.up.rotation.x, u, 20, dt); l.lo.rotation.x = damp(l.lo.rotation.x, k, 20, dt);
    }
    const bob = Math.abs(Math.sin(this.ph)) * 0.045 * mv * S.legTop;
    const b = this.body; b.position.y = S.legTop + bob - drop - p.crouch * S.legTop * 0.24;
    b.rotation.x = damp(b.rotation.x, Math.sin(this.ph * 1) * 0.09 * gallop - p.rear * 0.4 + p.crouch * 0.05, 12, dt);
    b.rotation.z = damp(b.rotation.z, this.flopNow * 1.45 + Math.sin(this.ph) * 0.02 * mv, 9, dt);
    const breathe = Math.sin(this.t * 1.5) * 0.02;
    this.neck.rotation.x = damp(this.neck.rotation.x, S.headRest + p.headDown * 1.15 - p.headUp * 0.45 + p.crouch * 0.25 + breathe + Math.sin(this.ph) * 0.05 * mv, 7, dt);
    this.neck.rotation.y = damp(this.neck.rotation.y, p.swing, 9, dt);
    this.head.rotation.x = damp(this.head.rotation.x, -S.headRest * 0.8 - p.headDown * 0.25 + p.headUp * 0.1 - p.crouch * 0.3, 7, dt);
    this.jaw.rotation.x = damp(this.jaw.rotation.x, p.jaw * 0.6, 14, dt);
    this.tail.rotation.y = Math.sin(this.t * (p.wag ? 13 : 1.3)) * (p.wag ? 0.6 : 0.14);
    this.trunk.forEach((g, i) => {
      const hang = i === 0 ? -0.25 : 0.05 + i * 0.03;
      const lift = i < 2 ? -0.55 : -0.5, reach = i < 2 ? -0.5 : i < 4 ? 0.12 : 0.55;
      const x = p.trunk >= 0 ? lerp(hang, lift, clamp(p.trunk)) : lerp(hang, reach, clamp(-p.trunk));
      g.rotation.x = damp(g.rotation.x, x + Math.sin(this.t * 1.1 + i * 0.7) * 0.06, 5, dt); g.rotation.z = Math.sin(this.t * 0.7 + i * 0.6) * 0.05;
    });
  }
  headPos(v = new Vector3()) { return this.skull.getWorldPosition(v); }
}

const wolfP: Paint = (x, y, z) => mix('#4f4a42', '#a99d86', 0.45 - y * 2.6 + noise(z * 8, x * 8) * 0.35);
const hyenaP: Paint = (x, y, z) => mix('#8f7350', '#38281b', noise(z * 15 + 4, y * 15 + x * 4) > 0.22 ? 0.75 : 0.12 - y * 0.4);
const catP: Paint = (x, y, z) => mix('#b48d58', '#e2cfa8', 0.25 - y * 2.4 + noise(z * 9, x * 9) * 0.25);
const deerP: Paint = (_x, y, z) => (z < -0.5 && y > -0.05 ? mix('#dbc49a', '#c7a878', 0.3) : mix('#8a5733', '#c39a6c', 0.2 - y * 1.8));
const mooseP: Paint = (_x, y, z) => mix('#33221a', '#6d5138', 0.35 + y * 0.6 + noise(z * 5, y * 5) * 0.4);
const mamP: Paint = (x, y, z) => mix('#3a2314', '#744827', 0.35 + y * 0.35 + noise(z * 3, x * 3 + y * 3) * 0.4);
const bearP: Paint = (_x, y, z) => mix('#2f2018', '#6b4d35', 0.3 + y * 0.7 + noise(z * 6, y * 6) * 0.35);
const lionP: Paint = (x, y, z) => mix('#a98350', '#e0cda4', 0.2 - y * 1.8 + noise(z * 7, x * 7) * 0.2);
const horseP: Paint = (_x, y, z) => mix('#a07f52', '#dccaa2', 0.1 - y * 2 + noise(z * 6, 2) * 0.1);
const rhinoP: Paint = (_x, y, z) => mix('#3c2a1e', '#7a5b40', 0.4 + y * 0.35 + noise(z * 4, y * 4) * 0.35);
const HEADPAINT: Record<string, Paint> = {
  wolf: (x, y, z) => mix('#6a6254', '#cbbfa6', z > 0.12 && y < 0.03 ? 0.8 : Math.abs(x) * 6),
  hyena: (_x, y, z) => mix('#7d6242', '#2c1f16', z > 0.15 ? 0.7 : 0.2 - y),
  cat: (_x, y, z) => mix('#b48d58', '#e6d6b2', z > 0.14 && y < 0.04 ? 0.8 : 0.1),
  deer: (_x, y, z) => mix('#835233', '#b99269', z > 0.2 ? 0.6 : 0.2 - y * 2),
  moose: (_x, _y, z) => mix('#3b281c', '#5e4735', z > 0.4 ? 0.8 : 0.2),
  bear: (_x, _y, z) => mix('#38271c', '#7d6046', z > 0.2 ? 0.75 : 0.25),
  lion: (_x, y, z) => mix('#ab8552', '#eadbb8', z > 0.15 && y < 0.05 ? 0.85 : 0.12),
  horse: (_x, _y, z) => mix('#96754a', '#3a2a20', z > 0.33 ? 0.8 : 0.05),
  rhino: (_x, y, z) => mix('#3c2a1e', '#6d5340', 0.35 + y + z * 0.3),
  mammoth: (x, y) => mix('#3a2314', '#6e4526', 0.4 + y * 0.5 + noise(x * 5, y * 5) * 0.4),
};
const SHAPES: Record<Exclude<Kind, 'calf'>, Shape> = {
  bear: {
    legTop: 0.8, torso: [[0, 0.02, -0.92, 0.12, 0.14], [0, 0.03, -0.78, 0.3, 0.32], [0, 0.06, -0.42, 0.39, 0.42], [0, 0.08, 0.0, 0.4, 0.44], [0, 0.17, 0.42, 0.37, 0.48], [0, 0.19, 0.68, 0.27, 0.36], [0, 0.18, 0.86, 0.16, 0.2]],
    neckAt: [0, 0.16, 0.62], neck: [[0, -0.02, -0.12, 0.25, 0.3], [0, 0.04, 0.14, 0.22, 0.25], [0, 0.08, 0.34, 0.17, 0.19], [0, 0.09, 0.45, 0.11, 0.12]], headAt: [0, 0.08, 0.36],
    head: [[0, 0.06, -0.1, 0.1, 0.1], [0, 0.08, 0.0, 0.185, 0.17], [0, 0.075, 0.13, 0.165, 0.15], [0, 0.03, 0.23, 0.095, 0.085], [0, 0.012, 0.36, 0.072, 0.062], [0, 0.01, 0.43, 0.048, 0.045]],
    legs: { f: [0.24, 0.48], b: [0.24, -0.62], r: 0.115, foot: 0.19 }, tail: [[0, 0.02, 0.02, 0.05], [0, -0.05, -0.06, 0.05], [0, -0.14, -0.07, 0.015]], tailAt: [0, 0.12, -0.9],
    paint: bearP, legPaint: (_x, y) => mix('#2a1c14', '#4d3626', 0.4 + y), fur: 0.7, stride: 1.05, headRest: 0.12,
  },
  lion: {
    legTop: 0.74, torso: [[0, 0.03, -0.72, 0.07, 0.08], [0, 0.04, -0.6, 0.155, 0.18], [0, 0.03, -0.34, 0.165, 0.2], [0, 0.02, 0.02, 0.18, 0.225], [0, 0.03, 0.34, 0.205, 0.265], [0, 0.08, 0.55, 0.165, 0.21], [0, 0.13, 0.66, 0.1, 0.13]],
    neckAt: [0, 0.1, 0.52], neck: [[0, -0.02, -0.08, 0.15, 0.19], [0, 0.07, 0.1, 0.14, 0.165], [0, 0.14, 0.26, 0.12, 0.135], [0, 0.16, 0.35, 0.08, 0.09]], headAt: [0, 0.15, 0.29],
    head: [[0, 0.03, -0.09, 0.07, 0.07], [0, 0.05, 0.0, 0.125, 0.11], [0, 0.05, 0.1, 0.115, 0.1], [0, 0.03, 0.19, 0.08, 0.068], [0, 0.022, 0.27, 0.062, 0.054], [0, 0.018, 0.31, 0.04, 0.034]],
    legs: { f: [0.14, 0.4], b: [0.13, -0.5], r: 0.068, foot: 0.135 }, tail: [[0, 0.02, 0.03, 0.035], [0, -0.16, -0.22, 0.03], [0, -0.42, -0.36, 0.024], [0, -0.52, -0.5, 0.045], [0, -0.55, -0.6, 0.01]], tailAt: [0, 0.08, -0.7],
    paint: lionP, legPaint: (_x, y) => mix('#b08c58', '#ddc79a', 0.3 - y * 0.6), fur: 0.35, stride: 1.12, headRest: 0.08,
  },
  horse: {
    legTop: 0.84, torso: [[0, 0.08, -0.74, 0.08, 0.1], [0, 0.07, -0.6, 0.21, 0.23], [0, 0.03, -0.3, 0.235, 0.26], [0, 0.0, 0.05, 0.245, 0.285], [0, 0.03, 0.36, 0.225, 0.28], [0, 0.1, 0.55, 0.16, 0.2], [0, 0.16, 0.66, 0.1, 0.12]],
    neckAt: [0, 0.12, 0.48], neck: [[0, -0.05, -0.1, 0.16, 0.22], [0, 0.16, 0.1, 0.12, 0.17], [0, 0.37, 0.26, 0.09, 0.125], [0, 0.48, 0.34, 0.065, 0.08]], headAt: [0, 0.46, 0.3],
    head: [[0, 0.04, -0.07, 0.06, 0.07], [0, 0.05, 0.02, 0.085, 0.105], [0, 0.03, 0.14, 0.078, 0.092], [0, 0.0, 0.28, 0.054, 0.064], [0, -0.01, 0.4, 0.056, 0.062], [0, -0.012, 0.46, 0.04, 0.046]],
    legs: { f: [0.13, 0.4], b: [0.13, -0.5], r: 0.052, foot: 0.085 }, tail: [[0, 0.02, 0.02, 0.04], [0, -0.14, -0.1, 0.055], [0, -0.44, -0.13, 0.06], [0, -0.66, -0.12, 0.012]], tailAt: [0, 0.16, -0.72],
    paint: horseP, legPaint: (_x, y) => mix('#2a1e16', '#a07f52', 0.75 + y * 1.4), fur: 0.3, stride: 1.05, headRest: 0.05,
  },
  rhino: {
    legTop: 1.12, torso: [[0, 0.08, -1.4, 0.16, 0.2], [0, 0.1, -1.2, 0.5, 0.52], [0, 0.14, -0.6, 0.64, 0.68], [0, 0.22, 0.0, 0.66, 0.76], [0, 0.42, 0.55, 0.6, 0.88], [0, 0.34, 0.95, 0.46, 0.66], [0, 0.2, 1.24, 0.28, 0.38]],
    neckAt: [0, 0.2, 0.95], neck: [[0, 0, -0.16, 0.42, 0.52], [0, -0.05, 0.2, 0.33, 0.38], [0, -0.1, 0.46, 0.22, 0.25]], headAt: [0, -0.1, 0.4],
    head: [[0, 0.06, -0.16, 0.17, 0.2], [0, 0.07, 0.04, 0.235, 0.26], [0, 0.03, 0.3, 0.2, 0.21], [0, -0.05, 0.58, 0.155, 0.15], [0, -0.1, 0.8, 0.13, 0.12], [0, -0.11, 0.88, 0.08, 0.08]],
    legs: { f: [0.34, 0.68], b: [0.34, -0.9], r: 0.165, foot: 0.25 }, tail: [[0, 0.02, 0.03, 0.05], [0, -0.25, -0.08, 0.04], [0, -0.6, -0.1, 0.05], [0, -0.7, -0.1, 0.01]], tailAt: [0, 0.28, -1.36],
    paint: rhinoP, legPaint: (_x, y) => mix('#33241a', '#5e4735', 0.5 + y * 0.5), fur: 0.65, stride: 0.75, headRest: 0.14,
  },
  wolf: {
    legTop: 0.52, torso: [[0, 0.05, -0.5, 0.05, 0.06], [0, 0.045, -0.43, 0.115, 0.14], [0, 0.035, -0.25, 0.13, 0.155], [0, 0.03, 0, 0.14, 0.18], [0, 0.01, 0.22, 0.155, 0.215], [0, 0.05, 0.38, 0.13, 0.18], [0, 0.11, 0.48, 0.08, 0.11]],
    neckAt: [0, 0.07, 0.36], neck: [[0, -0.03, -0.06, 0.12, 0.15], [0, 0.07, 0.08, 0.105, 0.13], [0, 0.17, 0.2, 0.085, 0.1], [0, 0.21, 0.27, 0.06, 0.07]], headAt: [0, 0.2, 0.22],
    head: [[0, 0.03, -0.06, 0.05, 0.05], [0, 0.04, 0.0, 0.083, 0.078], [0, 0.04, 0.08, 0.075, 0.068], [0, 0.018, 0.14, 0.043, 0.042], [0, 0.008, 0.22, 0.032, 0.03], [0, 0.004, 0.29, 0.022, 0.02]],
    legs: { f: [0.095, 0.26], b: [0.09, -0.36], r: 0.042, foot: 0.085 }, tail: [[0, 0.02, 0.03, 0.03], [0, -0.1, -0.1, 0.06], [0, -0.28, -0.19, 0.066], [0, -0.45, -0.22, 0.012]], tailAt: [0, 0.08, -0.48],
    paint: wolfP, legPaint: (_x, y) => mix('#8d8371', '#beb29a', 0.3 - y), fur: 0.6, stride: 1.55, headRest: 0.0,
  },
  hyena: {
    legTop: 0.58, torso: [[0, -0.03, -0.48, 0.06, 0.07], [0, -0.03, -0.4, 0.125, 0.14], [0, 0.0, -0.2, 0.15, 0.17], [0, 0.04, 0.05, 0.17, 0.205], [0, 0.07, 0.28, 0.18, 0.24], [0, 0.12, 0.44, 0.145, 0.19], [0, 0.18, 0.54, 0.09, 0.12]],
    neckAt: [0, 0.14, 0.42], neck: [[0, -0.02, -0.06, 0.13, 0.17], [0, 0.07, 0.1, 0.12, 0.145], [0, 0.13, 0.24, 0.1, 0.115], [0, 0.16, 0.32, 0.07, 0.08]], headAt: [0, 0.14, 0.26],
    head: [[0, 0.03, -0.07, 0.06, 0.06], [0, 0.045, 0.0, 0.105, 0.095], [0, 0.045, 0.09, 0.09, 0.08], [0, 0.025, 0.16, 0.06, 0.055], [0, 0.015, 0.23, 0.048, 0.042], [0, 0.01, 0.275, 0.034, 0.03]],
    legs: { f: [0.115, 0.32], b: [0.1, -0.34], r: 0.05, foot: 0.09 }, tail: [[0, 0.02, 0.03, 0.025], [0, -0.12, -0.06, 0.035], [0, -0.3, -0.08, 0.045], [0, -0.38, -0.08, 0.01]], tailAt: [0, 0.0, -0.46],
    paint: hyenaP, legPaint: hyenaP, fur: 0.55, stride: 1.4, headRest: 0.12,
  },
  cat: {
    legTop: 0.64, torso: [[0, -0.02, -0.6, 0.07, 0.08], [0, -0.02, -0.5, 0.135, 0.155], [0, 0.0, -0.28, 0.14, 0.17], [0, 0.02, 0.02, 0.155, 0.2], [0, 0.05, 0.3, 0.19, 0.25], [0, 0.11, 0.48, 0.15, 0.2], [0, 0.17, 0.58, 0.095, 0.12]],
    neckAt: [0, 0.14, 0.46], neck: [[0, -0.02, -0.06, 0.13, 0.17], [0, 0.08, 0.1, 0.12, 0.14], [0, 0.15, 0.24, 0.1, 0.115], [0, 0.18, 0.32, 0.07, 0.08]], headAt: [0, 0.16, 0.27],
    head: [[0, 0.03, -0.08, 0.06, 0.06], [0, 0.045, 0.0, 0.11, 0.095], [0, 0.045, 0.09, 0.1, 0.085], [0, 0.03, 0.17, 0.07, 0.058], [0, 0.02, 0.23, 0.054, 0.045], [0, 0.015, 0.265, 0.034, 0.028]],
    legs: { f: [0.13, 0.34], b: [0.115, -0.42], r: 0.06, foot: 0.115 }, tail: [[0, 0.02, 0.03, 0.035], [0, -0.08, -0.12, 0.035], [0, -0.17, -0.24, 0.03], [0, -0.19, -0.33, 0.012]], tailAt: [0, 0.02, -0.58],
    paint: catP, legPaint: (_x, y) => mix('#b9945f', '#d9c49a', 0.3 - y * 0.6), fur: 0.35, stride: 1.25, headRest: 0.1,
  },
  deer: {
    legTop: 0.82, torso: [[0, 0.09, -0.66, 0.06, 0.07], [0, 0.08, -0.56, 0.15, 0.17], [0, 0.05, -0.32, 0.17, 0.2], [0, 0.02, 0, 0.18, 0.225], [0, 0.03, 0.3, 0.175, 0.24], [0, 0.1, 0.48, 0.13, 0.18], [0, 0.17, 0.58, 0.08, 0.11]],
    neckAt: [0, 0.12, 0.44], neck: [[0, -0.04, -0.08, 0.13, 0.17], [0, 0.17, 0.1, 0.095, 0.12], [0, 0.38, 0.22, 0.07, 0.085], [0, 0.5, 0.27, 0.055, 0.065]], headAt: [0, 0.49, 0.25],
    head: [[0, 0.03, -0.06, 0.045, 0.05], [0, 0.04, 0, 0.068, 0.074], [0, 0.03, 0.09, 0.06, 0.063], [0, 0.012, 0.18, 0.04, 0.042], [0, 0.0, 0.28, 0.032, 0.032], [0, -0.002, 0.33, 0.022, 0.022]],
    legs: { f: [0.1, 0.34], b: [0.1, -0.46], r: 0.042, foot: 0.07 }, tail: [[0, 0.02, 0.02, 0.03], [0, -0.06, -0.05, 0.03], [0, -0.16, -0.05, 0.008]], tailAt: [0, 0.14, -0.64],
    paint: deerP, legPaint: (_x, y) => (y < -0.33 ? mix('#2a1d14', '#4a3526', 0.5) : mix('#7d5234', '#a37a52', 0.5 + y)), fur: 0.3, stride: 1.15, headRest: 0,
  },
  moose: {
    legTop: 1.32, torso: [[0, 0.1, -1.08, 0.1, 0.12], [0, 0.08, -0.94, 0.26, 0.3], [0, 0.07, -0.55, 0.32, 0.37], [0, 0.08, -0.05, 0.35, 0.43], [0, 0.16, 0.42, 0.34, 0.52], [0, 0.18, 0.72, 0.25, 0.38], [0, 0.18, 0.94, 0.15, 0.22]],
    neckAt: [0, 0.2, 0.72], neck: [[0, -0.06, -0.12, 0.24, 0.32], [0, 0.05, 0.18, 0.19, 0.25], [0, 0.15, 0.42, 0.15, 0.19], [0, 0.19, 0.56, 0.1, 0.12]], headAt: [0, 0.18, 0.48],
    head: [[0, 0.04, -0.08, 0.09, 0.09], [0, 0.06, 0.02, 0.135, 0.13], [0, 0.05, 0.16, 0.115, 0.12], [0, 0.02, 0.34, 0.08, 0.095], [0, -0.01, 0.54, 0.09, 0.1], [0, -0.05, 0.7, 0.075, 0.08]],
    legs: { f: [0.2, 0.52], b: [0.2, -0.78], r: 0.08, foot: 0.13 }, tail: [[0, 0.02, 0.02, 0.05], [0, -0.1, -0.04, 0.05], [0, -0.2, -0.04, 0.012]], tailAt: [0, 0.18, -1.05],
    paint: mooseP, legPaint: (_x, y) => mix('#2b1d15', '#a08a70', y < -0.25 ? 0.72 : 0.1), fur: 0.5, stride: 0.78, headRest: 0.05,
  },
  mammoth: {
    legTop: 2.05, torso: [[0, 0.05, -1.95, 0.2, 0.3], [0, 0.12, -1.75, 0.68, 0.8], [0, 0.25, -1.1, 0.88, 1.0], [0, 0.36, -0.3, 0.96, 1.1], [0, 0.5, 0.55, 0.92, 1.18], [0, 0.6, 1.1, 0.74, 1.05], [0, 0.65, 1.5, 0.48, 0.7]],
    neckAt: [0, 0.8, 1.35], neck: [[0, -0.05, -0.2, 0.62, 0.8], [0, 0.05, 0.25, 0.52, 0.62], [0, 0.12, 0.55, 0.36, 0.42]], headAt: [0, 0.15, 0.55],
    head: [[0, 0.1, -0.25, 0.3, 0.42], [0, 0.16, 0.02, 0.45, 0.58], [0, 0.18, 0.26, 0.42, 0.55], [0, 0.02, 0.45, 0.33, 0.44], [0, -0.12, 0.58, 0.22, 0.28]],
    legs: { f: [0.52, 0.95], b: [0.52, -1.25], r: 0.33, foot: 0.4 }, tail: [[0, 0.03, 0.05, 0.08], [0, -0.35, -0.12, 0.06], [0, -0.8, -0.16, 0.07], [0, -1.05, -0.16, 0.015]], tailAt: [0, 0.45, -1.88],
    paint: mamP, legPaint: mamP, fur: 0.75, stride: 0.5, headRest: 0.05,
  },
};
