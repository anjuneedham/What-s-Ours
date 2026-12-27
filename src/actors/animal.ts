import { Vector3 } from 'three';
import { audio, near } from '../core/audio';
import { TAU, clamp, damp, turnTo, wrapAngle } from '../core/math';
import type { Game } from '../game/game';
import { level } from '../game/state';
import { DEEP, REG, bed, LIMIT, ground } from '../world/terrain';
import { BeastModel, STATS, type Kind, type Stats } from './beast';
import type { Hunter } from './hunter';
import { ears, uphill, wall } from '../game/habits';

export type Brain = 'prey' | 'predator' | 'brute' | 'mammoth' | 'gentle' | 'hurtwolf' | 'pal' | 'script';

export class Animal {
  model: BeastModel; stats: Stats; pos = new Vector3(); vel = new Vector3(); home = new Vector3(); yaw = Math.random() * TAU; speed = 0;
  /** Story animals can be brought low without being killed. */
  floor = 0; hp: number; dead = false; deadT = 0; taken = 0; mode = 'idle'; t = Math.random() * 3; hostile = false; charging = false;
  target: Hunter | null = null; goal: { x: number; z: number } | null = null; goalSpeed = 0;
  slow = 0; hits = 0; charges = 0; unease = 0; alert = 0; quarry: Animal | null = null; sulk = 0;
  onFlee: (() => void) | null = null;
  /** One of the valley's own animals, not part of the story: it hunts, grazes and dies whether or not anyone is watching. */
  wild = false; /** What it is running down, what it is eating, what it is getting away from, and how long it stays full. */
  game: Animal | null = null; eating: Animal | null = null; fear: { x: number; z: number } | null = null; scare: { x: number; z: number } | null = null; chase: Animal | null = null; killer: Animal | null = null; fed = 0; wait = Math.random() * 6; private fearT = 0; private runT = 0;
  private side = Math.random() < 0.5 ? 1 : -1; private struck = false; private yell = 0; private biteT = 0; private step = 0; hop = 0;

  constructor(readonly kind: Kind, public brain: Brain, x: number, z: number) {
    this.model = new BeastModel(kind, Math.floor(Math.random() * 99)); this.stats = STATS[kind]; this.hp = this.stats.hp; this.home.set(x, 0, z); this.put(x, z);
  }
  put(x: number, z: number, yaw = this.yaw) { this.pos.set(x, ground(x, z), z); this.yaw = yaw; this.sync(1); return this; }
  dist(o: { x: number; z: number }) { return Math.hypot(o.x - this.pos.x, o.z - this.pos.z); }
  yawTo(o: { x: number; z: number }) { return Math.atan2(o.x - this.pos.x, o.z - this.pos.z); }
  chest(v = new Vector3()) { return v.copy(this.pos).setY(this.pos.y + this.height); }
  get height() { return { wolf: 0.55, hyena: 0.65, cat: 0.72, deer: 0.9, moose: 1.5, mammoth: 2.5, calf: 1, bear: 0.9, lion: 0.8, horse: 0.9, rhino: 1.4, bison: 1.1, ibex: 0.7 }[this.kind]; }
  /** Body spheres front and back. */
  bodies() { const l = this.stats.len, s = Math.sin(this.yaw) * l, c = Math.cos(this.yaw) * l, y = this.pos.y + this.height; return [new Vector3(this.pos.x + s * 0.7, y, this.pos.z + c * 0.7), new Vector3(this.pos.x - s * 0.7, y, this.pos.z - c * 0.7)]; }
  private set(m: string, t: number) { this.mode = m; this.t = t; this.struck = false; }
  go(dt: number, yaw: number, v: number, turn = 5) {
    if (this.slow > 0) v *= 0.42;
    this.yaw = turnTo(this.yaw, yaw, turn, dt); this.speed = damp(this.speed, v, 4.5, dt);
  }
  private sync(k: number) {
    const r = this.model.root, l = this.stats.len, s = Math.sin(this.yaw) * l, c = Math.cos(this.yaw) * l;
    r.position.copy(this.pos); r.position.y += this.hop; this.hop = 0; r.rotation.order = 'YXZ'; r.rotation.y = this.yaw;
    r.rotation.x += (Math.atan2(ground(this.pos.x - s, this.pos.z - c) - ground(this.pos.x + s, this.pos.z + c), l * 2) - r.rotation.x) * k;
  }

  hurt(d: number, head: boolean, by: Hunter | null, g: Game) {
    if (this.dead) return;
    this.hp = Math.max(this.floor, this.hp - d); this.hits++; this.alert = 1; this.unease = 1;
    const v = near(this.dist(g.me.pos), 60) + 0.2;
    audio.play(head ? 'head' : 'hit', v);
    g.fx.puff(head ? this.model.headPos() : this.chest(), this.stats.hp > 1e6 ? '#7a5230' : '#7d2a18', head ? 14 : 7, 2);
    if (this.hp <= 0) {
      this.dead = true; this.deadT = 0; this.hostile = this.charging = false; this.model.pose = { ...this.model.pose, flop: 1, wag: 0, crouch: 0, jaw: 0.3, headDown: 0, headUp: 0, rear: 0 };
      this.voice(1); g.killed(this); return;
    }
    if (by) this.target = by;
    if (this.brain === 'prey') { this.set('flee', 7); this.voice(0.7); }
    else if (this.brain === 'brute') { this.hostile = true; if (!['charge', 'swipe', 'stun', 'warn', 'blow'].includes(this.mode)) this.set('warn', 0.9); this.voice(1); }
    else if (this.brain === 'mammoth') { this.hostile = true; if (this.mode === 'idle') this.set('warn', 1.3); }
    else if (this.brain === 'gentle') this.unease = 1;
    else if (this.brain === 'predator') { this.hostile = true; if (head) { this.set('recover', 1.1); this.charging = false; } if (this.eating) this.eating = null; if (this.kind === 'hyena' && this.hp < this.stats.hp * 0.3) this.set('run', 9); }
  }
  /** Bolt from a place, not from a person. */
  spook(from: { x: number; z: number }, t: number) { if (this.dead) return; this.scare = { x: from.x, z: from.z }; if (this.mode !== 'flee') { this.set('flee', t); this.onFlee?.(); } }
  scared(from: { x: number; z: number }, t: number) { this.fear = { x: from.x, z: from.z }; this.fearT = t; this.game = this.eating = null; this.wait = 8; }
  quarryFood(a: Animal) { this.eating = a; this.game = null; }
  pose() { return this.model.pose.crouch > 0.3 && this.speed < 3; }
  /** Dies without a person having had anything to do with it. */
  perish(by: Animal, g: Game) { if (this.dead) return; this.dead = true; this.deadT = 0; this.hp = 0; this.killer = by; this.hostile = this.charging = false; this.model.pose = { ...this.model.pose, flop: 1, wag: 0, crouch: 0, jaw: 0.3, headDown: 0, headUp: 0, rear: 0 }; this.voice(0.6); g.fx.puff(this.chest(), '#8d7a58', 9, 1.6); g.carcass(this); g.life.say('kill', this); }
  /** Its own business: stalk, run something down, eat, sleep it off. False when it has none, and may think about people. */
  private life(dt: number, g: Game) {
    const p = this.model.pose; this.fed -= dt; this.wait -= dt; p.crouch = damp(p.crouch, 0, 5, dt); p.headDown = 0;
    if (this.fear) { this.go(dt, this.yawTo(this.fear) + Math.PI, this.stats.run * 0.8); if ((this.fearT -= dt) < 0) { this.fear = null; this.home.copy(this.pos); } return true; }
    const e = this.eating; if (e) {
      if (!g.animals.includes(e) || e.taken >= 1) { this.eating = null; return true; } const d = this.dist(e.pos), r = this.stats.len + e.stats.len + 0.5;
      if (d > r) this.go(dt, this.yawTo(e.pos), d > 14 ? 4.4 : 2.2); else { this.go(dt, this.yawTo(e.pos), 0); p.headDown = 1; p.jaw = 0.5 + Math.sin(this.fed * 5) * 0.4; e.taken = Math.min(1, e.taken + dt / (26 + e.stats.meat * 7)); if (e.taken >= 1) { this.fed = 150; this.eating = null; this.home.copy(this.pos); } } return true;
    }
    const q = this.game; if (q) {
      if (q.dead || !g.animals.includes(q)) { this.game = null; if (q.dead) this.eating = q; return true; } const d = this.dist(q.pos);
      if (d > 17 && q.mode !== 'flee') { this.mode = 'stalk'; p.crouch = 0.6; p.headDown = 0.25; this.runT = 0; this.go(dt, this.yawTo(q.pos), 2.6); return true; }
      this.mode = 'idle'; this.runT += dt; this.go(dt, this.yawTo(q.pos), this.stats.run * (this.runT < 5 ? 1.16 : 0.92), 6); if (d < this.stats.len + q.stats.len + 0.7) { q.perish(this, g); this.game = null; this.eating = q; this.voice(0.6); } else if (this.runT > 9) { this.game = null; this.wait = 16; this.runT = 0; this.home.copy(this.pos); g.life.say('miss', this); } return true;
    }
    return false;
  }
  voice(v = 1) { if (this.yell > 0) return; this.yell = 0.9; audio.play({ wolf: 'wolf', hyena: 'hyena', cat: 'cat', deer: 'deer', moose: 'moose', mammoth: 'mammoth', calf: 'whine', bear: 'bear', lion: 'lion', horse: 'horse', rhino: 'rhino', bison: 'bison', ibex: 'ibex' }[this.kind], v); }

  update(dt: number, g: Game) {
    this.t -= dt; this.slow -= dt; this.yell -= dt; this.sulk -= dt; this.biteT -= dt;
    const p = this.model.pose, near2 = this.dist(g.me.pos) < 95;
    if (this.dead) { this.deadT += dt; this.speed = damp(this.speed, 0, 5, dt); }
    else if (!g.frozen || this.brain === 'script' || this.brain === 'pal') { p.jaw = 0; p.headUp = 0; p.rear = 0; this[this.brain](dt, g); }
    else this.speed = damp(this.speed, 0, 5, dt);
    const px = this.pos.x, pz = this.pos.z, sx = Math.sin(this.yaw) * this.speed, sz = Math.cos(this.yaw) * this.speed; this.vel.set(sx, 0, sz);
    this.pos.x = clamp(this.pos.x + sx * dt, -LIMIT, LIMIT); this.pos.z = clamp(this.pos.z + sz * dt, -LIMIT, LIMIT);
    if (REG && !this.dead && this.brain !== 'pal' && bed(this.pos.x, this.pos.z) < DEEP && !REG.ice && bed(this.pos.x, this.pos.z) < bed(px, pz)) { this.pos.x = px; this.pos.z = pz; this.yaw += 0.9; }
    if (this.kind !== 'mammoth' && !this.dead) g.flora.collide(this.pos, this.stats.body * 0.8);
    this.pos.y = Math.max(ground(this.pos.x, this.pos.z), -0.5);
    if (this.kind === 'mammoth' && this.speed > 0.5) { this.step -= this.speed * dt; if (this.step < 0) { this.step = 2.1; const v = near(this.dist(g.me.pos), 60); audio.play('stomp', v * (this.speed > 3 ? 1 : 0.5)); if (this.speed > 3) { g.jolt(v * 0.28); g.fx.puff(this.pos, g.snowy ? '#eef3f8' : '#94805c', 9, 2.4); } } }
    this.sync(1 - Math.exp(-8 * dt));
    if (near2) this.model.animate(dt, this.speed);
    this.model.root.visible = this.dist(g.me.pos) < 260;
  }

  protected script(dt: number) { if (this.goal && this.dist(this.goal) > 1) this.go(dt, this.yawTo(this.goal), this.goalSpeed, 3); else this.go(dt, this.yaw, 0); }

  wander(dt: number, r: number, v: number) {
    if (this.t < 0) { this.t = 3 + Math.random() * 6; const a = Math.random() * TAU; this.goal = Math.random() < 0.55 ? { x: this.home.x + Math.sin(a) * r * Math.random(), z: this.home.z + Math.cos(a) * r * Math.random() } : null; }
    if (this.goal && this.dist(this.goal) > 1.5) { this.go(dt, this.yawTo(this.goal), v, 1.8); return true; }
    this.go(dt, this.yaw, 0); return false;
  }
  /** How loudly the closest hunter announces themselves. */
  private noticed(dt: number, g: Game, range: number) {
    const sk = (1 - level(g.save.skills.track) * 0.07) * (g.has('larch') ? 0.85 : 1); let gain = -0.18;
    for (const h of g.party()) {
      const d = this.dist(h.pos), loud = (h.crouch ? 0.42 : h.speed > 3.2 ? 1.5 : h.speed > 0.4 ? 0.95 : 0.6) * range * sk * (h === g.me ? 1 : 0.7) * g.wind.sound(h.pos, this.pos) * ears(this, h.pos), nose = g.wind.scent(h.pos, this.pos) * sk * (h === g.me ? 1 : 0.5);
      if (d < loud) gain = Math.max(gain, 0.35 + (1 - d / loud) * 2.4); if (d < nose) gain = Math.max(gain, 0.22 + (1 - d / nose) * 0.7);
    }
    this.alert = clamp(this.alert + gain * dt); return this.alert;
  }

  protected prey(dt: number, g: Game) {
    const p = this.model.pose, h = g.nearest(this.pos);
    if (this.kind === 'bison' && wall(this, dt, g)) return;
    if (this.mode === 'flee') {
      p.headDown = 0; p.headUp = 0.4; const worn = this.hp < this.stats.hp * 0.65 ? 0.66 : 1;
      const from = this.scare ?? h.pos; let a = this.yawTo(from) + Math.PI; if (this.scare && this.dist(h.pos) < 9) a = this.yawTo(h.pos) + Math.PI; if (Math.hypot(this.pos.x, this.pos.z) > LIMIT * 0.82) a = this.yawTo({ x: 0, z: 40 }); else if (this.kind === 'ibex') a = uphill(this, a);
      this.go(dt, a + Math.sin(this.t * 1.7) * 0.5, this.stats.run * worn, 4);
      if (this.t < 0 && this.dist(from) > 24) { this.scare = null; this.set('idle', 2); this.alert = 0.3; this.home.copy(this.pos); }
      return;
    }
    let a = this.noticed(dt, g, 21); if (a >= 1 && this.kind === 'bison') a = this.alert = 0.9; // They look, and they stay where they are. Only being hurt makes them run.
    if (a >= 1) { this.set('flee', 4.5); this.voice(0.5); this.onFlee?.(); return; }
    if (a > 0.3) { p.headDown = 0; p.headUp = 0.6; this.go(dt, this.yaw, 0); return; }
    p.headDown = this.wander(dt, 12, this.stats.walk) ? 0.1 : 1;
  }

  protected predator(dt: number, g: Game) {
    const p = this.model.pose, st = this.stats, K = PRED[this.kind]!;
    if (this.mode === 'run') { const h = g.nearest(this.pos); this.hostile = false; this.go(dt, this.yawTo(h.pos) + Math.PI, st.run); if (this.t < 0 || this.dist(h.pos) > 70) g.remove(this); return; }
    if (this.wild && !this.hostile) { const q = g.nearest(this.pos, true), d = this.dist(q.pos), busy = this.life(dt, g), full = this.fed > 0 || !!this.eating, near2 = full ? 5.5 : this.game ? 9 : 18 + clamp(g.wind.scent(q.pos, this.pos) * 0.35, -4, 10) + (g.save.inv.meat > 0 ? 5 : 0);
      if (d < 13 && full && Math.random() < dt * 0.6) this.voice(0.5); if (d > near2 || this.fear) { if (!busy) this.wander(dt, 16, st.walk); return; } this.hostile = true; this.target = q; this.eating = this.game = null; this.voice(0.8); }
    if (!this.target || this.target.down) this.target = g.nearest(this.pos, true);
    const h = this.target; if (!h || g.frozen) { this.go(dt, this.yaw, 0); return; }
    const d = this.dist(h.pos), a = this.yawTo(h.pos);
    if (!this.hostile) { if (d < 18 + clamp(g.wind.scent(h.pos, this.pos) * 0.35, -4, 10)) { this.hostile = true; this.voice(0.8); } else { this.wander(dt, 16, st.walk); return; } }
    if (d > 60) { this.hostile = false; this.mode = 'idle'; return; }
    const fire = g.fireNear(h.pos, 6.5) ?? (h.torch > 0 ? h.pos : null), scared = fire ? this.dist(fire) : 99, bold = h.torch > 0 && !g.fireNear(h.pos, 6.5);
    switch (this.mode) {
      default: this.set('prowl', 1.4 + Math.random()); break;
      case 'prowl': {
        const R = K.ring; p.crouch = damp(p.crouch, 0.25, 4, dt); p.headDown = 0.25;
        if (scared < (bold ? 5.5 : 8.5)) { this.go(dt, this.yawTo(fire!) + Math.PI + this.side * 0.9, 3); if (Math.random() < dt * 0.3) this.voice(0.5); this.t = Math.max(this.t, 1); break; }
        const off = d > R + 3 ? 0.15 : d < R - 1.5 ? 2.2 : 1.35; this.go(dt, a + off * this.side, d > 13 ? st.run * 0.72 : 3.1, 6);
        if (this.t < 0 && d < K.reach && (!fire || (bold && Math.random() < 0.3))) { if (g.mayStrike(this)) { this.set('coil', K.coil); this.voice(); if (Math.random() < 0.35) this.target = g.nearest(this.pos, true, h) ?? h; } else this.t = 0.6; } else if (this.t < 0) this.t = 0.8;
        break;
      }
      case 'coil': p.crouch = damp(p.crouch, 1, 12, dt); p.jaw = 1; this.go(dt, a, 0, 9); this.charging = true; if (this.t < 0) { this.set('leap', 0.62); this.speed = Math.min(K.leap, d / 0.5 + 1.5); } break;
      case 'leap': {
        p.crouch = damp(p.crouch, 0, 14, dt); p.rear = 0.8; p.jaw = 1; this.yaw = turnTo(this.yaw, a, 1.6, dt);
        if (!this.struck && d < 1.35 + st.len * 0.5) { this.struck = true; h.hurt(K.dmg, this.pos, K.push, g); }
        this.hop = Math.sin((1 - Math.max(0, this.t) / 0.62) * Math.PI) * 0.6;
        if (this.t < 0) { this.set('recover', K.rest); this.charging = false; }
        break;
      }
      case 'recover': p.crouch = damp(p.crouch, 0, 6, dt); p.headDown = 0.5; this.go(dt, a, 0.4, 2.2); if (this.t < 0) { this.set('prowl', 1.3 + Math.random() * 1.6); this.side = Math.random() < 0.5 ? 1 : -1; } break;
    }
  }

  /** Heavy charger: warn, commit, and pay for it if there is a tree in the way. */
  protected brute(dt: number, g: Game) {
    const p = this.model.pose, K = BRUTE[this.kind]!, h = this.target && !this.target.down ? this.target : g.nearest(this.pos), d = this.dist(h.pos), a = this.yawTo(h.pos), arm = this.stats.len + 2.1; p.swing = damp(p.swing, 0, 7, dt);
    if (this.chase && !this.hostile) { const q = this.chase; if (q.dead || q.fear || this.dist(q.pos) > 20) this.chase = null; else { p.headDown = 0.5; this.go(dt, this.yawTo(q.pos), 6.8, 4); if (this.dist(q.pos) < this.stats.len + 1.6) { this.voice(0.8); q.scared(this.pos, 6); g.life.say('shove', this); this.chase = null; this.home.copy(this.pos); } return; } }
    switch (this.mode) {
      case 'warn': this.charging = true; if (this.kind === 'bear') p.rear = 1.3; else p.headDown = 0.55; this.go(dt, a, 0, 6); if (this.t < 0) this.set('charge', K.dur); break;
      case 'charge': {
        p.headDown = this.kind === 'bear' ? 0.1 : 0.5; this.yaw = turnTo(this.yaw, a, K.turn, dt); this.speed = damp(this.speed, K.v, 3, dt); if (this.slow > 0) this.speed *= 0.985;
        for (const q of g.party()) if (!this.struck && this.dist(q.pos) < this.stats.len + 1.15 && Math.abs(wrapAngle(this.yawTo(q.pos) - this.yaw)) < 1.1) this.struck = q.hurt(K.dmg, this.pos, K.push, g);
        const at = { x: this.pos.x + Math.sin(this.yaw) * this.stats.len, z: this.pos.z + Math.cos(this.yaw) * this.stats.len }, was = { ...at }; g.flora.collide(at, 0.35);
        if (this.speed > 6 && Math.hypot(at.x - was.x, at.z - was.z) > 0.12) { this.charging = false; this.speed = 0; this.set('stun', 3.4); g.jolt(0.45); audio.play('stomp'); g.fx.puff(this.model.headPos(), '#8d7a58', 16, 2.6); g.ui.pop('Stunned'); g.tally.stun = (g.tally.stun ?? 0) + 1; break; }
        if (this.t < 0) { this.set('blow', K.rest); this.charging = false; } break;
      }
      case 'stun': p.headDown = 0.75; p.swing = Math.sin(this.t * 6) * 0.25; this.go(dt, this.yaw, 0); if (this.t < 0) this.set('blow', 0.5); break;
      case 'swipe': p.headDown = 0.2; this.go(dt, a, 0, 3); if (this.t < 0.42) { p.swing = this.side * 0.9; if (this.kind === 'bear') p.rear = 0.7; if (!this.struck) for (const q of g.party()) if (this.dist(q.pos) < arm && Math.abs(wrapAngle(this.yawTo(q.pos) - this.yaw)) < 1.15) { this.struck = true; q.hurt(K.swipe, this.pos, K.push * 0.8, g); } } else p.jaw = 1; if (this.t < 0) { this.side *= -1; this.set('blow', 0.75); } break;
      case 'blow': p.headDown = 0.2; this.go(dt, a, 0.5, 2.4);
        if (this.t < 0.6 && d < arm && Math.abs(wrapAngle(a - this.yaw)) < 1) { this.set('swipe', 0.95); this.voice(0.6); break; }
        if (this.t < 0) { this.target = g.nearest(this.pos, true); if (d < 30) { this.set('warn', K.warn); this.voice(); } else this.set('leave', 5); } break;
      case 'leave': this.charging = false; p.headDown = 0; this.go(dt, a + Math.PI, 3.4, 2); if (this.t < 0) { this.set('idle', 2); this.hostile = false; this.home.copy(this.pos); } break;
      default: {
        if (this.noticed(dt, g, 17) >= 1) { this.hostile = true; this.voice(); this.set('warn', K.warn + 0.3); break; }
        p.headUp = this.alert > 0.35 ? 0.4 : 0; if (this.alert > 0.35) { p.headDown = 0; this.go(dt, this.yaw, 0); } else p.headDown = this.wander(dt, 9, this.stats.walk) ? 0.1 : 0.8;
      }
    }
  }
  /** Standing off balance: every hit counts for more. */
  get open() { return ['recover', 'stun', 'blow'].includes(this.mode); }
  /** Back to where the encounter began. */
  calm() { if (this.dead) return; this.hp = this.stats.hp; this.mode = 'idle'; this.t = 2; this.hostile = this.charging = false; this.alert = this.unease = 0; this.target = null; this.quarry = null; this.game = this.eating = this.chase = null; this.fear = this.scare = null; this.speed = 0; this.put(this.home.x, this.home.z); Object.assign(this.model.pose, { crouch: 0, rear: 0, swing: 0, trunk: 0, headDown: 0, headUp: 0 }); }

  protected mammoth(dt: number, g: Game) {
    const p = this.model.pose, h = this.target && !this.target.down ? this.target : g.nearest(this.pos, true) ?? g.me, d = this.dist(h.pos), a = this.yawTo(h.pos);
    p.swing = damp(p.swing, 0, 6, dt);
    switch (this.mode) {
      case 'warn': p.trunk = 1; p.headUp = 0.8; this.charging = true; this.go(dt, a, 0, 3.4); if (this.t < 0) { this.set('charge', 3.1); } break;
      case 'charge':
        p.trunk = 0.6; p.headDown = 0.12; this.yaw = turnTo(this.yaw, a, 0.95, dt); this.speed = damp(this.speed, 9.6, 1.9, dt);
        for (const q of g.party()) if (this.dist(q.pos) < 3.6 && Math.abs(wrapAngle(this.yawTo(q.pos) - this.yaw)) < 0.85) { if (q.hurt(46, this.pos, 15, g)) g.jolt(1); }
        if (this.t < 0) { this.set('brake', 1.7); this.charging = false; this.charges++; }
        break;
      case 'brake': p.trunk = 0; this.go(dt, a, 0.6, 1.4); if (this.t < 0) { this.target = g.nearest(this.pos, true); if (d < 6.5) this.set('gore', 1); else if (d < 48 && this.hostile) { this.set('warn', 1.05); this.voice(near(d, 90) + 0.3); } else { this.hostile = false; this.set('idle', 3); } } break;
      case 'gore': {
        this.go(dt, a, 0, 2); p.swing = Math.sin((1 - this.t) * Math.PI * 1.5) * 0.7 * this.side; p.headDown = 0.25;
        if (this.t < 0.6) for (const q of g.party()) if (this.dist(q.pos) < 5 && Math.abs(wrapAngle(this.yawTo(q.pos) - this.yaw)) < 1.1) q.hurt(30, this.pos, 13, g);
        if (this.t < 0) { this.side *= -1; this.set('brake', 0.8); } break;
      }
      default: p.headUp = 0; this.charging = false; p.trunk = this.wander(dt, 15, this.stats.walk) ? 0 : -0.8 + Math.sin(this.t * 1.4) * 0.3;
        if (d < 17 && !g.frozen) { this.hostile = true; this.voice(); this.set('warn', 1.7); }
    }
  }
  /** Not a fight. She watches how you move, and decides. */
  protected gentle(dt: number, g: Game) {
    const p = this.model.pose, d = this.dist(g.me.pos);
    if (this.mode === 'warn') { p.trunk = 1; p.headUp = 0.8; this.go(dt, this.yawTo(g.me.pos), 0, 3); if (this.t < 0) this.set('bluff', 1.6); return; }
    if (this.mode === 'bluff') {
      p.trunk = 0.6; this.go(dt, this.yawTo(g.me.pos), 6.5, 2);
      if (d < 4.4) { g.me.hurt(14, this.pos, 14, g); this.t = -1; }
      if (this.t < 0) { this.set('leave', 4); this.onFlee?.(); } return;
    }
    if (this.mode === 'leave') { p.trunk = 0; this.go(dt, this.yawTo(this.home), this.dist(this.home) > 3 ? 1.6 : 0, 1.5); if (this.t < 0) { this.set('idle', 3); this.unease = 0; } return; }
    let gain = -0.09;
    for (const h of g.party()) { const q = this.dist(h.pos); if (q > 24) continue; const c = 1 - q / 24, m = h === g.me ? 1 : 0.4; gain += m * (h.aiming ? 1.4 : h.speed > 3.2 ? 1.1 * c + 0.2 : h.speed > 0.3 ? (h.crouch ? 0.07 : 0.52) * (0.4 + c) : h.crouch ? -0.05 : 0.03 * c); }
    this.unease = clamp(this.unease + gain * dt);
    if (this.unease >= 1) { this.voice(1); this.set('warn', 1.2); return; }
    p.headUp = this.unease > 0.55 ? 0.6 : 0;
    if (d < 20) { this.go(dt, this.yawTo(g.me.pos), 0, 0.7); p.trunk = d < 7 ? -1 : this.unease > 0.55 ? 0.35 : -0.5; }
    else p.trunk = this.wander(dt, 8, 1.1) ? 0 : -0.8;
  }

  protected hurtwolf(dt: number, g: Game) {
    const p = this.model.pose; p.lie = 1; p.limp = 1; this.speed = 0; const d = this.dist(g.me.pos);
    if (d < 9 && !g.frozen) {
      this.yaw = turnTo(this.yaw, this.yawTo(g.me.pos), 1.5, dt);
      const loud = g.me.speed > 2.4 ? 0.9 : g.me.speed > 0.3 && !g.me.crouch ? 0.32 : -0.2; this.unease = clamp(this.unease + loud * dt * (d < 5.5 ? 1 : 0.25));
      p.jaw = this.unease > 0.4 ? 0.8 : 0; if (this.unease > 0.4 && Math.random() < dt) this.voice(0.6);
    } else this.unease = clamp(this.unease - dt * 0.2);
  }
  protected pal(dt: number, g: Game) {
    const p = this.model.pose, me = g.me; p.lie = damp(p.lie, 0, 6, dt); p.limp = 0;
    if (this.mode === 'rub') { p.flop = 1; p.wag = 1; this.go(dt, this.yaw, 0); return; }
    if (this.mode === 'sit') { p.lie = 1; p.wag = this.dist(me.pos) < 3 ? 1 : 0; p.flop = 0; this.go(dt, this.yaw, 0); return; }
    p.flop = 0; const lv = level(g.save.skills.bond);
    if (this.hp < 25 && this.sulk < 0) { this.sulk = 9; this.voice(0.4); } if (this.sulk > 0) this.hp = Math.min(this.stats.hp, this.hp + dt * 12);
    const foe = this.sulk > 0 || g.frozen ? null : this.quarry && !this.quarry.dead ? this.quarry : g.foeNear(this.pos, 18);
    if (this.quarry?.dead) this.quarry = null;
    if (foe) {
      const d = this.dist(foe.pos), reach = foe.stats.len + 1.1; p.wag = 0;
      if (d > reach) this.go(dt, this.yawTo(foe.pos), foe.stats.len > 1 && d < 7 ? 0 : 9.4, 7);
      else { this.go(dt, this.yawTo(foe.pos), foe.speed * 0.98, 7); p.jaw = 1; if (this.biteT < 0) { this.biteT = 1.15; foe.slow = 1.2 + lv * 0.25; if (foe.stats.hp < 1e6) foe.hurt(5 + lv * 1.5, false, null, g); audio.play('wolf', 0.6); } }
      if (foe.stats.len > 1 && d < 9 && this.biteT < 0) { this.biteT = 1.6; audio.play('bark', 0.8); }
      return;
    }
    const a = me.yaw - 2.3, x = me.pos.x + Math.sin(a) * 2.6, z = me.pos.z + Math.cos(a) * 2.6, e = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (this.dist(me.pos) > 80) this.put(me.pos.x - Math.sin(g.cam.yaw) * 8, me.pos.z - Math.cos(g.cam.yaw) * 8);
    if (e > 1.8 || (e > 0.8 && this.speed > 0.5)) { this.go(dt, Math.atan2(x - this.pos.x, z - this.pos.z), e > 7 ? Math.max(8, me.speed + 1.4) : Math.max(1.2, Math.min(me.speed + 0.8, 1 + e)), 6); p.wag = 0; }
    else { this.go(dt, this.yaw, 0); p.wag = this.dist(me.pos) < 3 ? 1 : 0; }
  }
}

/** How each hunter-of-hunters moves. Learnable, distinct, and all beatable by watching. */
const PRED: Partial<Record<Kind, { dmg: number; push: number; coil: number; ring: number; leap: number; rest: number; reach: number }>> = {
  hyena: { dmg: 11, push: 5, coil: 0.65, ring: 6, leap: 12, rest: 1.1, reach: 10 }, cat: { dmg: 19, push: 8, coil: 0.85, ring: 6.5, leap: 14, rest: 1.5, reach: 10 },
  lion: { dmg: 25, push: 10, coil: 0.75, ring: 8, leap: 17, rest: 1.35, reach: 13 }, wolf: { dmg: 10, push: 4, coil: 0.55, ring: 6.5, leap: 12, rest: 0.9, reach: 10 },
};
const BRUTE: Partial<Record<Kind, { warn: number; v: number; dur: number; turn: number; dmg: number; push: number; swipe: number; rest: number }>> = {
  moose: { warn: 0.9, v: 11.5, dur: 2.3, turn: 1.25, dmg: 30, push: 11, swipe: 18, rest: 1.9 }, bear: { warn: 0.95, v: 8.6, dur: 1.9, turn: 1.7, dmg: 26, push: 9, swipe: 26, rest: 1.5 },
  rhino: { warn: 1.25, v: 13, dur: 3, turn: 0.8, dmg: 42, push: 15, swipe: 30, rest: 2.1 },
};
