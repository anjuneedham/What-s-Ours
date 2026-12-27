import type { Look } from '../actors/human';
import { Hunter } from '../actors/hunter';
import { carry } from '../actors/things';
import { REG, bed, slope } from '../world/terrain';
import { CAST, bodyOf, groupOf } from './cast';
import type { Game } from './game';
import { yearOf } from './state';
import { stranger } from './story';

type XZ = { x: number; z: number };
/** What the register remembers: how many places they have been to since it began, where the walkers are, who has died, and what was done for whom. */
export interface Book { d: number; at: Record<string, string>; dead: string[]; mem: Record<string, string[]> }
interface Out { to: XZ; run?: number }
interface Round { spots: XZ[]; i: number; t: number }
/** Nobody comes or goes closer than this. */
export const SIGHT = 146;

/**
 * Where everybody is. One body each, there from the moment the place is, and they go everywhere on foot.
 * Scenes and meetings borrow people from here, and hand them back.
 */
export class People {
  private all = new Map<string, Hunter>(); private busy = new Set<string>(); private out = new Map<string, Out>(); private rounds = new Map<string, Round>(); private up: [Hunter, Hunter][] = []; /** Getting on, getting off, getting up on to something: a moment of it, and not all at once. */ private ease = new Map<Hunter, { x: number; y: number; z: number; k: number }>(); private unseen = new Map<string, number>(); private find = new Map<string, (dt: number, p: XZ) => XZ>(); private key = '';
  constructor(private g: Game) {}
  get book(): Book { const b = (this.g.save.people ??= { d: 0, at: {}, dead: [], mem: {} }); b.at ??= {}; b.dead ??= []; b.mem ??= {}; return b; }
  get year() { const s = this.g.save; return s.land || s.done ? 3 : yearOf(s.chapter); }
  place() { return REG?.id ?? 'home'; }
  /** Something they will not forget. */
  recall(id: string, what: string) { const m = (this.book.mem[id] ??= []); if (!m.includes(what)) m.push(what); }
  knows(id: string, what: string) { return !!this.book.mem[id]?.includes(what); }
  alive(id: string) { return !this.book.dead.includes(id); }
  dies(id: string) { if (this.alive(id)) this.book.dead.push(id); }

  look(id: string): Look { const l = bodyOf(id, this.year); return { ...stranger(0, l), ...l } as Look; }
  get(id: string) { return this.all.get(id) ?? null; }
  /** The one body this person has. */
  body(id: string, at?: XZ, yaw = 0): Hunter {
    let h = this.all.get(id); if (h) return h; const p = CAST[id]; h = new Hunter(p.name, this.look(id), p.pitch); h.pid = id; h.crowd = true; h.pace = p.pace; if (p.thing) carry(h.model, p.thing); const q = at ?? { x: 0, z: 0 }; h.put(q.x, q.z, yaw); this.all.set(id, h); this.g.extras.push(h); this.g.scene.add(h.model.root); return h;
  }
  /** Out of the world. Only ever behind a black screen, or a very long way off. */
  gone(id: string) { const h = this.all.get(id); if (!h) return; this.up = this.up.filter((u) => !u.includes(h)); this.all.delete(id); this.out.delete(id); this.busy.delete(id); this.rounds.delete(id); this.g.scene.remove(h.model.root); this.g.extras = this.g.extras.filter((e) => e !== h); }
  /** For a scene: these people, here. They are the scene's until it lets them go. */
  cast(ids: string[], at: (i: number) => XZ, yaw = 0, spear = true): Hunter[] { return ids.map((id, i) => { const p = at(i), h = this.body(id, p, yaw); this.hold(id); h.put(p.x, p.z, yaw); if (spear) { h.armed = 'spear'; h.spears = 1; h.drawn = true; } return h; }); }
  hold(...ids: string[]) { for (const id of ids) { this.busy.add(id); this.out.delete(id); const h = this.all.get(id); if (h) h.goal = null; } }
  held(id: string) { return this.busy.has(id); }
  /** Back to whatever they were doing. */
  free(...ids: string[]) { for (const id of ids) { this.busy.delete(id); const h = this.all.get(id); if (!h) continue; h.goal = null; h.face = null; h.pose = {}; h.crouch = false; h.mode = 'none'; h.model.mood = null; const r = this.rounds.get(id); if (r) r.t = 0; } }
  /** Walk away, and keep walking, until nobody could see them go. */
  leave(h: Hunter, to: XZ, run?: number) { if (!h.pid) return; h.pose = {}; h.crouch = false; h.face = null; this.busy.add(h.pid); this.out.set(h.pid, { to, run }); }
  /** On foot, and nobody waits for them. */
  stroll(h: Hunter, to: XZ, run: number | undefined, then: () => void, stop?: () => boolean) { void this.go(h, to, run, 90, stop).then(then).catch(() => {}); }
  /** On foot, and then they are there. */
  async go(h: Hunter, to: XZ, run?: number, long = 14, stop?: () => boolean) { const g = this.g, t = g.clockwork; h.pose.sit = false; h.face = null; await g.story.until(() => { if (stop?.()) return true; h.goal = h.dist(to) > 0.9 ? { ...this.step(h, 1 / 30, to), r: 0.7, run } : null; return !h.goal || g.clockwork - t > long; }); if (!stop?.()) h.goal = null; }
  /** One of them on the other's back. */
  ride(a: Hunter, b: Hunter) { this.off(a); this.slide(a); this.up.push([a, b]); a.goal = null; a.face = null; a.pose = {}; b.pose = { carry: true, load: true }; }
  off(a: Hunter, side = 1.1) { const u = this.up.find((q) => q[0] === a); if (!u) return; this.up = this.up.filter((q) => q !== u); const b = u[1]; b.pose.carry = b.pose.load = false; this.place2(a, { x: b.pos.x + Math.cos(b.yaw) * side, z: b.pos.z - Math.sin(b.yaw) * side }, b.yaw); }
  private slide(a: Hunter) { this.ease.set(a, { x: a.pos.x, y: a.model.root.position.y, z: a.pos.z, k: 0 }); }
  /** Set down here, or helped up on to it, over about a second. */
  place2(a: Hunter, p: XZ, yaw: number) { this.slide(a); a.put(p.x, p.z, yaw); this.ground(a, 0, a.pos.y); }
  private ground(a: Hunter, dt: number, y: number) { const e = this.ease.get(a); if (!e) return; e.k = Math.min(1, e.k + dt / 0.8); const q = e.k * e.k * (3 - 2 * e.k), x = a.pos.x, z = a.pos.z; a.model.root.position.set(e.x + (x - e.x) * q, e.y + (y - e.y) * q, e.z + (z - e.z) * q); if (e.k >= 1) this.ease.delete(a); }
  riding(a: Hunter) { return this.up.find((q) => q[0] === a)?.[1] ?? null; }
  /** Somebody here, awake, and not in the middle of anything. */
  can(id: string) { const h = this.all.get(id); return !!h && !h.down && !this.busy.has(id); }
  /** Nobody has set eyes on them for long enough that they could have walked to p. */
  could(h: Hunter, p: XZ) { return (this.unseen.get(h.pid) ?? 0) * 4 > h.dist(p); }

  clear() { this.all.clear(); this.busy.clear(); this.out.clear(); this.rounds.clear(); this.find.clear(); this.unseen.clear(); this.up = []; this.ease.clear(); this.key = ''; }

  /* ---------- those who live on the road ---------- */
  private enter() {
    const g = this.g, b = this.book, here = this.place(); b.d++; const W = groupOf('road').filter((p) => p.round?.length), M = g.talk.mem().who;
    // Everybody has moved on by one, and not in step.
    W.forEach((p, i) => { b.at[p.id] = p.round![(b.d + i) % p.round!.length]; }); if (!REG && g.save.chapter < 5) return;
    if ((M.knapper?.n ?? 0) >= 2) this.dies('knapper'); const live = W.filter((p) => this.alive(p.id) && (p.id !== 'ketti' || !this.alive('knapper'))); if (live.filter((p) => b.at[p.id] === here && FOLKS.has(p.id) && p.id !== 'knapper').length < (REG ? 2 : 1)) for (const p of live.filter((q) => q.round!.includes(here) && b.at[q.id] !== here && FOLKS.has(q.id)).slice(0, REG ? 2 : 1)) b.at[p.id] = here;
    for (const p of live) { if (b.at[p.id] !== here) continue; const spots = this.spots(p.id); if (!spots.length) continue; const s = spots[0]; const h = this.body(p.id, s); this.rounds.set(p.id, { spots, i: 0, t: 10 + Math.random() * 20 }); h.yaw = Math.random() * 6; }
    for (const p of groupOf('road')) if (p.with && this.all.has(p.with[0]) && (M[p.with[0]]?.n ?? 0) >= p.with[1]) { const a = this.all.get(p.with[0])!; this.body(p.id, { x: a.pos.x + 1, z: a.pos.z + 0.6 }); }
  }
  private spots(id: string): XZ[] {
    const g = this.g, R = g.road; if (id === 'knapper' || id === 'ketti') return [KNAP]; const k = [...Object.keys(CAST)].indexOf(id) + this.book.d * 3, t = g.trip;
    if (!t) return Array.from({ length: 4 }, (_, i) => YARD[(k + i * 3) % YARD.length]).map((p) => R.dry(p)); const way = [t.lookout, ...t.signs.slice(0, 3), t.camp, t.place, t.lair, t.last]; return Array.from({ length: 4 }, (_, i) => { const a = way[(k + i) % way.length], q = R.dry({ x: a.x + Math.sin(k + i) * 34, z: a.z + Math.cos(k + i) * 34 }); return q; }).filter((q) => (REG?.ice || bed(q.x, q.z) > 0.7) && slope(q.x, q.z) < 0.9);
  }
  /** A step on the way there, round rocks and water. */
  step(h: Hunter, dt: number, p: XZ): XZ { if (!this.g.trip) return p; let f = this.find.get(h.pid); if (!f) this.find.set(h.pid, (f = this.g.trip.guide(h))); return f(dt, p); }
  private round(id: string, h: Hunter, r: Round, dt: number) {
    const g = this.g, me = g.me, night = g.sky.night > 0.6, d = h.dist(me.pos), n = r.spots.length; r.t -= dt;
    if (id === 'knapper' || id === 'ketti') { h.face = null; h.pose.sit = true; h.pose.work = d < 9 ? 3.4 : 5; return; }
    const at = r.spots[r.i % n]; if (h.dist(at) > 2.6) { h.pose.sit = false; h.crouch = false; h.pose.work = 0; if (!h.goal || g.trip) h.goal = { ...this.step(h, dt, at), r: 1.6, run: id === 'bearman' && Math.sin(g.clockwork * 0.23) > 0.5 ? 3.4 : undefined }; if (id === 'copier' && d < 30 && me.lift > 0 && !h.lift) h.jump(); return; }
    // What each of them does when they have got somewhere, and nobody has asked them to.
    h.goal = null; const slow = Math.sin(g.clockwork * 0.31 + r.i); switch (id) {
      case 'crook': h.crouch = slow > 0; h.pose.work = h.crouch ? 1.2 : 0; h.face = d < 60 ? me.pos : null; break;
      case 'wary': h.face = d < 70 ? me.pos : { x: h.pos.x + Math.sin(g.clockwork * 0.4) * 5, z: h.pos.z + Math.cos(g.clockwork * 0.4) * 5 }; h.crouch = d < 40; break;
      case 'copier': h.face = me.pos; h.crouch = d < 40 && me.crouch; h.pose.sit = d < 40 && !!me.pose.sit; if (d < 40 && me.lift > 0 && !h.lift) h.jump(); break;
      case 'bearman': h.face = { x: h.pos.x + Math.sin(g.clockwork * 0.7) * 6, z: h.pos.z + Math.cos(g.clockwork * 0.7) * 6 }; break;
      case 'isi': h.pose.sit = night; if (!night) h.model.talk = slow > 0 ? 0.4 : 0; h.pose.point = !night && slow > 0.85 ? -0.12 : null; break;
    } if (night) { h.pose.sit = true; h.crouch = false; h.pose.work = 0; } else if (r.t < 0) { r.i++; r.t = 25 + Math.random() * 30; h.pose = {}; }
  }

  /** Every frame, after everybody has moved. */
  update(dt: number) {
    const g = this.g, s = g.save; if (!g.running) return; const key = `${this.place()}|${s.west?.at ?? 0}|${s.day}|${s.chapter}|${s.done}`; if (key !== this.key && !(REG && !g.trip)) { const first = !this.key; this.key = key; if (first) this.enter(); }
    for (const [a, b] of this.up) { a.pose.sit = false; a.put(b.pos.x - Math.sin(b.yaw) * 0.34, b.pos.z - Math.cos(b.yaw) * 0.34, b.yaw); a.model.root.position.y = b.pos.y + 0.42; this.ground(a, dt, b.pos.y + 0.42); b.pose.carry = b.speed > 0.1 || !!this.out.size || b.pose.carry; }
    for (const a of [...this.ease.keys()]) if (!this.riding(a)) this.ground(a, dt, a.model.root.position.y);
    const e = g.cam3.position; for (const [id, h] of this.all) {
      const d = Math.hypot(h.pos.x - e.x, h.pos.z - e.z); this.unseen.set(id, d < SIGHT ? 0 : (this.unseen.get(id) ?? 1e4) + dt);
      const o = this.out.get(id); if (o) { if (h.dist(g.me.pos) > SIGHT + 6 && d > SIGHT + 6) { this.gone(id); continue; } h.goal = h.dist(o.to) > 3 ? { ...this.step(h, dt, o.to), r: 1.5, run: o.run } : null; continue; }
      if (this.busy.has(id) || g.frozen) continue; const r = this.rounds.get(id); if (r) this.round(id, h, r, dt); const w = CAST[id].with; if (w) { const a = this.all.get(w[0]); if (a) { const far = h.dist(a.pos); h.goal = far > 1.7 ? { x: a.pos.x, z: a.pos.z, r: 1.2, run: Math.min(5, 1.6 + far * 0.4) } : null; h.pose.sit = id === 'crook2' && far < 2 && a.speed < 0.3; if (a.lift > 0 && id === 'copier2' && !h.lift) h.hopIn = 0.25; if (h.goal) h.pose.sit = false; } }
    }
  }
}
const FOLKS = new Set(['crook', 'wary', 'copier', 'bearman', 'knapper']);
/** Where the old woman has always sat: the ground there is made of flakes. */
export const KNAP = { x: 108, z: -80 };
/** Good places to stop for a while, in the valley at home. */
const YARD: XZ[] = [{ x: -60, z: 40 }, { x: 60, z: 30 }, { x: -20, z: 90 }, { x: 40, z: 100 }, { x: -110, z: 40 }, { x: 100, z: -20 }, { x: -90, z: -40 }, { x: 50, z: -60 }, { x: 0, z: 40 }, { x: 150, z: 20 }, { x: -140, z: 0 }, { x: 80, z: 140 }];
