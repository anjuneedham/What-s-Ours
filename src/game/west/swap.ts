import { Group, type Mesh } from 'three';
import { Mold, loft, mix } from '../../actors/mold';
import type { Hunter } from '../../actors/hunter';
import { audio } from '../../core/audio';
import { clamp, damp, noise } from '../../core/math';
import { ground } from '../../world/terrain';
import type { Story } from '../story';
import { drop, good, GOODS, take, type How } from './kit';

type XZ = { x: number; z: number };
interface Piece { id: string; mesh: Mesh; x: number; z: number; /** Ours: over the line. Theirs: asked for. */ over: boolean; home: number }
/**
 * Everything about one swap. Worth is never shown, and never said: only what the other person does about it. `worth` is what a thing is to
 * them, today, given who they are and what has been noticed about them; `cost` is how hard their own things are to part with.
 */
export interface Terms { who: Hunter; name: string; at: XZ; ours: string[]; cost: Record<string, number>; must: string; worth: (id: string) => number; /** What they do when a thing is put down. */ says: (id: string) => string; /** What they look at, when it is not enough. */ hint: string[]; tooMuch: string; no: string; yes: string; snatched: string }
export interface Result { how: How; got: string[]; gave: string[] }

/** Two rows on a hide with a line down the middle. Our side is the south one. Nobody says a word that the other side knows, and it works anyway. */
export class Swap {
  readonly ours: Piece[]; readonly theirs: Piece[]; refused = false; over = false; private busy = 0; private tries = 0; private root = new Group(); private end!: (r: Result) => void; readonly done: Promise<Result>; private ids: string[] = [];
  constructor(private s: Story, readonly cfg: Terms) {
    const c = cfg, y = ground(c.at.x, c.at.z), row = (l: string[], z: number): Piece[] => l.map((id, i) => { const mesh = good(id), x = (i - (l.length - 1) / 2) * 0.86; mesh.castShadow = true; this.root.add(mesh); return { id, mesh, x, z: z + (z > 0 ? 0.6 : 0), over: false, home: z }; });
    const w = Math.max(c.ours.length, 4) * 0.46 + 0.7, m = new Mold(), n = 9; for (let i = 0; i < n; i++) { const x0 = -w + (i * 2 * w) / n, x1 = x0 + (2 * w) / n; m.add(loft([[x0, 0.03 + 0.02 * noise(i, 1), 0, 0.02, 1.75 + 0.12 * noise(i * 1.3, 4)], [x1, 0.03 + 0.02 * noise(i + 1, 1), 0, 0.02, 1.75 + 0.12 * noise((i + 1) * 1.3, 4)]], 10, 'x'), (x, _y, z) => mix('#b08f64', '#8a6a45', 0.5 + noise(x * 1.3, z * 1.7) * 0.7)); }
    m.add(loft([[-w + 0.1, 0.075, 0, 0.008, 0.022], [w - 0.1, 0.075, 0.01, 0.008, 0.022]], 6, 'x'), '#5a2c1c'); this.root.add(m.build(0.1)); this.root.position.set(c.at.x, y, c.at.z); this.ours = row(c.ours, 1.15); this.theirs = row(Object.keys(c.cost), -0.85); s.g.scene.add(this.root); s.marks.push(this.root);
    this.done = new Promise((r) => (this.end = r)); this.asks(); s.every((dt) => this.step(dt));
  }
  private at(p: Piece): XZ { return { x: this.cfg.at.x + p.x, z: this.cfg.at.z + p.z }; }
  private ask(id: string, at: () => XZ, r: number, label: string | (() => string), hold: number, when: () => boolean, run: () => void) { this.ids.push(id); this.s.g.asks.push({ id, at, r, label, hold, story: true, when: () => !this.over && this.s.time > this.busy && when(), run }); }
  private asks() {
    for (const p of this.ours) this.ask('sw-o-' + p.id, () => this.at(p), 1.5, () => (p.over ? `Take back ${GOODS[p.id].n}` : `Push ${GOODS[p.id].n} over the line`), 0.45, () => true, () => this.push(p));
    for (const p of this.theirs) {
      this.ask('sw-t-' + p.id, () => this.at(p), 1.5, () => (p.over ? `Not ${GOODS[p.id].n}` : `Touch ${GOODS[p.id].n}`), 0.45, () => !(p.over && this.refused), () => { p.over = !p.over; this.refused = false; audio.play('pick'); this.say(p.over ? `${this.cfg.name} looks at it, and at you. That one. Yes. She has seen.` : `${this.cfg.name} puts it back in line with the others.`); });
      this.ask('sw-g-' + p.id, () => this.at(p), 1.5, () => `Pick up ${GOODS[p.id].n} anyway`, 2, () => p.over && this.refused, () => this.finish('snatch'));
    }
    const w = Math.max(this.cfg.ours.length, 4) * 0.46 + 1.3, c = this.cfg.at; this.ask('sw-done', () => ({ x: c.x - w, z: c.z + 1 }), 1.3, 'Open your hands: that is all of it', 0.8, () => true, () => this.offer()); this.ask('sw-no', () => ({ x: c.x + w, z: c.z + 1 }), 1.3, 'Shake your head, and leave it', 1.6, () => true, () => this.finish('none'));
  }
  private say(t: string, more = 0) { this.s.bark(t); this.busy = this.s.time + 0.9 + more; }
  private push(p: Piece) { p.over = !p.over; this.refused = false; audio.play('pick'); if (!p.over) { this.say(`${this.cfg.name} lets it go. She does not look sorry, and she does not look pleased.`); return; } this.say(this.cfg.says(p.id), 0.6); this.cfg.who.pose = { sit: true, reach: true }; void this.s.wait(1.4).then(() => { if (!this.over) this.cfg.who.pose = { sit: true }; }); }
  /** What has been put down, against what has been asked for. */
  private sums() { const a = this.ours.filter((p) => p.over).reduce((n, p) => n + this.cfg.worth(p.id), 0), b = this.theirs.filter((p) => p.over).reduce((n, p) => n + this.cfg.cost[p.id], 0); return { a, b, d: a - b }; }
  private offer() {
    const c = this.cfg, { b, d } = this.sums(); if (!b) { this.say(`${c.name} waits. She looks along her own row. You have not said which.`); return; } if (!this.ours.some((p) => p.over)) { this.say(`${c.name} looks at your side of the line, where everything still is. Then she looks at you, quite kindly.`); this.refused = true; return; }
    // When there is nothing left to push across, she lets it go, and both of them know it.
    if (d < -0.3 && this.ours.some((p) => !p.over)) { this.refused = true; this.say(`${c.no} ${c.hint[this.tries++ % c.hint.length]}`, 1); return; }
    this.finish(d < -0.3 ? 'poor' : d > 2.2 ? 'kind' : 'fair');
  }
  private finish(how: How) {
    if (this.over) return; this.over = true; const s = this.s, c = this.cfg, got = how === 'none' ? [] : this.theirs.filter((p) => p.over).map((p) => p.id), gave = how === 'none' || how === 'snatch' ? [] : this.ours.filter((p) => p.over).map((p) => p.id); s.g.asks = s.g.asks.filter((a) => !this.ids.includes(a.id));
    gave.forEach((id) => drop(s, id)); got.forEach((id) => take(s, id, true)); audio.play(how === 'snatch' ? 'whine' : 'learn', 0.5); c.who.model.mood = how === 'snatch' ? 'stern' : how === 'none' ? 'sad' : how === 'poor' ? 'calm' : 'glad'; s.bark(how === 'snatch' ? c.snatched : how === 'kind' ? c.tooMuch : how === 'none' ? `${c.name} nods, and begins to put her things away, in order.` : c.yes);
    s.g.save.chose.w_swap = how; s.g.keep(); void s.wait(4.2).then(() => { for (const p of [...this.ours, ...this.theirs]) p.mesh.visible = false; this.end({ how, got, gave }); });
  }
  private step(dt: number) {
    const { a, b, d } = this.sums(), k = b ? clamp(a / b) : 0; if (!this.over) this.cfg.who.model.mood = b ? (d > 2.2 ? 'afraid' : d > -0.3 ? 'glad' : this.refused ? 'stern' : 'calm') : 'calm';
    // Hers comes nearer the line as yours gets nearer to being enough. That is the whole of the arithmetic.
    for (const p of this.ours) p.z = damp(p.z, p.over ? -0.05 : 1.15, 6, dt); for (const p of this.theirs) p.z = damp(p.z, p.over ? -0.72 + 0.6 * k : -0.85, 5, dt);
    for (const p of [...this.ours, ...this.theirs]) p.mesh.position.set(p.x, 0.06, p.z); return this.over && this.s.swap !== this;
  }
}
/** Do one, from sitting down to getting up. */
export async function swap(s: Story, c: Terms): Promise<Result> { const w = (s.swap = new Swap(s, c)); s.goal(`Make a swap with ${c.name}`, 'Touch what you want. Push over what you can spare. Then watch her hands'); const r = await w.done; s.swap = null; s.goal(''); return r; }
