import { CircleGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import { audio } from '../core/audio';
import { REG, bed, ground, slope } from '../world/terrain';
import type { Game } from './game';

/** Grass on fire. It goes where the wind goes, it stops at water, bare ground and snow, and everything with legs gets out of its way. */
type XZ = { x: number; z: number };
interface Patch extends XZ { y: number; t: number; life: number; k: string }
export const STEP = 3.2; const MOST = 40, MARKS = 160, M = new Matrix4();
export class Burn {
  private live: Patch[] = []; private done = new Set<string>(); private left = 0; private tick = 0; private snap = 0; private black: InstancedMesh; private n = 0; private warned = 0;
  constructor(private g: Game) { const c = new CircleGeometry(2.1, 9); c.rotateX(-Math.PI / 2); this.black = new InstancedMesh(c, new MeshBasicMaterial({ color: '#14100c', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MARKS); this.black.count = 0; this.black.frustumCulled = false; g.scene.add(this.black); }
  get on() { return this.live.length > 0; }
  clear() { this.live = []; this.done.clear(); this.left = 0; this.n = 0; this.black.count = 0; }
  /** Dry grass, and nobody's home. */
  can(p: XZ) { const g = this.g, h = bed(p.x, p.z); if (g.season === 'winter' || g.snowy || REG?.ice || g.sky.storm > 0.6 || h < 1 || h > (REG?.line ?? 26) - 3 || slope(p.x, p.z) > 0.75) return false; if (g.trip ? Math.hypot(p.x - g.trip.camp.x, p.z - g.trip.camp.z) < 34 : Math.hypot(p.x, p.z + 175) < 50) return false; return !g.fires.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 4); }
  /** Set light to it. `size` is how many patches it may eat before it is out. */
  light(p: XZ, size = 60) { this.left = Math.max(this.left, size); return this.add(p); }
  private add(p: XZ) { const i = Math.round(p.x / STEP), j = Math.round(p.z / STEP), k = i + ',' + j; if (this.done.has(k) || this.live.length >= MOST || this.left <= 0) return false; const q = { x: i * STEP + Math.sin(i * 7 + j) * 0.8, z: j * STEP + Math.cos(j * 5 + i) * 0.8 }; if (!this.can(q)) return false; this.done.add(k); this.left--; this.live.push({ ...q, y: ground(q.x, q.z), t: 0, life: 9 + Math.random() * 6, k }); return true; }
  /** Metres to the nearest flame. */
  near(p: XZ) { let d = 1e9; for (const q of this.live) d = Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)); return d; }
  close(p: XZ): XZ | null { let b: XZ | null = null, d = 1e9; for (const q of this.live) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; b = q; } } return b; }
  update(dt: number) {
    if (!this.live.length) return; const g = this.g, w = g.wind; this.tick -= dt; const near = this.near(g.me.pos);
    for (const q of this.live) { q.t += dt; const f = Math.min(1, q.t / 1.5) * Math.min(1, (q.life - q.t) / 3); if (Math.random() < dt * (this.low ? 6 : 11)) g.fx.flame(q.x + (Math.random() - 0.5) * 2.4, q.y, q.z + (Math.random() - 0.5) * 2.4, 1 + f * 1.7); if (Math.random() < dt * 1.1) g.fx.wisp(q.x, q.y + 1, q.z, w.dir.x * (1.2 + w.k * 2), w.dir.z * (1.2 + w.k * 2), '#6a645d', 5, 1.1, 0.42, 1.6, 4.5); }
    const out = this.live.filter((q) => q.t >= q.life); if (out.length) { for (const q of out) { M.makeTranslation(q.x, q.y + 0.05, q.z); this.black.setMatrixAt(this.n++ % MARKS, M); } this.black.count = Math.min(MARKS, this.n); this.black.instanceMatrix.needsUpdate = true; this.live = this.live.filter((q) => q.t < q.life); }
    this.snap -= dt; if (this.snap < 0 && near < 40) { this.snap = 0.12 + Math.random() * 0.3; audio.play('ui', (1 - near / 40) * 0.8); }
    if (near < 1.7 && !g.frozen && !g.me.down) { g.warm = 100; const c = this.close(g.me.pos)!; g.me.hurt(7, g.me.chest().clone().set(c.x, 0, c.z), 5, g); if (g.clockwork > this.warned) { this.warned = g.clockwork + 12; g.story.bark('Not that way!'); } }
    if (this.tick > 0) return; this.tick = 0.5;
    for (const q of this.live.slice()) for (let a = 0; a < 8; a++) { const x = Math.sin(a * 0.785), z = Math.cos(a * 0.785), with_ = x * w.dir.x + z * w.dir.z; if (Math.random() < 0.012 + Math.max(0, with_) ** 2 * (0.09 + w.k * 0.12)) this.add({ x: q.x + x * STEP, z: q.z + z * STEP }); }
    for (const a of g.animals) if (!a.dead && a.brain !== 'script' && a.brain !== 'pal' && a.brain !== 'hurtwolf') { const c = this.close(a.pos), d = c ? a.dist(c) : 99; if (d < 24) { if (a.brain === 'prey') a.spook(c!, 5); else if (a.brain === 'predator' || a.wild) a.scared(c!, 6); } }
  }
  private get low() { return this.g.low; }
}
