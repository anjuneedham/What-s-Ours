import { Mold, ball, loft, spike } from '../../actors/mold';
import type { Hunter } from '../../actors/hunter';
import { audio } from '../../core/audio';
import { rng } from '../../core/math';
import type { Story } from '../story';
import { chose } from '../threads';
import { mem } from './book';

type XZ = { x: number; z: number };
export const near = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- what they carry ---------- */
/** Small things that can be laid on a hide. `n` as in "the black glue". */
export const GOODS: Record<string, { n: string; make: (m: Mold) => unknown }> = {
  tar: { n: 'the black glue', make: (m) => { m.add(ball(0, 0.07, 0, 0.13, 0.08, 0.1, 10), '#17120f'); m.add(loft([[0, 0.06, 0, 0.02], [0.16, 0.16, 0.02, 0.016], [0.26, 0.3, 0.02, 0.012]], 6), '#8a6a48'); } },
  ochre: { n: 'the red earth', make: (m) => { m.add(ball(0, 0.03, 0, 0.17, 0.035, 0.14, 10), '#c9b48c'); m.add(ball(0, 0.08, 0, 0.12, 0.07, 0.1, 10), '#a8361b'); } },
  flint: { n: 'the good blade', make: (m) => m.add(loft([[-0.2, 0.03, 0, 0.012, 0.02], [-0.06, 0.04, 0, 0.022, 0.07], [0.08, 0.04, 0.01, 0.022, 0.065], [0.22, 0.03, 0.02, 0.006, 0.01]], 6, 'x'), '#4a4642') },
  fat: { n: 'the fat', make: (m) => { m.add(ball(0, 0.08, 0, 0.14, 0.09, 0.13, 10), '#e6d9b4'); m.add(loft([[-0.1, 0.12, 0, 0.012], [0, 0.18, 0, 0.012], [0.1, 0.12, 0, 0.012]], 5, 'x'), '#6b4a2f'); } },
  fur: { n: 'the soft fur', make: (m) => { const r = rng(7); for (let i = 0; i < 16; i++) m.add(ball((r() - 0.5) * 0.32, 0.05, (r() - 0.5) * 0.22, 0.07, 0.045, 0.06, 7), i % 3 ? '#6d5236' : '#97764e'); } },
  horn: { n: 'the piece of the horn', make: (m) => m.add(loft([[-0.2, 0.05, 0, 0.07], [0, 0.07, 0.02, 0.06], [0.2, 0.05, 0.08, 0.025]], 8, 'x'), '#5b4a3a') },
  tooth: { n: 'the carved tooth', make: (m) => { m.add(loft([[-0.1, 0.03, 0, 0.03], [0.02, 0.04, 0, 0.04], [0.14, 0.03, 0.02, 0.012]], 8, 'x'), '#e8dcc0'); for (let i = 0; i < 3; i++) m.add(ball(-0.05 + i * 0.05, 0.045, 0, 0.007, 0.036, 0.04, 7), '#5a3c28'); } },
  line: { n: 'Oru’s line', make: (m) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; m.add(spike([Math.sin(a) * 0.13, 0.03 + i * 0.006, Math.cos(a) * 0.13], [Math.sin(a + 0.8) * 0.13, 0.036 + i * 0.006, Math.cos(a + 0.8) * 0.13], 0.018, 0.016, 5), '#cdb38a'); } } },
  meat: { n: 'the dried meat', make: (m) => { for (let i = 0; i < 4; i++) m.add(loft([[-0.18, 0.03, (i - 1.5) * 0.06, 0.02, 0.012], [0, 0.05, (i - 1.5) * 0.065, 0.034, 0.014], [0.18, 0.03, (i - 1.5) * 0.06, 0.015, 0.01]], 6, 'x'), i % 2 ? '#5d2a1d' : '#78392a'); } },
  shiny: { n: 'a round shiny stone', make: (m) => m.add(ball(0, 0.07, 0, 0.08, 0.07, 0.08, 12), '#8fa3a8') },
  feather: { n: 'the long grey feather', make: (m) => { m.add(loft([[-0.3, 0.02, 0, 0.006], [0.3, 0.03, 0.03, 0.004]], 5, 'x'), '#e8e2d4'); m.add(loft([[-0.12, 0.025, 0, 0.004, 0.01], [0.08, 0.03, 0.01, 0.005, 0.055], [0.3, 0.03, 0.03, 0.003, 0.008]], 6, 'x'), '#8d949b'); } },
  white: { n: 'the white stone', make: (m) => { for (let i = 0; i < 5; i++) m.add(spike([(i - 2) * 0.05, 0, 0], [(i - 2) * 0.09, 0.16 + (i % 2) * 0.07, 0.03 * (i - 2)], 0.045, 0.012, 6), i % 2 ? '#f4f1ea' : '#ddd7ce'); } },
  hair: { n: 'the horse hair', make: (m) => { for (let i = 0; i < 9; i++) m.add(loft([[-0.26, 0.02 + i * 0.004, (i - 4) * 0.012, 0.007], [0, 0.04, (i - 4) * 0.02, 0.008], [0.28, 0.02, (i - 4) * 0.035, 0.004]], 5, 'x'), i % 2 ? '#2a1f18' : '#4a3826'); } },
  // Theirs.
  skin: { n: 'the big water skin', make: (m) => { m.add(ball(0, 0.16, 0, 0.32, 0.17, 0.2, 12), '#8d6a45'); m.add(loft([[0.26, 0.2, 0, 0.09], [0.42, 0.26, 0, 0.045], [0.5, 0.28, 0, 0.05]], 8, 'x'), '#6b4a2f'); m.add(loft([[-0.24, 0.3, 0, 0.014], [0, 0.42, 0, 0.014], [0.26, 0.3, 0, 0.014]], 5, 'x'), '#4a3322'); } },
  boots: { n: 'the horsehide boots', make: (m) => { for (const s of [-1, 1]) m.add(loft([[s * 0.11, 0, -0.03, 0.055, 0.12], [s * 0.11, 0.09, -0.05, 0.06, 0.09], [s * 0.11, 0.32, -0.07, 0.075, 0.08]], 8), '#7d5a3a'); } },
  awl: { n: 'the bone point', make: (m) => m.add(loft([[-0.14, 0.03, 0, 0.026], [0, 0.03, 0, 0.018], [0.18, 0.025, 0, 0.004]], 7, 'x'), '#e2d6ba') },
  amber: { n: 'the yellow stone you can see through', make: (m) => m.add(ball(0, 0.05, 0, 0.075, 0.05, 0.06, 10), '#e0962a') },
};
export const good = (id: string) => { const m = new Mold(); GOODS[id].make(m); const o = m.build(0.1, id === 'shiny' || id === 'amber' || id === 'flint' ? 0.35 : 0.9); o.scale.setScalar(1.25); return o; };
export const has = (s: Story, id: string) => mem(s.g.save).have.includes(id);
export function take(s: Story, id: string, quiet = false) { const w = mem(s.g.save); if (!w.have.includes(id)) w.have.push(id); if (!quiet) { audio.play('learn', 0.6); s.g.ui.pop(GOODS[id].n[0].toUpperCase() + GOODS[id].n.slice(1)); } s.g.keep(); }
export function drop(s: Story, id: string) { const w = mem(s.g.save); w.have = w.have.filter((q) => q !== id); s.g.keep(); }
export const seen = (s: Story, id: string) => mem(s.g.save).seen.includes(id);
export function notice(s: Story, id: string) { const w = mem(s.g.save); if (!w.seen.includes(id)) { w.seen.push(id); audio.play('learn', 0.5); s.g.keep(); } }

/* ---------- ways to spend time in a place ---------- */
export interface Stop { at: XZ | (() => XZ); label: string; r?: number; hold?: number; run: () => Promise<void> | void }
/**
 * Several things that can be done in any order. Where they are is only shown after a while, so that looking for them is worth something:
 * `late` seconds without finding one. The goal is met after `need` of them; the rest stay there for whoever wants them, until the chapter moves on.
 */
export async function rounds(s: Story, t: string, sub: string, list: Stop[], o: { need?: number; late?: number } = {}) {
  const g = s.g, need = o.need ?? list.length, left = new Set(list), at = (q: Stop) => (typeof q.at === 'function' ? q.at() : q.at); let busy = false, done = 0, since = s.time, ids: string[] = [];
  const go = () => s.goal(need > 1 ? `${t} (${Math.min(done, need)} of ${need})` : t, sub, () => (!busy && s.time - since > (o.late ?? 0) ? [...left].sort((a, b) => g.me.dist(at(a)) - g.me.dist(at(b))).map(at)[0] ?? null : null)); go();
  await new Promise<void>((res) => list.forEach((q, i) => { const id = `rd${i}-${Math.round(s.time * 60)}`; ids.push(id); g.asks.push({ id, at: () => at(q), r: q.r ?? 2.8, label: q.label, hold: q.hold ?? 0.8, story: true, when: () => !busy && left.has(q), run: () => { busy = true; left.delete(q); audio.play('pick'); g.count('use'); g.asks = g.asks.filter((a) => a.id !== id); s.goal(''); void Promise.resolve(q.run()).then(async () => { await s.wait(0.2); busy = false; done++; since = s.time; if (done >= need) { g.asks = g.asks.filter((a) => !ids.includes(a.id)); res(); } else go(); }); } }); }));
  s.goal('');
}
/** Things on the ground that can be looked at along the way, or not. They stay until the chapter ends, and nothing says that they are there. */
export function extras(s: Story, list: Stop[]) { for (const q of list) void s.use(q.label, q.at, q.r ?? 2.6, q.hold ?? 0.7, () => s.quiet).then(() => q.run()); }
/** Stand at a place with your mouth shut, and hear what is there. Moving starts it again. */
export async function listen(s: Story, at: XZ, t: string, sub: string, hear: [string, number, string][]) {
  const g = s.g; await s.reach(at, 4, t, sub); s.goal('Stay still, and listen', 'Not even your feet'); let q = 0; await s.until(() => { q = g.me.speed < 0.25 ? q + 1 / 60 : 0; return q > 2.2; });
  for (const [snd, vol, txt] of hear) { if (snd) audio.play(snd, vol); s.bark(txt); await s.wait(2.6 + txt.length * 0.055); } s.goal('');
}
/** The light moves along while they do something. */
export function drift(s: Story, to: number, secs: number) { const g = s.g, from = g.sky.hour, t0 = s.time; s.every(() => { const k = Math.min(1, (s.time - t0) / secs); g.sky.hour = from + (to - from) * k; return k >= 1; }); }
/** A few lines with somebody, without taking the game out of the player's hands for long. */
export async function talk(s: Story, who: Hunter, lines: (string | [string, Hunter])[], back = 2.9) {
  const g = s.g, m = g.me; s.cine(); s.face(who, m.pos); s.face(m, who.pos); if (g.mate.dist(who.pos) > 3.4) g.mate.goal = { x: m.pos.x + Math.cos(m.yaw) * 1.3, z: m.pos.z - Math.sin(m.yaw) * 1.3, r: 0.5 }; s.two(m, who, back); for (const l of lines) await (typeof l === 'string' ? s.line(l) : s.line(l[0], l[1])); s.play(); who.face = null;
}
/** What somebody at the edge thinks of them, since the hide. */
export type How = 'fair' | 'kind' | 'poor' | 'snatch' | 'none';
export const how = (s: Story): How => (chose(s.g, 'w_swap') || 'fair') as How;
