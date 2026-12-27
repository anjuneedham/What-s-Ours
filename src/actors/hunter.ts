import { Vector3 } from 'three';
import { clamp, damp, turnTo, wrapAngle } from '../core/math';
import { audio } from '../core/audio';
import type { Game } from '../game/game';
import { DEEP, REG, bed, ground } from '../world/terrain';
import { edge } from '../game/gap';
import { HumanModel, type Look, type Pose } from './human';
import type { Animal } from './animal';

/** Anyone on two legs. Denny and Neander are Hunters; crowds use only the walking part. */
export class Hunter {
  model: HumanModel; torch = 0; pos = new Vector3(); yaw = 0; speed = 0; hp = 100; maxHp = 100;
  spears = 0; quiver = 1; armed: 'none' | 'stone' | 'spear' = 'none'; drawn = false;
  pose: Pose = {};
  aiming = false; aimT = 0; aimPitch = 0; crouch = false;
  throwT = 9; jabT = 9; dodgeT = 9; staggerT = 0; down = false; downT = 0; safeT = 0;
  private knock = new Vector3(); private dodgeDir = 0; private stepT = 0; private fly = 0; private air = 0; private hop = false; private landT = 9; hopIn = -1; /** Out of their depth. */ swim = false; /** Standing on something that floats. */ deck = false;
  /** AI */
  mode: 'follow' | 'stay' | 'none' = 'none';
  goal: { x: number; z: number; run?: boolean | number; r?: number } | null = null; face: { x: number; z: number } | null = null;
  strike: Animal | null = null; private aiT = 2; private side = 1; private windT = -1; private windAt: Animal | null = null; private windHead = false;
  inCave = false; crowd = false; /** Who this is in the register, and how fast they go about. */ pid = ''; pace = 1; /** Under 1 while a foot is sore. */ lame = 1;

  constructor(readonly name: string, public look: Look, readonly pitch: number) { this.model = new HumanModel(look); }
  put(x: number, z: number, yaw = this.yaw) { this.pos.set(x, ground(x, z), z); this.yaw = yaw; this.goal = null; this.speed = 0; this.knock.set(0, 0, 0); this.air = this.fly = 0; this.hop = this.deck = this.swim = false; this.hopIn = -1; this.sync(); return this; }
  private sync() { this.model.root.position.copy(this.pos); this.model.root.position.y += this.air; this.model.root.rotation.y = this.yaw; }
  /** How far the feet are off the ground. */
  get lift() { return this.air; }
  get busy() { return this.dodgeT < 0.55 || this.staggerT > 0 || this.down; }
  dist(o: { x: number; z: number }) { return Math.hypot(o.x - this.pos.x, o.z - this.pos.z); }
  yawTo(o: { x: number; z: number }) { return Math.atan2(o.x - this.pos.x, o.z - this.pos.z); }
  chest(v = new Vector3()) { return v.copy(this.pos).setY(this.pos.y + this.air + 1.05); }

  /** Steer: desired world velocity as heading + speed. */
  move(dt: number, heading: number, want: number, g: Game) {
    if (this.deck) { this.speed = 0; return; }
    if (this.swim) want = Math.min(want, this === g.me ? 2.5 : 3) * (want > 2 ? 1 : 0.8); else if (this.pos.y < 0.05 && !this.crowd && !g.has('otter')) want *= 0.62; if (want > 1.6) want *= this.lame;
    this.speed = damp(this.speed, want, want > this.speed ? 7 : 11, dt);
    if (this.hop) { heading = turnTo(this.hopDir, heading, 1.6, dt); this.hopDir = heading; }
    if (want > 0.05 && !this.aiming) this.yaw = turnTo(this.yaw, heading, 11, dt);
    this.pos.x += Math.sin(heading) * this.speed * dt; this.pos.z += Math.cos(heading) * this.speed * dt;
    this.stepT -= this.speed * dt;
    if (this.stepT < 0 && this.speed > 0.6 && !this.air) {
      this.stepT = this.crouch ? 0.9 : 1.15; const v = this === g.me ? (this.crouch ? 0.35 : 1) : 0.3;
      if (!this.crowd) { audio.play(this.pos.y < 0.1 ? 'splash' : g.snowy ? 'snow' : 'step', v); if (this.pos.y < 0.1) g.fx.puff(this.pos, '#cfe3e6', 5, 0.9); else if (g.snowy && this.speed > 3) g.fx.puff(this.pos, '#eef3f8', 2, 0.5); }
    }
  }
  private hopDir = 0;
  /** Up, and over. Running carries you further; deep water holds you down. */
  jump() { if (this.swim || this.deck || this.busy || this.air > 0 || this.fly || this.landT < 0.12 || this.pose.sit || this.pose.carry) return false; this.crouch = false; this.hop = true; this.hopDir = this.yaw; this.fly = this.pos.y < 0.05 ? 3.6 : 5.1; audio.play('throw', 0.3); return true; }
  startDodge(heading: number) { if (this.swim || this.deck || this.busy || this.air > 0) return false; this.dodgeT = 0; this.dodgeDir = heading; this.yaw = heading; this.aiming = false; audio.play('throw', 0.4); return true; }
  hurt(d: number, from: Vector3, push: number, g: Game) {
    if (this.down || this.safeT > 0) return false;
    if (this.dodgeT < 0.45) { if (this === g.me) g.clearEye(); return false; }
    if (this !== g.me) d *= 0.6; d *= g.has('hide') ? 0.88 : 1;
    this.hp -= d; this.staggerT = 0.35 + push * 0.045; this.safeT = 0.9; this.aiming = false; this.windT = -1;
    const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z); this.knock.set(Math.sin(a) * push, 0, Math.cos(a) * push); this.fly = push > 9 ? 4.5 : 0;
    audio.play('hurt'); g.fx.puff(this.chest(), '#8a2f1c', 7, 1.4); if (this === g.me) g.jolt(0.5 + d / 60);
    if (this.hp <= 0) { this.hp = 0; this.torch = 0; this.down = true; this.downT = 0; }
    return true;
  }
  private land(g: Game) { const soft = this.hop; this.air = this.fly = 0; this.hop = false; this.landT = 0; if (this.crowd) return; const wet = this.pos.y < 0.1; audio.play(wet ? 'splash' : 'ground', soft ? (this === g.me ? 0.5 : 0.2) : 1); g.fx.puff(this.pos, wet ? '#cfe3e6' : g.snowy ? '#eef3f8' : '#8d7a58', soft ? 5 : 9, soft ? 0.9 : 1.6); }
  /** Cliffs turn you along their foot, and deep water turns you back. */
  private bar(x0: number, z0: number) {
    const p = this.pos, dx = p.x - x0, dz = p.z - z0, d = Math.hypot(dx, dz); if (d < 1e-4 || d > 2) return;
    if (REG && !REG.ice && this.crowd && bed(p.x, p.z) < DEEP && bed(x0, z0) >= DEEP) { if (bed(p.x, z0) >= DEEP) p.z = z0; else if (bed(x0, p.z) >= DEEP) p.x = x0; else { p.x = x0; p.z = z0; } return; }
    const e = 0.7, gx = (ground(x0 + e, z0) - ground(x0 - e, z0)) / (2 * e), gz = (ground(x0, z0 + e) - ground(x0, z0 - e)) / (2 * e), m = Math.hypot(gx, gz); if (m < 1.18 || (!REG && Math.max(Math.abs(x0), Math.abs(z0)) < 226)) return;
    const up = (dx * gx + dz * gz) / m; if (up > 0) { p.x -= (gx / m) * up; p.z -= (gz / m) * up; }
  }
  /** Swap in an older body, keeping the actor. */
  grow(look: Look, g: Game, again = false) { if (look === this.look && !again) return; const old = this.model; g.scene.remove(old.root); this.look = look; this.model = new HumanModel(look); old.handOn(this.model); g.scene.add(this.model.root); this.sync(); }
  revive(hp = 45) { this.down = false; this.hp = Math.max(this.hp, hp); this.safeT = 2; }

  update(dt: number, g: Game) {
    const x0 = this.pos.x, z0 = this.pos.z;
    this.throwT += dt; this.jabT += dt; this.dodgeT += dt; this.staggerT -= dt; this.safeT -= dt;
    this.aimT = this.aiming ? this.aimT + dt : 0;
    if (this.dodgeT < 0.55) { const v = (g.has('crag') ? 8.6 : 7.4) * Math.cos((this.dodgeT / 0.55) * 1.2); this.pos.x += Math.sin(this.dodgeDir) * v * dt; this.pos.z += Math.cos(this.dodgeDir) * v * dt; }
    if (this.knock.lengthSq() > 0.01) { this.pos.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.exp(-3.2 * dt)); }
    if (this.fly || this.air > 0) { this.air += this.fly * dt; this.fly -= 14 * dt; if (this.air <= 0) this.land(g); }
    this.landT += dt; if (this.hopIn >= 0 && (this.hopIn -= dt) < 0) this.jump();
    if (this !== g.me || g.auto) this.think(dt, g);
    else if (this.busy) this.speed = damp(this.speed, 0, 9, dt);
    this.bar(x0, z0); edge(this.pos);
    if (!this.crowd) this.inCave = g.flora.collide(this.pos, 0.36, this.hop ? this.air : 0);
    // Off the ground you keep your height: a bank falls away under you, or comes up to meet you.
    this.swim = !this.crowd && !this.deck && !!REG && !REG.ice && this.air <= 0 && bed(this.pos.x, this.pos.z) < (this.swim ? -1 : -1.15); if (this.swim) this.aiming = this.crouch = false;
    const y0 = this.pos.y; this.pos.y = this.deck ? 0.2 : Math.max(ground(this.pos.x, this.pos.z), -0.55); if (this.air > 0) { this.air += y0 - this.pos.y; if (this.air <= 0) this.land(g); }
    if (this.down && !this.crowd) { this.downT += dt; if (this !== g.me && !g.me.down && this.downT > 9) this.revive(40); }
    const p = this.pose, m = this.model;
    p.aim = this.aiming && this.throwT > 0.4; p.throwT = this.throwT; p.jabT = this.jabT; p.dodgeT = this.dodgeT; p.swim = this.swim; p.deck = this.deck; p.down = this.down; p.stagger = this.staggerT > 0; p.crouch = this.crouch && !this.down; p.torch = this.torch > 0; if (this.torch > 0) { this.torch -= dt; const q = m.handL.getWorldPosition(new Vector3()); g.fx.flame(q.x, q.y + 0.22, q.z, 0.36); } p.pitch = this.aimPitch; p.hop = this.hop ? clamp(0.5 - this.fly / 10.2) : undefined; p.landed = this.landT;
    const has = this.armed === 'spear' && this.spears > 0;
    m.spearHand.visible = has && this.drawn && this.throwT > 0.45 && !p.sit && !p.swim; m.spearWrap.visible = has && (!this.drawn || this.spears > 1 || !!p.sit || !!p.swim);
    this.sync(); m.animate(dt, this.busy ? 0 : this.speed, p);
  }

  /** Walk a goal; returns true on arrival. */
  private walk(dt: number, g: Game) {
    const q = this.goal!; const d = this.dist(q), r = q.r ?? 0.5;
    if (d < r) { this.move(dt, this.yaw, 0, g); return true; }
    this.move(dt, this.yawTo(q), q.run ? Math.min(q.run === true ? 6 : q.run, 2.2 + d) : Math.min((this.crouch ? 1.4 : 1.9) * this.pace, 0.5 + d), g); return false;
  }
  private think(dt: number, g: Game) {
    if (this.busy) { this.speed = damp(this.speed, 0, 8, dt); return; }
    if (this.windT >= 0) { this.wind(dt, g); return; }
    if (this.goal) { if (this.walk(dt, g)) { this.goal = null; if (this.face) this.yaw = turnTo(this.yaw, this.yawTo(this.face), 8, dt); } return; }
    if (this.mode === 'none' || this.mode === 'stay') { this.move(dt, this.yaw, 0, g); if (this.face) this.yaw = turnTo(this.yaw, this.yawTo(this.face), 6, dt); return; }
    // Follow, and fight when something comes for either of them.
    const me = g.me; this.crouch = me.crouch && this.dist(me.pos) < 9;
    const foe = this.strike && !this.strike.dead ? this.strike : g.foeNear(this.pos, 24);
    if (this.strike?.dead) this.strike = null;
    if (foe) {
      this.drawn = true; this.crouch = false;
      const d = this.dist(foe.pos), want = foe.stats.len > 1 ? 14 : 8.5;
      this.aiT -= dt;
      if (foe.charging && d < 9 && Math.random() < dt * 2.4) { this.startDodge(this.yawTo(foe.pos) + (Math.PI / 2) * this.side); this.side *= -1; return; }
      const call = foe === this.strike;
      if ((this.aiT < 0 || call) && d < (call ? 30 : 17) && d > 2 && (this.armed !== 'spear' || this.spears > 0)) { this.windT = 0; this.windAt = foe; this.windHead = call; this.strike = null; this.aiT = this.armed === 'spear' ? 4.6 + Math.random() * 2 : 2.6; return; }
      if (call && d >= 30) { this.move(dt, this.yawTo(foe.pos), 5.4, g); return; }
      const lost = this.armed === 'spear' && this.spears === 0 ? g.spearOf(this) : null;
      if (lost && this.dist(lost) < 14) { this.move(dt, this.yawTo(lost), 5, g); return; }
      const a = this.yawTo(foe.pos), off = d < want - 1.5 ? Math.PI * 0.85 : d > want + 3 ? 0.2 : Math.PI / 2;
      this.move(dt, a + off * this.side, d < want - 1.5 ? 4.6 : 2.4, g); if (Math.random() < dt * 0.4) this.side *= -1;
      return;
    }
    if (!g.duel) this.drawn = me.drawn && me.aiming;
    const d = this.dist(me.pos), a = me.yaw + 2.5; const tx = me.pos.x + Math.sin(a) * 2.3, tz = me.pos.z + Math.cos(a) * 2.3;
    if (d > 75) { this.put(me.pos.x - Math.sin(g.cam.yaw) * 9, me.pos.z - Math.cos(g.cam.yaw) * 9); return; }
    const e = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (e > 1.6 || (e > 0.7 && this.speed > 0.4)) this.move(dt, Math.atan2(tx - this.pos.x, tz - this.pos.z), e > 6 ? Math.max(6, me.speed + 1.4) : Math.min(me.speed + 0.6, 1.2 + e), g);
    else { this.move(dt, this.yaw, 0, g); if (Math.abs(wrapAngle(this.yawTo(me.pos) - this.yaw)) > 1.6 && me.speed < 0.2) this.yaw = turnTo(this.yaw, this.yawTo(me.pos), 2, dt); }
  }
  private wind(dt: number, g: Game) {
    const f = this.windAt!; this.windT += dt; this.move(dt, this.yaw, 0, g); this.aiming = true; this.yaw = turnTo(this.yaw, this.yawTo(f.pos), 10, dt);
    if (f.dead) { this.windT = -1; this.aiming = false; return; }
    if (this.windT > 0.75) {
      const at = this.windHead ? f.model.headPos() : f.chest(); const err = this.windHead ? 0.1 : 0.42;
      const t = this.dist(f.pos) / 27; at.x += f.vel.x * t + (Math.random() - 0.5) * err * 2; at.z += f.vel.z * t + (Math.random() - 0.5) * err * 2; at.y += (Math.random() - 0.5) * err;
      g.launch(this, at, 1, this.windHead ? f : null); this.windT = -1; this.aiming = false;
    }
  }
}
