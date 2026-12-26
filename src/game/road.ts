import { Murmur } from './murmur';
import { Group, type Object3D } from 'three';
import type { Animal, Brain } from '../actors/animal';
import type { Kind } from '../actors/beast';
import type { Hunter } from '../actors/hunter';
import { Mold, ball, mix } from '../actors/mold';
import { audio } from '../core/audio';
import { clamp, noise } from '../core/math';
import { LIMIT, REG, bed, ground, slope } from '../world/terrain';
import { Birds } from '../world/wonders';
import { SIGHT } from './people';
import { CARDS, DECK, type Card } from './cards';
import type { Game } from './game';

export type XZ = { x: number; z: number };
/** One thing you can do about it. `how` is what it takes; the test player reads it too. */
export interface Opt { id: string; t: string; how: 'use' | 'go' | 'creep' | 'still' | 'throw' | 'call' | 'leave' | 'back' | 'run' | 'fight'; at?: () => XZ & { y?: number }; r?: number; hold?: number; when?: () => boolean; done?: () => boolean; on?: Animal }
export interface Memory { seen: Record<string, number>; owed: Record<string, number>; n: number; last?: string; /** What they have already remarked on. */ said?: string[] }
class Off extends Error {}

/**
 * The road answers back. Watches how long nothing has happened, and then lets something happen up ahead:
 * seen first, chosen second, over in a minute or three. Then it leaves them alone for a while.
 */
export class Road {
  /** What is going on, for the panel and for the test player. */
  now: { id: string; t: string; sub: string; at: XZ; opts: Opt[]; must?: boolean } | null = null; card: Card | null = null;
  /** Places and scenes that fill themselves ask it to be quiet. */
  readonly murmur: Murmur; hush = false; tag = ''; force = ''; quiet = 0; rest = 22; private since = 0; private lastSay = ''; private run = 0; private litter: { o: Group; p: XZ }[] = []; private lent: string[] = []; private marks: HTMLElement[] = []; private panel: HTMLElement; readonly birds = new Birds(); private long = 0;
  constructor(readonly g: Game) { this.murmur = new Murmur(g); const d = (this.panel = document.createElement('div')); d.className = 'road'; g.ui.el('hud').append(d); for (let i = 0; i < 4; i++) { const m = document.createElement('div'); m.className = 'mark rd hide'; g.ui.el('hud').append(m); this.marks.push(m); } g.scene.add(this.birds.mesh); }
  get mem(): Memory { return (this.g.save.road ??= { seen: {}, owed: {}, n: 0 }); }
  owe(k: string) { this.mem.owed[k] = this.mem.n + 1; }
  paid(k: string) { delete this.mem.owed[k]; }
  /** Long enough ago to come back round. */
  due(k: string, gap = 4) { const n = this.mem.owed[k]; return n !== undefined && this.mem.n - n >= gap - 1; }

  /** Drop whatever is going on: a new day, a new place, a scene that matters more. */
  clear() { this.run++; this.end(); for (const l of this.litter) this.drop(l); this.litter = []; this.dealt.clear(); this.met = 0; this.hush = false; this.quiet = 0; this.rest = 22; this.murmur?.reset(); }
  private drop(l: { o: Group }) { this.g.scene.remove(l.o); }
  private end() { this.undo?.(); this.undo = null; this.g.people.free(...this.lent); this.lent = []; for (const a of this.mob) if (a.brain === 'script' && !a.dead) { a.goal = null; a.brain = a.kind === 'calf' ? 'script' : ['deer', 'horse', 'moose'].includes(a.kind) ? 'prey' : ['rhino', 'bear', 'mammoth'].includes(a.kind) ? 'brute' : 'predator'; a.wild = true; a.home.copy(a.pos); a.wait = 20; } this.mob = []; this.now = null; this.card = null; this.birds.at = null; this.g.asks = this.g.asks.filter((a) => !a.road); this.show(); }

  /* ---------- what cards are made of ---------- */
  async until(f: () => boolean) { const my = this.run; await this.g.story.until(() => my !== this.run || f()); if (my !== this.run) throw new Off(); }
  wait(s: number) { const t = this.g.clockwork + s; return this.until(() => this.g.clockwork >= t); }
  every(f: (dt: number) => boolean | void) { const my = this.run; return this.g.story.every((dt) => (my !== this.run ? true : f(dt))); }
  say(t: string, who?: Hunter) { this.g.story.bark(t, who); }
  /** Ground you can stand on, close to a point. */
  dry(p: XZ): XZ { const g = this.g; if (g.trip) { for (let r = 0; r < 40; r += 5) for (let a = 0; a < 6.2; a += 0.8) { const q = g.trip.dry({ x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }); if (REG?.ice || bed(q.x, q.z) > 0.7) return q; } return g.trip.dry(p); } for (let r = 0; r < 40; r += 4) for (let a = 0; a < 6.2; a += 0.7) { const q = { x: clamp(p.x + Math.sin(a) * r, -LIMIT * 0.9, LIMIT * 0.9), z: clamp(p.z + Math.cos(a) * r, -LIMIT * 0.9, LIMIT * 0.9) }; if (bed(q.x, q.z) > 1.2 && slope(q.x, q.z) < 0.6 && Math.hypot(q.x, q.z + 175) > 30) return q; } return { ...p }; }
  /** A spot further along the way they are going, a little to one side. */
  ahead(d: number, side = 0): XZ {
    const g = this.g, m = g.me, t = g.target?.(); let q: XZ | null = null, a = g.cam.yaw; if (t && m.dist(t) > d) { if (g.trip) { const w = g.trip.path(g.trip.dry(m.pos), g.trip.dry(t)); let at: XZ = m.pos, s = 0; for (const p of w) { const e = Math.hypot(p.x - at.x, p.z - at.z); s += e; if (e > 0.1) a = Math.atan2(p.x - at.x, p.z - at.z); at = p; if (s >= d) { q = p; break; } } } else { a = m.yawTo(t); q = { x: m.pos.x + Math.sin(a) * d, z: m.pos.z + Math.cos(a) * d }; } }
    q ??= { x: m.pos.x + Math.sin(a) * d, z: m.pos.z + Math.cos(a) * d }; return this.dry({ x: q.x + Math.cos(a) * side, z: q.z - Math.sin(a) * side });
  }
  off(p: XZ, d: number, a: number): XZ { const b = this.g.me.yawTo(p); return this.dry({ x: p.x + Math.sin(b + a) * d, z: p.z + Math.cos(b + a) * d }); }
  put(m: Mold, p: XZ, yaw = 0, fur = 0.3, up = 0) { const o = m.build(fur), w = new Group(); w.add(o); w.position.set(p.x, ground(p.x, p.z) + up, p.z); w.rotation.y = yaw; this.g.scene.add(w); this.litter.push({ o: w, p }); return w; }
  /** Lie flat on the slope, for mud and footprints. */
  lay(o: Object3D, p: XZ) { const e = 1.6; o.rotation.set(-Math.atan2(ground(p.x, p.z + e) - ground(p.x, p.z - e), 2 * e), 0, Math.atan2(ground(p.x + e, p.z) - ground(p.x - e, p.z), 2 * e)); o.position.y += 0.06; }
  stone(m: Mold, x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, a = REG?.stone[1] ?? '#a0968a', b = REG?.stone[0] ?? '#6d655a') { const g = ball(0, 0, 0, 1, 1, 1, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * (0.5 + 0.5 * noise(p.getX(i) * 2 + s, p.getY(i) * 2 + p.getZ(i) * 1.7 + s)); p.setXYZ(i, p.getX(i) * k * rx, p.getY(i) * k * ry, p.getZ(i) * k * rz); } g.computeVertexNormals(); return m.add(g, (px, py, pz) => mix(a, b, 0.5 + noise(px * 1.7 + pz + s, py * 2.4) * 0.8), [x, y, z]); }
  /** Whoever it is, from where they really are. They are busy with this until it is over, and then they go back to their day. */
  person(id: string, at: XZ = this.g.me.pos) { const P = this.g.people, h = P.body(id); P.hold(id); this.lent.push(id); h.pose = {}; h.crouch = false; h.face = at; return h; }
  /**
   * Their way and yours cross. If nobody has seen them for a while they may be anywhere they could have walked to, so long as it is a long way off;
   * after that they come on foot, and you watch them come.
   */
  async bring(ids: string[], o: { to?: XZ; run?: number; near?: number; long?: number } = {}): Promise<Hunter[] | null> {
    const g = this.g, P = g.people, H = ids.map((id) => this.person(id)), a = H[0], me = g.me; const rider = H.find((h) => P.riding(h)), walker = rider ? P.riding(rider)! : a;
    if (walker.dist(me.pos) > 128) for (const side of [0, 40, -40, 80, -80, 130, -130]) { const p = this.ahead(SIGHT + 12, side); if (Math.hypot(p.x - me.pos.x, p.z - me.pos.z) < SIGHT + 2 || H.some((h) => h.dist(me.pos) < SIGHT || !P.could(h, p))) continue; H.forEach((h, i) => { if (h !== rider) h.put(p.x + i * 1.1, p.z + i * 0.5); }); break; }
    const t0 = g.clockwork, near = o.near ?? 40; let ok = false; await this.until(() => {
      const to = o.to ?? { x: me.pos.x + Math.cos(me.yaw) * 3, z: me.pos.z - Math.sin(me.yaw) * 3 }; for (const [i, h] of H.entries()) { if (h === rider) continue; const q = { x: to.x + i * 1.1, z: to.z + i * 0.5 }; h.face = null; h.goal = h.dist(q) > 1 ? { ...P.step(h, 1 / 30, q), r: 0.8, run: o.run ?? 2.6 } : null; }
      ok = o.to ? walker.dist(o.to) < 1.6 : walker.dist(me.pos) < near; return ok || g.clockwork - t0 > (o.long ?? 75) || (g.clockwork - t0 > 6 && walker.dist(me.pos) > 210);
    }); for (const h of H) { h.goal = null; h.face = me.pos; } return ok ? H : null;
  }
  beast(k: Kind, b: Brain, p: XZ, scale = 1) { const a = this.g.spawn(k, b, p.x, p.z); a.wild = true; this.mob.push(a); if (scale !== 1) a.model.root.scale.setScalar(scale); return a; }
  gone(a: Animal) { return a.dead || !this.g.animals.includes(a); }
  /** Things with teeth, at them now, and no way to talk about it. Resolves true when it is over. */
  async fight(L: Animal[], t: string, sub = '') { for (const a of L) { a.hostile = true; a.wild = false; a.game = a.eating = null; } L[0]?.voice(1); this.stage(t, sub, L[0]?.pos ?? this.g.me.pos, [{ id: 'fight', t: '', how: 'fight' }]); const lost = this.every(() => { for (const a of L) if (!this.gone(a) && !a.hostile && a.mode !== 'run' && a.dist(this.g.me.pos) > 70) this.g.remove(a); }); await this.until(() => L.every((a) => this.gone(a))); lost(); this.stage('', '', this.g.me.pos, []); }
  /** Food, wood, stone: whatever it is, say so and keep it. */
  gain(what: Partial<Record<'meat' | 'cooked' | 'berries' | 'wood' | 'stone' | 'willow', number>>, t = '') { const inv = this.g.save.inv, n = { meat: 'raw meat', cooked: 'food', berries: 'berries', wood: 'wood', stone: 'flint', willow: 'willow' }; for (const [k, v] of Object.entries(what) as [keyof typeof n, number][]) inv[k] = Math.max(0, inv[k] + v); if (Object.values(what).some((v) => v! > 0)) audio.play('pick'); this.g.ui.pop(t || Object.entries(what).map(([k, v]) => `${v! > 0 ? '+' : '−'}${Math.abs(v!)} ${n[k as 'meat']}`).join(', ')); this.g.keep(); }
  stage(t: string, sub: string, at: XZ, opts: Opt[]) { if (!t) this.g.asks = this.g.asks.filter((a) => !a.road); this.now = t ? { id: this.card?.id ?? this.tag, t, sub, at, opts } : null; for (const o of opts) if (o.how === 'use') this.g.asks.push({ id: 'rd' + o.id, at: o.at!, r: o.r ?? 2.4, label: o.t, hold: o.hold ?? 0.8, story: true, road: o.id, when: o.when, run: () => { this.took = o.id; } }); this.show(); }
  private took = '';
  /** Put the choice in front of them and wait to see what they do. Walking away is always an answer. */
  async pick(t: string, sub: string, at: XZ | (() => XZ), opts: Opt[], far = 0, long = 110): Promise<string> {
    const g = this.g, f = typeof at === 'function' ? at : () => at, start = g.me.dist(f()), lim = Math.max(far, start + 16, 34), t0 = g.clockwork; this.took = ''; this.stage(t, sub, f(), opts); this.now!.must = far > 999; let got = '', near = start;
    await this.until(() => { this.now && (this.now.at = f()); const d = g.me.dist(f()); near = Math.min(near, d); if (this.took) got = this.took; else for (const o of opts) { if (o.when && !o.when()) continue; if (o.done?.() || ((o.how === 'go' || o.how === 'creep' || o.how === 'run') && !o.done && o.at && g.me.dist(o.at()) < (o.r ?? 4))) got = o.id; } if (!got && (d > lim || d > near + 34 || g.clockwork - t0 > long)) got = 'leave'; return !!got; });
    this.stage('', '', f(), []); return got;
  }

  /* ---------- the panel ---------- */
  private show() { const n = this.now; this.panel.innerHTML = n ? `<b></b><span></span>` : ''; if (n) { (this.panel.children[0] as HTMLElement).textContent = n.t; (this.panel.children[1] as HTMLElement).textContent = n.sub; } this.panel.classList.toggle('on', !!n); }
  private place() { const g = this.g, n = this.now, L = n && !g.frozen && !g.cam.cut ? n.opts.filter((o) => o.at && (!o.when || o.when()) && o.t) : [], far = n && !g.frozen && g.me.dist(n.at) > 26, S = far && L.length ? [{ t: '', p: n!.at }] : L.slice(0, 4).map((o) => ({ t: o.t, p: o.at!() })); this.marks.forEach((m, i) => { const s = S[i]; const q = s && g.screen(s.p as XZ & { y?: number }, 1.9); m.classList.toggle('hide', !q || q.behind); if (!q || q.behind) return; const x = clamp(q.x, 60, innerWidth - 60), y = clamp(q.y, 130, innerHeight - 150) + i * 0; m.style.transform = `translate(calc(${x.toFixed(0)}px - 50%), ${y.toFixed(0)}px)`; if (m.textContent !== s.t) m.textContent = s.t; }); }

  /* ---------- when ---------- */
  private get free() { const g = this.g; if (this.hush || !g.wild || !g.running || g.frozen || g.cam.cut || g.ui.open || g.wiping || g.me.down || g.me.inCave || g.pointing || g.duel || !g.duo || g.mate.down || g.storyTorch || g.me.swim || g.me.deck) return false; if (!REG && g.save.chapter < 5) return false; const t = g.target?.(); if (t && g.me.dist(t) < 62) return false; return !g.foeNear(g.me.pos, 42) && !g.asking; }
  update(dt: number) {
    const g = this.g; this.place(); this.birds.update(g.clockwork, dt); for (const l of this.litter) if (g.me.dist(l.p) > (this.card ? 160 : 85)) { this.drop(l); l.p = { x: 1e9, z: 0 }; } if (this.litter.length) this.litter = this.litter.filter((l) => l.p.x < 1e8);
    if (this.card) { if ((g.wiping || (g.frozen && !this.mine)) && !this.over) { this.over = true; this.run++; this.end(); this.rest = 30; } return; }
    this.over = false; const say = g.ui.el('say').textContent ?? ''; if ((say && say !== this.lastSay) || g.frozen || g.asking || g.foeNear(g.me.pos, 30)) this.quiet = 0; this.lastSay = say; this.rest -= dt; if (g.me.speed > 0.8) this.quiet += dt; else this.quiet += dt * 0.3; this.since += dt;
    if (this.force ? !g.frozen && !g.cam.cut : this.quiet > (REG ? 9 : 14) && this.rest <= 0 && this.free) this.deal(); else if (!g.frozen && !this.hush && !this.force && (REG || g.save.chapter >= 5)) this.murmur.update(dt, this.quiet);
  }
  /** Somebody in particular, for the next meeting. */ guest = '';
  mine = false; private over = false; private mob: Animal[] = []; /** Nothing happens twice in the same place on the same visit. */ private dealt = new Set<string>(); private met = 0; /** Put back whatever a card borrowed, however it ends. */ undo: (() => void) | null = null;
  /** Choose by place, hour, what they carry and what they did before. */
  private deal() {
    // Make room: whatever is grazing out of sight can graze somewhere else.
    for (const a of this.g.animals.slice()) if (a.wild && !a.hostile && a.dist(this.g.me.pos) > 48 && Math.cos(this.g.me.yawTo(a.pos) - this.g.cam.yaw) < 0.45) this.g.remove(a);
    const g = this.g, m = this.mem, id = REG?.id ?? 'home', deck = DECK[id] ?? DECK.home; let L = CARDS.filter((c) => (deck[c.id] ?? (c.owed ? 3 : 0)) > 0 && (c.id === 'folk' ? this.met < 3 : !this.dealt.has(c.id)) && (m.seen[c.id] ?? 0) < (c.most ?? 3) && (!c.owed || this.due(c.owed)) && (!c.teeth || !g.peace) && (!c.when || c.when(g, this)));
    if (this.force) L = CARDS.filter((c) => c.id === this.force); if (!L.length) { this.rest = 25; return; }
    const w = L.map((c) => (deck[c.id] ?? 3) / (c.id === 'folk' ? 1 : 1 + (m.seen[c.id] ?? 0) * 5)), fresh2 = w.reduce((a, b) => a + b, 0); let r = Math.random() * fresh2, i = 0; while (i < L.length - 1 && (r -= w[i]) > 0) i++; const c = L[i]; this.force = ''; void this.play(c);
  }
  private async play(c: Card) {
    const g = this.g, m = this.mem, my = ++this.run; this.card = c; m.n++; m.seen[c.id] = (m.seen[c.id] ?? 0) + 1; m.last = c.id; this.dealt.add(c.id); if (c.id === 'folk') this.met++; g.keep(); const back = g.story.keepGoal(); try { if ((await c.run(this, g)) === false) { m.n--; m.seen[c.id]--; this.dealt.delete(c.id); if (c.id === 'folk') this.met--; } } catch (e) { if (!(e instanceof Off)) throw e; } if (my === this.run && !g.target && !g.ui.el('goal').querySelector('h3')?.textContent) back();
    // Every fourth time or so they are left properly alone: the quiet is meant.
    if (my === this.run) { this.end(); this.long++; this.rest = this.long % 4 === 0 ? 95 : 24 + Math.random() * 20; this.quiet = 0; } }
}
