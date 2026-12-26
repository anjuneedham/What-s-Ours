import type { Hunter } from '../actors/hunter';
import type { Ask, Game } from '../game/game';
import { wrapAngle } from '../core/math';

type XZ = { x: number; z: number };
export type Side = 'd' | 'n';
export interface Sign { t: string; sub: string }
/** Something both players can see: where an answer is, what it is called, and who wants it (1 Denny, 2 Neander, 3 both). */
export interface Mark { x: number; z: number; label: string; who: number }
type Mine = Ask & { own0?: () => void };

const HOLD = 3, TIRED = 12, ALONE = 10, SLOW = 45;
/**
 * The big choices belong to both of them. Each puts a hand on one answer, or points at it. The same answer: done. Two different ones:
 * go over to the other's, or hold your arm out toward your own and keep it there. Whoever lets it drop has given way.
 * If neither does, both arms give out together, and it goes to the one who gave way the last time.
 * Nobody can be stuck: one player who does nothing cannot hold up the other for more than a few seconds.
 */
export class Council {
  marks: Mark[] = []; sign: Record<Side, Sign | null> = { d: null, n: null };
  private vote: Record<Side, number> = { d: -1, n: -1 }; private held: Record<Side, number> = { d: 0, n: 0 }; private kind: '' | 'pick' | 'answer' = ''; private at: XZ[] = []; private labels: string[] = []; private t = 0; private split = 0; private aimed: Record<Side, [number, number]> = { d: [-1, 0], n: [-1, 0] }; private force = -1; private forceT = 0; private turn: Side = 'n'; private tired = false;
  constructor(private g: Game, private note: (t: string) => void) {
    const s = g.story, up = s.update.bind(s);
    // A question answered with an arm is only heard once they agree. The chapter then sees one arm, pointing one way.
    s.update = (dt) => { if (this.kind !== 'answer') { up(dt); return; } const y = g.cam.yaw, p = g.pointed; g.pointed = this.force >= 0 ? Math.max(p, 0.1) : 0; if (this.force >= 0 && this.at[this.force]) g.cam.yaw = g.me.yawTo(this.at[this.force]); up(dt); g.cam.yaw = y; g.pointed = g.pointing ? p : 0; };
  }
  get busy() { return this.kind !== ''; }
  private who(k: Side): Hunter { return k === 'd' ? this.g.denny : this.g.neander; }
  /** Where an arm is pointing, or a hand is lying. */
  private aim(k: Side): number {
    const g = this.g, h = this.who(k); if (k === 'd' ? g.pointed <= 0 : h.pose.point == null) return -1; const y = k === 'd' ? g.cam.yaw : h.yaw; let b = -1, d = 0.42; this.at.forEach((p, i) => { const e = h.dist(p) < 1.6 && this.vote[k] === i ? 0.3 : Math.abs(wrapAngle(h.yawTo(p) - y)); if (e < d) { d = e; b = i; } }); return b;
  }
  /** Is this ask one of the answers? If so it is a vote, not an order. */
  private take(L: Mine[]) { L.forEach((a, i) => { if (!a.own0) { a.own0 = a.run; a.run = () => this.cast(this.g.me === this.g.neander ? 'n' : 'd', i); } }); }
  private cast(k: Side, i: number) { if (this.vote[k] === i) return; this.vote[k] = i; this.held.d = this.held.n = 0; this.split = 0; this.tired = false; }
  step(dt: number, both: boolean) {
    const g = this.g, L = g.asks.filter((a) => /^pick\d/.test(a.id)) as Mine[]; const kind = L.length ? 'pick' : g.pointing && g.story.options?.length ? 'answer' : '';
    if (kind !== this.kind || !both) { if (this.kind === 'pick' && kind === 'pick' && !both) { for (const a of L) if (a.own0) { a.run = a.own0; delete a.own0; } const v = this.vote.d; this.reset(); if (v >= 0) L[v]?.run(); return; } if (this.kind) this.reset(); if (!both || !kind) return; this.kind = kind; this.t = 0; this.at = kind === 'pick' ? L.map((a) => a.at()) : g.story.options!.slice(); this.labels = L.map((a) => (typeof a.label === 'string' ? a.label : a.label())); }
    if (!kind) return; this.t += dt; if (this.force >= 0) { if ((this.forceT -= dt) <= 0) this.force = -1; return; } if (kind === 'pick') { this.take(L); if (this.vote.d >= 0 || this.vote.n >= 0) g.pointing = true; }
    for (const k of ['d', 'n'] as const) { const i = this.aim(k), a = this.aimed[k]; if (i === a[0]) a[1] += dt; else this.aimed[k] = [i, 0]; this.held[k] = i >= 0 && i === this.vote[k] && this.split > 0.8 ? this.held[k] + dt : 0; if (kind === 'answer' && i >= 0 && i !== this.vote[k] && this.aimed[k][1] > 0.7) this.cast(k, i); }
    const { d, n } = this.vote; this.marks = this.at.map((p, i) => ({ x: p.x, z: p.z, label: this.labels[i] ?? '', who: (d === i ? 1 : 0) | (n === i ? 2 : 0) })); this.sign.d = this.sign.n = null; if (d < 0 && n < 0) return;
    if (d === n) { this.finish(d, ''); return; } this.split += dt; const arm = kind === 'pick' ? 'Go and put your hand on theirs, or' : 'Point where they are pointing, or', key = g.input.touch ? 'the hand button' : 'G';
    if (d < 0 || n < 0) { // One of them has said.
      const k: Side = d < 0 ? 'n' : 'd', o: Side = d < 0 ? 'd' : 'n', i = this.vote[k], what = this.labels[i] ? `: ${this.labels[i].toLowerCase()}` : ''; this.sign[k] = { t: `Wait for ${this.who(o).name}`, sub: this.split > ALONE ? `Or hold your arm out toward your answer (${key}), and it is settled` : 'You have said what you want' }; this.sign[o] = { t: `${this.who(k).name} has chosen${what}`, sub: kind === 'pick' ? 'Put your hand on the one that you want' : `Look, and hold ${key}` };
      if ((this.split > ALONE && this.held[k] > HOLD) || this.split > SLOW) this.finish(i, `${this.who(o).name} leaves it to ${this.who(k).name}`); return; }
    for (const [k, o] of [['d', 'n'], ['n', 'd']] as const) this.sign[k] = { t: this.labels[this.vote[o]] ? `${this.who(o).name} wants: ${this.labels[this.vote[o]].toLowerCase()}` : `${this.who(o).name} is pointing somewhere else`, sub: `${arm} hold your arm out toward yours (${key}). Whoever lets it drop gives way` };
    const H = this.held; if (!this.tired && Math.min(H.d, H.n) > 7) { this.tired = true; this.note('Both arms are beginning to shake'); }
    if (H.d > HOLD && H.n <= 0) this.finish(d, 'Neander lets his arm drop'); else if (H.n > HOLD && H.d <= 0) this.finish(n, 'Denny lets her arm drop');
    else if (Math.min(H.d, H.n) > TIRED || this.split > SLOW * 1.6) { const w = this.turn; this.turn = w === 'd' ? 'n' : 'd'; this.finish(this.vote[w], `Both arms fall down at once. It is ${w === 'd' ? 'her' : 'his'} turn to have it`, false); }
  }
  private finish(i: number, why: string, learn = true) {
    const g = this.g, { d, n } = this.vote; if (learn && d >= 0 && n >= 0 && d !== n) this.turn = i === d ? 'n' : 'd'; if (why) this.note(why); else if (d === n) this.note('They want the same thing'); this.sign.d = this.sign.n = null;
    if (this.kind === 'pick') { const a = (g.asks as Mine[]).find((q) => q.id === 'pick' + i); this.reset(); a?.own0?.(); } else { this.force = i; this.forceT = 2; this.vote = { d: i, n: i }; }
  }
  private reset() { if (this.kind === 'pick') { this.g.pointing = false; this.g.me.pose.point = null; } this.kind = ''; this.vote = { d: -1, n: -1 }; this.held = { d: 0, n: 0 }; this.aimed = { d: [-1, 0], n: [-1, 0] }; this.split = 0; this.force = -1; this.marks = []; this.sign = { d: null, n: null }; this.tired = false; }
}
