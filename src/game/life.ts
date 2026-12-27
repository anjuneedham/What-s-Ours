import type { Animal, Brain } from '../actors/animal';
import type { Kind } from '../actors/beast';
import { LIMIT, REG, ground } from '../world/terrain';
import type { Game } from './game';

type XZ = { x: number; z: number };
const BOSS: Record<string, number> = { hyena: 1, wolf: 1, cat: 2.4, lion: 4 };
/** The one nobody argues with, place by place. */
const BIG: Record<string, Kind> = { charysh: 'rhino', teletskoye: 'bear', belukha: 'bear', kurai: 'rhino', yenisei: 'bear', baikal: 'moose', chara: 'rhino', lena: 'moose', batagay: 'moose', putorana: 'moose' };
/** Said once in a while, when something happens out there that has nothing to do with them. */
const SEEN = {
  kill: ['It is over before the birds have finished getting up.', 'One of them does not get up again. The others are already eating grass.', 'Neander looks away, and then he looks back, to see how it was done.', 'It went for the slow one. It is always the slow one. She keeps close to him for a while.', 'Nobody out there was hunting them. It is an odd thing to be glad about.'],
  miss: ['Not this time. It stands there with its sides going in and out, pretending it meant to stop.', 'The herd was faster. The herd does not look proud of it. The herd just eats.', 'It sits down and licks a paw, as if nobody had seen.'],
  way: ['The laughing ones stand up and move back. They know whose meat it is now.', 'Something bigger has come to dinner. Everyone makes room.'],
  shove: ['The big one puts its head down, and the hunters remember that they were needed somewhere else.', 'It is no good having teeth if the other one has all that weight.'],
  thief: ['Somebody has found the meat they left. You can hear them being pleased about it.'],
};

/** What the animals make of each other. Thinks five times a second, about animals near enough to matter. */
export class Life {
  private t = 0; private said = -60; private n = 0; private left = new Set<Animal>();
  constructor(private g: Game) {}
  /** Fill the country outside the story: herds, what follows them, and now and then something that nobody argues with. */
  populate(count: (b: Brain) => number, spot: (lo: number, hi: number) => XZ | null) {
    const g = this.g, m = g.me.pos, put = (k: Kind, b: Brain, x: number, z: number) => { const a = g.spawn(k, b, x, z); a.wild = true; return a; }, pack = (h: Kind, s: XZ) => { put(h, 'predator', s.x, s.z); if (h !== 'lion' && h !== 'cat') put(h, 'predator', s.x + 4, s.z); };
    const hunter = () => g.trip?.hunter() ?? (Math.random() < 0.3 ? 'cat' : 'hyena'), none = !g.peace && count('predator') === 0;
    if (count('prey') < 5) { const s = spot(55, 105); if (s) { const k = g.trip?.prey() ?? 'deer'; for (let i = 0; i < 2 + Math.random() * 2; i++) put(k, 'prey', s.x + Math.random() * 8, s.z + Math.random() * 8); if (none && Math.random() < 0.42) { const d = Math.hypot(s.x - m.x, s.z - m.z) || 1, q = { x: s.x + ((s.x - m.x) / d) * 34, z: s.z + ((s.z - m.z) / d) * 34 }; if (Math.max(Math.abs(q.x), Math.abs(q.z)) < LIMIT * 0.8 && ground(q.x, q.z) > 0.3) { pack(hunter(), q); return; } } } }
    if (none && Math.random() < 0.15 + g.sky.night * 0.25) { const s = spot(60, 95); if (s) pack(hunter(), s); }
    if (!g.peace && (REG || g.save.chapter >= 13) && count('brute') === 0 && Math.random() < 0.07) { const s = spot(65, 105); if (s) put(BIG[REG?.id ?? ''] ?? 'bear', 'brute', s.x, s.z); }
  }
  /** Nobody remarks on every deer. */
  say(k: keyof typeof SEEN, a: Animal) { const g = this.g; if (!g.wild || g.frozen || g.clockwork - this.said < 55 || a.dist(g.me.pos) > 75 || g.foeNear(g.me.pos, 30) || g.ui.el('say').textContent) return; this.said = g.clockwork; const L = SEEN[k]; g.story.bark(L[this.n++ % L.length]); g.note('web'); }
  /** Anything that bolts takes its neighbours with it. */
  bolt(a: Animal, from: XZ) { for (const b of this.g.animals) if (b !== a && b.brain === 'prey' && (b.kind !== 'bison' || a.kind === 'bison') && !b.dead && b.mode !== 'flee' && b.dist(a.pos) < 17) b.spook(from, 3.5 + Math.random() * 1.5); }

  update(dt: number) {
    this.t += dt; if (this.t < 0.2) return; this.t = 0; const g = this.g, near = g.animals.filter((a) => a.dist(g.me.pos) < 130), live = near.filter((a) => !a.dead), hunters = live.filter((a) => a.brain === 'predator'), meat = near.filter((a) => a.dead && a.taken < 0.98 && a.stats.meat > 0);
    for (const a of live) {
      if (a.brain === 'prey') {
        if (a.mode === 'flee') { this.bolt(a, a.scare ?? g.me.pos); continue; }
        const p = a.kind === 'bison' ? null : hunters.find((h) => !h.fed && !h.eating && h.dist(a.pos) < (h.mode === 'stalk' || h.pose() ? 7 : 16)); if (p) { a.spook({ x: p.pos.x, z: p.pos.z }, 4.5); continue; }
        const f = g.heat(a.pos, 11); if (f) a.spook(f, 4);
      } else if (a.brain === 'brute' && !a.hostile) {
        a.chase = hunters.find((h) => h.dist(a.pos) < 12 && !h.fear) ?? null;
      } else if (a.brain === 'predator' && a.wild && !a.hostile && !a.fear) {
        const f = g.heat(a.pos, 7) ?? (g.me.torch > 0 && a.dist(g.me.pos) < 10 ? g.me.pos : null); if (f) { a.scared(f, 5); this.say('way', a); continue; }
        const big = hunters.find((h) => h !== a && h.wild && h.kind !== a.kind && h.dist(a.pos) < 13 && (BOSS[h.kind] ?? 1) > (BOSS[a.kind] ?? 1) * hunters.filter((q) => q.kind === a.kind && q.dist(a.pos) < 14).length); if (big) { a.scared(big.pos, 3.5); this.say('way', a); continue; }
        if (a.fed > 0 || a.eating) continue;
        const nose = a.kind === 'hyena' || a.kind === 'wolf' ? 95 : 45, c = meat.filter((m) => m.dist(a.pos) < nose).sort((x, y) => x.dist(a.pos) - y.dist(a.pos))[0]; if (c) { a.quarryFood(c); continue; }
        if (!a.game && a.wait <= 0) a.game = live.filter((q) => q.brain === 'prey' && q.kind !== 'bison' && q.dist(a.pos) < 85).sort((x, y) => x.dist(a.pos) - y.dist(a.pos))[0] ?? null;
      }
    }
    // Meat left lying is not left for long.
    if (g.wild && !g.peace) for (const m of meat) if (!m.killer && m.deadT > 25 && m.dist(g.me.pos) > 16 && !this.left.has(m) && !hunters.some((h) => h.dist(m.pos) < 95) && live.length < 10) { this.left.add(m); const w = g.wind.dir; for (let i = 0; i < 2; i++) { const p = { x: m.pos.x + w.x * 52 + i * 5, z: m.pos.z + w.z * 52 }; if (ground(p.x, p.z) > 0) { const h = g.spawn('hyena', 'predator', p.x, p.z); h.wild = true; h.quarryFood(m); } } this.say('thief', m); }
    for (const m of this.left) if (!g.animals.includes(m)) this.left.delete(m);
  }
}
