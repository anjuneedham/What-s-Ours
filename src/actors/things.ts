import type { Mesh } from 'three';
import { Mold, ball, loft, spike } from './mold';
import type { HumanModel } from './human';

/** The one thing somebody always has on them. You could tell them by it from across a valley. */
export type Thing = 'staff' | 'line' | 'fishspear' | 'bone' | 'strap' | 'spear2' | 'pouch' | 'doll' | 'bowl' | 'stones' | 'feather' | 'boot' | 'hammer' | 'basket' | 'teeth' | 'bundle' | 'horn' | 'ring' | 'bladder';
const TAU = Math.PI * 2, wood = '#7a5e42';
export function carry(m: HumanModel, t: Thing) {
  const q = new Mold(); let at: 'hand' | 'back' | 'hip' | 'neck' = 'hip';
  switch (t) {
    case 'staff': at = 'hand'; q.add(loft([[0, -0.86, 0, 0.018], [0.02, 0, 0, 0.021], [-0.01, 0.62, 0, 0.02], [0.03, 0.8, 0, 0.026]], 7), wood); break;
    case 'fishspear': at = 'back'; q.add(loft([[-0.42, -0.6, 0, 0.014], [0.3, 0.62, 0, 0.016]], 6), '#a08a68'); for (const e of [-0.05, 0.03]) q.add(spike([0.3 + e * 0.4, 0.62, e], [0.42 + e, 0.86, e * 1.6], 0.012, 0, 5), '#d8d0bc'); break;
    case 'spear2': at = 'back'; q.add(loft([[-0.4, -0.62, 0, 0.012], [0.34, 0.72, 0, 0.015]], 6), '#8a6a44'); q.add(spike([0.34, 0.72, 0], [0.42, 0.87, 0], 0.014, 0, 5), '#2c211a'); break;
    case 'basket': at = 'back'; q.add(loft([[0, -0.2, -0.05, 0.1], [0, -0.05, -0.06, 0.15], [0, 0.16, -0.07, 0.17], [0, 0.17, -0.07, 0.14], [0, 0.02, -0.06, 0.12]], 12), '#9a7d4c'); for (const y of [-0.1, 0.03, 0.14]) q.add(loft(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU, r = 0.13 + (y + 0.1) * 0.18; return [Math.sin(a) * r, y, -0.06 + Math.cos(a) * r, 0.011] as [number, number, number, number]; }), 5), '#6d5530'); break;
    case 'bundle': at = 'back'; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 * Math.sqrt(i); q.add(loft([[-0.42, Math.sin(a) * r * 1.4, Math.cos(a) * r - 0.04, 0.026], [0.42, Math.sin(a) * r * 1.4 + 0.02, Math.cos(a) * r - 0.04, 0.02]], 6, 'z'), i % 2 ? '#6a4f38' : '#8a6a48', [0, 0.05, 0], [0, Math.PI / 2, 0.08]); } break;
    case 'strap': at = 'back'; q.add(ball(0, 0.1, -0.03, 0.17, 0.045, 0.045), '#5b3f28').add(ball(0, -0.02, -0.02, 0.15, 0.028, 0.03), '#7d5a3a'); break;
    case 'bladder': q.add(ball(-0.17, -0.02, 0.02, 0.075, 0.12, 0.06), '#5f4630').add(ball(-0.17, 0.11, 0.02, 0.022, 0.035, 0.022), '#3f2d1e'); break;
    case 'pouch': q.add(ball(-0.13, 0.0, 0.07, 0.045, 0.055, 0.03), '#8d5a34').add(ball(-0.13, 0.05, 0.07, 0.03, 0.012, 0.022), '#c9b48c'); break;
    case 'stones': for (const [x, y] of [[-0.13, 0], [-0.17, 0.02], [-0.15, -0.05]]) q.add(ball(x, y, 0.07, 0.035, 0.03, 0.032, 7), '#77716a'); break;
    case 'line': for (let k = 0; k < 3; k++) q.add(loft(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [-0.16 + Math.sin(k) * 0.01, -0.05 + Math.cos(a) * (0.085 - k * 0.008), 0.05 + Math.sin(a) * (0.06 - k * 0.006), 0.009] as [number, number, number, number]; }), 5), '#cbb68e'); break;
    case 'hammer': at = 'hand'; q.add(ball(0, 0, 0, 0.05, 0.04, 0.045, 9), '#6d6a64'); break;
    case 'bowl': q.add(loft([[-0.16, -0.05, 0.05, 0.02], [-0.16, -0.03, 0.05, 0.07], [-0.16, 0.03, 0.05, 0.09], [-0.16, 0.025, 0.05, 0.07], [-0.16, -0.01, 0.05, 0.05]], 12), '#5a4128'); break;
    case 'doll': at = 'hand'; q.add(loft([[0, -0.12, 0, 0.012], [0, 0.16, 0, 0.016]], 6), wood).add(ball(0, 0.19, 0, 0.028, 0.032, 0.026, 8), '#a58a68').add(ball(0, 0.05, 0, 0.032, 0.05, 0.026, 8), '#8c3a1e').add(loft([[-0.06, 0.09, 0, 0.007], [0.06, 0.1, 0, 0.007]], 5, 'z'), wood); break;
    case 'bone': at = 'neck'; q.add(loft([[-0.05, 0, 0, 0.012], [-0.03, 0, 0, 0.008], [0.03, 0, 0, 0.008], [0.05, 0, 0, 0.012]], 7, 'z'), '#e6dcc4', [0, 0, 0], [0, Math.PI / 2, 0]); for (let i = 0; i < 4; i++) q.add(ball(-0.024 + i * 0.016, 0.004, 0.0075, 0.003, 0.003, 0.002, 5), '#4a3626'); break;
    case 'horn': q.add(loft([[-0.14, 0.06, 0.06, 0.012], [-0.18, -0.02, 0.05, 0.022], [-0.2, -0.1, 0.0, 0.034], [-0.17, -0.16, -0.08, 0.05]], 8), '#d0c3a2'); break;
    case 'boot': at = 'neck'; q.add(ball(0, -0.03, 0.02, 0.045, 0.06, 0.035), '#6d4a2c').add(ball(0, -0.08, 0.05, 0.04, 0.025, 0.06), '#5a3b22'); break;
    case 'teeth': at = 'neck'; for (let i = 0; i < 5; i++) q.add(spike([(i - 2) * 0.026, 0.02 - Math.abs(i - 2) * -0.008, 0], [(i - 2) * 0.026, -0.035, 0.008], 0.009, 0, 5), '#ece3cc'); break;
    case 'ring': at = 'neck'; q.add(loft(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [Math.sin(a) * 0.02, Math.cos(a) * 0.02 - 0.01, 0, 0.0085] as [number, number, number, number]; }), 6), '#8fa0a0'); break;
    case 'feather': at = 'neck'; for (const e of [-1, 0, 1]) q.add(loft([[e * 0.012, 0.01, 0, 0.003], [e * 0.028, -0.05, 0.01, 0.013, 0.003], [e * 0.045, -0.12, 0.01, 0.002]], 5), e ? '#3a4a55' : '#e8e0d0'); break;
  }
  const o: Mesh = q.build(0.3); o.castShadow = false; o.name = 'thing'; if (at === 'hand') { m.handL.add(o); o.rotation.x = Math.PI / 2 - 1.2; } else if (at === 'back') { o.position.set(0, 0.2, -0.17); m.j.spine.add(o); } else if (at === 'neck') { o.position.set(0, 0.27, 0.16); m.j.spine.add(o); } else m.j.hips.add(o); return o;
}
