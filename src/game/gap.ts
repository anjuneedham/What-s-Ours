import { clamp, wrapAngle } from '../core/math';
import { LIMIT, REG, ground } from '../world/terrain';
import type { Game } from './game';

type XZ = { x: number; z: number };
/** The middle of the way through the western hills, from its mouth inwards. The ground itself belongs to world/terrain.ts. */
export const GAP: XZ[] = [{ x: -232, z: 30 }, { x: -256, z: 28 }, { x: -278, z: 16 }, { x: -292, z: -6 }, { x: -298, z: -30 }];
const HALFWAY = 15; /** How far in, in metres along the line, they get before they turn round. */
const FAR = 58;
const LEN = GAP.slice(1).map((p, i) => Math.hypot(p.x - GAP[i].x, p.z - GAP[i].z));

/** How far along the line a place is, and how far off to the side. */
export function along(p: XZ) {
  let best = { s: 0, off: 1e9, x: 0, z: 0 }, s = 0;
  GAP.slice(1).forEach((b, i) => { const a = GAP[i], t = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / LEN[i] ** 2), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, off = Math.hypot(p.x - x, p.z - z); if (off < best.off) best = { s: s + t * LEN[i], off, x, z }; s += LEN[i]; });
  return best;
}
const on = (s: number): XZ => { let i = 0; while (i < LEN.length - 1 && s > LEN[i]) s -= LEN[i++]; const t = clamp(s / LEN[i]), a = GAP[i], b = GAP[i + 1]; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; };
/** Whether the hills have been opened there yet. */
export const cut = () => !REG && ground(-256, 28) < 14 && ground(-278, 16) < 16;
/** The edge of the home valley, for people: the hills, except where there is a way in between them. */
export function edge(p: XZ) {
  if (!REG && p.x < -LIMIT && cut()) { const q = along(p); if (q.off < HALFWAY + 5) { if (q.off > HALFWAY) { p.x = q.x + ((p.x - q.x) / q.off) * HALFWAY; p.z = q.z + ((p.z - q.z) / q.off) * HALFWAY; } return; } }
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
  private said = 0; private plan = 0; private inside = false; private sayT = 0; private back: { t: number; tok: number; to: XZ } | null = null;
  constructor(private g: Game) {}
  /** Fewer lines, and fainter, the longer they have lived here. */
  private get loud() { const s = this.g.save; return s.done ? 1 : clamp(3 - Math.floor(s.chapter / 10), 1, 3); }
  private speak() {
    const g = this.g, hers = g.me === g.denny, L = hers ? HERS : HIS, m = (g.save.gap ??= [0, 0]), k = hers ? 0 : 1, t = L[m[k]++ % L.length]; this.said++; this.sayT = 2.6 + t.length * 0.06;
    g.ui.say(`<em class="inner" style="opacity:${[0, 0.5, 0.72, 0.95][this.loud]}">${t}</em>`);
  }
  update(dt: number) {
    const g = this.g, m = g.me; if (this.sayT > 0 && (this.sayT -= dt) <= 0 && g.ui.el('say').querySelector('.inner')) g.ui.say('');
    if (this.back) { this.home(dt); return; } if (REG || g.frozen || g.cam.cut || m.down || g.wiping || m.pos.x > -225) { if (m.pos.x > -225) this.inside = false; return; }
    const q = along(m.pos); if (q.off > 24 || !cut()) return; if (!this.inside) { if (q.s < 6) return; this.inside = true; this.said = 0; this.plan = this.loud; }
    if (this.sayT > 0 || g.foeNear(m.pos, 30)) return;
    // The last thing is said at the far end, and is the one that turns them.
    const last = this.said >= this.plan - 1, at = last ? FAR : 14 + (this.said * (FAR - 14)) / this.plan; if (q.s < at || !g.story.quiet) return;
    this.speak(); if (last) { this.back = { t: 0, tok: g.story.tok, to: on(q.s - 24) }; g.frozen = true; g.input.clear(); m.aiming = false; m.crouch = false; }
  }
  /** They stand a moment, and then their own feet take them back a little way. Then it is up to the player again. */
  private home(dt: number) {
    const g = this.g, m = g.me, b = this.back!; b.t += dt; if (g.story.tok !== b.tok) { this.back = null; return; } const stop = g.foeNear(m.pos, 26) || m.down;
    if (b.t > 2 && !m.goal && m.dist(b.to) > 1.2) m.goal = { ...b.to, r: 0.9 }; if (b.t > 1.6) g.cam.yaw += wrapAngle(m.yawTo(b.to) - g.cam.yaw) * Math.min(1, dt * 1.6);
    if (stop || (b.t > 2 && m.dist(b.to) < 1.3) || b.t > 20) { m.goal = null; g.frozen = false; this.back = null; this.said = 0; this.plan = this.loud; g.keep(); }
  }
}
