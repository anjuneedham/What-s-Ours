import { Object3D, Vector3 } from 'three';
import { Animal } from '../actors/animal';
import { GROW, makeSpear } from '../actors/human';
import { carry } from '../actors/things';
import { Hunter } from '../actors/hunter';
import { Mold, ball } from '../actors/mold';
import { audio } from '../core/audio';
import { clamp, lerp, wrapAngle } from '../core/math';
import { CAST, bodyOf } from '../game/cast';
import type { Game } from '../game/game';
import { Trip } from '../game/journeys';
import { fresh, yearOf, type Save } from '../game/state';
import { WORDS } from '../game/words';
import { SEASONS, type Season } from '../world/season';
import { REG, ground } from '../world/terrain';
import type { Link, Msg } from './link';
import { PropsIn } from './props';
import { RoadIn } from './roads';
import { BRAINS, F, KINDS, MOOD, POSE, clean, cleanLook, cleanSave, list, num, plain, r2, r3, type Body, type Snap } from './pack';
import type { Panel } from './panel';
import { lamp } from './two';

type Spear = Game['spears'][number];
interface Shot { t: number; at: number; s: Snap; a: Map<number, number[]>; e: Map<number, Body>; p: Map<number, (number | string)[]> }
const mix = (a: number, b: number, k: number) => (Math.abs(b - a) > 9 ? b : lerp(a, b, k)), turn = (a: number, b: number, k: number) => a + wrapAngle(b - a) * k;

/**
 * The second player's side. It draws what the first game tells it and decides nothing, with one exception: Neander moves at once
 * under this player's hands, using the same walking code, and is eased back into line when the first game disagrees.
 * This player's own save is never read or written.
 */
export class Guest {
  ctl = false; private shots: Shot[] = []; private play = 0; private late = 0.03; private off = 0; private first = true;
  private q = 0; private cmds: [number, number, number, number][] = []; private hist: { q: number; x: number; z: number }[] = []; private err = { x: 0, z: 0 }; private cmd: [number, number] | null = null; private sendT = 0; private spent = 0; private hp = -1;
  readonly props: PropsIn; readonly road: RoadIn; private still = false; private told = ''; private log = new Object3D();
  private beasts = new Map<number, Animal>(); private folk = new Map<number, Hunter>(); private spears = new Map<number, Spear>(); private step0: (dt: number) => void; private busyT = 0; private cutId = -1; private la = new Vector3(); private lb = new Vector3(); private was = { cine: false, coin: -1, place: '', word: 0 };

  constructor(private g: Game, private link: Link, private panel: Panel) {
    this.step0 = g.step.bind(g); g.save = fresh(); g.ui.el('over').innerHTML = ''; g.ui.open = ''; g.story.tok = 1; g.duo = false;
    link.onJoin = () => { this.shots = []; this.first = true; this.cmds = []; this.hist = []; this.q = 0; this.ctl = false; panel.note('You are Neander'); };
    link.onLost = () => { this.ctl = false; panel.note(link.reason === 'bye' ? 'Denny has stopped playing' : 'Lost sight of Denny. Looking'); }; link.onFast = (f) => this.snap(f as Snap); link.onTell = (m) => this.hear(m);
    this.props = new PropsIn(g); this.road = new RoadIn(g, panel, link); this.wrap(); lamp(g); g.step = (dt) => this.step(dt);
  }

  /* ---------- the ordinary game, with its deciding taken out ---------- */
  private wrap() {
    const g = this.g, n = g.neander, no = () => this.panel.note('Denny’s game decides where the story goes'), tell = this.link.tell.bind(this.link);
    g.keep = () => {}; g['live'] = () => {}; g['wilds'] = () => {}; g['discover'] = () => {}; g['fly'] = () => {}; g.gain = () => {}; g.note = () => {}; g.story.update = () => {}; Object.defineProperty(g, 'paused', { get: () => false });
    g.jump = g.go = g.again = g.home = g.begin = no; g.story.sleep = no; g.swap = () => this.panel.note('Somebody else is Denny'); g.eat = () => tell('eat'); g.call = () => this.say();
    const gather = g['gatherAsk'].bind(g), stand = g['standing'].bind(g), send = <T extends { id: string; run: () => void } | null>(a: T): T => { if (a) { const id = a.id; a.run = () => tell('use', id); } return a; }; g['gatherAsk'] = () => send(gather()); g['standing'] = () => send(stand());
    const float = g.raft.ask.bind(g.raft), sip = g.body.ask.bind(g.body); g.raft.ask = () => send(float()); g.body.ask = () => send(sip()); g.raft.steer = (_dt, h, push) => { this.cmd = [h, push]; }; g.raft.update = () => {}; // Denny's player steers and Neander's has the pole; both can build it, get on and step off.
    g.launch = (h, at, power) => { // Say which part of which animal it was meant for: by the time this arrives, it will have moved.
      const stone = h.armed !== 'spear'; if (!stone && h.spears < 1) return; if (!stone) h.spears--; this.spent = 0.35 + this.link.rtt * 1.6; h.throwT = 0; h.aiming = false; audio.play('throw');
      let b: Animal | null = null, bd = 2.6, o = new Vector3(), head = 0; for (const a of g.animals) { if (a.dead) continue; const lead = a.vel.clone().multiplyScalar((h.dist(a.pos) / 27) * 0.85), hp = a.model.headPos().add(lead).distanceTo(at), d = Math.min(hp, ...a.bodies().map((q) => q.add(lead).distanceTo(at))); if (d < bd) { bd = d; b = a; head = g['hot'] === 'head' && hp < a.stats.head * 1.8 + 0.2 ? 1 : 0; o = at.clone().sub(lead).sub(a.pos).applyAxisAngle(new Vector3(0, 1, 0), -a.yaw); } }
      tell('throw', r2(at.x), r2(at.y), r2(at.z), r2(power), b ? this.idOf(b) : 0, r2(o.x), r2(o.y), r2(o.z), head);
    };
    g['jab'] = () => { const m = g.me; if (m.jabT < 0.45) return; m.jabT = 0; m.drawn = true; audio.play('throw', 0.5); let b: Animal | null = null, d = 3; for (const a of g.animals) if (!a.dead && a.dist(m.pos) - a.stats.len < d) { d = a.dist(m.pos) - a.stats.len; b = a; } if (b) m.yaw = m.yawTo(b.pos); tell('jab'); };
    const P = Hunter.prototype; n.startDodge = (h) => { const ok = P.startDodge.call(n, h); if (ok) tell('dodge', r3(h)); return ok; };
    n.jump = () => { const ok = P.jump.call(n); if (ok) tell('jump', r3(n.yaw)); return ok; };
    n.move = (dt, h, v, q) => { if (this.still) v = 0; this.cmd = [h, v]; P.move.call(n, dt, h, v, q); };
    n.update = (dt, q) => { if (this.ctl && !n.deck) P.update.call(n, dt, q); else this.pose(n, dt); }; g.denny.update = (dt) => this.pose(g.denny, dt);
  }
  private idOf(a: Animal) { for (const [i, b] of this.beasts) if (b === a) return i; return 0; }
  say(id?: string) { const m = this.panel.say(this.g.neander, id, (a) => this.idOf(a as Animal)); if (m) this.link.tell(...m.msg); }

  private hear(m: Msg) {
    const g = this.g, u = g.ui;
    if (this.props.hear(m) || this.road.hear(m)) return;
    switch (m[0]) {
      case 'ui': { const o = m[1] as Record<string, unknown>, c = list(o.card, 3); u.goal(plain(o.goal), clean(o.sub)); { const t = plain(String(o.say).replace(/<[^>]*>/g, ''), 400); if (t && t !== this.told) audio.line(t); this.told = t; } u.say(clean(o.say)); u.card(plain(c[0]), plain(c[1]), c[2] === true); break; }
      case 'pop': u.pop(plain(m[1], 60), m[2] === true); break; case 'tip': u.tip(clean(m[1]), num(m[2], 1, 30)); break; case 'found': u.found(plain(m[1]), plain(m[2], 400), plain(m[3], 300)); break;
      case 'prints': g.story.prints({ x: num(m[1]), z: num(m[2]) }, { x: num(m[3]), z: num(m[4]) }, Math.floor(num(m[5], 0, 60)), num(m[6], 0.2, 6)); break;
      case 'who': if (!this.folk.has(num(m[1]))) { const pid = plain(m[3], 24), p = Object.hasOwn(CAST, pid) ? CAST[pid] : null; for (const [i, o] of this.folk) if (p && o.pid === pid) { g.scene.remove(o.model.root); g.extras = g.extras.filter((e) => e !== o); this.folk.delete(i); }
        const h = new Hunter(p?.name ?? 'Walker', p ? { ...cleanLook(m[2]), ...bodyOf(pid, Math.floor(num(m[4], 0, 9))) } : cleanLook(m[2]), p?.pitch ?? 150); if (p) { h.pid = pid; if (p.thing) carry(h.model, p.thing); } h.crowd = true; h.model.root.visible = false; h.update = (dt) => this.pose(h, dt); this.folk.set(num(m[1]), h); g.extras.push(h); g.scene.add(h.model.root); } break;
      case 'note': this.panel.note(plain(m[1], 120)); break;
      case 'nodes': { const s = plain(m[1], 600), k = s.indexOf(':'); if (s.slice(0, k) !== (REG?.id ?? '')) break; g.nodes.forEach((n, i) => { const f = s[k + 1 + i] === '1'; if (n.full !== f) { n.full = f; g.dress(n); } }); break; }
      case 'world': this.world(m[1] as { save: unknown; season: unknown }); break;
      case 'say': this.panel.heard(g.denny, m, (q) => this.beasts.get(num(q))); break;
    }
  }
  private world(w: { save: unknown; season: unknown }) {
    const g = this.g, inv = g.save.inv, s: Save = cleanSave(w.save), se = (typeof w.season === 'string' && Object.hasOwn(SEASONS, w.season) ? w.season : 'summer') as Season; s.inv = inv; g.save = s;
    const place = `${s.chapter}/${s.day}/${s.land}`; if (place !== this.was.place) { this.was.place = place; for (const k of g.story.marks) g.scene.remove(k); g.story.marks = []; this.props.clear(); this.road.clear(); const y = GROW[yearOf(s.land ? 30 : s.day ? s.day + 1 : s.chapter)]; g.denny.grow(y[0], g); g.neander.grow(y[1], g); for (const h of this.folk.values()) g.scene.remove(h.model.root); this.folk.clear(); g.extras = []; }
    if ((REG?.id ?? '') !== s.land) { g.land(s.land || null); if (s.land) g.trip = new Trip(g, s.land); g.setSeason(se); } else if (g.season !== se) g.setSeason(se);
    if (Object.keys(s.words).length !== this.was.word) { this.was.word = Object.keys(s.words).length; g.dressWall(); }
  }

  /* ---------- pictures from the other game ---------- */
  private snap(s: Snap) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.h) || s.h.length !== 2) return; const now = this.link.clock, t = num(s.t, 0, 1e7), last = this.shots[this.shots.length - 1]; if (last && t < last.t) this.shots = [];
    const d = now - t; if (this.first) { this.off = d; this.play = t - 0.12; } this.off += (d - this.off) * 0.05; this.late += (Math.min(0.3, Math.abs(d - this.off)) - this.late) * 0.05;
    const nums = (r: unknown) => list(r, 40).map((v) => (typeof v === 'number' ? num(v, -1e9, 1e9) : typeof v === 'string' ? plain(v, 20) : 0)); s.h = s.h.map((b) => nums(b) as number[]) as [Body, Body];
    const rows = (v: unknown, max: number) => list(v, max).map(nums), A = new Map(rows(s.a, 80).map((r) => [r[0] as number, r as number[]])), S = new Map(rows(s.s, 60).map((r) => [r[0] as number, r])), E = new Map(list(s.e, 40).map((r) => { const q = list(r, 2); return [num(q[0]), nums(q[1]) as number[]] as [number, number[]]; }));
    s.u = nums(s.u) as number[]; s.w = nums(s.w) as number[]; s.i = nums(s.i) as number[]; s.f = rows(s.f, 20) as number[][]; s.r = s.r ? (nums(s.r) as number[]) : null; s.d = s.d ? (nums(s.d) as number[]) : null; s.b = list(s.b, 80).map((v) => Math.round(num(v))); s.v = s.v ? (nums(s.v) as number[]) : null; s.g = s.g ? (nums(s.g) as number[]) : null; s.c = s.c ? (nums(s.c) as number[]) : null;
    this.shots.push({ t, at: now, s, a: A, e: E, p: S }); if (this.shots.length > 24) this.shots.shift(); this.mine(s, this.first); this.first = false;
    for (const z of list(s.z, 14)) { const [k, v] = list(z, 2); if (typeof k !== 'string') continue; if (k[0] === '~') { if (/^~[a-z' -]{1,60}$/i.test(k)) audio.speak(k.slice(1), num(v, 60, 400)); } else if (/^\w{1,20}$/.test(k)) audio.play(k, num(v, 0, 1.5)); }
    for (const p of rows(s.p, 10)) if (/^#[0-9a-f]{6}$/i.test(String(p[3]))) this.g.fx.puff(new Vector3(+p[0], +p[1], +p[2]), String(p[3]), num(p[4], 0, 20), num(p[5], 0, 4));
    this.props.moved(rows(s.m, 12));
    this.g.asks = list(s.k, 12).map((v) => { const r = list(v, 6), id = plain(r[0], 60), at = { x: num(r[1]), z: num(r[2]) }; return { id, at: () => at, r: num(r[3], 0, 30), label: plain(r[4], 80), hold: num(r[5], 0, 5), story: true, run: () => this.link.tell('use', id) }; });
  }
  /** Neander himself: compare where they say he was after our command number q with where we thought he was. */
  private mine(s: Snap, first: boolean) {
    const g = this.g, n = g.neander, b = s.h[1], f = b[6], was = this.ctl; this.ctl = s.u[5] === 1; if (this.hp >= 0 && b[4] < this.hp - 1 && this.ctl) { n.staggerT = Math.max(n.staggerT, b[11], 0.2); n.aiming = false; g.jolt(0.5 + (this.hp - b[4]) / 60); } this.hp = b[4];
    n.hp = b[4]; n.maxHp = b[5]; n.torch = b[12]; n.quiver = b[14]; n.armed = f & F.spear ? 'spear' : f & F.stone ? 'stone' : 'none'; if (this.spent <= 0) n.spears = b[13]; n.down = !!(f & F.down); n.model.cloak.visible = !!(f & F.cloak); n.model.root.visible = !!(f & F.shown); n.lame = num(b[19], 0.2, 1) || 1; n.crowd = !!(f & F.crowd); const afloat = n.deck; n.deck = !!(f & F.deck);
    if (!this.ctl) return; n.pose.carry = !!(f & F.carry); if (n.deck) { this.hist = []; this.err = { x: 0, z: 0 }; return; } if (!was || first || afloat) { const y = g.cam.yaw; n.put(b[0], b[1], b[2]); n.pose = {}; n.mode = 'none'; n.goal = null; this.hist = []; this.err = { x: 0, z: 0 }; g.cam.yaw = afloat && was ? y : b[2]; return; }
    const h = this.hist.find((q) => q.q === num(s.q, 0, 1e9)); if (!h) { if (Math.hypot(b[0] - n.pos.x, b[1] - n.pos.z) > 8) n.put(b[0], b[1]); return; } this.hist = this.hist.filter((q) => q.q >= h.q);
    this.err = { x: b[0] - h.x, z: b[1] - h.z }; const e = Math.hypot(this.err.x, this.err.z); if (e > 3.5) this.ease(1); else if (e < 0.02) this.err = { x: 0, z: 0 };
  }
  private ease(k: number) { const n = this.g.neander, x = this.err.x * k, z = this.err.z * k; if (!x && !z) return; n.pos.x += x; n.pos.z += z; for (const h of this.hist) { h.x += x; h.z += z; } this.err.x -= x; this.err.z -= z; }
  /** How far our Neander is from where the first game last put him, for the tests. */
  get drift() { return Math.hypot(this.err.x, this.err.z); }

  private pair(): [Shot, Shot, number] | null {
    const S = this.shots; if (!S.length) return null; let i = S.length - 1; while (i > 0 && S[i - 1].t >= this.play) i--; const b = S[i], a = S[i - 1] ?? b; return [a, b, b.t > a.t ? clamp((this.play - a.t) / (b.t - a.t)) : 1];
  }
  private apply(dt: number) {
    const g = this.g, last = this.shots[this.shots.length - 1]; if (!last || !this.link.on) { if (g.running) g.frozen = true; return; } const u = last.s.u, w = last.s.w;
    const want = last.t + (this.link.clock - last.at) - clamp(0.075 + this.late * 2.5, 0.09, 0.35), e = want - this.play; if (Math.abs(e) > 0.7) this.play = want; else this.play += dt * (1 + clamp(e * 2, -0.4, 0.4)); this.play = Math.min(this.play, last.t);
    this.still = u[12] === 1; this.road.apply(last.s.d, last.s.b, last.s.v, [num(w[6], -100, 100), num(w[7], 0, 3)]); const pr = this.pair()!, [A, B, k] = pr; this.now = pr;
    g.running = u[4] === 1; g.frozen = u[0] === 1 || u[3] === 1 || !this.ctl; g.duo = u[6] === 1; g.duel = u[7] === 1; g.storyTorch = u[9] === 1; g.pointing = u[10] === 1; g.clock = false; g.wild = false; if (this.ctl && !g.frozen) g.body.live(dt, g['sprinting']); g['sprinting'] = false; g.food = w[3]; g.warm = w[4]; g.body.water = num(w[5], 0, 100); { const r = last.s.r; g.raft['mesh'] = r ? this.log : null; g.raft.on = !!r && r[3] === 1; if (r) g.raft['pos'].set(r[0], 0, r[1]); } g.sky.hour = w[0]; g.sky.storm = g.sky.stormTo = w[1]; g.fx.snowing = w[2]; g.ui.fade(u[2]); if (this.was.cine !== (u[1] === 1)) g.ui.cine((this.was.cine = u[1] === 1));
    Object.keys(g.save.inv).forEach((q, i) => ((g.save.inv as Record<string, number>)[q] = last.s.i[i] ?? 0)); const t = last.s.g; g.target = t ? () => ({ x: t[0], z: t[1] }) : null;
    // Before they have met, or while he is lost in the snow, walk with Denny and look around.
    const me = g.neander.model.root.visible && (g.duo || g.duel || u[11] === 1) ? g.neander : g.denny; if (g.me !== me) { g.me = me; g.mate = me === g.denny ? g.neander : g.denny; }
    this.panel.apart = u[11] === 1; this.panel.marks = list(last.s.o, 4).map((q) => { const r = list(q, 4); return { x: num(r[0]), z: num(r[1]), label: plain(r[2], 80), who: num(r[3], 0, 3) }; }); this.panel.watch = g.running && me === g.denny; this.panel.led = g.running && !this.ctl && me === g.neander && !u[0] && !last.s.c; this.panel.halt = u[3] === 1; if (u[8] !== this.was.coin) { this.was.coin = u[8]; this.panel.coin(Object.keys(WORDS)[u[8]] ?? '', (i) => this.link.tell('hint', i)); }
    const c = last.s.c; if (c) { const la = new Vector3(c[7], c[8], c[9]), lb = new Vector3(c[10], c[11], c[12]); if (c[0] !== this.cutId || !g.cam.cut) { this.cutId = c[0]; this.la.copy(la); this.lb.copy(lb); g.cam.cut = { a: new Vector3(c[1], c[2], c[3]), b: new Vector3(c[4], c[5], c[6]), la: () => this.la, lb: () => this.lb, t: c[13], d: Math.max(0.1, c[14]), fov: num(c[15], 15, 90) }; } else { const q = 1 - Math.exp(-9 * dt); this.la.lerp(la, q); this.lb.lerp(lb, q); } } else g.cam.cut = null;
    for (const [id, r] of B.a) { let a = this.beasts.get(id); const kind = KINDS[r[1]]; if (!kind) continue; if (!a || a.kind !== kind) { if (a) g.remove(a); const b = (a = g.spawn(kind, BRAINS[r[2]] ?? 'script', r[3], r[4])); this.beasts.set(id, b); b.update = (q) => this.creature(b, id, q); } }
    for (const [id, a] of this.beasts) if (!B.a.has(id)) { this.beasts.delete(id); g.remove(a); } g.wolf = g.animals.find((a) => a.brain === 'pal' || a.brain === 'hurtwolf') ?? null;
    for (const [id, r] of B.p) { let s = this.spears.get(id); if (!s) { const stone = r[2] === 1, mesh = stone ? new Mold().add(ball(0, 0, 0, 0.055, 0.045, 0.06, 7), '#6d6a64').build(0.2) : makeSpear(); g.scene.add(mesh); s = { mesh, pos: new Vector3(), vel: new Vector3(), owner: r[1] ? g.neander : g.denny, kind: stone ? 'stone' : 'spear', state: 'fly', t: 0, dmg: 0, on: null, local: new Vector3(), sure: null }; this.spears.set(id, s); g.spears.push(s); } const o = A.p.get(id) ?? r; s.state = r[3] === 'fly' || r[3] === 'stuck' ? r[3] : 'lie'; s.pos.set(mix(+o[4], +r[4], k), mix(+o[5], +r[5], k), mix(+o[6], +r[6], k)); s.mesh.position.copy(s.pos); const d = new Vector3(+r[7], +r[8], +r[9]); if (d.lengthSq() > 0.1) s.mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()); }
    for (const [id, s] of this.spears) if (!B.p.has(id)) { g.scene.remove(s.mesh); this.spears.delete(id); g.spears.splice(g.spears.indexOf(s), 1); }
    for (const f of last.s.f) { const h = g.fires.find((q) => Math.hypot(q.x - f[0], q.z - f[1]) < 0.1) ?? g.addFire(f[0], f[1]); h.fuel = f[2]; } for (const h of g.fires.slice()) if (h !== g.hearth && !last.s.f.some((f) => Math.hypot(h.x - f[0], h.z - f[1]) < 0.1)) g.dropFire(h);
    if (this.ctl) this.ease(1 - Math.exp(-9 * dt));
  }
  private now: [Shot, Shot, number] | null = null;
  /** Put somebody where the picture says, and dress the pose. Mirrors the end of Hunter.update. */
  private pose(h: Hunter, dt: number) {
    const m = h.model, p = h.pose, now = this.now; if (!now) return; const [A, B, k] = now, g = this.g, i = h === g.denny ? 0 : h === g.neander ? 1 : -1; let id = 0; if (i < 0) for (const [q, w] of this.folk) if (w === h) id = q; const b = i < 0 ? B.e.get(id) : B.s.h[i as 0 | 1], a = (i < 0 ? A.e.get(id) : A.s.h[i as 0 | 1]) ?? b; if (!b || !a) { m.root.visible = false; return; }
    const f = b[6], ago = B.t - this.play, on = (q: number) => !!(f & q); h.pos.x = mix(a[0], b[0], k); h.pos.z = mix(a[1], b[1], k); h.yaw = turn(a[2], b[2], k); h.speed = lerp(a[3], b[3], k); h.hp = b[4]; h.maxHp = b[5]; h.crouch = on(F.crouch); h.aiming = on(F.aiming); h.drawn = on(F.drawn); h.down = on(F.down); h.swim = on(F.swim); h.deck = on(F.deck); h.aimPitch = b[7]; h.throwT = Math.max(0, b[8] - ago); h.jabT = Math.max(0, b[9] - ago); h.dodgeT = Math.max(0, b[10] - ago); h.staggerT = b[11]; h.torch = b[12]; h.spears = b[13]; h.quiver = b[14]; h.armed = on(F.spear) ? 'spear' : on(F.stone) ? 'stone' : 'none';
    if (!h.crowd) h.inCave = g.flora.collide(h.pos, 0); h.pos.x = mix(a[0], b[0], k); h.pos.z = mix(a[1], b[1], k); h.pos.y = h.deck ? 0.2 : Math.max(ground(h.pos.x, h.pos.z), -0.55);
    m.root.visible = on(F.shown); m.cloak.visible = on(F.cloak); if (on(F.talk)) m.talk = Math.max(m.talk, 0.15); Object.assign(p, { aim: h.aiming && h.throwT > 0.4, throwT: h.throwT, jabT: h.jabT, dodgeT: h.dodgeT, down: h.down, stagger: h.staggerT > 0, crouch: h.crouch && !h.down, torch: h.torch > 0, pitch: h.aimPitch, swim: h.swim, hop: b[17] < 0 ? undefined : num(mix(Math.max(0, a[17]), b[17], k), 0, 1), landed: num(b[18], 0, 9), sit: on(F.sit), reach: on(F.reach), carry: on(F.carry), point: b[15] === 9 ? null : b[15], work: num(b[20], 0, 9) }); m.mood = i < 0 ? (MOOD[num(b[21], 0, 20) - 1] ?? null) : m.mood;
    if (h.torch > 0) { const q = m.handL.getWorldPosition(new Vector3()); g.fx.flame(q.x, q.y + 0.22, q.z, 0.36); } const has = h.armed === 'spear' && h.spears > 0; m.spearHand.visible = has && h.drawn && h.throwT > 0.45 && !p.sit && !p.swim; m.spearWrap.visible = has && (!h.drawn || h.spears > 1 || !!p.sit || !!p.swim);
    m.root.position.copy(h.pos); m.root.position.y += mix(a[16], b[16], k); m.root.rotation.y = h.yaw; m.animate(dt, h.busy ? 0 : h.speed, p);
  }
  private creature(a: Animal, id: number, dt: number) {
    const now = this.now; if (!now) return; const [A, B, k] = now, b = B.a.get(id) as unknown as (number | string)[] | undefined, o = (A.a.get(id) as unknown as (number | string)[] | undefined) ?? b; if (!b || !o) return; const f = +b[9];
    a.brain = BRAINS[+b[2]] ?? 'script'; a.speed = lerp(+o[6], +b[6], k); a.hp = +b[7]; a.mode = String(b[8]); a.dead = !!(f & 1); a.hostile = !!(f & 2); a.charging = !!(f & 4); a.taken = f & 8 ? 1 : 0; a.put(mix(+o[3], +b[3], k), mix(+o[4], +b[4], k), turn(+o[5], +b[5], k)); a.pos.y = Math.max(a.pos.y, -0.5); a.vel.set(Math.sin(a.yaw) * a.speed, 0, Math.cos(a.yaw) * a.speed);
    a.model.root.position.y = a.pos.y + lerp(+o[10], +b[10], k); a.model.root.scale.setScalar(num(b[11], 0.2, 3) || 1); POSE.forEach((q, i) => (a.model.pose[q] = lerp(num(o[12 + i]), num(b[12 + i]), k))); a.model.animate(dt, a.speed);
  }

  step(dt: number) {
    const g = this.g, L = this.link, n = g.neander; L.tick(dt); this.spent -= dt; this.apply(dt); this.cmd = null; const skip = g.input.hit('skip');
    this.step0(dt); this.panel.update(dt); if (skip && this.was.cine && this.busyT <= 0) { this.busyT = 1; L.tell('skip'); } this.busyT -= dt;
    if (this.ctl) { const [h, v] = this.cmd ?? [n.yaw, 0]; this.q++; this.cmds.push([this.q, Math.round(Math.min(0.1, dt) * 1000), r3(wrapAngle(h)), r2(n.busy ? 0 : v)]); if (this.cmds.length > 24) this.cmds.shift(); this.hist.push({ q: this.q, x: n.pos.x, z: n.pos.z }); if (this.hist.length > 120) this.hist.shift(); }
    if (L.on && (this.sendT -= dt) <= 0) { this.sendT = Math.max(0, this.sendT + 1 / 30); L.fast({ c: this.ctl ? this.cmds : [], y: r3(n.yaw), f: (n.crouch ? 1 : 0) | (n.aiming ? 2 : 0) | (n.drawn ? 4 : 0) | (n.pose.reach ? 8 : 0) | (n.pose.point != null ? 16 : 0), p: r2(n.aimPitch), o: r2(n.pose.point ?? 0) }); }
  }
}
