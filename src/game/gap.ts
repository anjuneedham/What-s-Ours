import { clamp, wrapAngle } from '../core/math';
import { GAP, gapAt } from '../world/gap';
import { LIMIT, REG } from '../world/terrain';
import type { Game } from './game';

type XZ = { x: number; z: number };
/** Half as wide as people may walk in there, and how far in, in metres from the mouth, they get before they turn round. */
const SIDE = 15, FAR = 58, END = 68;
/** How far in people can walk at the moment, in metres from the mouth. */
export const way = { end: END };
/** A place on the middle line, so many metres in from the mouth. */
export const on = (s: number): XZ => { for (let i = 1; i < GAP.length; i++) { const [ax, az] = GAP[i - 1], [bx, bz] = GAP[i], l = Math.hypot(bx - ax, bz - az); if (s <= l || i === GAP.length - 1) { const t = clamp(s / l); return { x: ax + (bx - ax) * t, z: az + (bz - az) * t }; } s -= l; } return { x: GAP[0][0], z: GAP[0][1] }; };
/** The edge of the home valley, for people: the hills, except where there is a way in between them. */
export function edge(p: XZ) {
  if (!REG && p.x < -LIMIT) { const q = gapAt(p.x, p.z); if (q.d < SIDE + 5) { const c = on(Math.min(q.s, way.end)), d = Math.hypot(p.x - c.x, p.z - c.z), m = q.s >= way.end ? 1 : SIDE; if (d > m) { p.x = c.x + ((p.x - c.x) / d) * m; p.z = c.z + ((p.z - c.z) / d) * m; } return; } }
  p.x = clamp(p.x, -LIMIT, LIMIT); p.z = clamp(p.z, -LIMIT, LIMIT);
}

/** What each of them hears in there, in their own voice, in this order. Nobody ever says what it is. */
const HERS = [
  'It is only a gap. I could be back before the fire is low.', 'Did I bank the fire?', 'If I go, who is here when she comes back?',
  'She would call from the door. Once. She never calls twice.', 'You stay where they left you. That is how they find you.', 'The hill looks small from here. I do not like it small.', 'Not today. There is wood to get in.',
];
const HIS = [
  'He counts us at night. A hand on every head.', 'One. Two. Three. Four. Five. Six.', 'And then he stops, and he waits.',
  'He never says that there is another one. He only waits.', 'Six. I can hear it from here, and it is not even dark.', 'There are two of us at our fire. Somebody should be there to count them.', 'One. Two. It does not take long. But you have to be there.',
];

/** A way out of the valley, and nothing in it but the two of them. Nothing stops them. They go as far as they can, and then they go home. */
export class Gap {
  private said = 0; private plan = 0; private inside = false; private sayT = 0; private held = -99; private back: { t: number; tok: number; to: XZ } | null = null;
  constructor(private g: Game) {}
  /** Fewer lines, and fainter, the longer they have lived here. */
  private get loud() { const s = this.g.save; return s.done ? 1 : clamp(3 - Math.floor(s.chapter / 10), 1, 3); }
  private speak() {
    const g = this.g, hers = g.me === g.denny, L = hers ? HERS : HIS, m = (g.save.gap ??= [0, 0]), k = hers ? 0 : 1, t = L[m[k]++ % L.length]; this.said++; this.sayT = 2.6 + t.length * 0.06;
    g.ui.say(`<em class="inner" style="opacity:${[0, 0.7, 0.82, 0.95][this.loud]}">${t}</em>`);
  }
  update(dt: number) {
    const g = this.g, m = g.me; if (g.save.west?.at) return; if (this.sayT > 0 && (this.sayT -= dt) <= 0 && g.ui.el('say').querySelector('.inner')) g.ui.say('');
    if (this.back) { this.home(dt); return; } if (REG || g.frozen || g.cam.cut || m.down || g.wiping || m.pos.x > -225) { if (m.pos.x > -225) { this.inside = false; this.held = -99; } return; }
    const q = gapAt(m.pos.x, m.pos.z); if (q.d > 24) return; if (!this.inside) { if (q.s < 6) return; this.inside = true; this.said = 0; this.plan = this.loud; }
    if (this.sayT > 0 || g.foeNear(m.pos, 30)) return;
    // The last thing is said at the far end, and is the one that turns them.
    const last = this.said >= this.plan - 1, at = last ? FAR : 14 + (this.said * (FAR - 14)) / this.plan; if (q.s < Math.max(at, this.held + 7) || !g.story.quiet) return;
    this.speak(); if (last) { this.back = { t: 0, tok: g.story.tok, to: on(q.s - 14) }; g.frozen = true; g.input.clear(); m.aiming = false; m.crouch = false; }
  }
  /** They stand a moment, and then their own feet take them back a little way. Then it is up to the player again. */
  private home(dt: number) {
    const g = this.g, m = g.me, b = this.back!; b.t += dt; if (g.story.tok !== b.tok) { this.back = null; return; } const stop = g.foeNear(m.pos, 26) || m.down;
    if (b.t > 2 && !m.goal && m.dist(b.to) > 1.2) m.goal = { ...b.to, r: 0.9 }; if (b.t > 1.6) g.cam.yaw += wrapAngle(m.yawTo(b.to) - g.cam.yaw) * Math.min(1, dt * 1.6);
    if (stop || (b.t > 2 && m.dist(b.to) < 1.3) || b.t > 20) { m.goal = null; g.frozen = false; this.back = null; this.held = gapAt(m.pos.x, m.pos.z).s; this.said = 0; this.plan = 1; g.keep(); }
  }
}
