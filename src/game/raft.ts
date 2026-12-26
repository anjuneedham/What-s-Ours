import { type Object3D, Vector3 } from 'three';
import { audio } from '../core/audio';
import { clamp, damp, turnTo } from '../core/math';
import { Mold, loft } from '../actors/mold';
import { REG, bed, ground } from '../world/terrain';
import type { Ask, Game } from './game';

const COST = 8;
/** Logs tied side by side. Slow, wet, and better than swimming: a guess, and the notes say so. */
export class Raft {
  on = false; private mesh: Object3D | null = null; private pos = new Vector3(); private yaw = 0; private v = 0; private t = 0;
  constructor(private g: Game) {}
  clear() { this.leave(); if (this.mesh) this.g.scene.remove(this.mesh); this.mesh = null; }
  private leave() { this.on = false; for (const h of [this.g.denny, this.g.neander]) h.deck = false; }
  private near(x: number, z: number, d: number, ok: (b: number) => boolean) { for (let r = 1.5; r <= d; r += 1.5) for (let i = 0; i < 16; i++) { const a = this.g.me.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.393, p = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (ok(bed(p.x, p.z))) return p; } return null; }
  ask(): Ask | null {
    const g = this.g, m = g.me; if (!REG || REG.ice || g.frozen || m.swim) return null;
    if (this.on) { const p = this.near(m.pos.x, m.pos.z, 6, (b) => b > -0.35); return p ? { id: 'ashore', at: () => m.pos, r: 1, label: 'Step ashore', hold: 0.4, run: () => this.land(p) } : null; }
    if (this.mesh && m.dist(this.pos) < 5.5) return { id: 'board', at: () => m.pos, r: 1, label: 'Get on the raft', hold: 0.5, run: () => this.board() };
    if (g.save.inv.wood < COST || (this.mesh && m.dist(this.pos) < 60) || bed(m.pos.x, m.pos.z) < -0.6) return null;
    const deep = this.near(m.pos.x, m.pos.z, 9, (b) => b < -0.55); if (!deep || !this.near(m.pos.x, m.pos.z, 24, (b) => b < -1.3)) return null;
    return { id: 'raft', at: () => m.pos, r: 1, label: `Tie logs into a raft (${COST} wood)`, hold: 2.2, run: () => { g.save.inv.wood -= COST; this.build(deep); } };
  }
  private build(p: { x: number; z: number }) {
    const g = this.g, k = new Mold(); if (this.mesh) g.scene.remove(this.mesh);
    for (let i = -3; i <= 3; i++) { const w = 0.17 + ((i * 37) % 5) * 0.008, a = -1.65 + ((i * i) % 3) * 0.12, b = 1.6 - ((i + 4) % 3) * 0.14; k.add(loft([[0, a, 0, w * 0.8], [0, a + 0.1, 0, w], [0, 0, 0, w * 1.04], [0, b - 0.1, 0, w * 0.92], [0, b, 0, w * 0.7]], 8).rotateX(Math.PI / 2).translate(i * 0.34, 0, 0), i % 2 ? '#6d5338' : '#7d6244'); }
    for (const z of [-1.05, 1.05]) k.add(loft([[0, -1.25, 0, 0.07], [0, 1.25, 0, 0.06]], 6).rotateZ(Math.PI / 2).translate(0, 0.2, z), '#4f3a26');
    this.mesh = k.build(0); this.pos.set(p.x, 0, p.z); this.yaw = g.me.yaw; this.v = 0; g.scene.add(this.mesh); this.sync(0); audio.play('chop'); g.count('raft'); g.note('raft');
    g.ui.tip('It floats, more or less. Get on, push with the stick, and step ashore when the bank is close. It keeps you dry and warm where swimming would not.', 8);
  }
  private board() { const g = this.g; this.on = true; g.me.deck = true; g.me.crouch = false; if (g.duo && g.mate.model.root.visible) g.mate.deck = true; audio.play('splash', 0.6); this.seat(); }
  private land(p: { x: number; z: number }) {
    const g = this.g; this.leave(); g.me.put(p.x, p.z, g.me.yaw); if (g.duo && g.mate.model.root.visible) g.mate.put(p.x + 1, p.z + 0.6, g.me.yaw); audio.play('splash', 0.6);
    if (g.wolf && g.wolf.brain === 'pal' && g.wolf.dist(p) > 14) { g.wolf.put(p.x - 1.6, p.z - 1); g.fx.puff(g.wolf.pos, '#cfe3e6', 10, 1.4); g.ui.pop('She swam it. Now everyone is wet'); }
  }
  private seat() { const g = this.g, s = Math.sin(this.yaw), c = Math.cos(this.yaw); g.me.pos.x = this.pos.x - s * 0.8; g.me.pos.z = this.pos.z - c * 0.8; if (g.mate.deck) { g.mate.pos.x = this.pos.x + s * 0.55; g.mate.pos.z = this.pos.z + c * 0.55; g.mate.yaw = this.yaw; g.mate.speed = 0; } }
  /** Push along: `heading` and how hard. Shallow water stops it. */
  steer(dt: number, heading: number, push: number) {
    const g = this.g; if (push > 0.05) this.yaw = turnTo(this.yaw, heading, 1.5, dt); this.v = damp(this.v, push, push > this.v ? 1.1 : 0.7, dt);
    const x = this.pos.x + Math.sin(this.yaw) * this.v * dt, z = this.pos.z + Math.cos(this.yaw) * this.v * dt; if (bed(x, z) < -0.45) { this.pos.x = x; this.pos.z = z; } else { if (this.v > 1) audio.play('ground', 0.4); this.v = 0; }
    g.me.yaw = this.yaw; g.me.speed = 0; this.t -= this.v * dt; if (this.t < 0 && this.v > 0.4) { this.t = 2.6; audio.play('splash', 0.35); g.fx.puff(g.me.pos, '#cfe3e6', 4, 0.8); } this.seat();
  }
  private sync(t: number) { const m = this.mesh; if (!m) return; m.position.set(this.pos.x, 0.03 + Math.sin(t * 1.3) * 0.03, this.pos.z); m.rotation.set(Math.sin(t * 0.9) * 0.02, this.yaw, Math.sin(t * 1.1 + 1) * 0.025); }
  update() { const g = this.g; if (this.on && (g.me.dist(this.pos) > 2.5 || !g.me.deck || g.frozen && g.me.goal)) this.leave(); if (!this.on && this.mesh) this.pos.y = clamp(ground(this.pos.x, this.pos.z), -1, 0); this.sync(g.time0); }
}
