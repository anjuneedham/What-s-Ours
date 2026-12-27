import type { Animal } from '../actors/animal';
import type { Kind } from '../actors/beast';
import type { Hunter } from '../actors/hunter';
import { Litter, lodge, mound, type Little, type LittlePose } from '../actors/small';
import { Mold } from '../actors/mold';
import { audio, near } from '../core/audio';
import { TAU, clamp, damp, rng, turnTo } from '../core/math';
import { LIMIT, REG, bed, ground, slope, woods } from '../world/terrain';
import type { Season } from '../world/season';
import type { Game } from './game';
import { P } from '../world/places';

/*
 * What the smaller neighbours do, and the two big ones with a habit of their own. Each has one thing that can be read, and used:
 *   marmots whistle and look at whatever is coming, before it has arrived; ducks go up when somebody is at the water; a beaver slaps, and leaves peeled wood about;
 *   a hare runs in a ring, back to where it began; a fox goes where there is meat, or where it has buried some; ibex always go up, and do not look up; bison stand in a line, and nothing with teeth comes near it.
 * No bodies here: those are in src/actors/small.ts and beast.ts. Nothing in the story needs any of it.
 */
type XZ = { x: number; z: number };
const gap = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z), off = (p: XZ, a: number, d: number): XZ => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }), to = (a: XZ, b: XZ) => Math.atan2(b.x - a.x, b.z - a.z);
/** Something to walk on, `h` above the water. On a frozen lake that is everywhere. */
const firm = (p: XZ, h = 0.25) => !!REG?.ice || ground(p.x, p.z) > h;
type Where = 'pool' | 'bank' | 'open' | 'wood' | 'any' | 'steep' | 'plain';
interface Home { k: Little | 'ibex' | 'bison'; n: number; at: Where; in?: Season[] }
const WARM: Season[] = ['spring', 'summer'], WET: Season[] = ['spring', 'summer', 'autumn'];
/** Who lives where. */
const HOMES: Record<string, Home[]> = {
  home: [{ k: 'duck', n: 5, at: 'pool', in: WET }, { k: 'beaver', n: 2, at: 'bank' }, { k: 'marmot', n: 5, at: 'open', in: WARM }, { k: 'hare', n: 1, at: 'wood' }, { k: 'fox', n: 1, at: 'any' }],
  charysh: [{ k: 'marmot', n: 5, at: 'open' }, { k: 'duck', n: 5, at: 'pool' }, { k: 'fox', n: 1, at: 'any' }, { k: 'bison', n: 4, at: 'plain' }],
  teletskoye: [{ k: 'duck', n: 6, at: 'pool' }, { k: 'beaver', n: 2, at: 'bank' }, { k: 'hare', n: 1, at: 'wood' }, { k: 'ibex', n: 4, at: 'steep' }],
  belukha: [{ k: 'hare', n: 1, at: 'any' }, { k: 'fox', n: 1, at: 'any' }, { k: 'ibex', n: 5, at: 'steep' }],
  kurai: [{ k: 'marmot', n: 6, at: 'open' }, { k: 'fox', n: 1, at: 'any' }, { k: 'hare', n: 1, at: 'any' }],
  yenisei: [{ k: 'beaver', n: 2, at: 'bank' }, { k: 'duck', n: 5, at: 'pool' }, { k: 'hare', n: 1, at: 'wood' }, { k: 'fox', n: 1, at: 'any' }],
  baikal: [{ k: 'fox', n: 1, at: 'any' }],
  chara: [{ k: 'fox', n: 1, at: 'any' }, { k: 'marmot', n: 5, at: 'open' }, { k: 'duck', n: 4, at: 'pool' }],
  lena: [{ k: 'goose', n: 6, at: 'pool' }, { k: 'hare', n: 1, at: 'wood' }, { k: 'marmot', n: 5, at: 'open' }, { k: 'bison', n: 4, at: 'plain' }],
  batagay: [{ k: 'hare', n: 1, at: 'any' }, { k: 'fox', n: 1, at: 'any' }, { k: 'bison', n: 4, at: 'plain' }],
  putorana: [{ k: 'goose', n: 7, at: 'pool' }, { k: 'hare', n: 1, at: 'any' }, { k: 'fox', n: 1, at: 'any' }],
};
const SAY = {
  marmotHunter: ['One long whistle, and they are all standing up. None of them is looking at her. They are looking past her.', 'They whistle, and go. Whatever it was, it had been creeping, and now it stops creeping. It has been told on.'], marmotYou: ['One whistle, and there is nobody there. She has been announced to the whole valley.', 'Everything with ears has looked up. It is no good trying to be quiet now.'], marmotCalm: ['The one standing up looks at them, and goes on standing up. It has decided that they are a kind of bush. As long as it is quiet, nothing else is coming either.'],
  birdsHunter: ['They all go up at once, over there. That was not her, and it was not him.', 'Something has come down to drink. You can tell by who has just left.'], birdsYou: ['Up they go, all shouting. Now everybody knows where she is.', 'They were only waiting for a reason, and she was it.'], birdsCalm: ['They go on eating, tails up. If there were anybody else on this bank, they would have said so.'],
  slapHunter: ['A crack, like a branch. Then rings on the water, and no beaver. It was looking at the other bank.'], slapYou: ['It hits the water, once, very hard, and goes under. That was rude. It was meant to be.'], beaverCalm: ['It comes past them with a stick longer than it is. It puts that one on top. It looks at it, and moves it a bit.'],
  hareRing: ['Round it comes, back to the very place that it left. It sits down in its own dent. It has not noticed that they never moved.'], hareGone: ['It goes round in a great ring. If she had stayed where she was it would have come back to her.'],
  foxLead: ['It looks over its shoulder. It is going somewhere, and it would rather that nobody knew. It keeps looking to see whether they do.'], foxDig: ['It scratches, and looks, and pushes something in with its nose, and pats it. Then it goes away, extremely casually.'], foxMeat: ['The fox knows. It is going in a straight line, with its nose up. Foxes only do that for meat.'], foxCross: ['It sits down a long way off and watches them dig up its dinner. It will remember their faces.'],
  ibexUp: ['Up. They always go up, straight up, where nobody can follow. But not one of them looks higher than its own feet.'], wall: ['They do not run. They move together until there is no gap, and the small one is somewhere behind all of that.'], wallHunter: ['The hunters stop. They look along the line for the end of it. Then they remember something that they had to do.'], butt: ['That was only to show how close is too close.'],
};
type Said = keyof typeof SAY;
/** Somebody that a small animal would rather know about. `far` is how much further off than usual they are noticed. */
interface Fright { pos: XZ; far: number; who: 'you' | 'folk' | 'hunter'; still: boolean; a?: Animal }
interface One { x: number; y: number; z: number; yaw: number; v: number; m: string; t: number; to: XZ; h: number }

abstract class Band {
  body!: Litter; all: One[] = []; t = Math.random() * 9; calm = 0; see = 120; near = false;
  constructor(protected g: Game, protected hub: Habits, readonly k: Little, readonly c: XZ) {}
  protected make(n: number, still?: Mold) { this.body = new Litter(this.k, n, still, { x: this.c.x, y: ground(this.c.x, this.c.z), z: this.c.z }); this.body.group.visible = false; this.g.scene.add(this.body.group); }
  protected one(p: XZ, m = 'idle'): One { const o: One = { x: p.x, y: ground(p.x, p.z), z: p.z, yaw: Math.random() * TAU, v: 0, m, t: Math.random() * 4, to: p, h: 0 }; this.all.push(o); return o; }
  /** Along the ground, a bit at a time. True when it is there. */
  protected walk(o: One, p: XZ, v: number, dt: number, r = 0.35, turn = 7) { const d = gap(o, p); if (d < r) { o.v = damp(o.v, 0, 9, dt); return true; } o.yaw = turnTo(o.yaw, to(o, p), turn, dt); o.v = damp(o.v, v, 7, dt); const s = Math.min(d, o.v * dt), x = o.x + Math.sin(o.yaw) * s, z = o.z + Math.cos(o.yaw) * s; if (this.wet || firm({ x, z }, 0.05)) { o.x = x; o.z = z; } else o.yaw += 1.3; o.y = ground(o.x, o.z); return false; }
  protected wet = false;
  protected show(i: number, pose: Partial<LittlePose> = {}, y = 0, pitch = 0) { const o = this.all[i]; this.body.set(i, o.x, o.y + y, o.z, o.yaw, o.v, pose, pitch); }
  /** The nearest one that is near enough to mind. */
  protected fright(L: Fright[], p: XZ, folk: number, hunter: number): Fright | null { let b: Fright | null = null, d0 = 1e9; for (const f of L) { const d = gap(f.pos, p), R = f.who === 'hunter' ? hunter : folk * f.far; if (d < R && d < d0) { b = f; d0 = d; } } return b; }
  /** Told once in a while, if it was worth telling. */
  protected tell(f: Fright, you: Said, hunter: Said, note: string) { if (f.who === 'hunter') { this.hub.say(hunter, note, this.c); this.g.gain('track', 1); } else if (f.who === 'you') this.hub.say(you, note, this.c); }
  /** They have been near for some time, and nobody has minded. */
  protected settled(dt: number, R: number, sec: number, s: Said, note: string) { const m = this.g.me; if (gap(m.pos, this.c) < R && m.speed < 0.4) { this.calm += dt; if (this.calm > sec && this.calm - dt <= sec) { this.hub.say(s, note, this.c, true); this.g.gain('track', 2); return true; } } else this.calm = Math.max(0, this.calm - dt * 0.4); return false; }
  abstract live(dt: number, L: Fright[]): void;
  update(dt: number, L: Fright[]) { const d = gap(this.g.cam3.position, this.c); this.near = d < this.see + 40; this.body.group.visible = d < this.see; if (!this.near) return; this.t += dt; this.live(dt, L); if (this.body.group.visible) this.body.tick(dt); }
  gone() { this.g.scene.remove(this.body.group); this.body.dispose(); }
}

/** One is always standing up. */
class Marmots extends Band {
  private holes: XZ[] = []; private alarm = 0; private from: XZ = { x: 0, z: 0 }; private watch = 0;
  constructor(g: Game, hub: Habits, c: XZ, n: number, r: () => number) { super(g, hub, 'marmot', c); const m = new Mold(), y0 = ground(c.x, c.z); for (let i = 0; i < 4; i++) { const p = off(c, i * 1.6 + r(), i ? 5 + r() * 5 : 0); this.holes.push(p); mound(m, p.x - c.x, ground(p.x, p.z) - y0, p.z - c.z, r() * 6); } this.make(n, m); for (let i = 0; i < n; i++) { const o = this.one(off(this.holes[i % 4], i * 2, 1.6)); o.h = i % 4; } this.see = 110; }
  live(dt: number, L: Fright[]) {
    const f = this.fright(L, this.c, 21, 58), n = this.all.length; if (f) { this.from = f.pos; if (this.alarm <= 0 && this.all.some((o) => o.m !== 'in')) { audio.play('marmot', near(gap(this.g.me.pos, this.c), 150) + 0.12); this.tell(f, 'marmotYou', 'marmotHunter', 'marmot'); if (f.a?.wild) { f.a.game = null; f.a.wait = Math.max(f.a.wait, 14); if (f.a.hostile && gap(f.a.pos, this.g.me.pos) > 16) f.a.hostile = false; } if (f.who === 'you' && this.g.wild) for (const a of this.g.animals) if (a.brain === 'prey' && !a.dead && a.dist(this.c) < 70) a.alert = Math.max(a.alert, 0.6); for (const o of this.all) if (o.m !== 'in') { o.m = 'look'; o.t = 0.5 + Math.random() * 0.9; } } this.alarm = 9; } else this.alarm -= dt;
    if (this.settled(dt, 34, 9, 'marmotCalm', 'marmot') || this.t > 22) { this.t = 0; this.watch = (this.watch + 1) % n; }
    this.all.forEach((o, i) => {
      o.t -= dt; const hole = this.holes[o.h]; let pose: Partial<LittlePose> = {};
      if (o.m === 'look') { o.v = 0; o.yaw = turnTo(o.yaw, to(o, this.from), 8, dt); pose = { up: 1 }; if (o.t < 0) o.m = 'run'; }
      else if (o.m === 'run') { if (this.walk(o, hole, 4.2, dt)) { o.m = 'in'; o.t = 1 + i * 2.3 + Math.random() * 2; } }
      else if (o.m === 'in') { this.body.hide(i, true); if (this.alarm > 0) o.t = Math.max(o.t, (i === this.watch ? 0.5 : 3 + i * 1.4)); if (o.t < 0) { o.m = 'idle'; o.t = 3; o.x = hole.x; o.z = hole.z; o.to = off(hole, i * 1.9, 1.3); this.body.hide(i, false); } else return; }
      else if (i === this.watch) { if (this.walk(o, off(this.holes[0], 0.4, 0.9), 1.4, dt)) { o.yaw = turnTo(o.yaw, Math.floor(this.t / 3.5) * 2.1, 3, dt); pose = { up: 1, turn: Math.sin(this.t * 1.7) * 0.5 }; } }
      else { if (o.t < 0) { o.t = 4 + Math.random() * 6; o.to = off(hole, Math.random() * TAU, 1.5 + Math.random() * 4.5); } if (this.walk(o, o.to, 0.9, dt)) pose = o.t % 5 < 0.9 ? { up: 0.8 } : { head: 0.6 + Math.sin(this.t * 7 + i) * 0.12 }; }
      this.show(i, pose);
    });
  }
}

/** On the water, until somebody comes. */
class Birds extends Band {
  private up = 0; private air = 0; private way = 0; private next: XZ; private cy = 0; private far = 0; private from: XZ;
  constructor(g: Game, hub: Habits, k: Little, private pools: XZ[], n: number) { super(g, hub, k, { ...pools[0] }); this.make(n); this.wet = true; this.next = pools[0]; this.from = pools[0]; for (let i = 0; i < n; i++) this.one(off(this.c, i * 2.4, 1 + i * 0.55)); this.see = 190; }
  live(dt: number, L: Fright[]) {
    const g = this.g, m = g.me.pos;
    if (!this.air) {
      const f = this.fright(L, this.c, 21, 30); if (f) { this.air = 1; this.up = 0; this.from = { ...this.c }; this.next = this.pools.filter((p) => !L.some((q) => gap(q.pos, p) < 45)).sort((a, b) => gap(b, this.c) - gap(a, this.c))[0] ?? this.pools[0]; this.far = Math.max(60, gap(this.next, this.c)); this.way = to(f.pos, this.c); const v = near(gap(m, this.c), 130) + 0.1; audio.play(this.k === 'goose' ? 'goose' : 'duck', v); audio.play('wings', v); g.fx.puff({ x: this.c.x, y: 0.2, z: this.c.z } as never, '#dfeaee', 10, 2); this.tell(f, 'birdsYou', 'birdsHunter', 'ducks'); return; }
      this.settled(dt, 40, 10, 'birdsCalm', 'ducks');
      this.all.forEach((o, i) => { o.t -= dt; if (o.t < 0) { o.t = 5 + Math.random() * 7; const p = off(this.c, Math.random() * TAU, 1 + Math.random() * 4.5); if (bed(p.x, p.z) < -0.2) o.to = p; } this.walk(o, o.to, 0.45, dt, 0.4, 2); o.y = 0; const dip = (this.t * 0.4 + i * 1.7) % 6 < 1.5; o.v *= 0.4; this.show(i, dip ? { head: 1, tail: 0.6 } : { head: Math.sin(this.t + i) * 0.1, turn: Math.sin(this.t * 0.6 + i * 2) * 0.6 }, -0.075 + Math.sin(this.t * 1.6 + i) * 0.012, dip && this.k === 'duck' ? 0.75 : 0); o.v /= 0.4; }); return;
    }
    // Round in a wide turn, and down somewhere quieter.
    this.up += dt; const T = 7 + this.far / 11, k = clamp(this.up / T), S = (p: number) => { const q = clamp(p), u = q * q * (3 - 2 * q), s = Math.sin(q * Math.PI) * 30; return gap(this.from, this.next) < 8 ? { x: this.from.x + Math.sin(this.way + q * TAU) * Math.sin(q * Math.PI) * 55, z: this.from.z + Math.cos(this.way + q * TAU) * Math.sin(q * Math.PI) * 55 } : { x: this.from.x + (this.next.x - this.from.x) * u + Math.sin(this.way) * s, z: this.from.z + (this.next.z - this.from.z) * u + Math.cos(this.way) * s }; }, p = S(k), q = S(k + 0.012), yaw = k > 0.98 ? this.all[0].yaw : to(p, q);
    this.c.x = p.x; this.c.z = p.z; this.cy = Math.sin(clamp(k * 1.04) * Math.PI) * 15 + Math.max(0, ground(p.x, p.z));
    this.all.forEach((o, i) => { const s = i % 2 ? 1 : -1, r = Math.ceil(i / 2), b = this.k === 'goose' ? { x: s * r * 1.5, z: -r * 1.3 } : { x: s * r * 0.9 + Math.sin(this.t * 1.3 + i) * 0.4, z: -r * 0.7 + Math.cos(this.t + i * 2) * 0.5 }, c = Math.cos(yaw), n = Math.sin(yaw), g0 = clamp(this.up * 1.4); o.x += (p.x + b.x * c + b.z * n - o.x) * g0 * Math.min(1, dt * 6 + 0.12); o.z += (p.z - b.x * n + b.z * c - o.z) * g0 * Math.min(1, dt * 6 + 0.12); o.y = this.cy + Math.sin(this.t * 2 + i) * 0.25 * Math.min(1, this.cy); o.yaw = turnTo(o.yaw, yaw, 6, dt); this.body.set(i, o.x, o.y, o.z, o.yaw, 0, { wing: k > 0.97 ? 0.4 : 1, head: -0.1 }, k < 0.2 ? -0.35 : k > 0.85 ? -0.2 : 0); });
    if (k >= 1) { this.air = 0; this.c.x = this.next.x; this.c.z = this.next.z; this.calm = 0; for (const o of this.all) { o.to = off(this.c, Math.random() * TAU, 1 + Math.random() * 4); o.v = 0; } audio.play('splash', near(gap(m, this.c), 80)); }
  }
}

/** Mostly after the sun has gone low. Its wood is the driest there is. */
class Beavers extends Band {
  private land: XZ; private deep: XZ; private pile: XZ; private sticks = 1; private dive = 0;
  constructor(g: Game, hub: Habits, c: XZ, n: number, w: number) {
    super(g, hub, 'beaver', c); this.wet = true; const m = new Mold(), q = off(c, w + 1.9, 3.1), y = ground(c.x, c.z); this.pile = q; lodge(m, [q.x - c.x, ground(q.x, q.z) - y, q.z - c.z, 0]); this.make(n, m); g.flora.block(c.x, c.z, 2); this.deep = off(c, w, 9); this.land = off(c, w - 1.35, 9); if (bed(this.land.x, this.land.z) < -0.3) this.land = off(this.land, w + Math.PI, 3); for (let i = 0; i < n; i++) this.one(off(this.deep, i * 3, 3), 'swim'); this.see = 130;
    hub.ask({ id: 'habwood', at: () => this.pile, r: 2.2, hold: 0.7, label: 'Take some peeled sticks', when: () => this.sticks > 0, run: () => { this.sticks = 0; g.save.inv.wood += 3; audio.play('chop', 0.6); g.ui.pop('3 dry wood, already peeled'); g.note('beaver'); g.keep(); } });
  }
  live(dt: number, L: Fright[]) {
    const g = this.g, h = g.sky.hour, f = this.fright(L, this.deep, 16, 34), out = g.season !== 'winter' && (h < 10 || h > 15.5); this.dive -= dt;
    if (f && this.dive <= 0 && out) { const o = this.all[0]; audio.play('slap', near(gap(g.me.pos, this.c), 120) + 0.15); g.fx.puff({ x: o.x, y: 0.2, z: o.z } as never, '#e4eef2', 18, 3); this.tell(f, 'slapYou', 'slapHunter', 'beaver'); } if (f) this.dive = 16;
    if (out && this.dive <= 0 && this.settled(dt, 32, 12, 'beaverCalm', 'beaver')) this.sticks = 1;
    this.all.forEach((o, i) => {
      if (!out || this.dive > 0) { o.y -= dt * 0.8; if (o.y < -1 || !out) { this.body.hide(i, true); o.m = 'swim'; o.x = this.deep.x; o.z = this.deep.z; o.y = -1; } else this.show(i, { tail: 1 }, 0, 0.5); return; }
      this.body.hide(i, false); o.t -= dt; const back = o.m === 'back', aim = o.m === 'gnaw' ? o : back ? off(this.c, to(this.c, this.deep) + (i ? 0.7 : -0.6), 2.9) : off(this.land, i * 2, i * 1.6), at = o.m === 'gnaw' || this.walk(o, aim, bed(o.x, o.z) < -0.1 ? 1.1 : 0.6, dt, 0.5, 3); const wet = bed(o.x, o.z) < -0.12; o.y = wet ? 0 : ground(o.x, o.z);
      if (at) { if (o.m === 'swim') { o.m = 'gnaw'; o.t = 9 + Math.random() * 8; } else if (o.m === 'gnaw') { o.v = 0; if (o.t < 0) o.m = 'back'; } else { o.m = 'swim'; } }
      this.show(i, o.m === 'gnaw' && !wet ? { up: 0.55, head: 0.3 + Math.sin(this.t * 15) * 0.12 } : { stick: back ? 1 : 0, head: wet ? -0.15 : 0.1 }, wet ? -0.17 : 0);
    });
  }
}

/** It sits quite still until you have nearly trodden on it. */
class Hare extends Band {
  private ring: XZ[] = []; private i = 0; private chased = 0; private seat: XZ;
  constructor(g: Game, hub: Habits, c: XZ) { super(g, hub, g.season === 'winter' ? 'whitehare' : 'hare', c); this.make(1); this.seat = { ...c }; this.one(c); this.see = 95; }
  live(dt: number, L: Fright[]) {
    const g = this.g, o = this.all[0], m = g.me; o.t -= dt; let pose: Partial<LittlePose> = {}; const f = this.fright(L, o, 17, 14);
    if (o.m === 'ring') {
      const q = this.ring[this.i]; if (gap(m.pos, this.seat) > 9) this.chased += dt; const last = this.i >= this.ring.length - 1; if (!q || this.walk(o, off(q, this.i * 2.6, last ? 0 : 1.4), last ? 4 : 8.8, dt, last ? 0.5 : 2, last ? 6 : 8)) { this.i++; if (this.i >= this.ring.length || !q) { o.m = 'idle'; o.t = 6; if (this.chased < 2.5) { if (gap(m.pos, o) < 16) { this.hub.say('hareRing', 'hare', o, true); g.gain('track', 3); } this.calm = 14; } else { this.hub.say('hareGone', 'hare', o); this.seat = { x: o.x, z: o.z }; } } }
      if (last && f && f.who !== 'hunter' && !f.still && gap(f.pos, o) < 5) this.bolt(f);
    } else {
      this.calm -= dt; const close = f ? gap(f.pos, o) : 99; if (f && (f.who === 'hunter' || close < 5.5 && (!f.still || this.calm <= 0) && !(this.calm > 0 && close > 2))) this.bolt(f);
      else if (f && this.calm <= 0) { o.v = 0; pose = { low: 1 }; } else { if (o.t < 0) { o.t = 3 + Math.random() * 5; const p = off(this.seat, Math.random() * TAU, Math.random() * 5); if (firm(p, 0.2)) o.to = p; } pose = this.walk(o, o.to, 1.1, dt) ? (o.t % 6 < 1.6 ? { up: 0.75 } : { head: 0.5 }) : {}; }
    }
    this.c.x = o.x; this.c.z = o.z; this.show(0, pose);
  }
  private bolt(f: Fright) { const o = this.all[0], a = to(f.pos, o), R = 17, k = off(o, a, R), s = Math.random() < 0.5 ? 1 : -1; o.m = 'ring'; this.i = 0; this.chased = f.who === 'hunter' ? 3 : 0; this.seat = { x: o.x, z: o.z }; this.ring = []; for (let i = 1; i < 10; i++) { const p = off(k, a + Math.PI + s * (i / 10) * TAU, R); if (firm(p, 0.25) && slope(p.x, p.z) < 0.9 && Math.max(Math.abs(p.x), Math.abs(p.z)) < LIMIT * 0.95) this.ring.push(p); } this.ring.push({ ...this.seat }); audio.play('leaf', near(gap(this.g.me.pos, o), 25) * 0.5); }
}

/** It is always on its way to something to eat. */
class Fox extends Band {
  private hole: XZ | null = null; private full = false; private led = 0; private spot: XZ; private meat: Animal | null = null;
  constructor(g: Game, hub: Habits, c: XZ) { super(g, hub, 'fox', c); this.make(1); this.spot = { ...c }; this.one(c); this.see = 135; hub.ask({ id: 'habfox', at: () => this.hole ?? { x: 1e6, z: 0 }, r: 2, hold: 0.9, label: 'Dig where the fox dug', when: () => this.full, run: () => { this.full = false; g.save.inv.meat += 2; g.count('meat', 2); audio.play('pick'); g.ui.pop('Somebody else’s dinner: 2 meat'); hub.say('foxCross', 'fox', this.c, true); g.keep(); } }); }
  live(dt: number, L: Fright[]) {
    const g = this.g, o = this.all[0], m = g.me, d = gap(m.pos, o), f = this.fright(L, o, 9, 17); let pose: Partial<LittlePose> = {}, y = 0; o.t -= dt;
    if (o.m !== 'run' && f) { o.m = 'run'; o.t = 3.2; o.to = off(o, to(f.pos, o) + (Math.random() - 0.5) * 0.7, 30); this.led = -8; this.meat = null; }
    if (!this.meat && o.m === 'idle') { this.meat = g.animals.filter((a) => a.dead && a.taken < 0.97 && a.deadT > 4 && a.stats.meat > 0 && a.dist(o) < 170).sort((a, b) => a.dist(o) - b.dist(o))[0] ?? null; if (this.meat) { o.m = 'meat'; if (d < 45) this.hub.say('foxMeat', 'fox', o); } }
    switch (o.m) {
      case 'run': if (this.walk(o, o.to, 7, dt, 1) || o.t < 0) { o.m = 'idle'; o.t = 2; this.spot = { x: o.x, z: o.z }; } break;
      case 'meat': { const a = this.meat; if (!a || !g.animals.includes(a) || a.taken >= 0.97) { this.meat = null; o.m = 'idle'; this.spot = { x: o.x, z: o.z }; break; } const busy = L.some((q) => gap(q.pos, a.pos) < 9), r = busy ? 15 : a.stats.len + 0.5; if (gap(o, a.pos) > r) this.walk(o, a.pos, 3.4, dt, r - 0.2); else { o.v = damp(o.v, 0, 8, dt); o.yaw = turnTo(o.yaw, to(o, a.pos), 6, dt); if (busy) pose = { up: 0.5 }; else { pose = { head: 0.8 + Math.sin(this.t * 6) * 0.2 }; a.taken = Math.min(1, a.taken + dt * 0.004); } } break; }
      case 'lead': { const h = this.hole!; if (d > 36) { o.v = damp(o.v, 0, 6, dt); o.yaw = turnTo(o.yaw, to(o, m.pos), 3, dt); if (o.t < -25) { o.m = 'idle'; this.led = -8; } } else { if (d < 30) o.t = 0; if (this.walk(o, h, m.speed > 3.4 ? 4.4 : 2.5, dt, 0.4)) { o.m = 'dig'; o.t = 5.5; } else if (this.t % 6 < 1.3) pose = { turn: 1.1 }; } break; }
      case 'dig': pose = { head: 1 + Math.sin(this.t * 16) * 0.25, tail: 0.4 }; o.v = 0; if (o.t < 0) { this.full = true; this.hub.say('foxDig', 'fox', o, true); g.gain('track', 2); o.m = 'run'; o.t = 6; o.to = off(o, to(m.pos, o), 26); } break;
      case 'leap': y = Math.sin(clamp(1 - o.t / 0.75) * Math.PI) * 0.85; this.walk(o, o.to, 2.6, dt, 0.2); pose = { head: o.t < 0.4 ? 0.9 : -0.2 }; if (o.t < 0) { o.m = 'idle'; o.t = 3; } break;
      default: {
        // Going the same way, at the same pace, without running: it takes that for company.
        if (d > 10 && d < 34 && m.speed < 3.4) this.led += dt * (m.speed > 0.5 ? 1.5 : 0.8); if (this.led > 9 && !this.hole) { for (let i = 0; i < 24 && !this.hole; i++) { const p = off(o, to(m.pos, o) + (i % 2 ? 1 : -1) * i * 0.13, 34 + (i % 4) * 5); if (firm(p, 0.5) && slope(p.x, p.z) < 0.5 && Math.max(Math.abs(p.x), Math.abs(p.z)) < LIMIT * 0.85) this.hole = p; } if (this.hole) { o.m = 'lead'; o.t = 0; this.hub.say('foxLead', 'fox', o, true); } }
        if (d < 24) { o.v = damp(o.v, 0, 6, dt); o.yaw = turnTo(o.yaw, to(o, m.pos), 3, dt); pose = d < 16 ? { low: 0.3 } : { up: 0.5 }; break; }
        if (o.t < 0) { o.t = 4 + Math.random() * 4; const p = off(this.spot, Math.random() * TAU, 3 + Math.random() * 10); if (Math.random() < 0.35) { o.m = 'leap'; o.t = 0.75; o.to = off(o, o.yaw, 1.7); audio.play('leaf', near(d, 40) * 0.4); break; } if (firm(p, 0.3)) o.to = p; } pose = this.walk(o, o.to, 1.5, dt) ? { head: 0.45, turn: Math.sin(this.t * 2) * 0.5 } : { head: 0.2 };
      }
    }
    this.c.x = o.x; this.c.z = o.z; this.show(0, pose, y, o.m === 'leap' ? (o.t < 0.35 ? 0.6 : -0.4) : 0);
  }
}

export class Habits {
  bands: Band[] = []; /** For the test: what was said, and where everybody lives. */ log: string[] = []; places: { k: string; x: number; z: number; d: number }[] = []; private key = ''; private trip: unknown = null; private herds: { h: Home; c: XZ; beasts: Animal[] }[] = []; private asks: string[] = []; private said = -99; private count: Partial<Record<Said, number>> = {}; private T = 0; private L: Fright[] = [];
  constructor(private g: Game) {}
  ask(a: { id: string; at: () => XZ; r: number; label: string; hold: number; when: () => boolean; run: () => void }) { const g = this.g; g.asks = g.asks.filter((q) => q.id !== a.id); g.asks.push({ ...a, when: () => a.when() && !g.frozen && !g.road.card && !g.village.on && !g.foeNear(g.me.pos, 20) }); this.asks.push(a.id); }
  say(k: Said, note: string, at: XZ, sure = false) { const g = this.g; if (!g.running || !g.wild || g.frozen || gap(g.me.pos, at) > 75) return; if (this.log.length < 300) this.log.push(k); g.note(note); if (g.clockwork - this.said < (sure ? 12 : 50) || !g.story.quiet || g.road.card || g.foeNear(g.me.pos, 25)) return; this.said = g.clockwork; const n = this.count[k] ?? 0, L = SAY[k]; if (n >= L.length && !sure) return; this.count[k] = n + 1; g.story.bark(L[n % L.length]); }
  private clear() { for (const b of this.bands) b.gone(); this.bands = []; this.herds = []; this.places = []; const A = this.asks; this.g.asks = this.g.asks.filter((q) => !A.includes(q.id)); this.asks = []; }
  /** The same place every time: they live there. */
  private settle(id: string) {
    const g = this.g, r = rng([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 11)), S = LIMIT * 0.8, T = REG ? g.trip : null, pts: XZ[] = []; for (let i = 0; i < 900; i++) pts.push({ x: (r() * 2 - 1) * S, z: (r() * 2 - 1) * S });
    const busy: [XZ, number][] = T ? [[T.camp, 62], [T.place, 55], [T.lair, 45], [T.start, 34], [T.last, 25], ...T.signs.map((q) => [q, 24] as [XZ, number])] : [[{ x: 0, z: -175 }, 70], [{ x: -172, z: -110 }, 92], [{ x: 180, z: -10 }, 92], ...Object.values(P).map((p) => [p, 30] as [XZ, number])], hubs: XZ[] = T ? [T.camp, T.start, T.signs[1], T.signs[3], T.place] : [P.start, P.river, P.deer, P.birches], took: XZ[] = [];
    const wetAt = (p: XZ, d: number) => { for (let a = 0; a < 8; a++) if (bed(p.x + Math.sin(a * 0.785) * d, p.z + Math.cos(a * 0.785) * d) < -0.35) return a * 0.785; return -1; }, dry = (p: XZ, d: number) => { for (let a = 0; a < 8; a++) if (bed(p.x + Math.sin(a * 0.785) * d, p.z + Math.cos(a * 0.785) * d) > 0.1) return true; return false; };
    const fit = (w: Where, p: XZ): number => {
      const h = bed(p.x, p.z), s = slope(p.x, p.z), line = REG?.line ?? 30; if (w === 'pool') return !REG?.ice && h < -0.5 && dry(p, 13) && !dry(p, 5) ? 1 : -9; if (h < 0.4) return REG?.ice && w === 'any' ? 0.5 : -9; if (w === 'bank') return !REG?.ice && h < 1.3 && wetAt(p, 4) >= 0 ? 0.6 + woods(p.x, p.z) : -9; if (s > (w === 'steep' ? 1.1 : 0.42)) return -9;
      if (w === 'steep') return s > 0.15 && [0, 1, 2, 3, 4, 5, 6, 7].some((k) => { const q = off(p, k * 0.785, 38); return Math.max(Math.abs(q.x), Math.abs(q.z)) < S && ground(q.x, q.z) > h + 9; }) ? s * 0.9 + (h / line) * 0.6 : -9; if (h > line * 1.05) return -9; return w === 'open' ? 1 - woods(p.x, p.z) - s : w === 'wood' ? woods(p.x, p.z) - s : w === 'plain' ? 1.2 - s * 3 - woods(p.x, p.z) * 0.6 : 0.6 - s;
    };
    /** Near enough to the way that somebody would come across them, and not on top of anything that matters. */
    const pick = (w: Where) => { let b: XZ | null = null, best = -5; const try1 = (p: XZ) => { const f = fit(w, p); if (f < -5 || (w === 'steep' || w === 'plain') && Math.hypot(p.x, p.z) > LIMIT * 0.7 || busy.some(([q, d]) => gap(p, q) < d) || took.some((q) => gap(p, q) < 45) || Math.max(Math.abs(p.x), Math.abs(p.z)) > S) return; const d = Math.min(...hubs.map((q, n) => gap(p, q) + (n ? 25 : 0))), v = f - Math.max(0, d - 95) / 70; if (v > best) { best = v; b = p; } }; for (const p of pts) try1(p); for (const [n, q] of hubs.entries()) for (let i = 0; i < (n ? 160 : 420); i++) try1(off(q, i * 2.4, 34 + 6.5 * Math.sqrt(i) * (n ? 1.4 : 1))); if (b) took.push(b); return b as XZ | null; };
    for (const h of HOMES[id] ?? []) {
      if (h.in && !h.in.includes(g.season)) continue; const c = pick(h.at); if (!c) { this.log.push(`no place for ${h.k} at ${id}`); continue; } this.places.push({ k: h.k, x: Math.round(c.x), z: Math.round(c.z), d: Math.round(Math.min(...hubs.map((q) => gap(q, c)))) });
      switch (h.k) {
        case 'marmot': this.bands.push(new Marmots(g, this, c, h.n, r)); break; case 'hare': this.bands.push(new Hare(g, this, c)); break; case 'fox': this.bands.push(new Fox(g, this, c)); break;
        case 'duck': case 'goose': { const more = [c]; for (let k = 0; k < 3; k++) { let b: XZ | null = null, e = 1e9; for (let i = 0; i < 500; i++) { const p = off(c, i * 2.4, 40 + i * 0.25); if (fit('pool', p) > 0 && Math.max(Math.abs(p.x), Math.abs(p.z)) < S * 1.1 && more.every((q) => gap(p, q) > 55)) { const d = gap(p, c); if (d < e) { e = d; b = p; } } } if (b) more.push(b); } this.bands.push(new Birds(g, this, h.k, more, h.n)); break; }
        case 'beaver': this.bands.push(new Beavers(g, this, c, h.n, wetAt(c, 4))); break; default: this.herds.push({ h, c, beasts: [] });
      }
    }
  }
  /** The big ones are animals like any other, and are looked after by whoever looks after those. */
  private herd() {
    const g = this.g; if (!g.wild || g.road.hush || g.hunts.now) return; for (const H of this.herds) { const d = g.me.dist(H.c); if (d < 100 || d > 190 || H.beasts.filter((a) => g.animals.includes(a) && !a.dead).length > 1) continue; for (const a of H.beasts) if (g.animals.includes(a) && !a.dead) g.remove(a); H.beasts = []; for (let i = 0; i < H.h.n; i++) { const p = off(H.c, i * 1.9, i ? 4.5 : 0), a = g.spawn(H.h.k as Kind, 'prey', p.x, p.z); a.home.set(H.c.x, 0, H.c.z); if (i === H.h.n - 1) { a.model.root.scale.setScalar(H.h.k === 'bison' ? 0.55 : 0.65); a.stats = { ...a.stats, meat: 1, walk: 1.4 }; a.hp = 30; } H.beasts.push(a); } }
  }
  update(dt: number) {
    const g = this.g, id = REG?.id ?? 'home', key = `${id}|${g.season}`; if (!g.running || REG && g.trip?.r.id !== REG.id) return; if (key !== this.key || REG && g.trip !== this.trip) { this.clear(); this.key = key; this.trip = g.trip; this.settle(id); }
    this.T -= dt; if (this.T < 0) { this.T = 0.25; const f: Fright[] = []; for (const h of [...g.party(), ...g.extras] as Hunter[]) if (h.model.root.visible) f.push({ pos: h.pos, far: h.crouch ? 0.42 : h.speed > 3.2 ? 1.35 : h.speed > 0.4 ? 1 : 0.62, who: h === g.me || h === g.mate ? 'you' : 'folk', still: h.speed < 0.4 }); for (const a of g.animals) if (!a.dead && (a.brain === 'predator' || a.brain === 'brute' && a.kind === 'bear')) f.push({ pos: a.pos, far: 1, who: 'hunter', still: false, a }); for (const s of g.spears) if (s.state === 'fly') f.push({ pos: s.pos, far: 0.8, who: 'you', still: false }); this.L = f; this.herd(); this.keep(); }
    for (const b of this.bands) b.update(dt, this.L);
  }
  /** Nothing with teeth stays by a wall of horns, not even if it was after somebody. */
  private keep() { const g = this.g; for (const a of g.animals) { if (a.kind !== 'bison' || a.dead || a.mode === 'flee') continue; for (const h of g.animals) if (h.brain === 'predator' && h.wild && !h.dead && !h.fear && h.dist(a.pos) < 13) { h.hostile = h.charging = false; h.target = null; h.mode = 'idle'; h.scared(a.pos, 6); this.say('wallHunter', 'bison', a.pos); } } }
}

/* ---------- the two big ones: asked by src/actors/animal.ts ---------- */
/** Ibex go up, whatever the way out ought to be. `away` is the direction that anybody else would take. */
export function uphill(a: Animal, away: number) { let b = away, best = -1e9; const y = ground(a.pos.x, a.pos.z); for (let i = -7; i <= 7; i++) { const u = away + i * 0.3, p = off(a.pos, u, 13), v = clamp(ground(p.x, p.z) - y, -9, 11) - Math.abs(i) * 0.4; if (Math.max(Math.abs(p.x), Math.abs(p.z)) < LIMIT * 0.9 && v > best) { best = v; b = u; } } return b; }
/** How well something is heard by this animal, from there. Ibex look down the hill, and hardly ever up it. */
export function ears(a: Animal, from: XZ) { if (a.kind !== 'ibex') return 1; const d = ground(from.x, from.z) - a.pos.y; return d > 2.5 ? 0.45 : d < -2.5 ? 1.3 : 1; }
const butts = new WeakMap<Animal, { t: number; cool: number }>();
/** Bison close up, face whatever it is, and wait. True while they are at it. */
export function wall(a: Animal, dt: number, g: Game): boolean {
  if (a.mode === 'flee') return false;
  let f: XZ | null = null, d = 1e9; const herd = g.animals.filter((q) => q.kind === 'bison' && !q.dead && q.mode !== 'flee' && q.dist(a.pos) < 32), c = { x: 0, z: 0 }; for (const q of herd) { c.x += q.pos.x / herd.length; c.z += q.pos.z / herd.length; }
  for (const h of g.party()) { const e = gap(h.pos, c); if (e < (h.crouch ? 11 : h.speed > 3.2 ? 24 : 18) && e < d) { d = e; f = h.pos; } } for (const q of g.animals) if (q.brain === 'predator' && !q.dead) { const e = gap(q.pos, c); if (e < 30 && e < d) { d = e; f = q.pos; } }
  const B = butts.get(a) ?? { t: 0, cool: 0 }; butts.set(a, B); B.cool -= dt; const p = a.model.pose; if (!f || herd.length < 2 && d > 14) return false;
  const big = herd.filter((q) => q.stats.meat > 1), i = big.indexOf(a), y = to(c, f), at = i < 0 ? off(c, y + Math.PI, 3.2) : off(off(c, y, 1.4), y + Math.PI / 2, (i - (big.length - 1) / 2) * 1.9), me = g.nearest(a.pos), dm = a.dist(me.pos); p.headUp = 0; p.headDown = 0.3;
  if (d < 34 && i === 0 && gap(g.me.pos, c) < 40) g.habits.say('wall', 'bison', a.pos);
  if (B.t > 0) { B.t -= dt; p.headDown = 0.6; a.go(dt, a.yawTo(me.pos), 6.2, 5); if (dm < 2.1) { me.hurt(11, a.pos, 11, g); g.habits.say('butt', 'bison', a.pos, true); B.t = 0; B.cool = 7; } else if (B.t <= 0) B.cool = 6; return true; }
  if (i >= 0 && dm < 6.5 && B.cool < 0 && big.every((q) => q === a || q.dist(me.pos) >= dm)) { B.t = 0.8; a.voice(near(dm, 50)); return true; }
  const e = gap(a.pos, at); if (e > 0.9) a.go(dt, a.yawTo(at), e > 4 ? 4.5 : 1.8, 5); else { a.go(dt, a.yawTo(f), 0, 4); if (Math.random() < dt * 0.12) { a.voice(near(gap(g.me.pos, c), 60) * 0.7); g.fx.puff(a.pos, g.snowy ? '#eef3f8' : '#94805c', 5, 1.4); } } return true;
}
