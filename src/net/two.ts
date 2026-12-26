import type { Hunter } from '../actors/hunter';
import { Mold, loft } from '../actors/mold';
import { mix } from '../actors/mold';
import type { Ask, Game } from '../game/game';
import { REG, bed, ground, slope } from '../world/terrain';

interface Log { x: number; z: number; yaw: number; mesh: ReturnType<Mold['build']>; asks: Ask[]; up: boolean; grip: { d: number; n: number } }
const WOOD = 12, REACH = 3.6;

/** One holds the light and the other throws: in the dark an aim settles beside somebody else's torch, and wanders without it. */
export function lamp(g: Game) {
  const get = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g.hurt) as object, 'shaky')!.get!; let told = false;
  Object.defineProperty(g.hurt, 'shaky', { configurable: true, get: () => { const k = get.call(g.hurt) as number, m = g.mate; if (!(g.duo || g.duel) || g.sky.night < 0.5 || g.me.inCave) return k; const lit = m.torch > 0 && m.dist(g.me.pos) < 9; if (!lit && !told && g.me.aiming) { told = true; g.ui.tip(`It is too dark to throw well. If <b>${m.name}</b> stands near you with a torch, your arm steadies.`, 7); } return k * (lit ? 0.5 : g.me.torch > 0 ? 1.1 : 1.45); } });
}

/** Fallen trunks too heavy for one: both take an end, walk together, and put it down by a fire or at the water. Only there when two are playing. */
export class Trunks {
  private logs: Log[] = []; private tok = -1; private told = false; carried = 0;
  constructor(private g: Game, private note: (t: string) => void) {}
  get now() { return this.logs.find((l) => l.up) ?? null; }
  clear() { for (const l of this.logs) this.drop(l, true); this.logs = []; this.tok = -1; }
  private drop(l: Log, gone = false) { const g = this.g; if (l.up) for (const h of [g.denny, g.neander]) { h.pose.carry = false; if (g.hurt.now?.who !== h) h.lame = 1; } l.up = false; l.grip = { d: 0, n: 0 }; g.asks = g.asks.filter((a) => !l.asks.includes(a)); if (gone) { g.scene.remove(l.mesh); g.story.marks = g.story.marks.filter((m) => m !== l.mesh); } }
  /** Two of them, a short walk off, and never put down where somebody is looking. */
  private lay() {
    const g = this.g, m = g.denny; for (let i = 0, k = 0; i < 60 && k < 2; i++) {
      const a = i * 2.4 + 0.7, d = 34 + (i % 7) * 7 + k * 20, p = { x: m.pos.x + Math.sin(a) * d, z: m.pos.z + Math.cos(a) * d }; if (Math.cos(a - g.cam.yaw) > 0.35 && g.ui.el('fade').style.opacity !== '1' && i < 40) continue; const q = { ...p }; if (bed(p.x, p.z) < 1.2 || slope(p.x, p.z) > 0.35 || Math.max(Math.abs(p.x), Math.abs(p.z)) > (REG ? 520 : 225) || (!REG && Math.hypot(p.x, p.z + 175) < 32) || this.logs.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 25)) continue; const v = m.pos.clone().set(q.x, 0, q.z); g.flora.collide(v, 1.2); if (Math.hypot(v.x - q.x, v.z - q.z) > 0.05) continue; k++;
      const o = new Mold().add(loft([[-1.9, 0.02, 0, 0.2], [-1.7, 0, 0, 0.25], [0, 0.03, 0.04, 0.27], [1.6, 0, 0, 0.22], [1.9, 0.02, 0, 0.12]], 11, 'z'), (x, y, z) => mix('#4f3d2c', '#8a7256', 0.5 + 0.5 * Math.sin(x * 2.1 + y * 17 + z * 13))); o.add(loft([[0.6, 0.15, 0, 0.06], [0.75, 0.5, 0.1, 0.035], [0.8, 0.62, 0.12, 0.01]], 7), '#6d5840'); const mesh = o.build(0.25), l: Log = { x: p.x, z: p.z, yaw: a, mesh, asks: [], up: false, grip: { d: 0, n: 0 } }; g.scene.add(mesh); g.story.marks.push(mesh); this.logs.push(l); this.place(l, 0.22); this.offer(l);
    }
  }
  private place(l: Log, up: number) { l.mesh.position.set(l.x, ground(l.x, l.z) + up, l.z); l.mesh.rotation.y = l.yaw - Math.PI / 2; }
  private offer(l: Log) { const g = this.g, a: Ask = { id: 'heave' + this.logs.indexOf(l) + (l.up ? 'd' : 'u'), at: () => l, r: 2.7, label: l.up ? 'Put it down' : 'Take one end. It needs two', hold: l.up ? 0.3 : 0.5, story: true, when: () => !g.foeNear(l.mesh.position, 25) || l.up, run: () => { if (l.up) { this.drop(l); this.place(l, 0.22); this.offer(l); return; } const k = g.me === g.denny ? 'd' : 'n'; l.grip[k] = 4; if (l.grip[k === 'd' ? 'n' : 'd'] <= 0) this.note(`${k === 'd' ? 'Denny' : 'Neander'} has hold of one end`); } }; g.asks = g.asks.filter((q) => !l.asks.includes(q)); l.asks = [a]; g.asks.push(a); }
  step(dt: number, both: boolean) {
    const g = this.g, d = g.denny, n = g.neander; if (!both) { if (this.logs.length && !g.frozen) this.clear(); return; }
    if (this.tok !== g.story.tok) { this.logs = []; this.told = false; this.tok = g.story.tok; if ((g.wild || g.save.day) && (REG || g.save.chapter >= 3)) this.lay(); }
    for (const l of this.logs) {
      if (l.asks[0] && !g.asks.includes(l.asks[0])) g.asks.push(l.asks[0]);
      if (!l.up) { l.grip.d -= dt; l.grip.n -= dt; if (l.grip.d > 0 && l.grip.n > 0) { l.up = true; this.offer(l); this.note('Up. Together'); if (!this.told) { this.told = true; g.ui.tip('Walk side by side. If you drift apart it falls. A fire can use it, and so can anybody building <b>a raft</b>.', 8); } } continue; }
      const e = d.dist(n.pos); if (e > REACH + 1.2 || d.down || n.down || g.foeNear(d.pos, 20)) { this.drop(l); this.place(l, 0.22); this.offer(l); this.note(e > REACH ? 'It has slipped. Closer together' : 'They let go of it'); continue; }
      l.x = (d.pos.x + n.pos.x) / 2; l.z = (d.pos.z + n.pos.z) / 2; if (e > 0.6) l.yaw = d.yawTo(n.pos); this.place(l, 0.95); for (const h of [d, n] as Hunter[]) { h.pose.carry = true; h.lame = 0.62; h.crouch = h.aiming = false; }
      const f = g.fires.find((q) => q.lit && Math.hypot(q.x - l.x, q.z - l.z) < 4.5), wet = !!REG && [0, 1, 2, 3, 4, 5].some((k) => bed(l.x + Math.sin(k) * 4, l.z + Math.cos(k) * 4) < -0.2);
      if (f || wet) { this.drop(l, true); this.logs = this.logs.filter((q) => q !== l); g.save.inv.wood += WOOD; g.count('wood', WOOD); this.carried++; g.ui.pop(`+${WOOD} wood, between them`); g.keep(); this.note(f ? 'That will burn until morning' : 'Enough for a raft, and some over'); }
    }
  }
}
