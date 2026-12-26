import { Vector3 } from 'three';
import { Animal, type Brain } from '../actors/animal';
import type { Kind } from '../actors/beast';
import type { Look } from '../actors/human';
import { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { clamp, lerp, rng, wrapAngle } from '../core/math';
import { caveSolid } from '../world/cave';
import { print } from '../world/fx';
import { CAVE, P } from '../world/places';
import type { Season } from '../world/season';
import { ground } from '../world/terrain';
import { CAIRNS } from '../world/wonders';
import { CHAPTERS, OPEN } from './chapters';
import type { Game } from './game';
import { ACTS } from './acts';

type XZ = { x: number; z: number };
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
  constructor(readonly g: Game) {}

  update(dt: number) {
    this.time += dt; this.skip = this.g.input.hit('skip'); if (this.barkT > 0 && (this.barkT -= dt) <= 0) this.g.ui.say('');
    this.ticks = this.ticks.filter((t) => t(dt) !== true);
    const due = this.waits.filter((w) => w.f()); if (due.length) { this.waits = this.waits.filter((w) => !due.includes(w)); due.forEach((w) => w.res()); }
  }
  until(f: () => boolean) { return new Promise<void>((res) => this.waits.push({ f, res })); }
  wait(s: number) { const t = this.time + s; return this.until(() => this.time >= t); }
  every(f: (dt: number) => boolean | void) { this.ticks.push(f); return () => { this.ticks = this.ticks.filter((t) => t !== f); }; }

  /* ---------- telling ---------- */
  private words(t: string, gloss = false) { return t.replace(/\{(\w+)\}/g, (_, id: string) => (gloss ? { friend: 'friend', cave: 'home', wolf: this.g.word('wolf') }[id] ?? id : `<b>${this.g.word(id)}</b>`)); }
  /** Narration, or speech if `who` is given. Coined words are spoken aloud and translated underneath. */
  private show(t: string, who?: Hunter) {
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
    if (!a.face) a.yaw = a.yawTo(b.pos); if (!b.face) b.yaw = b.yawTo(a.pos); back = Math.max(back, a.dist(b.pos) * 0.82 + 1);
    const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2, t = a.yawTo(b.pos) + Math.PI / 2; let best = { x: mx + Math.sin(t) * back, z: mz + Math.cos(t) * back };
    for (const s of [1, -1, 0.6, -0.6]) { const q = { x: mx + Math.sin(t) * back * s, z: mz + Math.cos(t) * back * s }; if (!caveSolid(new Vector3(q.x, ground(q.x, q.z) + 1.4, q.z))) { best = q; break; } }
    const f = on ? { x: lerp(mx, on.pos.x, 0.85), z: lerp(mz, on.pos.z, 0.85), up: 1.25 } : { x: mx, z: mz, up: 1.1 }; this.shot({ ...best, up: 1.45 }, { x: lerp(best.x, mx, 0.12), z: lerp(best.z, mz, 0.12), up: 1.4 }, f, f, 9, 40);
  }
  face(a: Hunter, b: XZ) { a.face = b; a.goal = null; }
  async fade(to: number, d = 0.8) { const from = 1 - to; let t = 0; let done = false; this.every((dt) => { t += dt; this.g.ui.fade(lerp(from, to, clamp(t / d))); if (t >= d) { done = true; return true; } }); await this.until(() => done); }
  /** Skip time behind black. */
  async pass(text: string, change: () => void) { this.cine(); await this.fade(1); change(); if (text) await this.line(text); await this.fade(0); }
  async card(t: string, s: string) { this.g.ui.card(t, s, true); audio.play('chapter'); await this.wait(3.4); this.g.ui.card(t, s, false); }

  /* ---------- asking ---------- */
  goal(t: string, sub = '', at?: XZ | (() => XZ | null)) { this.g.ui.goal(t, sub); this.g.target = at ? (typeof at === 'function' ? at : () => at) : null; }
  k(key: string, touch: string) { return this.g.input.touch ? touch : `<span class="key">${key}</span>`; }
  tip(h: string, s = 8) { this.g.ui.tip(h, s); }
  async reach(p: XZ | (() => XZ), r: number, t: string, sub = '') { const f = typeof p === 'function' ? p : () => p; this.goal(t, sub, f); await this.until(() => this.g.me.dist(f()) < r && !this.g.me.down); this.goal(''); }
  node(kind: string) { return () => { let b: XZ | null = null, d = 1e9; for (const n of this.g.nodes) if (n.full && n.kind === kind) { const e = this.g.me.dist(n); if (e < d) { d = e; b = n; } } return b; }; }
  /** Wait for a running tally to rise by n. */
  async more(key: string, n: number, t: string, sub = '', at?: () => XZ | null) { const s = this.g.tally[key] ?? 0; let last = -1; if (key === 'meat' && !at) at = () => this.g.animals.filter((a) => a.dead && a.taken < 1).sort((a, b) => a.dist(this.g.me.pos) - b.dist(this.g.me.pos))[0]?.pos ?? null; const upd = this.every(() => { const c = Math.min(n, (this.g.tally[key] ?? 0) - s); if (c !== last) { last = c; this.goal(n > 1 ? `${t} (${c} of ${n})` : t, sub, at); } }); await this.until(() => (this.g.tally[key] ?? 0) - s >= n); upd(); this.goal(''); }
  use(label: string, at: XZ | (() => XZ), r = 2.4, hold = 0.8, when?: () => boolean) { const id = 'st' + Math.random(), f = typeof at === 'function' ? at : () => at; return new Promise<void>((res) => { this.g.asks.push({ id, at: f, r, label, hold, story: true, when, run: () => { this.g.asks = this.g.asks.filter((a) => a.id !== id); audio.play('pick'); this.g.count('use'); res(); } }); }); }
  async act(t: string, label: string, at: XZ | (() => XZ), r = 2.4, hold = 0.8, sub = '') { this.goal(t, sub, at); await this.use(label, at, r, hold); this.goal(''); }
  pack(list: [Kind, Brain, number, number][], angry = true) { return list.map(([k, b, x, z]) => { const a = this.g.spawn(k, b, x, z); if (angry) { a.hostile = true; a.voice(0.7); } return a; }); }
  gone(a: Animal) { return a.dead || !this.g.animals.includes(a); }
  async fight(list: Animal[], t: string, sub = '') { this.g.checkpoint = { x: this.g.me.pos.x, z: this.g.me.pos.z }; const upd = this.every(() => { const n = list.filter((a) => !this.gone(a)).length; this.g.ui.goal(list.length > 1 ? `${t} (${list.length - n} of ${list.length})` : t, sub); });
    // After a wipe, or if one loses interest, it comes back for more at the strength it began with.
    const hp0 = new Map(list.map((a) => [a, a.hp])); let idle = 0; const back = this.every((dt) => { const live = list.filter((a) => !this.gone(a)), lost = this.g.wiping || live.every((a) => a.hostile || a.mode === 'run') ? null : live.find((a) => !a.hostile && a.mode !== 'run'); if (!lost) { idle = 0; return; } idle += dt; if (idle > 1.6) for (const a of live) if (!a.hostile && a.mode !== 'run' && a.dist(this.g.me.pos) < 60) { a.hostile = true; a.voice(0.6); } });
    this.g.onRestart = () => hp0.forEach((h, a) => { if (!a.dead) a.hp = h; });
    this.g.target = () => { const live = list.filter((a) => !this.gone(a)).sort((a, b) => a.dist(this.g.me.pos) - b.dist(this.g.me.pos))[0]; return live && live.dist(this.g.me.pos) > 24 ? live.pos : null; }; await this.until(() => list.every((a) => this.gone(a))); upd(); back(); this.g.onRestart = null; this.goal(''); await this.wait(0.7); }
  async point(at: XZ, t: string) { const g = this.g; g.pointing = true; let held = 0; this.goal(t, `Look toward it and hold ${this.k('G', 'the hand button')}`); await this.until(() => { const ok = g.pointed > 0 && Math.abs(wrapAngle(g.me.yawTo(at) - g.cam.yaw)) < 0.32; held = ok ? held + 1 / 60 : 0; return held > 0.7; }); g.pointing = false; g.me.pose.point = null; this.goal(''); }
  crowd(looks: Partial<Look>[], at: (i: number) => XZ, yaw = 0) { const g = this.g; return looks.map((l, i) => { const h = new Hunter('Walker', stranger(i, l), l.female ? 190 + i * 7 : 100 + i * 6); h.crowd = true; h.armed = 'spear'; h.spears = 1; h.drawn = true; const p = at(i); h.put(p.x, p.z, yaw); g.extras.push(h); g.scene.add(h.model.root); return h; }); }
  prints(from: XZ, to: XZ, n: number, size = 1.5) { const r = rng(n * 7), a = Math.atan2(to.x - from.x, to.z - from.z); for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? 0.35 : -0.35; const m = print(lerp(from.x, to.x, t) + Math.cos(a) * s + (r() - 0.5) * 0.3, lerp(from.z, to.z, t) - Math.sin(a) * s, a + (r() - 0.5) * 0.3, size); this.g.scene.add(m); this.marks.push(m); } }
  marks: import('three').Object3D[] = [];
  /** Sit at the hearth together. */
  sit(on = true) { const g = this.g; if (on) { g.denny.put(-1.7, -172.2, 1.9); g.neander.put(1.75, -172.4, -1.9); } g.denny.pose = on ? { sit: true } : {}; g.neander.pose = on ? { sit: true } : {}; }
  hearthShot(d = 14) { this.shot({ x: 1.2, z: -166.6, up: 1.5 }, { x: -1.4, z: -167.2, up: 1.35 }, { x: 0, z: -173.2, up: 0.85 }, undefined, d, 46); }

  /* ---------- failing ---------- */
  async wipe() {
    const g = this.g; this.g.ui.say(''); await this.fade(1, 0.9); await this.line(g.save.words.again ? '{again}.' : ['Get up.', 'Not here.', 'Once more.'][Math.floor(Math.random() * 3)]);
    for (const a of g.animals) a.calm(); g.onRestart?.(); for (const s of g.spears) g.scene.remove(s.mesh); g.spears = []; for (const h of [g.denny, g.neander]) { h.revive(h.maxHp); h.put(g.checkpoint.x + (h === g.denny ? 0 : 1.6), g.checkpoint.z); } g.gear(); g.warm = Math.max(g.warm, 70); g.food = Math.max(g.food, 45); g.wiping = false; await this.fade(0, 0.7);
  }

  async start(i: number) {
    if (OPEN < ACTS.length && i >= OPEN) i = OPEN - 1;
    const my = ++this.tok, g = this.g; this.waits = []; this.ticks = []; this.barkT = 0; for (const m of this.marks) g.scene.remove(m); this.marks = [];
    const end = i >= ACTS.length, s0: Scene0 = end ? { season: 'summer', hour: 9, d: [P.caveMouth.x, P.caveMouth.z, 0], wild: true, clock: true } : ACTS[i].scene; g.save.chapter = Math.min(i, ACTS.length - 1); g.reset(i); g.ui.fade(1); g.setSeason(s0.season); g.sky.hour = s0.hour; g.sky.stormTo = g.sky.storm = s0.storm ?? 0; g.fx.snowing = s0.snow ?? 0; g.wild = !!s0.wild; g.clock = !!s0.clock; g.duo = i >= 2;
    const [x, z, yaw] = s0.d; g.denny.put(x, z, yaw); g.neander.put(s0.n?.[0] ?? x + 1.8, s0.n?.[1] ?? z + 0.8, yaw); g.neander.model.root.visible = i >= 1; g.cam.yaw = yaw; g.cam.pitch = 0.12; g.checkpoint = { x, z };
    if (g.save.wolf && i >= 18) { g.wolf = g.spawn('wolf', 'pal', x - 2, z + 1.5); }
    if (end) { g.save.done = true; g.keep(); await this.fade(0, 1.4); this.goal('The valley is yours', 'Follow the birds. Find the cairns. Visit her.'); this.free(); return; }
    if (i > 0 && i % 8 === 0) { g.frozen = true; g.ui.card(CHAPTERS[i][1], ['', 'Year two', 'Year three', 'Year four'][i / 8], true); audio.play('chapter'); await this.wait(3.2); g.ui.card(CHAPTERS[i][1], ['', 'Year two', 'Year three', 'Year four'][i / 8], false); await this.wait(0.9); g.frozen = false; }
    void this.fade(0, 1.6); void this.card(CHAPTERS[i][0], i % 8 === 0 && i ? `Chapter ${i + 1}` : `Chapter ${i + 1}. ${CHAPTERS[i][1]}`);
    await ACTS[i].run(this, g); if (this.tok !== my) return;
    this.goal(''); g.ui.say(''); g.frozen = true; await this.fade(1, 1.2); g.save.chapter = Math.min(i + 1, ACTS.length - 1); if (i + 1 >= ACTS.length) g.save.done = true; g.keep();
    if (i + 1 === OPEN && OPEN < ACTS.length) { g.ui.card('More is coming', `Chapter ${OPEN + 1} is next. Your progress is kept.`, true); audio.play('chapter'); await this.wait(5); g.ui.card('', '', false); this.tok++; g.reset(0); g.running = false; g.setSeason('summer'); g.neander.model.root.visible = true; g.scenery(); g.save.chapter = i + 1; g.keep(); g.ui.title(); return; }
    void this.start(i + 1);
  }
  /** After the last chapter: an open valley with the herd still in it. */
  private free() {
    const g = this.g; const m = g.spawn('mammoth', 'gentle', P.mammoth.x, P.mammoth.z); g.spawn('calf', 'script', P.mammoth.x + 5, P.mammoth.z + 3);
    this.every(() => { if (m.unease < 0.5 && g.me.dist(m.pos) < 6 && !g.asks.some((a) => a.id === 'touch')) g.asks.push({ id: 'touch', at: () => m.pos, r: 6.5, label: 'Hold out your hand', hold: 1.4, story: true, run: () => { g.asks = g.asks.filter((a) => a.id !== 'touch'); audio.play('rumble'); g.save.trust++; g.keep(); this.bark(['She breathes on your hand. It is like opening a cave.', 'The trunk finds your hair and stays there a while.', 'She leans. Only a little. You nearly fall over.'][g.save.trust % 3]); } }); });
  }
  cairn(i: number) { return CAIRNS[i]; }
  readonly cave = CAVE;
}
