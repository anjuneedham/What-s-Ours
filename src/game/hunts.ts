import type { Animal } from '../actors/animal';
import type { Kind } from '../actors/beast';
import { audio } from '../core/audio';
import { TAU } from '../core/math';
import { beacon } from '../world/fx';
import { LIMIT, ground } from '../world/terrain';
import type { Game } from './game';
import type { Opt, XZ } from './road';

/** A hunt with a plan: look at them first, agree how, put your friend where you want him, and then see. */
export type Way = 'drive' | 'wait' | 'smoke' | 'alone';
export interface Now { way: Way; kind: Kind; herd: Animal[]; c: XZ; spot: XZ | null; done: boolean }
const gap = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z), off = (p: XZ, a: number, d: number): XZ => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d });
const SAY: Record<Way, { plan: string; go: string; good: string; bad: string }> = {
  drive: { plan: 'One of us there. One of us behind them. He draws himself very large, with a spear.', go: 'He has gone. You would not know that there was anybody in that grass at all, except for one foot.', good: 'They ran away from her, and there he was. He stands up out of the grass, and he is roaring, and he is laughing.', bad: 'They have gone out at the side. He stands up in the grass, with nothing, and spreads out his arms: where were you?' },
  wait: { plan: 'They will come past. They always come past. We only have to be somewhere, and not be anybody.', go: 'Down. Slow down your breath, he shows her. Then slow it down again.', good: 'It never knew. It was thinking about grass.', bad: 'One nose goes up, and then all of them. Wrong side. They had the whole smell of her.' },
  smoke: { plan: 'He licks his thumb and holds it up. That way. The fire will do the running for us.', go: 'It is very small. Then the wind finds it, and it is not small.', good: 'They came out of the smoke with their eyes white, and he was standing where they came out.', bad: 'They went round the end of it. The fire goes on by itself, eating grass, not caring about any of them.' },
  alone: { plan: 'No plan, she says. He rubs out the drawing. He looks a bit sorry. It was a good drawing.', go: 'One on that side, and one on this side, and whoever is nearer.', good: 'That was clean. They put a hand on it, both of them. It is still very warm.', bad: 'Nothing. A great deal of nothing, going away over the hill.' },
};
export class Hunts {
  now: Now | null = null; /** For testing. */ force: Way | null = null; private lines = 0;
  constructor(private g: Game) {}
  clear() { this.now = null; this.g.road.tag = ''; }
  /** Put `n` of them down. `at` is where they feed. */
  async plan(kind: Kind, n: number, at: XZ, t: string) {
    const g = this.g, s = g.story, R = g.road, tally = () => g.tally['kill:' + kind] ?? 0, n0 = tally(), hush0 = R.hush; await s.until(() => !R.card); R.hush = true; let from = R.dry(at), tries = 0; const name = kind === 'horse' ? 'horses' : kind;
    while (tally() - n0 < n) {
      const herd = Array.from({ length: Math.max(4, n + 2) }, (_, i) => { const p = R.dry(off(from, i * 1.3, 3 + i * 1.5)), a = g.spawn(kind, 'script', p.x, p.z); a.wild = false; a.home.copy(a.pos); return a; }), H: Now = (this.now = { way: 'alone', kind, herd, c: { ...from }, spot: null, done: false }); let lost = 0, bolt = 0, route: XZ | null = null, hid = false, t0 = g.clockwork;
      const brain = s.every((dt) => { if (this.now !== H) return true; if (g.frozen) return; const L = herd.filter((a) => !a.dead); if (!L.length) return; let mx = 0, mz = 0, ran = 0; for (const a of L) { mx += a.pos.x / L.length; mz += a.pos.z / L.length; }
        if (route && !bolt) { const d = gap(route, H.c) || 1; if (d > 1) { H.c.x += ((route.x - H.c.x) / d) * dt * 1.7; H.c.z += ((route.z - H.c.z) / d) * dt * 1.7; } }
        for (const [i, a] of L.entries()) {
          let fx = 0, fz = 0; const w = a as Animal & { run?: number }; for (const h of g.party()) { if (h !== g.me && hid) continue; const d = a.dist(h.pos), r = Math.max(h.crouch ? (h.speed > 0.4 ? 8.5 : 5) : h.speed > 3.2 ? 24 : h.speed > 0.4 ? 15 : 9, g.wind.scent(h.pos, a.pos) * (h.crouch ? 0.85 : 1)); if (d < r) { fx += (a.pos.x - h.pos.x) / d; fz += (a.pos.z - h.pos.z) / d; } }
          const f = g.burn.on ? g.burn.close(a.pos) : null; if (f) { const d = a.dist(f); if (d < 30) { fx += ((a.pos.x - f.x) / d) * 1.6; fz += ((a.pos.z - f.z) / d) * 1.6; } } if (a.alert >= 1) { a.alert = 0; w.run = 3; }
          if (fx || fz) { if (!w.run) { a.voice(0.4); if (!bolt) bolt = g.clockwork; } w.run = 2.2; fx += (mx - a.pos.x) * 0.012; fz += (mz - a.pos.z) * 0.012; const e = Math.max(Math.abs(a.pos.x), Math.abs(a.pos.z)) > LIMIT * 0.86 ? Math.atan2(-a.pos.x, -a.pos.z) : Math.atan2(fx, fz); a.goal = R.dry(off(a.pos, e + Math.sin(g.clockwork * 1.3 + i) * 0.22, 22)); a.goalSpeed = (a.hp < a.stats.hp ? 0.62 : 0.9) * a.stats.run; }
          else if (w.run) { w.run = Math.max(0, w.run - dt); if (!a.goal || a.dist(a.goal) < 2) a.goal = w.run ? R.dry(off(a.pos, a.yaw, 16)) : null; if (!w.run) { a.home.copy(a.pos); a.goal = null; } }
          else { const q = off(H.c, i * 1.25 + Math.sin(g.clockwork * 0.04 + i), 3 + i * 1.7); a.goal = a.dist(q) > 4 ? q : null; a.goalSpeed = a.dist(q) > 14 ? 3 : 1.7; a.model.pose.headDown = a.goal ? 0 : 1; } if (w.run) { ran++; a.model.pose.headDown = 0; }
        }
        if (ran && !route) { H.c = { x: mx, z: mz }; } else if (!ran && bolt && g.clockwork - bolt > 5) bolt = 0; lost = gap({ x: mx, z: mz }, g.me.pos) > 92 ? lost + dt : 0; });
      const near = () => herd.filter((a) => !a.dead).sort((a, b) => a.dist(g.me.pos) - b.dist(g.me.pos))[0]?.pos ?? H.c; s.goal(t, 'Go and look at them first. Low, when you see them', () => H.c); await s.until(() => g.me.dist(H.c) < 46 || g.me.dist(near()) < 30); g.checkpoint = { x: g.me.pos.x, z: g.me.pos.z };
      /* How. */
      const me = { x: g.me.pos.x, z: g.me.pos.z }, y = g.me.yawTo(H.c), up = R.dry(off(H.c, g.wind.a + Math.PI, 30)), can = g.burn.can(up) && g.burn.can(off(H.c, g.wind.a + Math.PI, 20)), opts: Opt[] = [{ id: 'drive', t: 'I run at them, you wait', how: 'use', at: () => off(me, y - 0.8, 2.6), r: 1.5, hold: 0.5 }, { id: 'wait', t: 'We both lie and wait', how: 'use', at: () => off(me, y, 2.9), r: 1.5, hold: 0.5 }, can ? { id: 'smoke', t: 'Let the fire run at them', how: 'use', at: () => off(me, y + 0.8, 2.6), r: 1.5, hold: 0.5 } : { id: 'alone', t: 'No plan', how: 'use', at: () => off(me, y + 0.8, 2.6), r: 1.5, hold: 0.5 }]; let way: Way;
      if (this.lines++ < 2) s.bark('He gets down, and draws it for her in the dirt with one finger. Them. Us. The wind.'); s.goal(`${n - (tally() - n0) > 1 ? `${n - (tally() - n0)} ${name}` : `One ${kind}`}: how shall we do it?`, '', () => (g.me.dist(me) > 20 ? me : null)); R.tag = 'hunt'; if (this.force) way = this.force; else way = (await R.pick('He is drawing it in the dirt', 'Put your finger on one', me, opts, 1e4, 1e4)) as Way; R.tag = ''; H.way = way; s.goal(''); s.bark(SAY[way].plan); await s.wait(3.4);
      const N = g.mate, b0 = tally(); let mark: ReturnType<typeof beacon> | null = null, ov = false, spear = 0; const place = (p: XZ) => { H.spot = p; hid = true; N.mode = 'stay'; N.goal = { ...p, run: true, r: 0.8 }; mark = beacon(); mark.position.set(p.x, ground(p.x, p.z), p.z); g.scene.add(mark); s.marks.push(mark); };
      /** He throws when one comes by. He does not often miss, from there. */
      const lurk = s.every((dt) => { if (ov || this.now !== H) { return true; } if (!H.spot || g.frozen) return; spear -= dt; N.spears = Math.max(N.spears, 1); if (N.goal && N.dist(H.spot) > 60) N.put(off(H.spot, 1, 3).x, off(H.spot, 1, 3).z); if (!N.goal) N.crouch = spear < 0; const q = herd.filter((a) => !a.dead).sort((a, b) => a.dist(N.pos) - b.dist(N.pos))[0]; if (q && spear < 0 && !N.goal && q.dist(N.pos) < 16) { spear = 3.4; N.crouch = false; N.mode = 'follow'; N.strike = q; void s.wait(1.6).then(() => { if (!ov) N.mode = 'stay'; }); } });
      if (way === 'drive') { g.pointing = true; let held = 0; s.goal(`Show ${N.name} where to wait`, `Look past them, or to one side, and hold ${g.input.touch ? 'the hand button' : 'G'}`, () => H.c); await s.until(() => { held = g.pointed; return held > 0.8; }); g.pointing = false; g.me.pose.point = null; place(R.dry(off(g.me.pos, g.cam.yaw, g.me.dist(H.c) + 30))); s.bark(SAY.drive.go); s.goal('Drive them to him', 'Get round to the far side, slowly. Then run at them', () => (g.me.dist(near()) > 34 ? H.c : null)); }
      if (way === 'wait') { const a = Math.random() * TAU, to = R.dry(off(H.c, a, 54)), mid2 = R.dry(off(H.c, a, 32)), L = [a + 1.57, a - 1.57].map((q) => R.dry(off(mid2, q, 9))); R.tag = 'hunt'; const k = await R.pick('They feed along this way', 'Which side? Think about the wind', mid2, L.map((p, i) => ({ id: 'hide' + i, t: 'Lie here', how: 'creep' as const, at: () => p, r: 2.6 })), 1e4, 1e4); R.tag = ''; const p = L[+k.slice(4)] ?? L[0]; place(off(p, a + Math.PI, 5)); s.bark(SAY.wait.go); route = to; s.goal('Lie still, and let them come', 'Crouch. Throw when one is close, and not before', () => (g.me.dist(p) > 9 ? p : null)); }
      if (way === 'smoke') { const p = R.dry(off(H.c, g.wind.a, 34)); place(p); s.goal(''); R.tag = 'hunt'; g.me.torch = Math.max(g.me.torch, 60); await R.pick('The wind is behind you, from here', 'Put the torch to the grass', up, [{ id: 'light', t: 'Light the grass', how: 'use', at: () => up, r: 3, hold: 1.2 }], 1e4, 1e4); R.tag = ''; for (let i = -3; i < 4; i++) g.burn.light(off(up, g.wind.a + 1.57, i * 3.2), 80); g.me.torch = 0; audio.play('chapter'); s.bark(SAY.smoke.go); s.goal('Keep them between the fire and him', 'It goes with the wind. Do not get in front of it', () => (g.me.dist(near()) > 40 ? H.c : null)); }
      if (way === 'alone') { s.bark(SAY.alone.go); s.goal(`Bring down a ${kind}`, 'Crouch, come up from downwind, and aim for the head', near); }
      t0 = g.clockwork; await s.until(() => tally() - n0 >= n || (tally() > b0 && g.clockwork - t0 > 25 && !herd.some((a) => !a.dead && a.dist(g.me.pos) < 60)) || lost > 7 || g.clockwork - t0 > 170 || (way === 'wait' && route !== null && gap(H.c, route) < 3 && tally() === b0) || !herd.some((a) => !a.dead));
      ov = true; brain(); lurk(); H.done = true; if (mark) g.scene.remove(mark); N.mode = 'follow'; N.goal = null; N.crouch = false; s.goal(''); const hit = tally() > b0; s.bark(hit ? SAY[way].good : SAY[way].bad); if (hit) { g.count('hunt:' + way); g.gain('track', 1); g.note(way === 'smoke' ? 'smoke' : 'plan'); }
      for (const a of herd) if (!a.dead) { const u = Math.atan2(a.pos.x - g.me.pos.x, a.pos.z - g.me.pos.z); a.goal = off(a.pos, u, 70); a.goalSpeed = a.stats.run * 0.8; } void s.wait(9).then(() => { for (const a of herd) if (!a.dead) g.remove(a); }); this.now = null; await s.wait(4.5); if (tally() - n0 >= n) break;
      if (!hit && ++tries > 1) { const p = R.dry(off(g.me.pos, g.cam.yaw + 0.5, 26)), a = g.spawn(kind, 'script', p.x, p.z); a.hurt(999, true, null, g); s.bark(`${N.name === 'Neander' ? 'He' : 'She'} has gone, and come back, and is pointing. There is one lying over there. ${N.name === 'Neander' ? 'He' : 'She'} got tired of plans.`); await s.wait(5); }
      const e = g.me.yawTo(H.c) + (Math.random() - 0.5); from = R.dry(off(g.me.pos, e, 72)); if (g.me.dist(from) < 40) from = R.dry(off(g.me.pos, e + 2, 72)); t = tally() > n0 ? `They have stopped again, over there` : t;
    }
    this.now = null; R.hush = hush0;
  }
}
