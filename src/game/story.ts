import { Vector3, type Mesh } from 'three';
import { Animal, type Brain } from '../actors/animal';
import type { Kind } from '../actors/beast';
import type { Look } from '../actors/human';
import { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { clamp, lerp, rng, wrapAngle } from '../core/math';
import { caveSolid } from '../world/cave';
import { print, track } from '../world/fx';
import { CAVE, P } from '../world/places';
import type { Season } from '../world/season';
import { ground } from '../world/terrain';
import { CAIRNS } from '../world/wonders';
import { CHAPTERS, OPEN } from './chapters';
import type { Game } from './game';
import { DAYS, type Job } from './days';
import { WONDERS } from '../world/wonders';
import { Trip } from './journeys';
import { handBack, lend } from './state';
import { REGIONS } from '../world/regions';
import { ACTS } from './acts';
import { secrets } from './beats';
import { remember } from './lands';
import { allowed, clue, stick } from './threads';
import { HIS, His, opened } from './his';
import { GAP, gapAt } from '../world/gap';
import { way } from './gap';
import { WEST, next } from './west/book';
import { west } from './west/run';

export type XZ = { x: number; z: number };
/** Somebody new: one of the four bodies, with their own face, hides, hair and years. */
export function stranger(i: number, l: Partial<Look>): Look {
  const r = rng(i * 71 + 9 + Math.round((l.height ?? 1.6) * 100)), pick = (a: string[]) => a[Math.floor(r() * a.length)], f = !!l.female, h = l.height ?? (f ? 1.56 : 1.66);
  const [hide, hide2] = [['#8d6f4c', '#5a3f28'], ['#7a6a58', '#463a2e'], ['#a08258', '#5f4226'], ['#6a4c34', '#3c281a'], ['#94826a', '#6a5136'], ['#7d5232', '#4a2c1a']][Math.floor(r() * 6)];
  return { height: h, width: h < 1.35 ? 0.98 : f ? 1.02 : 1.2, skin: pick(['#b8805a', '#a87250', '#c08a64', '#9c6845']), hair: pick(['#8a3f1b', '#4a2413', '#6b4a2c', '#a65a2a', '#38200f']), hairLen: f ? 0.34 : 0.22, beard: false, brow: 0.9, hide, hide2, female: f, seed: 40 + i * 7, ...l };
}
type Look3 = XZ & { up?: number };
export interface Scene0 { season: Season; hour: number; storm?: number; snow?: number; d: [number, number, number]; n?: [number, number]; wild?: boolean; clock?: boolean }

/** Runs chapters as plain async functions on game time. A new chapter abandons every pending wait. */
export class Story {
  tok = 0; time = 0;
  private waits: { f: () => boolean; res: () => void }[] = []; private ticks: ((dt: number) => boolean | void)[] = []; private skip = false; private barkT = 0; private lineT = 0;
  /** What can be answered right now, for choices and gestures. */
  options: { x: number; z: number }[] | null = null;
  /** Two hides on the ground and what lies on them, while a swap is going on. */
  swap: import('./west/swap').Swap | null = null;
  /** Neander's own side of a chapter, when it is being played. */
  readonly his: His;
  constructor(readonly g: Game) { this.his = new His(this); }
  /** Nobody is saying anything. */
  get quiet() { return this.barkT <= 0; }

  update(dt: number) {
    this.time += dt; this.skip = this.g.input.hit('skip'); if (this.barkT > 0 && (this.barkT -= dt) <= 0) this.g.ui.say('');
    for (const t of this.ticks.slice()) if (this.ticks.includes(t) && t(dt) === true) this.ticks = this.ticks.filter((q) => q !== t); // One of them may start or stop another.
    const due = this.waits.slice().filter((w) => w.f()); if (due.length) { this.waits = this.waits.filter((w) => !due.includes(w)); due.forEach((w) => w.res()); }
  }
  until(f: () => boolean) { return new Promise<void>((res) => this.waits.push({ f, res })); }
  wait(s: number) { const t = this.time + s; return this.until(() => this.time >= t); }
  every(f: (dt: number) => boolean | void) { this.ticks.push(f); return () => { this.ticks = this.ticks.filter((t) => t !== f); }; }

  /* ---------- telling ---------- */
  private words(t: string, gloss = false) { return t.replace(/\{(\w+)\}/g, (_, id: string) => (gloss ? { friend: 'friend', cave: 'home', wolf: this.g.word('wolf') }[id] ?? id : `<b>${this.g.word(id)}</b>`)); }
  /** Narration, or speech if `who` is given. Coined words are spoken aloud and translated underneath. */
  private show(t: string, who?: Hunter) {
    audio.line(t);
    const talk = who && t.includes('{'); this.g.ui.say(who ? `${this.words(t)}${talk ? `<small>${who.name}: ${this.words(t, true)}</small>` : ''}` : `<em>${this.words(t)}</em>`);
    if (who) { who.model.talk = 0.6 + t.length * 0.05; const ids = [...t.matchAll(/\{(\w+)\}/g)].map((m) => this.g.word(m[1])); if (ids.length) audio.speak(ids.join(' '), who.pitch); }
  }
  async line(t: string, who?: Hunter) { this.barkT = 0; this.show(t, who); this.lineT = this.time; const d = 1.7 + t.length * 0.054; await this.until(() => this.time - this.lineT > d || (this.skip && this.g.frozen && this.time - this.lineT > 0.3)); this.g.ui.say(''); await this.wait(0.12); }
  bark(t: string, who?: Hunter) { this.show(t, who); this.barkT = 2.2 + t.length * 0.055; }

  cine() { const g = this.g; g.frozen = true; g.ui.cine(true); g.input.clear(); g.target = null; g.ui.goal(''); for (const h of [g.denny, g.neander]) { h.mode = 'stay'; h.crouch = false; h.aiming = false; h.drawn = false; h.goal = null; } }
  play() { const g = this.g; g.cam.cut = null; g.frozen = false; g.ui.cine(false); g.ui.say(''); this.barkT = 0; for (const h of [g.denny, g.neander]) { h.mode = 'follow'; h.goal = null; h.face = null; h.pose = {}; } }
  private v(p: Look3 | (() => Look3)) { return () => { const q = typeof p === 'function' ? p() : p; return new Vector3(q.x, ground(q.x, q.z) + (q.up ?? 1.2), q.z); }; }
  shot(a: Look3, b: Look3, la: Look3 | (() => Look3), lb: Look3 | (() => Look3) = la, d = 7, fov = 42) { this.g.cam.cut = { a: this.v(a)(), b: this.v(b)(), la: this.v(la), lb: this.v(lb), t: 0, d, fov }; }
  /** A two-person framing that picks whichever side has open air. */
  two(a: Hunter = this.g.denny, b: Hunter = this.g.neander, back = 2.7, on?: Hunter) {
    const g = this.g, me = g.me, him = b === me ? a : b; if (a.dist(b.pos) > 3.4 && !g.extras.includes(him) && !him.down) { const w = me.yawTo(him.pos); him.put(me.pos.x + Math.sin(w) * 2, me.pos.z + Math.cos(w) * 2); }
    if (!a.face) a.yaw = a.yawTo(b.pos); if (!b.face) b.yaw = b.yawTo(a.pos); const tall = Math.max(1, Math.max(a.model.look.height, b.model.look.height) / 1.46); back = Math.max(back, a.dist(b.pos) * 0.82 + 1) * tall * tall;
    const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2, t = a.yawTo(b.pos) + Math.PI / 2; let best = { x: mx + Math.sin(t) * back, z: mz + Math.cos(t) * back };
    for (const s of [1, -1, 0.6, -0.6]) { const q = { x: mx + Math.sin(t) * back * s, z: mz + Math.cos(t) * back * s }; if (!caveSolid(new Vector3(q.x, ground(q.x, q.z) + 1.4, q.z))) { best = q; break; } }
    const f = on ? { x: lerp(mx, on.pos.x, 0.85), z: lerp(mz, on.pos.z, 0.85), up: 1.25 * tall } : { x: mx, z: mz, up: 1.1 * tall * tall }; this.shot({ ...best, up: 1.45 * tall }, { x: lerp(best.x, mx, 0.12), z: lerp(best.z, mz, 0.12), up: 1.4 }, f, f, 9, 40);
  }
  face(a: Hunter, b: XZ) { a.face = b; a.goal = null; }
  async fade(to: number, d = 0.8) { const from = 1 - to; let t = 0; let done = false; this.every((dt) => { t += dt; this.g.ui.fade(lerp(from, to, clamp(t / d))); if (t >= d) { done = true; return true; } }); await this.until(() => done); }
  /** Skip time behind black. */
  async pass(text: string, change: () => void) { this.cine(); await this.fade(1); change(); if (text) await this.line(text); await this.fade(0); }
  async card(t: string, s: string) { this.g.ui.card(t, s, true); audio.play('chapter'); await this.wait(3.4); this.g.ui.card(t, s, false); }

  /* ---------- asking ---------- */
  /** What they were last asked to do; a chance meeting puts it back if nothing newer has been asked since. */
  private asked = 0;
  keepGoal() { const n = this.asked, aim = this.g.target, el = this.g.ui.el('goal'), t = el.querySelector('h3')?.textContent ?? '', sub = el.querySelector('p')?.innerHTML ?? ''; return () => { if (n === this.asked && t) { this.g.ui.goal(t, sub); this.g.target = aim; } }; }
  goal(t: string, sub = '', at?: XZ | (() => XZ | null)) { this.asked++; this.g.ui.goal(t, sub); this.g.target = at ? (typeof at === 'function' ? at : () => at) : null; }
  k(key: string, touch: string) { return this.g.input.touch ? touch : `<span class="key">${key}</span>`; }
  tip(h: string, s = 8) { this.g.ui.tip(h, s); }
  async reach(p: XZ | (() => XZ), r: number, t: string, sub = '') { const f = typeof p === 'function' ? p : () => p; this.goal(t, sub, f); await this.until(() => this.g.me.dist(f()) < r && !this.g.me.down); this.goal(''); }
  node(kind: string) { return () => { let b: XZ | null = null, d = 1e9; for (const n of this.g.nodes) if (n.full && n.kind === kind) { const e = this.g.me.dist(n); if (e < d) { d = e; b = n; } } return b; }; }
  /** Wait for a running tally to rise by n. */
  async more(key: string, n: number, t: string, sub = '', at?: () => XZ | null) { const s = this.g.tally[key] ?? 0; let last = -1; if (key === 'meat' && !at) return this.meat(n, t, sub); const upd = this.every(() => { const c = Math.min(n, (this.g.tally[key] ?? 0) - s); if (c !== last) { last = c; this.goal(n > 1 ? `${t} (${c} of ${n})` : t, sub, at); } }); await this.until(() => (this.g.tally[key] ?? 0) - s >= n); upd(); this.goal(''); }
  /** What is lying there that nobody has finished yet. */
  body() { return this.g.animals.filter((a) => a.dead && a.taken < 1 && !a.killer && a.stats.meat > 0 && a.kind !== 'wolf').sort((a, b) => a.dist(this.g.me.pos) - b.dist(this.g.me.pos))[0] ?? null; }
  /** Meat, from whatever they brought down. If something else has had it first, they are told so, and the hunt is on again. */
  private async meat(n: number, t: string, sub: string) {
    const g = this.g, s = g.tally.meat ?? 0, got = () => Math.min(n, (g.tally.meat ?? 0) - s); let kind: Kind = g.trip?.prey() ?? 'deer';
    while (got() < n) { let last = -1, none = 0; const had = got(), upd = this.every((dt) => { const b = this.body(); if (b) { none = 0; kind = b.kind; } else none += dt; if (got() !== last) { last = got(); this.goal(n > 1 ? `${t} (${last} of ${n})` : t, sub, () => this.body()?.pos ?? null); } }); await this.until(() => got() >= n || none > 1.5); upd(); if (got() < n) await this.lost(kind, got() > had); }
    this.goal('');
  }
  /** There is nothing left to take: say so, and find some more. Comes back when something is down. */
  async lost(kind: Kind, some = false, stop = () => false) {
    const g = this.g, name = kind === 'horse' ? 'horse' : kind, herd = () => g.animals.filter((a) => a.kind === kind && !a.dead && a.brain === 'prey').sort((a, b) => a.dist(g.me.pos) - b.dist(g.me.pos)), more = () => { for (let i = 0, a = g.cam.yaw + 2.2 + Math.random() * 1.9, q = g.road.dry({ x: g.me.pos.x + Math.sin(a) * 58, z: g.me.pos.z + Math.cos(a) * 58 }); i < 3; i++) { const p = g.road.dry({ x: q.x + i * 3, z: q.z + (i % 2) * 4 }); g.spawn(kind, 'prey', p.x, p.z); } };
    this.bark(some ? 'It is not enough. There were a lot of teeth here before them.' : ['It has gone. Bones, and a great many feet. Something was hungrier than they were, or quicker.', 'There is nothing left of it but the wet place. Something has been, and has eaten, and has not said thank you.'][Math.floor(Math.random() * 2)]); if (herd().filter((a) => a.dist(g.me.pos) < 90).length < 2) more();
    this.goal(`Bring down another ${name}`, 'The last one has been eaten. Crouch, come up from downwind, aim for the head', () => herd()[0]?.pos ?? null); let gone = 0; const top = this.every((dt) => { const h = herd()[0]; gone = h && h.dist(g.me.pos) < 110 ? 0 : gone + dt; if (gone > 6) { gone = 0; more(); } }); await this.until(() => stop() || !!this.body()); top();
  }
  use(label: string, at: XZ | (() => XZ), r = 2.4, hold = 0.8, when?: () => boolean) { const id = 'st' + Math.random(), f = typeof at === 'function' ? at : () => at; return new Promise<void>((res) => { this.g.asks.push({ id, at: f, r, label, hold, story: true, when, run: () => { this.g.asks = this.g.asks.filter((a) => a.id !== id); audio.play('pick'); this.g.count('use'); res(); } }); }); }
  async act(t: string, label: string, at: XZ | (() => XZ), r = 2.4, hold = 0.8, sub = '') { this.goal(t, sub, at); await this.use(label, at, r, hold); this.goal(''); }
  pack(list: [Kind, Brain, number, number][], angry = true) { return list.map(([k, b, x, z]) => { const a = this.g.spawn(k, b, x, z); if (angry) { a.hostile = true; a.voice(0.7); } return a; }); }
  gone(a: Animal) { return a.dead || !this.g.animals.includes(a); }
  async fight(list: Animal[], t: string, sub = '') { this.g.checkpoint = { x: this.g.me.pos.x, z: this.g.me.pos.z }; const upd = this.every(() => { const n = list.filter((a) => !this.gone(a)).length; this.g.ui.goal(list.length > 1 ? `${t} (${list.length - n} of ${list.length})` : t, sub); });
    // After a wipe, or if one loses interest, it comes back for more at the strength it began with.
    const hp0 = new Map(list.map((a) => [a, a.hp])); let idle = 0; const back = this.every((dt) => { const live = list.filter((a) => !this.gone(a)), lost = this.g.wiping || live.every((a) => a.hostile || a.mode === 'run') ? null : live.find((a) => !a.hostile && a.mode !== 'run'); if (!lost) { idle = 0; return; } idle += dt; if (idle > 1.6) for (const a of live) if (!a.hostile && a.mode !== 'run' && a.dist(this.g.me.pos) < 60) { a.hostile = true; a.voice(0.6); } });
    this.g.onRestart = () => hp0.forEach((h, a) => { if (!a.dead) a.hp = h; });
    this.g.target = () => { const live = list.filter((a) => !this.gone(a)).sort((a, b) => a.dist(this.g.me.pos) - b.dist(this.g.me.pos))[0]; return live && live.dist(this.g.me.pos) > 24 ? live.pos : null; }; await this.until(() => list.every((a) => this.gone(a))); upd(); back(); this.g.onRestart = null; this.goal(''); await this.wait(0.7); }
  async point(at: XZ, t: string, show = false) { const g = this.g; g.pointing = true; let held = 0; this.goal(t, `Look toward it and hold ${this.k('G', 'the hand button')}`, show ? at : undefined); await this.until(() => { const ok = g.pointed > 0 && Math.abs(wrapAngle(g.me.yawTo(at) - g.cam.yaw)) < 0.32; held = ok ? held + 1 / 60 : 0; return held > 0.7; }); g.pointing = false; g.me.pose.point = null; this.goal(''); }
  /** People out of the register, where a scene needs them. */
  crowd(ids: string[], at: (i: number) => XZ, yaw = 0) { return this.g.people.cast(ids, at, yaw); }
  prints(from: XZ, to: XZ, n: number, size = 1.5) { const r = rng(n * 7), a = Math.atan2(to.x - from.x, to.z - from.z), all: Mesh[] = []; for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? 0.35 : -0.35; const m = print(lerp(from.x, to.x, t) + Math.cos(a) * s + (r() - 0.5) * 0.3, lerp(from.z, to.z, t) - Math.sin(a) * s, a + (r() - 0.5) * 0.3, size); all.push(m); } const m = track(all); if (m) { this.g.scene.add(m); this.marks.push(m); } }
  marks: import('three').Object3D[] = [];
  /** Sit at the hearth together. */
  sit(on = true) { const g = this.g; if (on) { g.denny.put(-1.7, -172.2, 1.9); g.neander.put(1.75, -172.4, -1.9); } g.denny.pose = on ? { sit: true } : {}; g.neander.pose = on ? { sit: true } : {}; }
  hearthShot(d = 14) { this.shot({ x: 1.2, z: -166.6, up: 1.5 }, { x: -1.4, z: -167.2, up: 1.35 }, { x: 0, z: -173.2, up: 0.85 }, undefined, d, 46); }

  /* ---------- failing ---------- */
  async wipe() {
    const g = this.g; this.g.ui.say(''); await this.fade(1, 0.9); await this.line(g.save.words.again ? '{again}.' : ['Get up.', 'Not here.', 'Once more.'][Math.floor(Math.random() * 3)]);
    for (const a of g.animals) a.calm(); g.onRestart?.(); for (const s of g.spears) g.scene.remove(s.mesh); g.spears = []; for (const h of [g.denny, g.neander]) { h.revive(h.maxHp); h.put(g.checkpoint.x + (h === g.denny ? 0 : 1.6), g.checkpoint.z); } g.gear(); g.warm = Math.max(g.warm, 70); g.food = Math.max(g.food, 45); g.body.fresh(); g.wiping = false; await this.fade(0, 0.7);
  }

  /** A new page: every pending wait is dropped, and what the last one built is taken away. */
  open() { const my = ++this.tok; this.his.leave(); way.end = 68; this.swap = null; if (this.g.save.west) this.g.save.west.at = 0; this.options = null; this.waits = []; this.ticks = []; this.barkT = 0; for (const m of this.marks) this.g.scene.remove(m); this.marks = []; return my; }
  /** Once a chapter is behind them, his side of it can be played. Say so, once. */
  private tell(i: number) { const g = this.g; if (!HIS[i] || !opened(g.save, i) || g.save.his?.includes(i) || g.hint.has('his' + i)) return; g.hint.add('his' + i); void this.wait(26).then(() => this.tip(`There is another side to that. <b>${HIS[i].t}</b>: play it as Neander, from <b>the wall</b>, under Menu, whenever you like.`, 10)); }

  async start(i: number) {
    if (OPEN < ACTS.length && i >= OPEN) i = OPEN - 1;
    const my = this.open(), g = this.g;
    if (g.save.land || g.trip) { g.save.land = ''; handBack(g.save); g.land(null); } g.save.day = 0; const end = i >= ACTS.length, s0: Scene0 = end ? { season: 'summer', hour: 9, d: [P.caveMouth.x, P.caveMouth.z, 0], wild: true, clock: true } : ACTS[i].scene; g.save.chapter = Math.min(i, ACTS.length - 1); g.reset(i); g.ui.fade(1); g.setSeason(s0.season); g.wind.fresh(i); g.sky.hour = s0.hour; g.sky.stormTo = g.sky.storm = s0.storm ?? 0; g.fx.snowing = s0.snow ?? 0; g.wild = !!s0.wild; g.clock = !!s0.clock; g.duo = i >= 2;
    const [x, z, yaw] = s0.d; g.denny.put(x, z, yaw); g.neander.put(s0.n?.[0] ?? x + 1.8, s0.n?.[1] ?? z + 0.8, yaw); g.neander.model.root.visible = i >= 1; g.cam.yaw = yaw; g.cam.pitch = 0.12; g.checkpoint = { x, z };
    if (g.save.wolf && i >= 18) { g.wolf = g.spawn('wolf', 'pal', x - 2, z + 1.5); }
    if (end) { g.save.done = true; g.keep(); await this.fade(0, 1.4); this.goal('The valley is yours', g.save.lands.charysh ? 'Follow the birds. Find the cairns. Visit her.' : 'Her mother’s mark points down the river. Open the wall, then Siberia, when you are ready to follow it'); this.free(); return; }
    if (i > 0 && i % 8 === 0) { g.frozen = true; g.ui.card(CHAPTERS[i][1], ['', 'Year two', 'Year three', 'Year four'][i / 8], true); audio.play('chapter'); await this.wait(3.2); g.ui.card(CHAPTERS[i][1], ['', 'Year two', 'Year three', 'Year four'][i / 8], false); await this.wait(0.9); g.frozen = false; }
    void this.fade(0, 1.6); void this.card(CHAPTERS[i][0], i % 8 === 0 && i ? `Chapter ${i + 1}` : `Chapter ${i + 1}. ${CHAPTERS[i][1]}`);
    this.tell(i - 1); if (s0.wild) secrets(this, i); await ACTS[i].run(this, g); if (this.tok !== my) return;
    this.goal(''); g.ui.say(''); g.frozen = true; await this.fade(1, 1.2); g.save.chapter = Math.min(i + 1, ACTS.length - 1); if (i + 1 >= ACTS.length) g.save.done = true; g.keep();
    if (i + 1 === OPEN && OPEN < ACTS.length) { g.ui.card('More is coming', `Chapter ${OPEN + 1} is next. Your progress is kept.`, true); audio.play('chapter'); await this.wait(5); g.ui.card('', '', false); this.tok++; g.reset(0); g.running = false; g.setSeason('summer'); g.neander.model.root.visible = true; g.scenery(); g.save.chapter = i + 1; g.keep(); g.ui.title(); return; }
    if (DAYS[i]) void this.day(i); else void this.start(i + 1);
  }
  /** A chapter of the second book, counted from 31. */
  west(n: number) { return west(this, n); }
  /** A free day between two chapters: small things worth doing, all of them optional. */
  async day(i: number) {
    const my = this.open(), g = this.g, D = DAYS[i]; if (!D) { void this.start(i + 1); return; } if (g.trip || g.save.land) { g.save.land = ''; handBack(g.save); g.land(null); }
    g.save.chapter = i + 1; g.reset(i + 1); g.save.day = i; g.keep(); g.ui.fade(1); g.setSeason(D.season); g.wind.fresh(i + 5); g.sky.hour = D.hour; g.sky.storm = g.sky.stormTo = 0; g.fx.snowing = D.season === 'winter' ? 0.12 : 0; g.wild = true; g.clock = true; g.duo = true; const [x, z] = [P.caveMouth.x, P.caveMouth.z]; g.denny.put(x, z, 0); g.neander.put(x + 1.8, z + 0.8, 0); g.neander.model.root.visible = true; g.cam.yaw = 0; g.cam.pitch = 0.1; g.checkpoint = { x, z }; g.hearth.fuel = 60; if (g.save.wolf && i >= 17) g.wolf = g.spawn('wolf', 'pal', x - 2, z + 1.5);
    secrets(this, i + 1); this.tell(i); void this.fade(0, 1.6); await this.card(D.t, ['The first year', 'The second year', 'The third year', 'The fourth year'][Math.floor((i + 1) / 8)]); this.bark(D.open); if (!g.hint.has('day')) { g.hint.add('day'); this.tip('A day of your own. Do as much of it as you like, wander where you like, and go to sleep in the cave when you want the story to go on. <b>The wall</b> also has a button for that.', 12); } await this.wait(6);
    for (const j of D.jobs) { if (!allowed(g.save, j.if)) continue; await this.job(j, i); if (this.tok !== my) return; g.checkpoint = { x: g.me.pos.x, z: g.me.pos.z }; g.keep(); await this.wait(4.5); }
    const left = Object.keys(WONDERS).length - g.save.wonders.length; await this.act('Sleep, when you are ready', 'Sleep', { x: -2.4, z: -175.4 }, 2.8, 1, left ? `Or go wandering. The valley still has ${left} thing${left > 1 ? 's' : ''} you have not seen` : 'You know this whole valley now'); this.cine(); await this.fade(1, 1); await this.line(D.end); if (this.tok === my) void this.start(i + 1);
  }
  /** The next chapter, without waiting for the day to end. */
  sleep() { const d = this.g.save.day; if (d) void this.start(d + 1); }
  private async job(j: Job, i: number) {
    const g = this.g, area = (p: XZ, k = 30) => { const r = rng(Math.round(p.x * 7 + p.z)), o = { x: p.x + (r() - 0.5) * k, z: p.z + (r() - 0.5) * k }; let t = 0; const off = this.every((dt) => { if (!g.frozen && g.me.dist(p) < 45) t += dt; }); return { off, at: () => (t > 16 || g.me.dist(p) < 9 ? p : g.me.dist(o) < 22 ? null : o) }; };
    switch (j.k) {
      case 'find': { const w = WONDERS[j.w]; this.goal(j.t, j.sub, { x: w.x, z: w.z }); await this.until(() => g.me.dist(w) < 8.4 && !g.me.down); this.goal(''); await this.wait(5); this.bark(j.say); break; }
      case 'go': if (j.stick) stick(this, j.stick, j.at); await this.act(j.t, j.act, j.at, 3.6, 0.9, j.sub ?? ''); this.bark(j.say); if (j.clue) clue(this, j.clue); break;
      case 'more': { const inv = g.save.inv; if (j.key === 'cook' && inv.meat < j.n) { inv.meat = j.n; g.ui.pop('Meat from the store'); } if ((j.key === 'cook' || j.key === 'feed') && inv.wood < 3) { inv.wood = 3; g.ui.pop('Wood from the pile'); } if (j.key === 'willow') for (const n of g.nodes) if (n.kind === 'willow' && !n.full) { n.full = true; g.dress(n); }
        const fire = () => ((j.key === 'cook' && !inv.meat ? this.node('meat')() : null) ?? (inv.wood < 1 && !g.hearth.lit ? this.node('wood')() : null) ?? P.hearth); const top = this.every(() => { if (j.key === 'cook' && inv.meat < 1) { inv.meat = 1; g.ui.pop('Meat from the store'); } }); await this.more(j.key, j.n, j.t, j.sub ?? '', j.key === 'cook' || j.key === 'feed' ? fire : this.node(j.key)); top(); } this.bark(j.say); break;
      case 'hunt': if (g.save.chapter >= 8) { await g.hunts.plan(j.kind, j.n, P.deer, j.t); await this.more('meat', j.n, 'Take the meat'); this.bark(j.say); break; } else { const top = () => { while (g.animals.filter((a) => a.kind === j.kind && !a.dead).length < 4) g.spawn(j.kind, 'prey', P.deer.x + (Math.random() - 0.5) * 50, P.deer.z + (Math.random() - 0.5) * 40); }; top(); const n0 = g.tally['kill:' + j.kind] ?? 0, off = this.every(() => { if (Math.random() < 0.005) top(); }); this.goal(j.t, 'Crouch, come from downwind, aim for the head', () => g.animals.filter((a) => a.kind === j.kind && !a.dead).sort((a, b) => a.dist(g.me.pos) - b.dist(g.me.pos))[0]?.pos ?? P.deer); await this.until(() => (g.tally['kill:' + j.kind] ?? 0) - n0 >= j.n); off(); await this.more('meat', j.n, 'Take the meat'); this.bark(j.say); break; }
      case 'seek': { for (let k = 0; k < j.at.length; k++) { const p = j.at[k], dog = i >= 17 && g.wolf; if (g.me === g.neander && !dog) g.swap(); const who = dog || g.neander; if (k === 0) { this.bark(dog ? 'Off she goes.' : 'He puts a hand over her eyes. Count, he means.'); await this.fade(1, 0.5); } who.put(p.x, p.z, k); if (who === g.neander) { g.neander.mode = 'stay'; g.neander.goal = null; g.neander.crouch = true; } else if (g.wolf) g.wolf.mode = 'sit'; if (k === 0) await this.fade(0, 0.7); const a = area(p, 40); this.goal(j.t, `Look around here (${k + 1} of ${j.at.length})`, a.at); await this.until(() => g.me.dist(p) < 4.2); a.off(); this.goal(''); if (g.wolf) g.wolf.mode = 'idle'; g.neander.crouch = false; this.bark(j.says[k], j.says[k].startsWith('{') ? g.neander : undefined); g.gain('track', 1); await this.wait(4); } g.neander.mode = 'follow'; break; }
      case 'race': { const n = g.mate; n.mode = 'stay'; n.goal = { ...j.to, run: 7.4, r: 2 }; this.bark('Go!'); this.goal(j.t, `Hold ${this.k('Shift', 'the stick right over')} to run`, j.to); const off = this.every(() => { if (!n.goal && n.dist(j.to) > 4) n.goal = { ...j.to, run: 7.4, r: 2 }; }); let mine = false; await this.until(() => { mine = g.me.dist(j.to) < 4; return mine || (n.dist(j.to) < 3.5 && g.me.dist(j.to) < 9); }); off(); this.goal(''); n.goal = null; n.mode = 'follow'; this.bark(mine && n.dist(j.to) > 4 ? j.win : j.lose); g.food = Math.max(20, g.food - 3); break; }
      case 'guard': await this.reach(j.at, 26, j.t, 'Something is there'); await this.fight(this.pack(Array.from({ length: j.n }, (_, k) => [j.kind, 'predator', j.at.x + Math.sin(k * 2) * 7, j.at.z + Math.cos(k * 2) * 7])), j.t); this.bark(j.say); break;
      case 'creep': { const L = [0, 1].map((k) => g.spawn(j.kind, 'prey', j.at.x + k * 4, j.at.z + k * 3)); let fled = 0; L.forEach((a) => (a.onFlee = () => { fled++; })); await this.reach(() => L[0].pos, 32, j.t, 'Go quietly'); this.goal(j.t, 'Crouch. Move while its head is down. Within seven paces', () => L[0].pos); await this.until(() => fled > 0 || L.some((a) => a.dead) || L.some((a) => g.me.dist(a.pos) < 7.4)); this.goal(''); if (fled || L.some((a) => a.dead)) this.bark(j.gone); else { g.gain('track', 5); this.bark(j.say); } break; }
      case 'words': { for (let k = 0; k < j.ask.length; k++) { const [w, p] = j.ask[k]; if (g.me === g.neander) g.swap(); await this.wait(0.6); this.bark(`{${w}}?`, g.neander); let t = 0; const off = this.every((dt) => { t += dt; if (t > 9) g.target = () => p; }); await this.point(p, `Which way is “${g.word(w)}”? (${k + 1} of ${j.ask.length})`); off(); g.target = null; g.gain('tongue', 1); audio.play('learn'); await this.wait(1.2); } this.bark(j.say); break; }
      case 'trail': { for (let k = 0; k < j.way.length; k++) { const p = j.way[k], q = j.way[k + 1] ?? { x: p.x + 6, z: p.z + 6 }, a = area(p, 26); this.prints(p, q, 26, 0.9); this.goal(j.t, `Find where it goes (${k + 1} of ${j.way.length})`, a.at); await this.use(j.act, p, 3.2, 0.7); a.off(); this.goal(''); this.bark(j.says[k]); g.gain('track', 1); await this.wait(4.5); } break; }
      case 'talk': { const p = j.at ?? { x: P.hearth.x + 1.4, z: P.hearth.z + 3 }; await this.act('Sit down for a while', 'Sit', p, j.at ? 5 : 4.5, 0.4, j.at ? '' : 'By the fire at home'); this.cine(); const d = g.denny, n = g.neander; d.put(p.x - 0.9, p.z, 0.5); n.put(p.x + 0.9, p.z + 0.1, -0.4); d.pose = { sit: true }; n.pose = { sit: true }; if (j.at) { const a = Math.atan2(-p.x, -p.z); d.yaw = a + 0.2; n.yaw = a - 0.2; this.shot({ x: p.x + Math.sin(a + 0.5) * 5, z: p.z + Math.cos(a + 0.5) * 5, up: 1.3 }, { x: p.x + Math.sin(a - 0.2) * 4.4, z: p.z + Math.cos(a - 0.2) * 4.4, up: 1.2 }, { ...p, up: 0.75 }, undefined, 24, 42); } else { d.put(-1.6, -171.6, 2.4); n.put(1.6, -171.6, -2.4); this.hearthShot(24); } for (const [t, w] of j.lines) await this.line(t, w === 2 ? undefined : w ? n : d); this.play(); break; }
      case 'cairn': { const c = CAIRNS.map((q, k) => ({ q, k })).sort((a, b) => +g.save.cairns.includes(a.k) - +g.save.cairns.includes(b.k) || g.me.dist(a.q) - g.me.dist(b.q))[0], a = area(c.q, 34); this.goal(j.t, 'They stand where you can see the next one', a.at); await this.until(() => g.me.dist(c.q) < 2.6); a.off(); this.goal(''); await this.wait(4); this.bark(j.say); break; }
    }
  }
  /** Out on the long road: a real place, picked up wherever they left it. */
  async travel(id: string) {
    const my = this.open(), g = this.g, r = REGIONS[id]; g.frozen = true; g.wiping = false; g.trip?.leave(); g.trip = null; g.ui.fade(1); g.ui.goal(''); g.ui.card(r.name, `${r.modern}, today`, true); await this.wait(0.35); if (this.tok !== my) return;
    lend(g.save); remember(g.save); g.land(id); g.reset(30); g.save.land = id; g.frozen = true; const t = (g.trip = new Trip(g, id)); g.setSeason(r.season); g.wind.fresh(Math.round(r.lon)); g.sky.hour = r.hour; g.sky.storm = g.sky.stormTo = 0; g.fx.snowing = 0; g.ui.fade(1); g.food = Math.max(g.food, 80); g.body.water = 100; g.save.inv.water = 3; g.warm = 100; const inv = g.save.inv; inv.wood = Math.max(inv.wood, 4); inv.cooked = Math.max(inv.cooked, 3);
    const p = t.entry(), yaw = Math.atan2(-p.x, -p.z); g.denny.put(p.x, p.z, yaw); g.neander.put(p.x + 1.8, p.z + 0.8, yaw); g.neander.model.root.visible = true; g.cam.yaw = yaw; g.cam.pitch = 0.1; g.checkpoint = p; g.wolf = g.spawn('wolf', 'pal', p.x - 2, p.z + 1.5); g.wild = true; g.clock = true; t.people(); g.keep(); audio.play('chapter'); await this.wait(2.6); g.ui.card('', '', false); g.frozen = false; void this.fade(0, 1.8); if (t.st.done) { t.roam(); return; } t.settle(); await t.run();
  }
  /** After the last chapter: an open valley with the herd still in it. */
  private free() {
    const g = this.g; if (WEST && next(g.save)) { const n = next(g.save); this.every(() => { const q = gapAt(g.me.pos.x, g.me.pos.z); if (g.me.pos.x < GAP[0][0] && q.d < 14 && q.s > 12 && !g.frozen) { void this.west(n); return true; } }); } secrets(this, 30); const m = g.spawn('mammoth', 'gentle', P.mammoth.x, P.mammoth.z); g.spawn('calf', 'script', P.mammoth.x + 5, P.mammoth.z + 3);
    this.every(() => { if (m.unease < 0.5 && g.me.dist(m.pos) < 6 && !g.asks.some((a) => a.id === 'touch')) g.asks.push({ id: 'touch', at: () => m.pos, r: 6.5, label: 'Hold out your hand', hold: 1.4, story: true, run: () => { g.asks = g.asks.filter((a) => a.id !== 'touch'); audio.play('rumble'); g.save.trust++; g.keep(); this.bark(['She breathes on your hand. It is like opening a cave.', 'The trunk finds your hair and stays there a while.', 'She leans. Only a little. You nearly fall over.'][g.save.trust % 3]); } }); });
  }
  cairn(i: number) { return CAIRNS[i]; }
  readonly cave = CAVE;
}
