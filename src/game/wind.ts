import type { Animal } from '../actors/animal';
import { clamp, damp, noise } from '../core/math';
import { U } from '../world/season';
import { REG, ground } from '../world/terrain';
import '../ui/play.css';
import type { Game } from './game';

type XZ = { x: number; z: number };
/** One wind for the whole place. Grass, snow, smoke and scent all follow it, so what you see is what the animals smell. */
export class Wind {
  /** Which way it is going, as a heading, and how hard, 0 to about 1.5. */
  a = 0.95; k = 0.4; dir = { x: 0.8, z: 0.6 }; private base = 0.95; private seed = 3; private el: HTMLElement; private arrow: SVGElement; private word: HTMLElement; private lookT = 0; private near: Animal | null = null; private told = 0;
  constructor(private g: Game) { const d = (this.el = document.createElement('div')); d.className = 'feather hide'; d.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6V56M32 6L21 20M32 6L43 20M32 36L19 46M32 46L19 56M32 36L45 46M32 46L45 56"/></svg><span></span>'; g.ui.el('hud').append(d); this.arrow = d.querySelector('svg')!; this.word = d.querySelector('span')!; }
  /** A new day or a new place has its own wind. */
  fresh(seed: number) { this.seed = 3 + (seed % 17); this.a = this.base = (seed * 2.4) % 6.28; this.turn(0); }
  /** Swing it round on purpose, over a few breaths. */
  shift(by: number) { this.base += by; }
  private turn(dt: number) { this.a = dt ? damp(this.a, this.base + noise(this.g.clockwork * 0.008, this.seed) * 0.55, 0.35, dt) : this.a; this.dir.x = Math.sin(this.a); this.dir.z = Math.cos(this.a); U.uDir.value.set(this.dir.x, this.dir.z); }
  /** 1 when the wind carries straight from one to the other, -1 when it carries the other way. */
  carries(from: XZ, to: XZ) { const x = to.x - from.x, z = to.z - from.z, d = Math.hypot(x, z) || 1; return (x * this.dir.x + z * this.dir.z) / d; }
  /** Nobody has explained the wind to them until the first real hunt. */
  get matters() { return !!REG || this.g.save.chapter >= 4; }
  /** How far a person can be smelled by something standing at `to`. */
  scent(from: XZ, to: XZ) { if (!this.matters) return 0; const c = this.carries(from, to); return c < 0.35 ? 0 : ((c - 0.35) / 0.65) * (19 + this.k * 15); }
  /** How well sound reaches it: footsteps against the wind are lost. */
  sound(from: XZ, to: XZ) { return this.matters ? 1 + 0.2 * this.carries(from, to) : 1; }
  /** Something solid on the side the wind comes from. */
  lee(p: XZ) { const y = ground(p.x, p.z); for (let d = 1.2; d < 6.5; d += 0.9) { const q = { x: p.x - this.dir.x * d, z: p.z - this.dir.z * d }, o = { ...q }; this.g.flora.collide(q, 0.5); if (Math.hypot(q.x - o.x, q.z - o.z) > 0.04 || ground(o.x, o.z) > y + 0.9 + d * 0.12) return true; } return false; }
  /** What the wind does to a fire left out in it. */
  eats(p: XZ) { return this.k > 0.72 && !this.lee(p) ? 1 + (this.k - 0.72) * 1.4 : 1; }

  update(dt: number) {
    const g = this.g; this.turn(dt); this.k = U.uWind.value; const v = (0.55 + this.k) * dt; U.uDrift.value.x += this.dir.x * v; U.uDrift.value.y += this.dir.z * v;
    // Dust, seed and spindrift, low and going the right way: the plainest sign there is.
    if (g.running && !g.me.inCave && Math.random() < dt * (g.me.crouch ? 7 : 2.6)) { const m = g.me.pos, s = (Math.random() - 0.5) * 16, u = -5 + Math.random() * 7, x = m.x + this.dir.x * u + this.dir.z * s, z = m.z + this.dir.z * u - this.dir.x * s; if (ground(x, z) > 0) g.fx.wisp(x, ground(x, z) + 0.25 + Math.random() * 0.8, z, this.dir.x * (2.2 + this.k * 3), this.dir.z * (2.2 + this.k * 3), g.snowy ? '#f4f8fc' : REG?.sand ? '#e8c990' : '#e9dfb0'); }
    this.lookT -= dt; if (this.lookT > 0) { this.draw(); return; } this.lookT = 0.25; this.near = null; let b = 48; if (this.matters && !g.frozen && !g.cam.cut) for (const a of g.animals) if (!a.dead && (a.brain === 'prey' || (a.brain === 'brute' && !a.hostile) || a.wild)) { const d = a.dist(g.me.pos); if (d < b && !(a.brain === 'predator' && a.hostile)) { b = d; this.near = a; } }
    const on = this.matters && g.running && !g.frozen && !g.cam.cut && !g.me.inCave && (g.me.crouch || !!this.near); this.el.classList.toggle('hide', !on);
    if (on && this.near) { const c = this.carries(g.me.pos, this.near.pos), bad = c > 0.35; this.el.classList.toggle('bad', bad); this.el.classList.toggle('good', c < -0.2); this.word.textContent = bad ? (b < this.scent(g.me.pos, this.near.pos) ? 'It smells you' : 'Your scent goes to it') : c < -0.2 ? 'It cannot smell you' : ''; if (!g.hint.has('wind') && this.told++ > 6) { g.hint.add('wind'); g.ui.tip('Watch the grass, or the <b>feather</b>: that is where the wind is going, and your smell goes with it. Come at an animal with the wind in your face.', 10); g.note('wind'); } }
    else { this.el.classList.remove('bad', 'good'); this.word.textContent = ''; }
    this.draw();
  }
  private draw() { this.arrow.style.transform = `rotate(${(((this.g.cam.yaw - this.a) * 180) / Math.PI).toFixed(0)}deg) scale(${(0.82 + clamp(this.k) * 0.3).toFixed(2)})`; }
}
