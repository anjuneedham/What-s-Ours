import { Vector3 } from 'three';
import type { Animal } from '../actors/animal';
import { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { clamp } from '../core/math';
import type { Ask, Game } from '../game/game';
import { WORDS } from '../game/words';
import type { Link, Msg } from './link';
import { F, beast, body, list, num, r2, r3, type Cmds, type Snap } from './pack';
import type { Panel } from './panel';
import { PropsOut } from './props';
import { RoadOut } from './roads';
import { Council } from './council';
import { Own } from './own';
import { Trunks, lamp } from './two';

const RATE = 1 / 20, NEAR = 230, MINE = new Set(['Your spear is out there', 'Not hungry', 'Nothing to eat', 'Wait a breath']), QUIET = new Set(['step', 'snow', 'splash', 'ui']);

/**
 * The first player's side. This game stays the only one that decides anything: animals, hits, health, the story, the save.
 * It is the ordinary single-player game with a few of its methods wrapped on this one object, so nothing changes for anybody
 * who is not playing together, and everything goes back to normal the moment the other player leaves.
 */
export class Host {
  /** Neander is in the other player's hands right now (not in a scene, not being led by the story). */
  ctl = false; clock = 0;
  private sendT = 0; private worldT = 0; private last = { world: '', nodes: '', place: '', ui: '' }; private ids = new WeakMap<object, number>(); private n = 1; private known = new Set<number>();
  readonly props: PropsOut; readonly road: RoadOut; readonly own: Own; readonly council: Council; readonly trunks: Trunks; private errand: { t: string; sub: string; at: { x: number; z: number }; still?: boolean } | null = null; private set: object | null = null; private errandT = 0; private lazy = false; private pole = 0; private poleT = 0; private his = false; private goal0: (t: string, sub?: string) => void = () => {}; private signed = '';
  private queue: { q: number; dt: number; h: number; v: number }[] = []; private got = 0; private did = 0; private credit = 0; private idle = 0; private now: Cmds | null = null;
  private ui = { goal: '', sub: '', say: '', card: ['', '', false] as [string, string, boolean] }; private uiNew = false; private cine = false; private fade = 0; private coin = -1; private cut: object | null = null; private cutId = 0;
  private sounds: [string, number][] = []; private puffs: (number | string)[][] = []; private mute = false; private hits: { t: number; d: number; from: Vector3; push: number }[] = []; private downT = 0; private skipMe = 0; private skipYou = 0;
  private think: (dt: number) => void; private hurt: (d: number, from: Vector3, push: number) => boolean; private step0: (dt: number) => void;

  constructor(private g: Game, private link: Link, private panel: Panel) {
    const n = g.neander; this.props = new PropsOut(g, link); this.road = new RoadOut(g, link); this.step0 = g.step.bind(g); this.think = (dt) => Hunter.prototype['think'].call(n, dt, g); this.hurt = (d, f, p) => Hunter.prototype.hurt.call(n, d, f, p, g);
    link.onJoin = () => { this.known.clear(); this.props.reset(); this.road.reset(); this.last = { world: '', nodes: '', place: '', ui: '' }; this.uiNew = true; this.queue = []; this.got = this.did = 0; this.now = null; this.worldT = 0; panel.note('Neander is with you'); };
    link.onLost = () => { this.ctl = false; this.hits = []; n.aiming = false; n.pose.reach = false; n.pose.point = null; panel.note('Neander walks on his own for now'); };
    link.onFast = (f) => this.cmds(f); link.onTell = (m) => this.hear(m);
    const tell = (t: string) => { panel.note(t); link.tell('note', t); };
    this.own = new Own(g, { sound: (k, v = 1) => { if (this.on && this.sounds.length < 14) this.sounds.push([k, v]); }, word: (w, p) => { if (this.on) this.sounds.push(['~' + w, p]); }, pop: (t) => link.tell('pop', t, false), tip: (t, s = 8) => link.tell('tip', t, s), note: (t) => panel.note(t), dirty: () => { this.uiNew = true; } });
    this.wrap(); this.council = new Council(g, tell); this.trunks = new Trunks(g, tell); lamp(g); g.step = (dt) => this.step(dt);
  }
  private get on() { return this.link.on; }
  id(o: object) { let i = this.ids.get(o); if (!i) this.ids.set(o, (i = this.n++)); return i; }
  private find(id: unknown) { return this.g.animals.find((a) => this.ids.get(a) === id); }
  /** Do something as if the other player were the one at the controls. */
  private as<T>(f: () => T): T { const g = this.g, a = g.me, b = g.mate, o = this.own, h = this.his; g.me = g.neander; g.mate = g.denny; this.his = true; if (!o.on) { try { return f(); } finally { g.me = a; g.mate = b; this.his = h; } }
    // A day of his own has its own bag, its own hunger and its own tally; none of it goes into her save.
    const s = g.save, i = s.inv, t = g.tally, fo = g.food, wa = g.warm, dr = g.body.water, k = g.keep; s.inv = o.inv; g.tally = o.tally; g.food = o.food; g.warm = o.warm; g.body.water = o.water; g.keep = () => {};
    try { return f(); } finally { o.food = g.food; o.warm = g.warm; o.water = g.body.water; s.inv = i; g.tally = t; g.food = fo; g.warm = wa; g.body.water = dr; g.keep = k; g.me = a; g.mate = b; this.his = h; } }

  /* ---------- the other player's hands ---------- */
  private cmds(v: unknown) {
    const o = v as Cmds; if (!o || typeof o !== 'object') return; for (const c of list(o.c, 90) as number[][]) { const q = num(c?.[0], 0, 1e9); if (q <= this.got) continue; this.got = q; this.queue.push({ q, dt: num(c[1], 0, 100) / 1000, h: num(c[2], -1e4, 1e4), v: num(c[3], 0, 10) }); }
    this.now = { c: [], y: num(o.y, -1e4, 1e4), f: num(o.f, 0, 255), p: num(o.p, -2, 2), o: num(o.o, -2, 2) }; if (this.queue.length > 45) this.queue.splice(0, this.queue.length - 45);
  }
  /** Stands in for Neander's own thinking while somebody else is doing it for him. */
  private drive(dt: number) {
    const g = this.g, n = g.neander; if (!this.on || !this.ctl) { this.queue = []; this.did = this.got; if (this.own.on) n.move(dt, n.yaw, 0, g); else this.think(dt); return; }
    if (this.errand && n.goal) { if (n.dist(n.goal) < (n.goal.r ?? 0.5) + 0.7) { n.goal = null; if (n.face) n.yaw = n.yawTo(n.face); } } else n.goal = null; n.strike = null; if (!this.errand) n.face = null; const c = this.now, busy = n.busy; this.credit = Math.min(0.5, this.credit + dt * 1.2); this.idle += dt;
    while (this.queue.length && this.credit > 0) { const q = this.queue.shift()!; this.credit -= q.dt; this.did = q.q; this.idle = 0; if (!busy) this.as(() => n.move(q.dt, q.h, this.errand?.still ? 0 : q.v, g)); if (n.deck) { this.pole = q.v; this.poleT = 0.5; } }
    if (this.idle > 0.3 || busy) n.move(dt, n.yaw, 0, g); if (!c || busy) { n.aiming = false; return; }
    n.crouch = !!(c.f & 1); n.aiming = !!(c.f & 2) && (n.armed !== 'spear' || n.spears > 0); if (c.f & 4) n.drawn = true; if (n.aiming || c.f & 16) n.yaw = c.y; n.aimPitch = c.p; n.pose.reach = !!(c.f & 8); n.pose.point = c.f & 16 ? c.o : null;
  }
  private hear(m: Msg) {
    const g = this.g, n = g.neander;
    switch (m[0]) {
      case 'dodge': if (this.ctl) { n.crouch = false; this.hush(() => n.startDodge(num(m[1]))); } break;
      case 'jump': if (this.ctl) { n.yaw = num(m[1]); this.hush(() => n.jump()); } break;
      case 'jab': if (this.ctl && !n.busy && !n.swim && !n.deck) this.as(() => this.hush(() => g['jab']())); break;
      case 'throw': { // Aimed at what they saw, a moment ago: the same spot on the same animal, wherever it is now.
        if (!this.ctl || n.busy || n.swim || n.deck || n.throwT < 0.35) break; const a = this.find(m[5]), at = new Vector3(num(m[1]), num(m[2]), num(m[3])); if (a && a.dist(n.pos) < 90) at.set(num(m[6], -4, 4), num(m[7], -4, 5), num(m[8], -4, 4)).applyAxisAngle(new Vector3(0, 1, 0), a.yaw).add(a.pos).addScaledVector(a.vel, (n.dist(a.pos) / 27) * 0.85);
        if (n.dist(at) > 95) break; n.yaw = n.yawTo(at); this.hush(() => g.launch(n, at, num(m[4], 0, 1), a && m[9] === 1 ? a : null)); break; }
      case 'eat': this.as(() => g.eat()); break;
      case 'use': if (this.ctl) this.as(() => { const a = [...this.asks(), g['gatherAsk'](), g['standing'](), g.raft.ask(), g.body.ask()].find((q) => q && q.id === m[1]); if (!a) return; a.run(); }); break;
      case 'skip': this.skipYou = 2.5; if (g.frozen && this.skipMe <= 0) this.panel.note('Neander is ready to go on'); break;
      case 'hint': if (this.coin >= 0) document.querySelectorAll<HTMLElement>('.coin .c button').forEach((b, i) => (b.style.outline = i === m[1] ? '4px solid #d8a24a' : '')); break;
      case 'say': { let id = ''; this.hush(() => (id = this.panel.heard(n, m, (q) => this.find(q)))); if (id === 'spear') { const a = this.find(m[4]); if (a && g.wolf?.brain === 'pal') g.wolf.quarry = a; } this.own.heard(id); if (id === 'friend') this.road.called(); break; }
      case 'lean': this.road.lean(m[1]); break;
    }
  }
  /** What the story is offering that the other player may do too. Denny has to be there: most scenes start from where she stands. */
  private asks() { const g = this.g, n = g.neander, near = (a: Ask) => (!a.when || a.when()) && n.dist(a.at()) < a.r + 1; if (this.own.on) return [...this.own.asks, ...g.asks.filter((a) => a.id.startsWith('meat'))].filter(near); return g.asks.filter((a) => near(a) && !/^tw(\d|go$)/.test(a.id) && (/^(meat|pick|heave)/.test(a.id) || g.denny.dist(a.at()) < a.r + (a.road ? 25 : 12))); }
  /** The other player's game has already made this sound for itself. */
  private hush<T>(f: () => T): T { this.mute = true; try { return f(); } finally { this.mute = false; } }

  /* ---------- the ordinary game, wrapped ---------- */
  private wrap() {
    const g = this.g, n = g.neander, u = g.ui, live = g['live'].bind(g), strike = g['strikeHit'].bind(g), clear = g.clearEye.bind(g), swap = g.swap.bind(g), call = g.call.bind(g);
    n['think'] = (dt) => this.drive(dt);
    // A blow lands a moment late on the other player, so that a roll they have already begun still counts.
    n.hurt = (d, from, push) => { if (!this.on || !this.ctl) return this.hurt(d, from, push); if (n.down || n.safeT > 0 || this.hits.length) return false; if (n.dodgeT < 0.45) { this.as(() => g.clearEye()); return false; } this.hits.push({ t: clamp(this.link.rtt + 0.1, 0.1, 0.3), d: d / 0.6, from: from.clone(), push }); return true; };
    g['live'] = (dt) => { const d = g.denny; if (this.on && g.me === d && d.down && !n.down && g.duo) { this.downT += dt; d.downT = Math.min(d.downT, 1); if (this.downT > 14) d.revive(40); } else this.downT = 0; live(dt); };
    g['strikeHit'] = (an, head, dmg, by) => { if (this.on && by === n) this.as(() => strike(an, head, dmg, by)); else strike(an, head, dmg, by); };
    // Slowing the world for one player would slow it for both; the sure next hit stays.
    g.clearEye = () => { clear(); if (this.on) g.clear = 0; };
    g.swap = () => { if (this.on) this.panel.note('Somebody else is Neander'); else swap(); };
    g.call = () => { if (this.on) this.say(); else call(); };
    const goal = u.goal.bind(u), say = u.say.bind(u), card = u.card.bind(u), pop = u.pop.bind(u), tip = u.tip.bind(u), found = u.found.bind(u), cine = u.cine.bind(u), fade = u.fade.bind(u), coin = u.coin.bind(u);
    this.goal0 = goal; u.goal = (t, sub = '') => { goal(t, sub); if (this.ui.goal !== t || this.ui.sub !== sub) { this.ui.goal = t; this.ui.sub = sub; this.uiNew = true; } };
    u.say = (h) => { say(h); if (this.ui.say !== h) { this.ui.say = h; this.uiNew = true; } };
    u.card = (t, s, on) => { card(t, s, on); this.ui.card = [t, s, on]; this.uiNew = true; };
    u.pop = (t, head = false) => { const mine = g.me === n && MINE.has(t); if (this.own.on) { if (this.his) this.link.tell('pop', t, head); else pop(t, head); return; } if (!mine) pop(t, head); if (mine || !MINE.has(t)) this.link.tell('pop', t, head); };
    u.tip = (h, s = 7) => { if (!this.own.on || !this.his) tip(h, s); if (!this.own.on || this.his) this.link.tell('tip', h, s); }; u.found = (a, b, c) => { found(a, b, c); if (!this.own.on) this.link.tell('found', a, b, c); };
    u.cine = (on) => { cine(on); this.cine = on; }; u.fade = (v) => { fade(v); this.fade = v; };
    u.coin = async (id) => { this.coin = Object.keys(WORDS).indexOf(id); try { return await coin(id); } finally { this.coin = -1; } };
    const play = audio.play.bind(audio), speak = audio.speak.bind(audio), puff = g.fx.puff.bind(g.fx), prints = g.story.prints.bind(g.story);
    const hers = () => !!this.own.on && !this.his; audio.play = (k, v = 1) => { if (!this.own.on || !this.his) play(k, v); if (this.on && !this.mute && !hers() && !QUIET.has(k) && this.sounds.length < 14) this.sounds.push([k, r2(v)]); };
    audio.speak = (w, p = 170) => { speak(w, p); if (this.on && !this.mute && !hers()) this.sounds.push(['~' + w, Math.round(p)]); };
    g.fx.puff = (p, c, k, v) => { puff(p, c, k, v); if (this.on && this.puffs.length < 10) this.puffs.push([r2(p.x), r2(p.y), r2(p.z), c, k, v]); };
    // Who is about: the ones who hunt can find him too, wherever his own day has taken him.
    const party = g.party.bind(g), scene = g.story.cine.bind(g.story), sit = g.story.sit.bind(g.story), crowd = g.story.crowd.bind(g.story), steer = g.raft.steer.bind(g.raft);
    g.party = () => (this.own.on ? [g.denny, n] : party()); g.story.cine = () => { this.own.scene(); scene(); }; g.story.sit = (on = true) => { if (on) this.own.sat(); sit(on); };
    g.story.crowd = (l, at, yaw = 0) => this.own.line(at, yaw) ?? crowd(l, at, yaw);
    // One looks where they are going, the other has the pole. Alone, she can only paddle with her hands.
    g.raft.steer = (dt, h, push) => steer(dt, h, this.on && n.deck ? Math.min(6, push * 0.4 + (this.poleT > 0 ? this.pole : 0)) : push);
    g.story.prints = (a, b, k, s = 1.5) => { this.props.leave(() => prints(a, b, k, s)); this.link.tell('prints', a.x, a.z, b.x, b.z, k, s); };
  }
  /** Q, or a word button: heard by the other player, and the wolf. */
  say(id?: string) { const m = this.hush(() => this.panel.say(this.g.denny, id, (a) => this.id(a))); if (!m) return; this.g.count('call'); this.link.tell(...m.msg); if (m.id === 'spear' && m.on && this.g.wolf?.brain === 'pal') this.g.wolf.quarry = m.on as Animal; if (m.id === 'friend' && this.g.wolf) this.g.wolf.quarry = null; }

  step(dt: number) {
    const g = this.g, n = g.neander, L = this.link, E = g.input['edge']; L.tick(dt);
    if (this.on) {
      if (g.me === n) { g.me = g.denny; g.mate = n; g.denny.mode = 'follow'; g.denny.goal = null; g.cam.yaw = g.denny.yaw; }
      // A scene moves on early only when both have asked for it.
      this.skipMe -= dt; this.skipYou -= dt; if (g.frozen && E.has('skip')) { E.delete('skip'); this.skipMe = 2.5; } if (g.frozen && this.skipMe > 0 && this.skipYou > 0) { E.add('skip'); this.skipMe = this.skipYou = 0; }
      const E2 = this.own; E2.step(dt, true); this.poleT -= dt; const free = g.running && n.model.root.visible && !n.crowd, live = free && !g.frozen && !g.cam.cut, H = g.hunts.now, wait = live && !!H?.spot && !H.done, race = g.save.day > 0 && n.mode === 'stay' && !!n.goal?.run && !wait; g.hunts.two = wait;
      this.lead(dt, live && !E2.on && !wait && !race && !g.duel, wait); this.ctl = E2.on ? free && E2.ctl && !g.paused : live && (g.duo || g.duel || !!this.errand) && (n.mode === 'follow' || race || wait || !!this.errand);
      if (E2.on === 'snow' && E.has('call') && g.callT <= 0 && E2.callHim()) { E.delete('call'); audio.speak(g.word('friend'), g.denny.pitch); g.ui.pop(g.word('friend') + '!'); }
      for (const h of this.hits.slice()) if ((h.t -= dt) <= 0) { this.hits.splice(this.hits.indexOf(h), 1); if (n.dodgeT < 0.45) this.as(() => g.clearEye()); else this.hurt(h.d, h.from, h.push); }
      if (this.ctl) n.hopIn = -1; // He jumps when his own player says so, not when Denny does.
      if (this.ctl && !E2.on && n.dist(g.denny.pos) > 140) { n.put(g.denny.pos.x + 2, g.denny.pos.z + 1); this.panel.note('Neander caught up'); }
    }
    else { this.own.step(dt, false); this.errand = null; g.hunts.two = false; }
    this.council.step(dt, this.on && this.ctl && !this.own.on && g.duo && n.model.root.visible); this.trunks.step(dt, this.on && g.duo && !this.own.on); this.signs(); if (this.on) this.road.step(dt, this.ctl && !this.own.on); this.step0(dt); this.props.watch(); if (!g.paused) this.clock += dt; this.panel.update(dt);
    if (this.on && (this.sendT -= dt) <= 0) { this.sendT = Math.max(0, this.sendT + RATE); this.world(RATE); this.props.step(RATE); L.fast(this.snap()); this.sounds = []; this.puffs = []; }
  }

  /** The story sends Neander somewhere by himself. His player is told where, and goes; if nobody moves him, he walks there on his own. */
  private lead(dt: number, open: boolean, wait: boolean) {
    const g = this.g, n = g.neander, H = g.hunts.now; if (open && g.road.card?.id === 'fog' && n.mode === 'stay') { this.errand = { t: 'Stand exactly where you are', sub: 'That is the rule, in fog. Say her word, so that she can hear where', at: { x: n.pos.x, z: n.pos.z }, still: true }; return; } if (wait && H?.spot) { const far = n.dist(H.spot) > (this.set === H.spot ? 14 : 3); if (!far && this.set !== H.spot) { this.set = H.spot; this.panel.note('Neander is down, and waiting'); } this.errand = { t: far ? 'Get down where she pointed' : 'Wait. Let them come to you', sub: far ? 'Round the outside. Stay low, or they will see you' : 'Crouch. Throw when one is close, and not before', at: H.spot }; return; }
    const trade = open && g.save.chapter === 1 && !g.save.day && !g.save.land && !g.duo && n.mode === 'stay'; if (!open || (!n.goal && !trade) || (n.mode !== 'stay' && n.mode !== 'none')) { this.errand = null; this.errandT = 0; this.lazy = false; return; }
    if (!n.goal) { this.errandT = 0; this.lazy = false; this.errand = { t: 'Stay where you are', sub: 'See what she does', at: { x: n.pos.x, z: n.pos.z } }; return; }
    if (g.wolf && g.save.day && n.crouch) { this.errand = null; return; } this.errandT += dt; if (this.errandT > 16 || n.dist(n.goal) > 60) this.lazy = true; if (this.lazy) { this.errand = null; return; }
    const q = n.goal, near = trade && g.denny.dist(q) > 5; this.errand = { t: trade ? (n.dist(g.denny.pos) < n.dist(q) + 5 && !near ? 'Step back' : 'She has put something down') : 'Go over there', sub: trade ? (near ? 'Go and see. Slowly. She is not sure about you' : 'As far as she did') : 'It is where you are needed', at: { x: q.x, z: q.z } };
  }
  /** What the choice in front of them asks of her, in place of the chapter's own words for it. */
  private signs() { const s = this.council.sign.d, k = s ? s.t + s.sub : ''; this.panel.marks = this.council.marks; if (k === this.signed) return; this.signed = k; if (s) this.goal0(s.t, s.sub); else this.goal0(this.ui.goal, this.ui.sub); }

  /* ---------- telling the other game ---------- */
  /** Things that change now and then: always arrive, only sent when different. */
  private world(dt: number) {
    const g = this.g, L = this.link, place = `${g.save.chapter}/${g.save.day}/${g.save.land}/${g.season}/${g.running}`;
    const o = this.council.sign.n ?? this.errand ?? (g.pointing && g.hunts.now && !g.hunts.now.spot ? { t: 'Watch her arm', sub: 'She is choosing where you will wait' } : null), sheet = this.own.on ? this.own.sheet : o ? { ...this.ui, goal: o.t, sub: o.sub } : this.ui, key = JSON.stringify(sheet); if (this.uiNew || key !== this.last.ui) { this.uiNew = false; this.last.ui = key; L.tell('ui', sheet); }
    if ((this.worldT -= dt) <= 0 || place !== this.last.place) { this.worldT = 1; if (place !== this.last.place) { this.props.reset(); this.road.reset(); this.known.clear(); } this.last.place = place; const { inv: _i, kept: _k, ...save } = g.save, w = { save, season: g.season }, s = JSON.stringify(w); if (s !== this.last.world) { this.last.world = s; L.tell('world', w); } }
    const bits = g.save.land + ':' + g.nodes.map((q) => (q.full ? 1 : 0)).join(''); if (bits !== this.last.nodes) { this.last.nodes = bits; L.tell('nodes', bits); }
    for (const e of g.extras) { const i = this.id(e); if (!this.known.has(i)) { this.known.add(i); L.tell('who', i, e.look, e.pid, g.people.year); } }
  }
  private snap(): Snap {
    const g = this.g, n = g.neander, d = g.denny, o = this.own, I = o.on ? o : null, c = I ? null : g.cam.cut, t = (I ? I.at?.() : this.council.sign.n ? null : this.errand ? this.errand.at : g.target?.()) ?? null, seen = (p: { x: number; z: number }) => Math.min(n.dist(p), d.dist(p)) < NEAR, up = new Vector3();
    if (c && c !== this.cut) { this.cut = c; this.cutId++; } const v3 = (v: Vector3) => [r2(v.x), r2(v.y), r2(v.z)], pack = (h: Hunter) => { const b = body(h); b[6] &= ~F.talk | (h.model.talk > 0 ? F.talk : 0); return b; };
    return {
      t: r3(this.clock), q: this.did, h: [pack(d), pack(n)], a: g.animals.filter((a) => seen(a.pos)).map((a) => beast(this.id(a), a)),
      s: g.spears.map((s) => [this.id(s), s.owner === d ? 0 : 1, s.kind === 'stone' ? 1 : 0, s.state, ...v3(s.mesh.position), ...v3(up.set(0, 1, 0).applyQuaternion(s.mesh.quaternion))]),
      e: g.extras.filter((e) => seen(e.pos)).slice(0, 30).map((e) => [this.id(e), pack(e)]), f: g.fires.map((f) => [r2(f.x), r2(f.z), r2(f.fuel)]),
      w: [r3(g.sky.hour), r2(g.sky.storm), r2(g.fx.snowing), r2(I ? I.food : g.food), r2(I ? I.warm : g.warm), r2(I ? I.water : g.body.water), r3(g.wind.a), r2(g.wind.k)], k: this.ctl ? this.asks().map((a) => { const p = a.at(); return [a.id, r2(p.x), r2(p.z), a.r, typeof a.label === 'string' ? a.label : a.label(), a.hold ?? 0]; }) : [],
      g: t ? [r2(t.x), r2(t.z)] : null, c: c ? [this.cutId, ...v3(c.a), ...v3(c.b), ...v3(c.la()), ...v3(c.lb()), r2(c.t), r2(c.d), c.fov] : null,
      u: [+(g.frozen && !I), +(this.cine && !I), I ? I.fade : r2(this.fade), +g.paused, +g.running, +this.ctl, +g.duo, +g.duel, this.coin, +g.storyTorch, +g.pointing, +(!!I || !!this.errand), +!!this.errand?.still], d: I ? null : this.road.place, b: this.road.fire, v: this.road.birds, i: Object.values(I ? I.inv : g.save.inv), o: this.council.marks.map((m) => [r2(m.x), r2(m.z), m.label, m.who]), z: this.sounds, p: this.puffs, m: this.props.moved(), r: g.raft['mesh'] ? [r2(g.raft['pos'].x), r2(g.raft['pos'].z), r2(g.raft['yaw']), +g.raft.on] : null,
    };
  }
}
