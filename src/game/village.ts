import { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Animal } from '../actors/animal';
import type { Hunter } from '../actors/hunter';
import { Mold, ball, loft, mix, spike } from '../actors/mold';
import { audio } from '../core/audio';
import { TAU, clamp, noise, rng } from '../core/math';
import type { Fire } from '../world/fx';
import { tent } from '../world/props';
import type { Season } from '../world/season';
import { REG, bed, ground, slope } from '../world/terrain';
import type { Game } from './game';
import { SKINS } from './body';
import { CAMPS, type Camp, type Clue, type Work } from './camps';
import { CAST, groupOf, type Job } from './cast';
import { DONE, NAMED, TOWNS, type Stuff, type Town } from './towns';

type XZ = { x: number; z: number };
/** What one small place remembers. */
export interface Mem { seen: number; day: number; names: string[]; sat: Record<string, number>; did: string[]; n: number; tale: number; ev?: number; store: Record<Stuff, number>; bed: number; /** How far they have got with finding out the one thing there is to find out, and on which day. */ know?: number; kd?: number }
export interface Towns { d: number; t: Record<string, Mem> }
interface Actor { i: number; id: string; h: Hunter; job: Job; leg: number; t: number; helped: boolean; held: boolean; home: XZ; row?: number; /** At the far places: which piece of work, and how far up a rock. */ w: string; up: number; base?: XZ }
class Off extends Error {}
const COMMON = ['eat', 'rest', 'sleep', 'hunt', 'fire'];
const gap = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z), off = (p: XZ, a: number, d: number): XZ => ({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }), any = <T>(L: T[]) => L[Math.floor(Math.random() * L.length)];
/** Dawn, morning, midday, afternoon, late, evening, night. */
const BLOCKS = [5, 7, 10, 13, 16, 19, 21.5];
export const blockAt = (h: number) => { let b = 6; for (let i = 0; i < 6; i++) if (h >= BLOCKS[i] && h < BLOCKS[i + 1]) b = i; return b; };
const USUAL: Record<'grown' | 'old' | 'child', Partial<Record<Job, number>>> = {
  grown: { water: 1, wood: 1.4, dig: 1, tend: 0.6, pound: 1, knap: 1, hide: 1, fish: 1, snare: 1, rest: 0.7 }, old: { pound: 1.4, knap: 1.2, hide: 0.7, tend: 0.6, fish: 0.6, rest: 1.2, mind: 1 }, child: { play: 2, wood: 1.2, dig: 1, water: 0.8, fish: 0.8, pound: 0.5 } };
const kind = (id: string) => (CAST[id].age < 14 ? 'child' : CAST[id].age > 55 ? 'old' : 'grown');
/** Those who go about on their own feet. The one who is carried has a day of his own. */
const crewOf = (id: string) => groupOf(id).filter((p) => p.id !== 'haro').map((p) => p.id);
const OUT: Job[] = ['wood', 'dig', 'tend', 'fish', 'snare', 'hunt', 'play', 'hide', 'count'];
const seed = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
/** What everybody does that day, by part of the day. The same day always gives the same answer, so nobody has to be there for it to have happened. */
export function plan(id: string, day: number, season: Season): Job[][] {
  const S = crewOf(id), cold = season === 'winter', r = rng(seed(id) + day * 977), grown = S.map((_, i) => i).filter((i) => kind(S[i]) !== 'child'), out: Job[][] = [];
  const all = (i: number) => { const w = { ...USUAL[kind(S[i])] }; for (const [k, v] of Object.entries(CAST[S[i]].usual ?? {}) as [Job, number][]) if (k !== 'hunt') w[k] = (w[k] ?? 0) + v; if (cold) { delete w.dig; delete w.tend; } return w; };
  const pick = (w: Partial<Record<Job, number>>, not: Job[]) => { const L = (Object.entries(w) as [Job, number][]).filter(([k]) => !not.includes(k)); let q = r() * L.reduce((n, e) => n + e[1], 0); for (const [k, v] of L) if ((q -= v) <= 0) return k; return 'rest' as Job; };
  // Two or three of them go out together some days, and it is not always the same ones.
  const strong = grown.filter((i) => kind(S[i]) === 'grown'), hunting = r() < 0.45, party = hunting ? [0, 1].map((k) => strong[(day + k * 2 + (day % 3)) % strong.length]) : [], keen = S.indexOf('dovo'); if (hunting && !party.includes(keen)) party[1] = keen;
  for (let i = 0; i < S.length; i++) {
    const w = all(i), L = (Object.keys(w) as Job[]).sort((a, b) => seed(a + id + i) - seed(b + id + i)), J: Job[] = [day % S.length === i ? 'fire' : (day + 1) % S.length === i ? 'water' : 'eat', L[day % L.length]];
    for (let b = 2; b < 5; b++) J.push(party.includes(i) && b < 4 ? 'hunt' : pick(w, J)); J.push('eat'); out.push(J);
  }
  for (let b = 2; b < 5; b++) { const k = grown[(day + b) % grown.length]; if (out[k][b] !== 'hunt' && !out[k].includes('mind')) out[k][b] = 'mind'; if (b === 3) { const q = out.findIndex((J) => J.includes('water')), n = (day + 3) % S.length; if (n !== q && out[n][b] !== 'hunt' && !out[n].includes('water')) out[n][b] = 'water'; } }
  // Children copy whoever is nearest.
  S.forEach((s, i) => { if (kind(s) !== 'child') return; const b = 2 + ((day + i) % 3), k = out[grown[(day + i) % grown.length]][b]; if (!['hunt', 'mind', 'rest'].includes(k) && !out[i].includes(k)) out[i][b] = k; });
  return out;
}
/** Did they come back with anything? */
export const luck = (id: string, day: number) => rng(seed(id) * 3 + day * 131)() < 0.6;
const GIVES: Partial<Record<Job, Stuff>> = { water: 'water', wood: 'wood', dig: 'root', fish: 'fish', snare: 'meat', knap: 'stone', hide: 'hide' };
const JOIN: Partial<Record<Job, string>> = { line: 'Twist the line with', water: 'Fetch water with', wood: 'Get wood with', dig: 'Dig with', tend: 'Dig with', pound: 'Pound roots with', knap: 'Hit stones with', hide: 'Scrape the hide with', fish: 'Fish with', fire: 'Blow on the fire with', play: 'Play with', hunt: 'Go hunting with' };
export class Site {
  c: XZ; front!: number; water!: XZ; pool = false; group = new Group(); /** Where the old man looks from. */ rock!: XZ; private stuff: Mesh | null = null; fire: Fire | null = null; smoke!: Mesh; crew: Actor[] = []; T: Omit<Town, 'seasons' | 'roof' | 'lost' | 'quarrel'>; /** Set at the far places, where the tents are already up. */ camp: Camp | null = null; /** How far off anybody works. */ wide = 0; sled: Mesh | null = null; hops: XZ[] = []; spot!: Record<string, XZ>;
  constructor(readonly g: Game, readonly id: string, c: XZ) {
    this.camp = CAMPS[id] ?? null; this.T = this.camp ?? TOWNS[id]; this.c = c; if (this.camp) { this.pitch(this.camp); return; } this.rock = g.road.dry({ x: c.x + (c.x < 0 ? 34 : -34), z: c.z + 22 }); const dry = (p: XZ) => g.road.dry(p); let w: XZ | null = null, d = 60; for (let q = 8; q < 60 && !w; q += 2) for (let a = 0; a < TAU; a += 0.2) { const p = off(c, a, q); if (bed(p.x, p.z) < -0.12 && q < d) { d = q; w = p; } }
    this.pool = !w; if (!w) { let low = 1e9; for (let a = 0; a < TAU; a += 0.4) { const p = off(c, a, 19); if (bed(p.x, p.z) < low) { low = bed(p.x, p.z); w = p; } } } this.water = w!; this.front = Math.atan2(this.water.x - c.x, this.water.z - c.z); const f = this.front, at = (o: number, r: number) => off(c, f + o, r);
    this.spot = { knap: at(1.25, 4.8), pound: at(-1.2, 4.4), hide: at(1.75, 6.6), pile: at(-1.85, 5.4), rack: at(-0.75, 6.8), play: at(0.35, 9.5), dig: dry(at(0.95, 17)), tend: dry(at(0.95, 17)), count: at(-0.55, 7.6), wood: dry(at(-1.1, 24)), snare: dry(at(1.5, 29)), hunt: dry(at(-1.6, 78)), water: this.edge(1.1), fish: this.edge(0.9, 5) }; for (let i = 0; i < 5; i++) this.hops.push(at(0.35 + (i - 2) * 0.23, 9.5 + (i % 2) * 0.5));
    this.group.position.set(c.x, ground(c.x, c.z), c.z); this.roofs(); this.smoke = this.reek(); g.scene.add(this.group);
  }
  /** A far place: work out where things are from where the tents and the water are. */
  private pitch(C: Camp) {
    const g = this.g, c = this.c; this.rock = c; let w: XZ | null = null, d = 0; if (!REG?.ice) for (let q = 8; q < 170 && !w; q += 2) for (let a = 0; a < TAU; a += 0.05) { const p = off(c, a, q); if (Math.max(Math.abs(p.x), Math.abs(p.z)) < 510 && bed(p.x, p.z) < -0.12 && bed(off(p, a, 2.5).x, off(p, a, 2.5).z) < -0.12) { w = p; d = q; break; } }
    this.pool = false; this.water = w ?? off(c, 1.645, 30); const wa = Math.atan2(this.water.x - c.x, this.water.z - c.z), turn = (a: number) => Math.abs(Math.atan2(Math.sin(a - wa), Math.cos(a - wa))); this.front = [1.645, 3.74, 5.83].sort((a, b) => turn(a) - turn(b))[0];
    this.spot = { water: this.edge(1.1), ...C.lay(this) }; this.wide = Math.max(d, ...Object.values(this.spot).map((p) => gap(p, c))) + 45; this.group.position.set(c.x, ground(c.x, c.z), c.z); const m = new Mold(); C.build(this, m); this.group.add(m.build(0.3)); this.smoke = this.reek(); g.scene.add(this.group);
    if (this.id === 'baikal') { const k = new Mold(); for (const u of [-1, 1]) k.add(loft([[u * 0.3, 0.06, -0.8, 0.035], [u * 0.3, 0.06, 0.7, 0.035], [u * 0.28, 0.25, 0.95, 0.025]], 6), '#8a6a48'); k.add(ball(0, 0.16, 0, 0.36, 0.05, 0.75, 8), '#7a5e44'); k.add(ball(0, 0.3, -0.1, 0.27, 0.16, 0.42, 8), '#d9c9a8'); this.sled = k.build(0.2); this.group.add(this.sled); }
  }
  private reek() { const s = new Mesh(loft([[0, 1, 0, 0.12], [0.3, 6, 0.1, 0.5], [1.4, 14, 0.4, 1.1], [3.6, 26, 0.8, 2], [7, 40, 1.4, 3.4]], 10), new MeshBasicMaterial({ color: '#d8d2c8', transparent: true, opacity: 0.2, depthWrite: false })); s.renderOrder = 2; this.group.add(s); return s; }
  /** So far from the fire, turned so far from the front. */
  at = (o: number, r: number): XZ => off(this.c, this.front + o, r);
  /** The same, but moved round until it is somewhere you could stand and work. */
  out = (o: number, r: number): XZ => { const y = ground(this.c.x, this.c.z); let b = this.at(o, r), low = 1e9; for (let i = -14; i <= 14; i++) for (const k of [1, 0.8]) { const p = this.g.trip!.dry(off(this.c, this.front + o + i * 0.13, r * k)), q = Math.abs(gap(p, this.c) - r) / 9 + Math.abs(i) * 0.09 + slope(p.x, p.z) * 1.6 + Math.abs(ground(p.x, p.z) - y) * 0.05; if (q < low) { low = q; b = p; } } return b; };
  /** Round the fire, where people sit. */
  seat = (a: number): XZ => off(this.c, a, 3.1);
  /** Just before it gets wet. */
  edge(back: number, side = 0): XZ { const w = this.water, a = Math.atan2(this.c.x - w.x, this.c.z - w.z), p = off(w, a, back); return off(p, a + Math.PI / 2, side); }
  rel(p: XZ, y = 0): [number, number, number] { return [p.x - this.c.x, ground(p.x, p.z) - ground(this.c.x, this.c.z) + y, p.z - this.c.z]; }
  private roofs() {
    const g = this.g, m = new Mold(), r = rng(seed(this.id)), P = Math.PI, k = TOWNS[this.id].roof;
    [P, P + 0.85, P - 0.85].forEach((o, i) => {
      const p = off(this.c, this.front + o, k === 'rock' ? 9.5 : 8.5), yaw = this.front + o + P, [X, Y, Z] = this.rel(p); if (k !== 'rock' || !i) g.flora.block(p.x, p.z, k === 'rock' ? 2.6 : 1.5);
      if (k === 'hide') { const t = tent(['#a5865e', '#8a6c4a', '#b89c74'][i], 0.86 + i * 0.08, seed(this.id) % 50 + i * 2); t.position.set(X, Y, Z); t.rotation.y = yaw; this.group.add(t); return; }
      const c = Math.cos(yaw), s = Math.sin(yaw), W = (x: number, y: number, z: number): [number, number, number] => [X + x * c + z * s, Y + y, Z - x * s + z * c];
      if (k === 'brush') { for (let q = 0; q < 58; q++) { const a = 1.2 + (q / 57) * 3.9, e = 1.9 + r() * 0.12, h = 1.35 + r() * 0.5; m.add(spike(W(Math.sin(a) * e, 0, Math.cos(a) * e), W(Math.sin(a) * e * 0.42, h, Math.cos(a) * e * 0.42), 0.05 + r() * 0.03, r() * 0.12, 4), mix('#5b4a30', q % 3 ? '#8c8048' : '#6d7a3c', r()).getStyle()); } for (let q = 0; q < 3; q++) m.add(loft(Array.from({ length: 9 }, (_, j) => { const a = 1.2 + (j / 8) * 3.9, e = 1.75 - q * 0.42; const v = W(Math.sin(a) * e, 0.35 + q * 0.42, Math.cos(a) * e); return [v[0], v[1], v[2], 0.035] as [number, number, number, number]; }), 5), '#5a4128'); }
      if (k === 'drift') { for (let q = 0; q < 13; q++) for (const u of [-1, 1]) m.add(spike(W(u * (1.25 + r() * 0.2), 0, q * 0.24 - 1.8), W(u * -0.12, 1.75 + r() * 0.25, q * 0.24 - 1.8 + (r() - 0.5) * 0.2), 0.085, r() * 0.08, 6), mix('#8f8578', '#c4b9a6', r()).getStyle()); { const a = W(0, 1.55, -2.1), b = W(0, 1.75, 1.5); m.add(loft([[...a, 0.09], [...b, 0.07]], 7), '#a99d8b'); } }
      if (k === 'rock' && !i) { const blob = (x: number, y: number, z: number, a: number, b: number, d: number, n: number) => { const q = ball(0, 0, 0, 1, 1, 1, 14), v = q.attributes.position; for (let j = 0; j < v.count; j++) { const e = 0.8 + 0.4 * (0.5 + 0.5 * noise(v.getX(j) * 2 + n, v.getY(j) * 2 + v.getZ(j) * 1.7 + n)); v.setXYZ(j, v.getX(j) * e * a, v.getY(j) * e * b, v.getZ(j) * e * d); } q.computeVertexNormals(); const A = REG?.stone[1] ?? '#a0968a', B = REG?.stone[0] ?? '#6d655a'; m.add(q, (px, py, pz) => mix(A, B, 0.5 + noise(px * 1.4 + pz + n, py * 2) * 0.8), W(x, y, z), [0, yaw, 0]); }; blob(-3.4, 1, -1, 1.7, 2.3, 1.8, 1); blob(3.4, 1, -1, 1.7, 2.2, 1.7, 5); blob(0, 1.2, -2.6, 3.6, 2.4, 1.4, 9); blob(0, 3.1, -0.4, 5.1, 0.95, 2.7, 13); g.flora.block(off(p, yaw + P / 2, 3.4).x, off(p, yaw + P / 2, 3.4).z, 1.6); g.flora.block(off(p, yaw - P / 2, 3.4).x, off(p, yaw - P / 2, 3.4).z, 1.6); }
      if (k !== 'rock' || !i) for (let q = 0; q < 2; q++) { const v = W(q * 1.1 - 0.55, 0.05, -0.3); m.add(ball(v[0], v[1], v[2], 0.5, 0.07, 0.8, 10), mix('#4a3626', '#a08464', r()).getStyle()); }
    });
    // Stones worth jumping on, a hollow stone for pounding, and somewhere to sit.
    for (const [i, p] of this.hops.entries()) m.add(ball(...this.rel(p, 0.02), 0.62, 0.13, 0.55, 10), mix('#8a8378', '#5f594f', i / 5).getStyle()); { const p = this.rel(off(this.spot.pound, this.front - 1.2, 0.75), 0.05); m.add(ball(...p, 0.42, 0.2, 0.36, 10), '#7d766b'); m.add(ball(p[0], p[1] + 0.17, p[2], 0.17, 0.05, 0.15, 8), '#4b453d'); }
    for (const o of [0.5, 2.4, 4.3]) { const p = off(this.c, this.front + o, 2.7), a = this.rel(off(p, this.front + o + P / 2, 0.8), 0.13), b = this.rel(off(p, this.front + o - P / 2, 0.8), 0.13); m.add(loft([[...a, 0.15], [...b, 0.13]], 8), '#6d5238'); }
    { const R = this.rock, a = this.rel(R, 0.12); m.add(ball(...a, 0.85, 0.5, 0.75, 12), (px, py, pz) => mix('#a0968a', '#6d655a', 0.5 + noise(px * 1.7 + pz, py * 2.4) * 0.8)); }
    if (this.pool) m.add(ball(...this.rel(this.water, -0.02), 1.8, 0.05, 1.3, 16), '#23343a'); const o = m.build(0.3); this.group.add(o);
  }
  /** The wood pile, the rack, the hides, the bed: whatever has been done shows. */
  dress(M: Mem, b = blockAt(this.g.sky.hour)) {
    if (this.stuff) { this.group.remove(this.stuff); this.stuff.geometry.dispose(); } const m = new Mold(), n = M.store, r = rng(5), s = this.spot, f = this.front;
    for (let i = 0; i < n.wood * 3; i++) { const p = this.rel(s.pile, 0.07 + Math.floor(i / 6) * 0.12); m.add(loft([[-0.5, 0, 0, 0.05], [0.5, 0.01, 0.02, 0.045]], 6, 'z'), mix('#4a3626', '#8a6a48', r()).getStyle(), [p[0] + ((i % 6) - 2.5) * 0.11 * Math.cos(f), p[1], p[2] - ((i % 6) - 2.5) * 0.11 * Math.sin(f)], [0, f + Math.PI / 2 + (r() - 0.5) * 0.12, 0]); }
    const rack = (at: XZ, a: number, hang: (x: (u: number) => [number, number, number]) => void) => { const L = off(at, a, 1.1), R = off(at, a, -1.1), l = this.rel(L), q = this.rel(R); for (const e of [l, q]) for (const u of [-1, 1]) m.add(spike([e[0] + Math.cos(a) * 0.3 * u, e[1], e[2] - Math.sin(a) * 0.3 * u], [e[0] - Math.cos(a) * 0.08 * u, e[1] + 1.55, e[2] + Math.sin(a) * 0.08 * u], 0.04, 0, 6), '#6a4f38'); m.add(loft([[l[0], l[1] + 1.45, l[2], 0.03], [q[0], q[1] + 1.45, q[2], 0.028]], 6), '#7a5e42'); hang((u) => [l[0] + (q[0] - l[0]) * u, l[1] + (q[1] - l[1]) * u + 1.42, l[2] + (q[2] - l[2]) * u]); };
    if (n.fish + n.meat > 0) rack(s.rack, f + 0.8, (x) => { const N = Math.min(14, n.fish * 2 + n.meat * 2); for (let i = 0; i < N; i++) { const [a, b, c] = x((i + 0.7) / (N + 0.4)); if (i < n.fish * 2) m.add(loft([[a, b, c, 0.012], [a, b - 0.08, c, 0.045, 0.02], [a, b - 0.22, c, 0.05, 0.022], [a, b - 0.34, c, 0.012], [a, b - 0.4, c, 0.045, 0.006]], 6), i % 2 ? '#9aa0a0' : '#b8a184'); else m.add(loft([[a, b, c, 0.03, 0.012], [a, b - 0.2, c, 0.05, 0.014], [a, b - 0.42, c, 0.03, 0.01]], 5), i % 2 ? '#7a3226' : '#93503a'); } });
    for (let i = 0; i < Math.min(2, n.hide); i++) rack(off(s.hide, f + 1.75, 0.9 + i * 0.9), f + 1.75 + Math.PI / 2, (x) => { const a = x(0.5); m.add(ball(a[0], a[1] - 0.62, a[2], 0.05 + Math.abs(Math.sin(f + 1.75 + Math.PI / 2)) * 0.75, 0.6, 0.05 + Math.abs(Math.cos(f + 1.75 + Math.PI / 2)) * 0.75, 12), i ? '#8a6a48' : '#b89a70'); });
    for (let i = 0; i < n.root * 3; i++) { const p = this.rel(off(s.pound, i * 2.1, 0.75 + (i % 3) * 0.14), 0.05); m.add(ball(...p, 0.075, 0.05, 0.05, 6), i % 2 ? '#8a6a4c' : '#a58a68'); } for (let i = 0; i < n.stone * 5; i++) { const p = this.rel(off(s.knap, i * 2.4, 0.4 + (i % 5) * 0.16), 0.02); m.add(ball(...p, 0.05, 0.015, 0.035, 5), i % 2 ? '#3a3f45' : '#6b737c'); }
    for (let i = 0; i < n.water; i++) { const p = this.rel(off(this.c, f - 0.6 - i * 0.16, 3.4), 0.13); m.add(ball(...p, 0.13, 0.15, 0.13, 8), '#5f4630'); m.add(ball(p[0], p[1] + 0.16, p[2], 0.05, 0.07, 0.05, 6), '#3f2d1e'); }
    if (this.g.season !== 'winter') for (let i = 0; i < M.bed * 3; i++) { const a = i * 2.4, d = 0.5 + Math.sqrt(i) * 0.42, p = this.rel(off(s.dig, a, d)); for (let k = 0; k < 5; k++) m.add(spike(p, [p[0] + Math.sin(k * 1.3 + i) * 0.16, p[1] + 0.26, p[2] + Math.cos(k * 1.3 + i) * 0.16], 0.03, 0.05, 4), k % 2 ? '#5f8138' : '#7d9a48'); }
    // One small stone for every fish, in a row, and nobody is to move them.
    if (this.camp) this.camp.dress(this, m, M, b); else for (let i = 0; i < Math.max(2, n.fish * 2); i++) { const p = this.rel(off(off(s.count, f, 0.7), f + Math.PI / 2, (i - 5) * 0.17), 0.03); m.add(ball(...p, 0.05, 0.04, 0.045, 6), i % 2 ? '#d8d0bc' : '#a8a296'); }
    m.add(ball(...this.rel(s.pile, 0), 0.1, 0.02, 0.1, 5), '#4a3626'); this.stuff = m.build(0.25); this.stuff.receiveShadow = false; this.group.add(this.stuff);
  }
}

/** Small places where people live, and what they are doing there today. Off to one side of the story: nothing here ever has to be done. */
export class Village {
  site: Site | null = null; private cold: { c: XZ; o: Group } | null = null; /** What is being done together just now; the test player reads it too. */ on: { k: Job | 'sit' | 'lost' | 'work' | 'clue'; how: 'beat' | 'go' | 'hop' | 'hunt' | 'sit'; at: XZ; good: boolean } | null = null; log: string[] = [];
  private key = ''; private run = 0; private hour = -1; private b = -1; private told = 0; private bar: HTMLElement; private title = ''; private ev: 'lost' | 'row' | '' = ''; private evT = 0; private rained = false; private met = false; private quiet = false; private folk = 0;
  constructor(private g: Game) { const d = (this.bar = document.createElement('div')); d.className = 'beat hide'; d.innerHTML = '<i></i><b></b>'; g.ui.el('hud').append(d); }
  get book(): Towns { return (this.g.save.towns ??= { d: 1, t: {} }); }
  mem(id: string): Mem { if (CAMPS[id]) return (this.book.t[id] ??= { seen: 0, day: -9, names: [], sat: {}, did: [], n: 0, tale: 0, store: { wood: 0, water: 0, fish: 0, meat: 0, root: 0, hide: 0, stone: 0, ...CAMPS[id].store }, bed: 0 }); return (this.book.t[id] ??= { seen: 0, day: -9, names: [], sat: {}, did: [], n: 0, tale: 0, store: { wood: 2, water: 1, fish: 1, meat: 1, root: 1, hide: 1, stone: 1 }, bed: 4 }); }
  near(x: number, z: number, d: number) { return !!this.site && gap(this.site.c, { x, z }) < d; }
  /** A new day or place has thrown everybody out already. */
  clear() { this.run++; this.on = null; this.bar.classList.add('hide'); this.g.asks = this.g.asks.filter((a) => !a.id.startsWith('tw')); if (this.site) this.g.scene.remove(this.site.group); if (this.cold) this.g.scene.remove(this.cold.o); this.site = this.cold = null; this.key = ''; this.lent = false; }
  /* ---------- where ---------- */
  /** They come and go with the year at home. From the second summer on, that is: before that there was nobody. */
  private build() {
    const g = this.g, B = this.book, id = 'bend'; this.met = false; this.ev = ''; this.rained = false; this.b = -1; this.told = 0; B.d += 3; this.quiet = !g.save.day && !g.save.done;
    const cs = TOWNS[id].seasons, c = cs[g.season], old = Object.values(cs).find((p) => gap(p, c) > 5); if (old) this.leftover(old, c); const S = (this.site = new Site(g, id, c)), M = this.mem(id); S.fire = g.addFire(c.x, c.z); S.fire.fuel = 1e5;
    // Whatever they did while nobody was looking.
    const n = clamp(B.d - M.day, 0, 5); if (M.day > 0) for (let d = B.d - n; d < B.d; d++) { for (const [i, J] of plan(id, d, g.season).entries()) for (const j of J) this.yields(M, id, i, j, d); for (const k of Object.keys(M.store) as Stuff[]) M.store[k] = clamp(M.store[k] - 2, 0, 6); M.bed = clamp(M.bed + 1, 1, 6); } M.day = B.d; S.dress(M);
    const q = (B.d * 7 + seed(id)) % 5; if (M.seen && !this.quiet) this.ev = q === 0 ? 'lost' : q === 1 || q === 3 ? 'row' : ''; this.people(); if (!this.quiet) for (let i = 0; i < S.crew.length; i++) this.ask(i); this.log.push(`${id} ${Math.round(c.x)},${Math.round(c.z)}`);
  }
  private yields(M: Mem, id: string, i: number, j: Job, d: number) { const k = j === 'hunt' ? (luck(id, d) ? 'meat' : undefined) : GIVES[j]; if (k && (i + d) % 2 === 0) M.store[k] = clamp(M.store[k] + 1, 0, 6); if (j === 'dig') M.bed = clamp(M.bed - 0.4, 1, 6); if (j === 'tend') M.bed = clamp(M.bed + 0.6, 1, 6); }
  /** Where they were in the other half of the year. */
  private leftover(c: XZ, to: XZ) {
    const g = this.g, m = new Mold(), o = new Group(), r = rng(9), y = (p: XZ, h = 0): [number, number, number] => [p.x - c.x, ground(p.x, p.z) - ground(c.x, c.z) + h, p.z - c.z], a = Math.atan2(to.x - c.x, to.z - c.z); for (let i = 0; i < 11; i++) m.add(ball(...y(off(c, i * 0.57, 0.8), 0.06), 0.18, 0.13, 0.16, 7), '#6f675c'); m.add(ball(...y(c), 0.62, 0.05, 0.62, 12), '#26211d'); for (const u of [2.2, 3.4, 4.6]) { const p = off(c, a + u, 7); for (let i = 0; i < 5; i++) m.add(spike(y(off(p, i * 1.25, 1.2)), y(off(p, i * 1.25 + 0.3, 0.15), 1.9 + r() * 0.3), 0.045, 0.05, 5), '#7a6a56'); } for (let i = 0; i < 7; i++) m.add(ball(...y(off(c, a, 2.2 + i * 0.7), 0.05), 0.13 - i * 0.01, 0.1, 0.12, 7), i ? '#b9b0a0' : '#a8432a'); o.add(m.build(0.3)); o.position.set(c.x, ground(c.x, c.z), c.z); g.scene.add(o); this.cold = { c, o };
    let read = false; g.asks.push({ id: 'twcold', at: () => c, r: 3, label: 'Look closer', hold: 0.7, story: true, when: () => !read && !this.on, run: () => { read = true; audio.play('pick'); g.gain('track', 1); this.g.note('moved'); g.story.bark('The ash is cold, and rained on. They have taken the hides and left the poles. That means that they are coming back.'); const my = this.run; void g.story.wait(8).then(() => { if (my === this.run) g.story.bark(`Seven small stones, in a row, and the first one is red. They point ${this.compass(c, to)}. Somebody has left them for somebody.`); }); } });
  }
  /* ---------- the far places ---------- */
  /** The story has them, and nobody goes to work until it is done. */ private lent = false; private hinted = -1;
  /** Tents and all are already there, and so are the people. What they do all day is not. */
  private far() {
    const g = this.g, t = g.trip!, id = t.r.id, B = this.book, C = CAMPS[id]; this.met = this.rained = false; this.ev = ''; this.b = -1; this.told = 1; this.quiet = false; this.hinted = -1; B.d++; const S = (this.site = new Site(g, id, t.camp)), M = this.mem(id); if (M.day > 0) for (const k of Object.keys(M.store) as Stuff[]) M.store[k] = C.store[k] ? clamp(M.store[k] - 1, 1, 6) : 0; M.day = B.d;
    S.crew = t.kin().map((h, i) => this.join1(h, i)); S.dress(M); if (this.lent) return; this.loose(true); S.crew.forEach((_, i) => this.ask(i)); this.clues();
  }
  private join1(h: Hunter, i: number): Actor { return { i, id: h.pid, h, job: 'rest', leg: 0, t: 0, helped: false, held: false, home: this.g.trip!.seat(h), w: '', up: 0 }; }
  /** Everybody to the fire: something is about to happen that needs them. */
  call() { if (!CAMPS[this.g.trip?.r.id ?? '']) return; this.lent = true; const S = this.site; if (!S?.camp) return; if (this.on) { this.run++; this.on = null; this.bar.classList.add('hide'); this.g.me.pose = {}; } for (const a of S.crew) { a.held = false; this.stand(a.h); a.h.pace = CAST[a.id].pace; a.h.armed = 'none'; a.w = ''; this.g.people.hold(a.id); } }
  /** And back to whatever it was. */
  loose(jump = false) {
    this.lent = false; const S = this.site, t = this.g.trip; if (!S?.camp || !t) return; for (const h of t.kin()) if (!S.crew.some((a) => a.h === h)) { S.crew.push(this.join1(h, S.crew.length)); this.ask(S.crew.length - 1); S.crew.forEach((a) => { a.home = t.seat(a.h); }); } t.done(); for (const a of S.crew) { this.g.people.free(a.id); a.w = ''; a.job = 'mind'; } this.b = blockAt(this.g.sky.hour) + (this.g.sky.storm > 0.55 ? 10 : 0); this.turn(jump);
  }
  /** Nobody is needed for anything, and they know who you are. */
  private get open() { const S = this.site; return !S?.camp || !this.lent && !!(this.g.trip?.st.met || this.g.trip?.st.done); }
  /** What this person does with this part of the day. */
  private due(i: number): string { const S = this.site!, C = S.camp!, g = this.g, b = blockAt(g.sky.hour), d = this.book.d - (g.sky.hour < 5 ? 1 : 0), D = ((this.mem(S.id).know ?? 0) >= C.secret.clues.length ? C.since[i] : null) ?? C.days[i], L = (D?.[b] ?? (b === 6 ? 'sleep' : 'rest')).split('|'), w = L[(d + i) % L.length]; if (b === 6 && w === 'sleep') { const up = S.crew.filter((a) => kind(a.id) === 'grown'); return S.id !== 'yenisei' && up[(d + 2) % up.length]?.i === i ? 'fire' : w; } return g.sky.storm > 0.55 && b < 5 && !['fire', 'mend', 'sleep'].includes(w) ? 'rest' : w; }
  private work(a: Actor): Work | null { return this.site?.camp?.works[a.w] ?? null; }
  /** The things there are to look at from where they stand. */
  private view(a: Actor, k = 'fire'): XZ { const S = this.site!, t = this.g.trip!, w = this.g.wind.dir; return k === 'fire' ? S.c : k === 'water' ? S.water : k === 'hole' ? S.at(0, 26.7) : k === 'start' ? t.start : k === 'wind' ? { x: a.h.pos.x + w.x * 9, z: a.h.pos.z + w.z * 9 } : k === 'far' ? off(a.h.pos, S.front + Math.sin(a.t * 0.13) * 0.35, 40) : S.spot[k] ?? S.c; }
  /** Up on a rock, or on the way there. Nobody gets down in one go. */
  private height(a: Actor, dt: number, foot: XZ, top: XZ, H: number, on: boolean) { const h = a.h; a.base = foot; a.up = clamp(a.up + (on ? dt : -dt) / (a.id === 'yenisei3' && !on ? 4.5 : 2.4)); const k = a.up; h.goal = null; h.pos.x = foot.x + (top.x - foot.x) * k; h.pos.z = foot.z + (top.z - foot.z) * k; h.model.root.position.set(h.pos.x, ground(foot.x, foot.z) + (H + ground(top.x, top.z) - ground(foot.x, foot.z)) * Math.sin(k * Math.PI * 0.5), h.pos.z); }
  private labour(a: Actor, dt: number, go: (q: XZ, run?: number) => boolean) {
    const S = this.site!, W = this.work(a)!, h = a.h, p = h.pose, P = W.at.map((k) => S.spot[k] ?? S.c), mates = S.crew.filter((q) => q.w === a.w && q.i < a.i).length, cur = W.how === 'hole' && W.at.length > 1 ? P[mates % P.length] : P[Math.min(a.leg, 9) % P.length], at = mates && !(W.how === 'hole' && W.at.length > 1) ? off(cur, S.front + 1.57, 1.3 * mates) : cur, me = this.g.me, next = () => { a.leg = (a.leg + 1) % P.length; a.t = 0; h.down = false; h.crouch = false; p.work = 0; p.reach = false; }, face = this.view(a, W.face);
    if (h.goal && h.down) h.down = false; const up = !!W.light && a.t % 16 > 12.5;
    switch (W.how) {
      case 'sit': if (go(at)) { p.sit = true; h.face = W.face ? face : S.c; p.work = up ? 0 : W.beat ?? 0; p.reach = up; if (W.hand !== undefined) p.point = a.t % W.stay! < 3 || me.dist(h.pos) < 6 && !me.pose.sit && a.t % 5 < 2.5 ? W.hand : null; } else a.t = 0; break;
      case 'stand': if (go(at)) { h.face = a.w === 'bowl' ? S.c : face; p.sit = false; h.crouch = a.w === 'listen' || a.w === 'herd' ? a.t % 21 < 11 : false; p.work = W.beat && a.t % 7 < 4 ? W.beat : 0; p.point = W.hand !== undefined && (a.t % 13 < 7 || a.w.startsWith('hold')) ? W.hand : null; if (P.length > 1 && a.t > (W.stay ?? 30)) next(); } else a.t = 0; break;
      case 'bend': if (go(at)) { h.face = W.face ? face : cur; h.crouch = true; p.carry = false; p.work = W.beat ?? 1.6; if (P.length > 1 && a.t > (W.stay ?? 12)) { next(); if (W.carry) p.carry = true; } } else a.t = 0; break;
      case 'lie': if (h.down) { if (a.t > (W.stay ?? 20)) next(); } else if (go(at)) { h.goal = null; h.down = true; a.t = 0; } else a.t = 0; break;
      case 'hole': if (go(at)) { h.face = face; h.crouch = a.w === 'hole' || a.t % 19 < 9; h.armed = 'spear'; h.spears = 1; h.drawn = true; p.point = W.hand !== undefined && a.i === 0 && a.t % 17 < 9 ? W.hand : null; if (a.w === 'fish' && a.i === 1 && a.t % 24 > 19) { h.face = off(h.pos, S.front + 1.2, 40); h.crouch = false; } else if (a.t > 9 + a.i * 3 && a.w === 'fish') { a.t = 9.01; if (Math.random() < dt * 0.12) { h.jabT = 0; a.t = 0; } } } else { a.t = 0; h.armed = 'none'; h.spears = 0; } break;
      case 'fetch': { const to = P[1]; if (a.leg === 0) { if (go(at)) { a.leg = 1; a.t = 0; h.face = a.w === 'water' ? S.water : at; } } else if (a.leg === 1) { h.crouch = true; p.work = a.w === 'water' ? 1.4 : 2.4; if (a.t > 7) { a.leg = 2; h.crouch = false; p.work = 0; p.carry = true; } } else if (a.leg === 2) { if (go(to)) { a.leg = 3; a.t = 0; p.carry = false; p.reach = true; } } else if (a.t > 3) { p.reach = false; if (a.t > 8) a.leg = 0; } break; }
      case 'pace': { p.sit = false; p.carry = a.w === 'lamp'; if (go(at)) { h.face = face; if (a.t > (W.stay ?? 5)) next(); } else a.t = 0; break; }
      case 'serve': { const L = S.crew.filter((q) => q !== a && !q.h.down && q.up <= 0 && gap(q.h.pos, S.c) < 16), q = L[a.leg % Math.max(1, L.length)]; p.sit = false; if (!q) { if (go(at)) h.face = S.c; break; } const d = h.dist(q.h.pos); if (d > 1.5) { h.goal = { x: q.h.pos.x, z: q.h.pos.z, r: 1.2 }; p.reach = false; a.t = 0; } else { h.goal = null; h.face = q.h.pos; p.reach = a.t < 2.4; if (a.t > 3.4) { a.leg++; a.t = 0; p.reach = false; } } break; }
      case 'circle': { p.sit = false; const q = me.dist(S.c) < 15 && me.speed < 1 ? me : S.crew[(this.book.d + Math.floor(a.t / 40)) % S.crew.length].h, o = q === h ? S.crew[0].h : q, u = Math.atan2(h.pos.x - o.pos.x, h.pos.z - o.pos.z) + 0.6; if (h.dist(o.pos) > 5) go(o.pos); else if (a.t % 19 < 12) h.goal = { ...off(o.pos, u, 1.9), r: 0.3 }; else { h.goal = null; h.face = o.pos; } break; }
      case 'climb': { const k = W.at[0], top = S.spot[k + 'Top'], H = k === 'climb' ? 3.3 : 1.72; if (a.up <= 0 && !go(cur)) break; this.height(a, dt, cur, top, H, true); if (a.up >= 1) { h.face = face; p.sit = k === 'ledge'; p.point = k === 'climb' && a.t % 23 > 18 ? -0.1 : null; } else { h.face = top; p.reach = true; } if (a.up >= 1) p.reach = false; break; }
    }
    if (S.sled) { const q = a.w === 'sledge' ? a : S.crew.some((c) => c.w === 'sledge') ? null : undefined; if (q) { const s = S.sled, x = h.pos.x - S.c.x, z = h.pos.z - S.c.z, dx = x - s.position.x, dz = z - s.position.z, d = Math.hypot(dx, dz); if (d > 1.5) { s.position.x += dx * (1 - 1.5 / d); s.position.z += dz * (1 - 1.5 / d); s.rotation.y = Math.atan2(dx, dz); } if (d > 8) { s.position.x = x; s.position.z = z - 1.5; } } }
  }
  /** Do it with them, for as long as it takes. */
  private async toil(a: Actor) {
    const g = this.g, S = this.site!, M = this.mem(S.id), W = this.work(a)!, Y = W.play!, w = a.w, inv = g.save.inv; let done = false;
    await this.with('work', [a], async (my) => {
      let q = 0; const on = this.on!, m = g.me, h = a.h; h.goal = null; if (Y.k === 'beat') { this.bench(a); q = await this.beat(my, [Y.n, Y.speed, Y.wide], Y.press); }
      if (Y.k === 'wait') q = await this.fish(my, Y); if (Y.k === 'fetch') { h.pace = CAST[a.id].pace; q = await this.fetch(my, a, w === 'water' ? 'water' : 'wood', { ...Y, from: S.spot[W.at[0]], to: S.spot[W.at[1]] }); }
      if (Y.k === 'still') { on.how = 'go'; on.at = off(h.pos, Math.atan2(S.c.x - h.pos.x, S.c.z - h.pos.z), 1.5); this.goal(Y.t, 'Go and be next to them'); await this.until(() => m.dist(on.at) < 2.6 || h.dist(m.pos) < 2.6, my); on.how = 'sit'; if (W.how === 'lie') { m.crouch = true; } let quiet = 0, moved = 0, last = g.clockwork; this.goal(Y.t, Y.sub); await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; if (m.speed < 0.4) quiet += dt; else moved += dt; return quiet > Y.sec; }, my); g.story.bark(Y.see); await this.wait(2.6 + Y.see.length * 0.055, my); q = moved < 0.4 ? 1 : moved < 1.6 ? 0.6 : 0.2; }
      if (Y.k === 'tour') q = await this.tour(my, a, Y);
      on.how = 'sit'; g.me.pose = {}; done = true; a.helped = true; const good = q > 0.95, n = this.nameOf(a.i), t = W.done![good ? 0 : q > 0.45 ? 1 : 2].replaceAll('{n}', n); g.people.recall(a.id, w); M.n++; if (!M.did.includes(w)) M.did.push(w); this.log.push(`${S.id} ${w} ${q.toFixed(2)}`); audio.play(good ? 'found' : 'pick', 0.7); this.goal(''); g.story.bark(t[0].toUpperCase() + t.slice(1)); if (W.give && q > 0.45 && M.store[W.give] > 0) { M.store[W.give] = clamp(M.store[W.give] + 1, 0, 6); S.dress(M); }
      if (w === 'water') { inv.water = SKINS; g.body.drink(60); } if (good) switch (W.gain) { case 'food': g.road.gain({ cooked: 1 }); break; case 'wood': g.road.gain({ wood: 2 }); break; case 'stone': g.road.gain({ stone: 1 }); break; case 'warm': g.warm = 100; break; case undefined: break; default: g.gain(W.gain, 2); } g.gain('tongue', 1); g.note('away');
      await this.wait(2.4 + t.length * 0.055, my); const nm = this.name(a.i); if (nm) { g.story.bark(nm); await this.wait(4, my); }
    }); if (done) a.helped = true;
  }
  /** From one to the next, with something small to do at each. */
  private async tour(my: number, a: Actor, Y: Extract<NonNullable<Work['play']>, { k: 'tour' }>) {
    const g = this.g, S = this.site!, on = this.on!, m = g.me, h = a.h, folk = S.crew.filter((q) => q !== a && !q.h.down && q.up <= 0 && gap(q.h.pos, S.c) < 40).slice(0, 4), round = Y.at === 'round', a0 = Math.atan2(m.pos.x - h.pos.x, m.pos.z - h.pos.z), L: (() => XZ)[] = Y.at === 'people' ? folk.map((q) => () => q.h.pos) : round ? [1.3, 2.6, 3.9, 5.2, 6.4].map((u) => () => off(h.pos, a0 + u, 2)) : (Y.at as string[]).map((k) => () => S.spot[k]); let ran = 0; on.how = 'go'; h.pose = {}; if (round) h.goal = null;
    for (const [i, f] of L.entries()) { let ok = false, last = g.clockwork; this.goal(Y.t, Y.press ? `${Y.sub} (${i + 1} of ${L.length})` : Y.sub, f); on.at = f(); if (Y.press) g.asks.push({ id: 'twgo', at: f, r: 2.2, label: Y.press, hold: 0.5, story: true, run: () => { ok = true; audio.play('pick', 0.5); } }); await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; on.at = f(); if (m.speed > 4) ran += dt; if (!round && a.w !== 'cook' && a.w !== 'count') { const p = f(), n = off(p, 1, 1.4); h.goal = h.dist(n) > 1 ? { ...g.people.step(h, dt, n), r: 0.7 } : null; } else h.face = m.pos; return ok || !Y.press && m.dist(f()) < (round ? 0.95 : 2.2); }, my); g.asks = g.asks.filter((q) => q.id !== 'twgo'); }
    h.goal = null; return ran < 1 ? 1 : ran < 5 ? 0.6 : 0.2;
  }

  /* ---------- the one thing there is to find out ---------- */
  /** The next thing that could be noticed, if this is the moment for it. */
  private clue(): Clue | null { const S = this.site, C = S?.camp; if (!S || !C || !this.open || this.on) return null; const M = this.mem(S.id), q = C.secret.clues[M.know ?? 0], h = this.g.sky.hour; if (!q || q.later && this.book.d - (h < 5 ? 1 : 0) <= (M.kd ?? -9)) return null; if (q.hours && !(q.hours[0] < q.hours[1] ? h >= q.hours[0] && h < q.hours[1] : h >= q.hours[0] || h < q.hours[1])) return null; const a = q.who === undefined ? null : S.crew[q.who]; if (q.who !== undefined && (!a || a.held || this.g.people.held(a.id) || a.job === 'sleep')) return null; if (q.w && !(a ? a.w === q.w && a.h.speed < 0.5 : S.crew.some((c) => c.w === q.w && c.h.speed < 0.5))) return null; return q; }
  private spotOf(q: Clue): XZ { const S = this.site!; return q.at ? S.spot[q.at] : S.crew[q.who!].h.pos; }
  private clues() {
    const g = this.g, S = this.site!, C = S.camp!, id = S.id; const ok = () => !g.road.card && !g.foeNear(g.me.pos, 25) && !g.hunts.now;
    C.secret.clues.forEach((q, i) => g.asks.push({ id: 'twclue' + i, at: () => this.spotOf(q), r: q.r ?? 2.7, hold: q.hold ?? 0.6, label: q.label, story: true, when: () => (this.mem(id).know ?? 0) === i && this.clue() === q && ok(), run: () => { void this.learn(q, i); } }));
    // There is no hurry here, and it is all right to stay until something else is going on.
    g.asks.push({ id: 'twstay', at: () => S.c, r: 2.3, hold: 1.4, story: true, label: () => `Stay here until ${['it is properly light', 'the middle of the day', 'the afternoon', 'the light starts to go', 'the evening', 'it is dark', 'the morning'][blockAt(g.sky.hour)]}`, when: () => this.open && !this.on && ok() && !g.road.hush && !g.wiping && !!g.trip!.st.done && !!g.trip!.st.old && g.me.speed < 0.3, run: () => { void this.stay(); } });
  }
  private async learn(q: Clue, i: number) {
    const g = this.g, S = this.site!, M = this.mem(S.id), C = S.camp!, who = q.who === undefined ? [] : [S.crew[q.who]]; let heard = 0;
    await this.with('clue', who, async (my) => { const m = g.me, a = who[0]; if (a) { a.h.goal = null; if (!a.h.down && a.up <= 0 && a.h.pose.sit) this.bench(a); else m.yaw = m.yawTo(a.h.pos); } else m.yaw = m.yawTo(this.spotOf(q)); this.goal(q.label, 'There is no hurry'); if (a?.h.down) m.crouch = true; let out = 0, last = g.clockwork; for (const t of q.say) { g.story.bark(t); heard++; const e = g.clockwork + 2.6 + t.length * 0.058; await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; out = this.up() ? out + dt : 0; return g.clockwork > e || out > 0.6; }, my); if (out > 0.6 && heard > 1) break; } this.goal(''); });
    if (!heard || (M.know ?? 0) !== i || this.site !== S) return; M.know = i + 1; M.kd = this.book.d - (g.sky.hour < 5 ? 1 : 0); this.hinted = blockAt(g.sky.hour); this.log.push(`${S.id} clue ${i + 1} of ${C.secret.clues.length}`); g.gain('track', 1); audio.play('found', 0.6);
    if (M.know >= C.secret.clues.length) { for (const k of C.secret.who) { const a = S.crew[k]; if (a) g.people.recall(a.id, C.secret.mem); } M.n += 2; g.ui.found(C.secret.name, '', ''); g.gain('tongue', 3); g.note('away'); } S.dress(M); g.keep();
  }
  /** Some of the day goes by, with them in it. Everybody has got to where they would have got to. */
  private async stay() {
    const g = this.g, s = g.story, S = this.site!, [t, sub] = g.ui.asked, at = g.target, b = blockAt(g.sky.hour), my = ++this.run; await s.pass(['The fire is fed, and somebody hands them something, and nobody asks when they are going.', 'It gets dark at the edges first. They are given the warm side.', 'They sleep, and somebody puts a skin over them, and it is not clear who.'][b === 6 || b === 5 ? 2 : b === 4 ? 1 : 0], () => { const h0 = g.sky.hour, h = [7.2, 10.2, 13.2, 16.2, 19.2, 21.7, 5.2][b]; g.sky.hour = h; if (h < h0 && h0 > 12) this.book.d++; this.hour = h; this.taleT = 0; g.warm = 100; g.food = Math.max(g.food, 70); g.body.drink(60); for (const q of g.party()) q.hp = q.maxHp; this.b = blockAt(h); if (this.site === S) { this.turn(true); S.dress(this.mem(S.id)); } });
    s.play(); if (my !== this.run) return; g.ui.goal(t, sub); g.target = at; g.keep(); this.log.push(`${S.id} stayed`);
  }
  /** Once in each part of the day, if there is something they might want to know. */
  private hint() { const g = this.g, S = this.site!, M = this.mem(S.id), k = M.know ?? 0, L = S.camp!.secret.clues, b = blockAt(g.sky.hour); if (!k || k >= L.length || b === this.hinted || g.me.dist(S.c) > 16 || !g.story.quiet || !this.open || this.clue() || g.clockwork < this.evT) return; this.hinted = b; g.story.bark(L[k - 1].hint); }
  /** The herd that lives here. It goes off if it is bothered, and it comes back when nobody is looking. */
  private herd() { const g = this.g, S = this.site!, H = S.camp!.herd; if (!H || g.road.hush || g.hunts.now || !g.wild) return; const p = S.spot[H.at], d = g.me.dist(p); if (d < 112 || d > 205 || this.beasts.filter((a) => g.animals.includes(a) && !a.dead).length > 1) return; this.beasts = this.beasts.filter((a) => g.animals.includes(a)); while (this.beasts.length < H.n) { const i = this.beasts.length, a = g.spawn(H.kind, 'prey', p.x + Math.sin(i * 1.9) * 6, p.z + Math.cos(i * 1.9) * 6); a.home.set(p.x, 0, p.z); this.beasts.push(a); } }
  private beasts: Animal[] = []; private herdT = 0;

  private compass(a: XZ, b: XZ) { return ['down the valley, where the sun is at midday', 'to where the sun comes up', 'up the valley, away from the sun', 'to where the sun goes down'][Math.round(((Math.atan2(b.x - a.x, b.z - a.z) + TAU) % TAU) / (TAU / 4)) % 4]; }

  /* ---------- who, and doing what ---------- */
  private nameOf(i: number) { const p = CAST[this.site!.crew[i].id]; return this.mem(this.site!.id).names.includes(p.id) ? p.name : p.who; }
  /** Everybody, where their day has got to. This happens once, before anything can be seen; from then on they walk. */
  private people() {
    const S = this.site!, g = this.g, L = [...crewOf(S.id), 'haro']; S.crew = L.map((id, i) => ({ i, id, h: g.people.body(id, S.c), job: 'rest', leg: 0, t: 0, helped: false, held: false, home: off(S.c, S.front + 0.5 + i * (TAU / L.length), 2.25), w: '', up: 0 })); this.b = -1; this.turn(true);
    const kid = S.crew.find((a) => a.id === 'wen')!; if (this.ev === 'lost') { const p = this.nook(); kid.held = true; kid.h.put(p.x, p.z); kid.h.pose = { sit: true }; }
    const old = S.crew.find((a) => a.id === 'haro')!; if (this.fair()) { old.h.put(S.rock.x, S.rock.z, Math.atan2(-S.rock.x, -S.rock.z)); old.h.pose = { sit: true }; }
  }
  private nook() { const S = this.site!; return this.g.road.dry(off(S.c, S.front + 1.9 + (this.book.d % 3) * 0.8, 36)); }
  /** Weather for being carried up to a rock in. */
  private fair() { const g = this.g, h = g.sky.hour; return h > 9.5 && h < 16.5 && g.sky.storm < 0.45 && g.season !== 'winter'; }
  jobOf(i: number): Job { const S = this.site!, g = this.g, b = blockAt(g.sky.hour), d = this.book.d - (g.sky.hour < 5 ? 1 : 0), n = crewOf(S.id).length; if (i >= n) return b === 6 ? 'sleep' : 'rest'; if (b === 6) return i === (d + 2) % n ? 'fire' : 'sleep'; const j = plan(S.id, d, g.season)[i][b]; return g.sky.storm > 0.55 && OUT.includes(j) ? 'rest' : j; }
  private place(a: Actor): XZ { const S = this.site!, j = a.job; if (S.camp) { const W = this.work(a); if (W) return S.spot[W.at[0]] ?? S.c; if (j === 'sleep' && S.id === 'lena') { const y = (a.i / 7) * TAU + 0.6; return off(S.c, y, 10.7); } if (j === 'sleep') { const k = a.i % 3, y = (k / 3) * TAU + 0.6; return off(off(S.c, y, 7.3), y + Math.PI / 2, a.i < 3 ? 0 : a.i % 2 ? 0.55 : -0.55); } return j === 'hunt' ? S.spot.hunt : a.home; } if (j === 'sleep') { const k = a.i % 3, y = S.front + Math.PI + [0, 0.85, -0.85][k]; return off(off(S.c, y, 8.3), y + Math.PI / 2, a.i < 3 ? 0 : a.i < 6 ? 0.55 : -0.55); } if (a.id === 'bem' && j === 'rest') return S.edge(0.5, -3); const p = S.spot[j] ?? a.home; return j in S.spot ? off(p, S.front + a.i * 1.9, a.i % 2 ? 1.25 : 0.55) : p; }
  /** The day turns over from one thing to the next. */
  private turn(jump = false) {
    if (this.site!.camp) { if (this.lent) return; const S = this.site!, P = this.g.people; for (const a of S.crew) { if (a.held || P.held(a.id)) continue; const w = this.due(a.i), h = a.h, own = COMMON.includes(w), W = own ? null : S.camp!.works[w]; if (!jump && w === a.w) continue; const was = a.w; a.w = w; a.job = (own ? w : 'work') as Job; a.leg = 0; a.t = 0; a.helped = false; this.stand(h); h.armed = 'none'; h.spears = 0; h.drawn = false; h.pace = CAST[a.id].pace * (W?.slow ?? 1); if (jump) { const p = this.place(a); a.up = 0; h.put(p.x, p.z, S.front); if (W?.how === 'climb') a.up = 1; if (w === 'sleep' || W?.how === 'lie') h.down = true; if (w === 'hunt') a.leg = 1; } else if (was === 'hunt' && luck(S.id, this.book.d)) h.pose.carry = true; } return; }
    const S = this.site!, P = this.g.people; for (const a of S.crew) { if (a.held || P.held(a.id) || a.id === 'haro' && !jump) continue; const j = this.jobOf(a.i), was = a.job; if (!jump && j === was) continue; const h = a.h; if (h.pose.carry && P.riding(S.crew[S.crew.length - 1].h) === h) continue; a.job = j; a.leg = 0; a.t = 0; a.helped = false; this.stand(h); h.armed = 'none'; h.spears = 0; h.drawn = false;
      if (jump) { const p = this.place(a); h.put(p.x, p.z, S.front); a.leg = j === 'hunt' ? 1 : 0; } else if (was === 'hunt') { if (luck(S.id, this.book.d)) h.pose.carry = true; else if (this.folk++ % 3 === 0 && this.g.me.dist(S.c) < 25 && !this.quiet) this.g.story.bark(DONE.hunt.bad[0]); } }
  }
  private stand(h: Hunter) { h.pose = {}; h.crouch = false; h.down = false; h.goal = null; h.face = null; }
  /** He is carried up to his rock when the sun is out, and carried down again. */
  private carried(a: Actor, dt: number) {
    const S = this.site!, P = this.g.people, h = a.h, u = S.crew.find((q) => q.id === 'ubb')!, to = this.fair() ? S.rock : a.home, on = P.riding(h); a.t += dt;
    if (on) { if (u.h.dist(to) > 1.3) u.h.goal = { ...to, r: 0.9 }; else { P.off(h, 0.01); P.place2(h, to, to === S.rock ? Math.atan2(-to.x, -to.z) : h.yawTo(S.c)); u.h.goal = null; u.h.pose = {}; u.leg = 0; a.t = 0; } return; }
    if (h.dist(to) < 2) { const sleep = this.jobOf(a.i) === 'sleep'; h.pose.sit = true; h.face = to === S.rock ? null : S.c; h.pose.point = to === S.rock && Math.sin(a.t * 0.11) > 0.93 ? -0.05 : null; h.model.talk = !sleep && Math.sin(a.t * 0.3) > 0.7 ? 0.3 : 0; if (to === S.rock) h.model.root.position.y = h.pos.y + 0.5; return; }
    h.pose.sit = true; if (u.held || P.held('ubb') || a.t < 3) return; if (u.h.dist(h.pos) > 1) { this.stand(u.h); u.h.goal = { x: h.pos.x, z: h.pos.z, r: 0.8 }; } else P.ride(h, u.h);
  }
  private act(a: Actor, dt: number) {
    const S = this.site!, g = this.g, h = a.h, p = h.pose; if (a.held || g.people.held(a.id)) { if (S.camp && a.up > 0 && !a.held) { const k = a.i === 3 ? 'ledge' : 'climb'; this.height(a, dt, S.spot[k], S.spot[k + 'Top'], k === 'climb' ? 3.3 : 1.72, false); } else if (a.up > 0) { const k = this.work(a)?.at[0] ?? 'climb'; this.height(a, 0, S.spot[k], S.spot[k + 'Top'], k === 'climb' ? 3.3 : 1.72, true); } return; } if (a.id === 'haro') { this.carried(a, dt); return; } if (a.id === 'ubb') { const o = S.crew[S.crew.length - 1], to = this.fair() ? S.rock : o.home; if (g.people.riding(o.h) || (o.h.dist(to) >= 2 && !g.people.held('haro') && o.t >= 3)) return; } a.t += dt; const at = this.place(a), go = (q: XZ, run = a.id === 'dovo' ? 4.4 : undefined) => { if (h.dist(q) > 0.9) { if (!h.goal) h.goal = { x: q.x, z: q.z, r: 0.6, run }; if (S.camp) { const e = h.dist(q) > 11 ? this.g.people.step(h, dt, q) : q; h.goal = { x: e.x, z: e.z, r: 0.6, run }; } return false; } return true; }, fire = S.c;
    if (S.camp && a.up > 0 && this.work(a)?.how !== 'climb') { const k = a.i === 3 ? 'ledge' : 'climb'; this.stand(h); this.height(a, dt, S.spot[k], S.spot[k + 'Top'], k === 'climb' ? 3.3 : 1.72, false); return; }
    if (S.camp && a.job === 'eat' && S.id === 'yenisei' && a.t < 26 && go(at)) { p.sit = false; h.face = fire; return; } // As straight as a pillar, for the ones who are not here.
    if (a.job === 'work') { this.labour(a, dt, go); if (h.goal && (p.sit || h.crouch) && h.dist(h.goal) > 0.9) { p.sit = false; h.crouch = false; p.work = 0; } return; }
    switch (a.job) {
      case 'hunt': if (go(off(S.spot.hunt, a.i * 2 + Math.floor(a.t / 40), 5 + a.leg * 3))) { h.armed = 'spear'; h.spears = 1; h.drawn = true; h.crouch = a.t % 18 < 11; h.face = off(h.pos, S.front - 1.6 + Math.sin(a.t * 0.2) * 0.8, 6); } break;
      case 'sleep': if (go(at)) { h.down = true; h.goal = null; } break;
      case 'line': if (go(at)) { p.sit = true; h.face = fire; p.work = 2.2; } break;
      case 'count': if (go(at)) { h.face = off(S.spot.count, S.front, 3); if (a.t % 22 < 12) { p.sit = true; p.work = 1.3; } else { p.sit = false; p.work = 0; const q = off(S.spot.count, S.front + Math.PI / 2, Math.sin(a.t * 0.5) * 0.9); h.goal = { ...q, r: 0.4 }; } } break;
      case 'water': case 'wood': { const Q = a.job === 'water' ? S.spot.water : at; if (a.leg === 0) { if (go(Q)) { a.leg = 1; a.t = 0; h.face = a.job === 'water' ? S.water : at; } } else if (a.leg === 1) { h.crouch = true; p.work = a.job === 'water' ? 1.4 : 2.4; if (a.t > 7) { a.leg = 2; h.crouch = false; p.work = 0; p.carry = true; } } else if (a.leg === 2) { if (go(a.job === 'water' ? off(fire, S.front - 0.6, 3.1) : S.spot.pile)) { a.leg = 3; a.t = 0; p.carry = false; p.reach = true; } } else if (a.t > 3) { p.reach = false; if (a.t > 9) { a.leg = 0; } } break; }
      case 'play': { const k = Math.floor((g.clockwork + a.i * 1.4) / 2.1) % 5; if (!h.goal) { const q = S.hops[k]; if (h.dist(q) > 0.5) { h.goal = { ...q, r: 0.35, run: a.id === 'wen' ? 2.8 : 3 }; if (h.dist(q) < 4) h.hopIn = 0.12; } } break; }
      case 'fish': if (go(at)) { h.face = S.water; h.armed = 'spear'; h.spears = 1; h.drawn = true; if (a.t > 6 + a.i) { a.t = 0; h.jabT = 0; } } break;
      case 'dig': case 'tend': if (go(at)) { h.face = S.spot.dig; h.crouch = true; p.work = a.job === 'dig' ? 2.6 : 1.5; } break;
      case 'snare': { const q = off(S.spot.snare, a.leg * 2.1 + a.i, 6); if (go(q)) { h.crouch = true; p.work = 1.6; if (a.t > 14) { a.t = 0; a.leg = (a.leg + 1) % 3; h.crouch = false; p.work = 0; } } break; }
      case 'fire': if (go(off(fire, S.front + 1.9, 1.35))) { h.face = fire; h.crouch = a.t % 24 < 9; p.work = h.crouch ? 1.8 : 0; if (!h.crouch) p.sit = true; else p.sit = false; } break;
      default: if (go(at)) { p.carry = false; p.sit = true; h.face = a.id === 'bem' && a.job === 'rest' ? S.water : a.job === 'eat' || a.job === 'rest' || a.job === 'mind' ? fire : S.spot[a.job]; if (a.id === 'oru' && g.me.dist(h.pos) < 5 && !a.helped) a.home = off(S.c, S.front + 1.15, 2.3); if (a.id === 'sall' && a.job === 'rest') p.work = 0.8; p.work = ({ knap: 5, pound: 4, hide: 2.8, eat: 0.9 } as Partial<Record<Job, number>>)[a.job] ?? 0; if (['eat', 'rest', 'mind'].includes(a.job) && Math.random() < dt * 0.06) h.model.talk = 1.5; }
    }
    if (h.goal && (p.sit || h.crouch) && h.dist(h.goal) > 0.9) { p.sit = false; h.crouch = false; p.work = 0; }
  }
  /* ---------- the player among them ---------- */
  private can(a: Actor) { const j = a.job; if (j === 'work') { const W = this.work(a); return !a.helped && !!W?.play && !!W.with && (a.h.speed < 0.4 || !['stand', 'sit', 'climb', 'hole'].includes(W.how)); } if (a.id === 'haro' || a.helped || !JOIN[j]) return false; if (j === 'hunt') return !this.g.hunts.now && this.g.duo && !!this.g.ui.asked[0]; return a.h.speed < 0.4 || j === 'play' || j === 'water' || j === 'wood'; }
  private ask(i: number) {
    const S = this.site!, g = this.g, a = S.crew[i]; g.asks.push({ id: 'tw' + i, at: () => a.h.pos, r: 2.5, hold: 0.5, story: true, when: () => !this.on && !this.ev && this.open && !(S.camp && this.clue()?.who === i) && !a.held && !g.people.held(a.id) && a.job !== 'sleep' && (!a.h.down || a.job === 'work') && !g.road.card && !g.foeNear(g.me.pos, 25) && !g.hunts.now && !g.people.riding(a.h), label: () => (this.can(a) ? `${this.work(a)?.with ?? JOIN[a.job]} ${this.nameOf(i)}` : `Sit down with ${this.nameOf(i)}`), run: () => { if (this.can(a)) void (a.job === 'work' ? this.toil(a) : this.join(a)); else void this.sit(a); } });
  }
  /** What the day was asking for, before this, or while this was going on. It is put back afterwards. */
  private kept: { t: string; sub: string; at: (() => XZ | null) | null } | null = null;
  private goal(t: string, sub = '', at: (() => XZ | null) | null = null) { const [t0, s0] = this.g.ui.asked; if (t0 !== this.title) this.kept = t0 ? { t: t0, sub: s0, at: this.g.target } : null; this.title = t; this.g.ui.goal(t, sub); this.g.target = at; }
  private async until(f: () => boolean, my: number, reach = 60) { const g = this.g, S = this.site; reach = Math.max(reach, S?.wide ?? 0); await g.story.until(() => my !== this.run || g.wiping || !S || g.me.dist(S.c) > reach || f()); if (my !== this.run || g.wiping || !S || g.me.dist(S.c) > reach) throw new Off(); }
  private async wait(s: number, my: number) { const t = this.g.clockwork + s; await this.until(() => this.g.clockwork >= t, my); }
  /** Whatever it is, do it, and then put everything back the way it was. */
  private async with(k: NonNullable<Village['on']>['k'], who: Actor[], f: (my: number) => Promise<void>) {
    const g = this.g; if (this.on || !this.site) return; const my = ++this.run, hush = g.road.hush, m = g.me, crew = this.site.crew; this.on = { k, how: 'sit', at: (who[0]?.h ?? m).pos, good: false }; g.road.hush = true; for (const a of who) { a.held = true; this.g.people.hold(a.id); } this.title = '\0'; this.kept = null;
    try { await f(my); } catch (e) { if (!(e instanceof Off)) throw e; }
    if (this.site?.crew !== crew) return; for (const a of who) { a.held = false; a.t = 0; a.leg = 0; this.g.people.free(a.id); } if (my !== this.run) return; this.on = null; this.bar.classList.add('hide'); g.asks = g.asks.filter((a) => a.id !== 'twgo'); m.pose = {}; if (g.mate.pose.sit) g.mate.pose = {}; g.road.hush = hush; if (g.ui.asked[0] === this.title) { const q = this.kept as Village['kept']; g.ui.goal(q?.t ?? '', q?.sub ?? ''); g.target = q?.at ?? null; } this.b = -1; g.keep();
  }
  private bench(a: Actor) { const g = this.g, m = g.me, d = off(a.h.pos, a.h.yaw + 1.3, 1.25); m.put(d.x, d.z, Math.atan2(a.h.pos.x + Math.sin(a.h.yaw) * 1.5 - d.x, a.h.pos.z + Math.cos(a.h.yaw) * 1.5 - d.z)); m.pose = { sit: true }; m.crouch = false; }
  private up() { const s = this.g.input.stick; return Math.hypot(s.x, s.y) > 0.6; }
  private say(k: string, q: number, i: number) { const D = DONE[k] ?? DONE.fire, n = this.nameOf(i), t = any(q > 0.95 ? D.good : q > 0.45 ? D.ok : D.bad).replaceAll('{n}', n); this.g.story.bark(t[0].toUpperCase() + t.slice(1)); return n; }
  private name(i: number) { const M = this.mem(this.site!.id), p = CAST[this.site!.crew[i].id]; if (M.names.includes(p.id)) return ''; M.names.push(p.id); return NAMED[(M.names.length - 1 + seed(this.site!.id)) % NAMED.length].replaceAll('{n}', p.name); }

  private async join(a: Actor) {
    const g = this.g, S = this.site!, M = this.mem(S.id), j = a.job, inv = g.save.inv; let done = false;
    await this.with(j, S.crew.filter((q) => q === a || (j === 'play' && q.job === 'play')), async (my) => {
      let q = 0; a.h.goal = null; const on = this.on!;
      if (j === 'knap' || j === 'pound' || j === 'hide' || j === 'fire' || j === 'line') { a.h.pose = { sit: true, work: { knap: 5, pound: 4, hide: 2.8, fire: 1.4, line: 2.2 }[j] }; this.bench(a); q = await this.beat(my, { knap: [3, 2.7, 0.17], pound: [4, 2.2, 0.26], hide: [3, 1.7, 0.2], fire: [3, 1.3, 0.24], line: [4, 1.5, 0.22] }[j] as [number, number, number], { knap: 'Hit it', pound: 'Down', hide: 'Pull', fire: 'Blow', line: 'Twist' }[j]); }
      if (j === 'fish') q = await this.fish(my); if (j === 'play') q = await this.hop(my, a); if (j === 'dig' || j === 'tend') q = await this.dig(my);
      if (j === 'water' || j === 'wood') q = await this.fetch(my, a, j); if (j === 'hunt') { q = await this.hunt(my); }
      on.how = 'sit'; g.me.pose = {}; done = true; a.helped = true; g.people.recall(a.id, j); const good = q > 0.95; M.n++; if (!M.did.includes(j)) M.did.push(j); this.log.push(`${S.id} ${j} ${q.toFixed(2)}`); audio.play(good ? 'found' : 'pick', 0.7); this.goal(''); this.say(j === 'tend' ? 'dig' : j, q, a.i); const k = j === 'hunt' ? 'meat' : GIVES[j]; if (k && q > 0.45) { M.store[k] = clamp(M.store[k] + 1, 0, 6); S.dress(M); }
      if (j === 'water') { inv.water = SKINS; g.body.drink(60); } if (good) { if (j === 'knap') g.road.gain({ stone: 1 }); if (j === 'wood') g.road.gain({ wood: 2 }); if (j === 'fish' || j === 'pound' || j === 'dig' || j === 'tend') g.road.gain({ cooked: 1 }); if (j === 'fire') g.gain('fire', 2); if (j === 'play') { g.warm = 100; g.gain('wind', 2); } if (j === 'hide') g.warm = 100; } g.gain('tongue', 1); g.note({ dig: 'tending', tend: 'tending', pound: 'pounding' }[j as 'dig'] ?? 'round');
      await this.wait(5.5, my); const t = this.name(a.i); if (t) { g.story.bark(t); await this.wait(4, my); }
    }); if (done) a.helped = true;
  }
  /** A mark goes to and fro. Press when it is in the warm part. */
  private async beat(my: number, [n, speed, wide]: [number, number, number], label: string) {
    const g = this.g, on = this.on!, i = this.bar.children[0] as HTMLElement, b = this.bar.children[1] as HTMLElement; let hit = 0; on.how = 'beat'; await this.wait(0.6, my); this.bar.classList.remove('hide');
    for (let k = 0; k < n; k++) { const lo = 0.18 + Math.random() * (0.64 - wide); let v = 0, t = 0, press = false, out = 0; i.style.left = lo * 100 + '%'; i.style.width = wide * 100 + '%'; i.className = ''; this.goal(`${label} when it is in the warm part`, `${k + 1} of ${n}`); g.asks = g.asks.filter((a) => a.id !== 'twgo'); g.asks.push({ id: 'twgo', at: () => g.me.pos, r: 3, label, story: true, run: () => { press = true; } });
      let last = g.clockwork; await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; t += dt; v = 0.5 - 0.5 * Math.cos(t * speed); b.style.left = v * 100 + '%'; on.good = v > lo + 0.03 && v < lo + wide - 0.03; out = this.up() ? out + dt : 0; return press || t > 12 || out > 0.5; }, my); if (out > 0.5) throw new Off(); const ok = press && v > lo - 0.015 && v < lo + wide + 0.015; if (ok) hit++; i.className = ok ? 'yes' : 'no'; g.me.jabT = 0.12; audio.play('chop', ok ? 0.9 : 0.4); on.good = false; await this.wait(0.55, my); }
    this.bar.classList.add('hide'); g.asks = g.asks.filter((a) => a.id !== 'twgo'); return hit / n;
  }
  /** Do nothing, for longer than you would like. Then do it at once. */
  private async fish(my: number, Y = { at: 'fish', t: 'Stand where the fish are', sub: 'At the edge, and then keep still', keep: 'Not until the water moves', pop: 'A fish!' }) {
    const g = this.g, S = this.site!, on = this.on!, m = g.me, F = S.spot[Y.at], wet = Y.at === 'hole' ? S.at(0, 26.7) : S.water; on.how = 'go'; on.at = F; this.goal(Y.t, Y.sub, () => F); await this.until(() => m.dist(F) < 2.6, my); let hit = 0; on.how = 'beat';
    for (let k = 0; k < 2; k++) { let press = false, moved = 0, last = g.clockwork; const t0 = g.clockwork + 2.5 + Math.random() * 3.5; this.goal('Keep still. Wait for it', `${Y.keep} (${k + 1} of 2)`); g.asks = g.asks.filter((a) => a.id !== 'twgo'); g.asks.push({ id: 'twgo', at: () => m.pos, r: 3, label: () => (g.clockwork > t0 ? 'Now!' : 'Wait'), story: true, run: () => { press = true; } }); let splash = false;
      await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; if (this.up()) moved += dt; on.good = g.clockwork > t0 + 0.12; if (g.clockwork > t0 && !splash) { splash = true; audio.play('splash', 0.7); g.fx.puff(g.me.pos.clone().set(wet.x, 0.05, wet.z), '#dfeef0', 9, 1.2); g.ui.pop(Y.pop); } return press || moved > 0.6 || g.clockwork > t0 + 1.25; }, my); const ok = press && g.clockwork > t0; if (press) { m.yaw = m.yawTo(wet); m.jabT = 0; audio.play('throw', 0.5); } if (ok) hit++; else if (press && !ok) g.ui.pop('Too soon'); on.good = false; await this.wait(1, my); }
    g.asks = g.asks.filter((a) => a.id !== 'twgo'); return hit / 2;
  }
  /** Not one foot on the ground. */
  private async hop(my: number, a: Actor) {
    const g = this.g, S = this.site!, on = this.on!, m = g.me, H = S.hops; let i = 0, touch = 0, bad = false, t = 0, last = g.clockwork; on.how = 'go'; on.at = H[0]; this.goal('Do not touch the ground', 'Start on the first stone', () => H[0]); await this.until(() => m.dist(H[0]) < 0.8 && !m.lift, my); a.h.goal = { ...H[1], r: 0.3, run: 3 }; a.h.hopIn = 0.1; on.how = 'hop';
    this.goal('Do not touch the ground', `${g.input.touch ? 'The jump button' : 'Space'} jumps. From stone to stone`, () => H[i + 1] ?? null); on.at = H[1];
    await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; if (m.lift > 0) { t = 0; bad = false; return false; } const k = H.findIndex((h) => m.dist(h) < 0.95); if (k === i + 1) { i = k; g.ui.pop(`${i + 1}`); audio.play('pick', 0.6); if (H[i + 1]) on.at = H[i + 1]; const n = H[Math.min(4, i + 1)]; if (a.h.dist(n) > 0.6) { a.h.goal = { ...n, r: 0.3, run: 3 }; a.h.hopIn = 0.1; } } if (k < 0) { t += dt; if (t > 0.3 && !bad) { bad = true; touch++; if (touch < 3) g.ui.pop('Ground!'); } } else t = 0; return i >= 4 || touch > 4; }, my, 40); return i >= 4 ? 1 - touch * 0.3 : 0.2;
  }
  /** Take the big ones. Leave the small ones to get on with it. */
  private async dig(my: number) {
    const g = this.g, S = this.site!, on = this.on!, c = S.spot.dig, P = Array.from({ length: 6 }, (_, i) => { const p = off(c, i * 1.05 + 0.4, 2.3), big = [0, 2, 3, 5].includes((i + this.book.d) % 6), m = new Mold(), k = big ? 1 : 0.42; for (let q = 0; q < 9; q++) { const a = q * 0.7; m.add(spike([0, 0, 0], [Math.sin(a) * 0.42 * k, 0.75 * k, Math.cos(a) * 0.42 * k], 0.03 * k, 0.16 * k, 5), q % 2 ? '#6f9440' : '#4d7a34'); m.add(ball(Math.sin(a) * 0.42 * k, 0.75 * k, Math.cos(a) * 0.42 * k, 0.13 * k, 0.03, 0.13 * k, 6), '#84a852'); } const o = m.build(0.3); o.position.set(p.x, ground(p.x, p.z), p.z); g.scene.add(o); return { p, big, o, up: false }; });
    try { let n = 0, good = 0; on.how = 'go'; this.goal('Dig up three', 'Take the ones with big leaves, and leave the rest', () => (g.me.dist(c) > 7 ? c : null)); P.forEach((q, i) => g.asks.push({ id: 'twgo' + i, at: () => q.p, r: 1.25, label: 'Dig this one up', hold: 0.8, story: true, when: () => !q.up, run: () => { q.up = true; g.scene.remove(q.o); audio.play('chop', 0.5); n++; if (q.big) good++; g.ui.pop(q.big ? 'A big one' : 'Oh. A small one'); } })); await this.until(() => { on.at = P.filter((q) => !q.up && q.big)[0]?.p ?? c; return n > 2; }, my); return good / 3; } finally { P.forEach((q) => g.scene.remove(q.o)); g.asks = g.asks.filter((a) => !a.id.startsWith('twgo')); }
  }
  /** Carrying it back is the hard part. */
  private async fetch(my: number, a: Actor, k: 'water' | 'wood', Y?: { get: string; label: string; back: string; spill: string; from: XZ; to: XZ }) {
    const g = this.g, S = this.site!, on = this.on!, m = g.me, wet = k === 'water', from = Y?.from ?? (wet ? S.spot.water : S.spot.wood), to = Y ? Y.to : wet ? off(S.c, S.front - 0.6, 3.1) : S.spot.pile, w = a.h; let got = false; w.pose = {}; w.crouch = false; const with1 = (p: XZ) => { if (S.camp) { const q = off(p, 1, 1.3); w.goal = w.dist(q) > 1 ? { ...g.people.step(w, 1 / 30, q), r: 0.6 } : null; } }; w.goal = { ...off(from, 1, 1.3), r: 0.6 }; on.how = 'go'; on.at = from; this.goal(Y?.get ?? (wet ? 'Fill the skins' : 'Pick up a good armful'), '', () => from); g.asks.push({ id: 'twgo', at: () => from, r: 2.8, label: Y?.label ?? (wet ? 'Fill them right up' : 'Pick it up'), hold: 0.9, story: true, run: () => { got = true; } }); await this.until(() => { with1(from); return got; }, my, 95); g.asks = g.asks.filter((q) => q.id !== 'twgo'); if (wet) { audio.play('splash', 0.5); g.body.drink(40); }
    m.pose.carry = true; w.goal = null; w.pose = { carry: true }; w.goal = { ...off(to, 2, 1), r: 0.6 }; on.at = to; let full = 1, told = false, last = g.clockwork; this.goal(Y?.back ?? (wet ? 'Carry it back without spilling' : 'Carry it back without dropping any'), 'Walk. Do not run', () => to);
    await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; with1(to); m.pose.carry = g.me === m; const v = m.speed; if (v > 3.3) { full -= dt * 0.22; if (!told) { told = true; g.ui.pop(Y?.spill ?? (wet ? 'It is spilling' : 'One has gone')); } } return g.me === m && m.dist(to) < 1.8; }, my, 95); m.pose = {}; w.pose = {}; audio.play(wet ? 'splash' : 'chop', 0.6); return full > 0.93 ? 1 : full;
  }
  private async hunt(my: number) {
    const g = this.g, S = this.site!, on = this.on!, k = REG ? g.trip!.prey() : 'deer', n0 = g.tally['kill:' + k] ?? 0, inv = g.save.inv; on.how = 'hunt'; const p = S.spot.hunt; this.goal('Hunt for the people here'); let over = false; g.road.hush = true; void g.hunts.plan(k, 1, p, 'Hunt for the people here').then(() => { over = true; });
    await this.until(() => over, my, 400).catch((e) => { this.title = g.ui.asked[0]; g.hunts.clear(); throw e; }); this.title = g.ui.asked[0]; let had = inv.meat; const body = () => g.animals.filter((a) => a.dead && a.taken < 1).sort((a, b) => a.dist(g.me.pos) - b.dist(g.me.pos))[0]?.pos ?? null; if (!had) { on.how = 'go'; this.goal('Take the meat', '', body); let eaten = 0; while (!inv.meat && eaten < 3) { await this.until(() => inv.meat > 0 || !body(), my, 400); if (inv.meat) break; eaten++; void g.story.lost(k, false, () => my !== this.run); this.title = g.ui.asked[0]; await this.until(() => inv.meat > 0 || !!body(), my, 400); this.goal('Take the meat', '', body); } had = inv.meat; } let gave = false; on.how = 'go'; on.at = S.c; this.goal('Take it back to them', '', () => S.c); g.asks.push({ id: 'twgo', at: () => S.c, r: 3.4, label: 'Put it down by the fire', hold: 0.6, story: true, run: () => { gave = true; } }); await this.until(() => gave, my, 400); g.asks = g.asks.filter((q) => q.id !== 'twgo'); inv.meat = Math.max(0, inv.meat - 2); inv.cooked += 2; g.food = Math.min(100, g.food + 25); return had && (g.tally['kill:' + k] ?? 0) > n0 ? 1 : 0.6;
  }
  /** Sit down. That is all. They will get on with it. */
  private async sit(a: Actor) {
    const g = this.g, S = this.site!, M = this.mem(S.id), T = CAST[a.id], lines = this.lines(a.id), N = g.mate, eat = a.job === 'eat', ev = eat && blockAt(g.sky.hour) === 5;
    await this.with('sit', [a], async (my) => {
      a.h.goal = null; g.people.recall(a.id, 'sat'); if (!a.h.pose.sit && a.up <= 0) { a.h.pose = { sit: true }; a.h.crouch = false; a.h.down = false; } this.bench(a); a.h.face = g.me.pos; if (g.duo && !N.down) { const p = off(g.me.pos, g.me.yaw - 1.5, 1.3); N.goal = { ...p, r: 0.5 }; void this.until(() => !N.goal, my).then(() => { if (this.on) { N.pose = { sit: true }; N.face = a.h.pos; } }).catch(() => {}); } N.mode = 'stay';
      try { const L: string[] = []; const nm = this.name(a.i); if (nm) L.push(nm); const k = M.sat[a.id] ?? 0; if (ev && !this.taleT) { this.taleT = 1; L.push(...S.T.tale[M.tale++ % S.T.tale.length]); } else if (k < lines.length) { L.push(...lines.slice(k, k + 2)); M.sat[a.id] = k + 2; } else L.push(any(['Nobody says anything. It is not that sort of day.', 'They sit. The fire does the talking.', 'It is quiet. Somebody hums a bit, and stops, and hums the same bit again.', 'Neander has shut his eyes. He is not asleep. He is only listening from further in.']));
        this.log.push(`${S.id} sit ${T.name}`); if (eat || M.store.fish + M.store.meat + M.store.root > 0) { g.food = Math.min(100, g.food + 22); g.body.drink(30); g.ui.pop('Something to eat, and a drink'); } g.note('camps'); this.goal('Sit for a while', `Move when you want to get up`); await this.wait(1.2, my); let out = 0, last = g.clockwork; for (const t of L) { a.h.model.talk = 1.6; g.story.bark(t); const e = g.clockwork + 2.4 + t.length * 0.058; await this.until(() => { const dt = g.clockwork - last; last = g.clockwork; out = this.up() ? out + dt : 0; return g.clockwork > e || out > 0.35; }, my); if (out > 0.35) break; } } finally { N.mode = 'follow'; N.goal = null; N.face = null; N.pose = {}; }
    });
  }
  private taleT = 0;
  /** What there is to find out, with what has happened since put in front. */
  private lines(id: string) {
    const P = this.g.people, m: string[] = [], n = (this.g.talk.mem().who.knapper?.n ?? 0);
    if (id === 'bem' && P.knows('bem', 'paid back')) m.push('He holds up three fingers. Then he folds them down, one, two, three, and laughs. That is all done with.');
    if (id === 'dovo' && P.knows('dovo', 'gave him the deer')) m.push('He tells everybody about the deer. In the telling there are two people who stood back. He looks at them while he tells that bit.');
    if (id === 'haro' && P.knows('haro', 'carried')) m.push('He pats the top of her arm, twice, the way you would pat a horse. He knows exactly how strong it is.');
    if (id === 'sall' && P.knows('sall', 'sheltered')) m.push('She lifts her arms over her head and shakes them, and points up, and then at the ground between them. Rain. Knees. She has not forgotten.');
    if (id === 'oru' && n >= 2 && !P.alive('knapper')) m.push('There is a fish on the log next to her, wrapped up in leaves, and nobody to send it to. It was always the end of the day that she sent it. Tock, she says, quietly, and puts it back.');
    const S = this.site; return [...(CAST[id].sit ?? S?.camp?.sit[S.crew.findIndex((a) => a.id === id)] ?? []), ...m];
  }

  /* ---------- when things go wrong ---------- */
  private async lost() {
    const g = this.g, S = this.site!, kid = S.crew.find((a) => a.id === 'wen')!, M = this.mem(S.id); M.ev = this.book.d; this.ev = ''; const p = this.nook();
    await this.with('lost', [kid], async (my) => {
      const h = kid.h; h.goal = null; h.pose = { sit: true }; g.story.bark(TOWNS[S.id].lost); g.story.prints(S.c, p, 34, 0.6); const t0 = g.clockwork, on = this.on!; on.how = 'go'; on.at = p; this.goal('Somebody small is missing', 'Look for little footprints', () => (g.clockwork - t0 > 35 ? p : null)); await this.until(() => g.me.dist(p) < 3.4, my, 110); const n = this.nameOf(kid.i); g.story.bark('There. Behind a stone, being very quiet, and not at all lost. Everybody else was lost.'); h.pose = {}; on.at = S.c; this.goal('Take the small one back', '', () => S.c);
      let q = 0; await this.until(() => { if (g.clockwork > q) { q = g.clockwork + 0.5; if (h.dist(g.me.pos) > 1.8) h.goal = { x: g.me.pos.x, z: g.me.pos.z, r: 1.4, run: Math.min(6, g.me.speed + 0.8) }; } return h.dist(S.c) < 7 || (g.me.dist(S.c) < 3 && h.dist(S.c) < 12); }, my, 110); M.n += 2; g.people.recall('wen', 'found her'); this.log.push(`${S.id} found`); this.goal(''); g.gain('track', 3); audio.play('found', 0.7); g.story.bark(`Nobody shouts. Somebody picks up ${n}, and does not put ${n} down again until it is dark.`); await this.wait(6, my);
    });
  }
  private async row() {
    const g = this.g, S = this.site!, [what, join, leave] = TOWNS[S.id].quarrel, L = S.crew.filter((a) => a.id === 'bem' || a.id === 'sall'), M = this.mem(S.id); M.ev = this.book.d; this.ev = ''; const c = off(S.c, S.front, 4.4), at = L.map((_, i) => off(c, S.front + Math.PI / 2, i ? 1.3 : -1.3));
    await this.with('lost', L, async (my) => {
      for (const [i, a] of L.entries()) { this.stand(a.h); a.h.goal = { ...at[i], r: 0.5, run: 2.6 }; } await this.until(() => L.every((a) => !a.h.goal), my, 200); L.forEach((a, i) => { a.h.face = at[1 - i]; a.h.model.mood = 'stern'; }); g.story.bark(what); let sat = false; const t0 = g.clockwork, on = this.on!; on.how = 'go'; on.at = c; this.goal('They are not talking to each other', 'Go and sit in the middle, or leave them to it', () => c); g.asks.push({ id: 'twgo', at: () => c, r: 2.4, label: 'Sit down between them', hold: 0.8, story: true, run: () => { sat = true; } });
      try { await this.until(() => { for (const a of L) if (Math.random() < 0.02) a.h.model.talk = 1; return sat || g.me.dist(S.c) > 24 || g.clockwork - t0 > 75; }, my, 200); } finally { L.forEach((a) => { a.h.model.mood = null; }); } g.asks = g.asks.filter((q) => q.id !== 'twgo'); this.goal(''); this.log.push(`${S.id} quarrel ${sat ? 'sat' : 'left'}`); if (sat) { M.n += 2; for (const a of L) g.people.recall(a.id, 'sat between'); g.gain('tongue', 2); L.forEach((a) => { a.h.pose = { sit: true }; }); g.me.pose = { sit: true }; } g.story.bark(sat ? join : leave); await this.wait(sat ? 8 : 3, my);
    });
  }
  private rain() {
    const g = this.g, S = this.site!, M = this.mem(S.id); if (g.sky.storm < 0.5) { this.rained = false; return; } if (this.rained || M.store.hide < 1 || g.me.dist(S.c) > 30 || this.on) return; this.rained = true; const t = g.clockwork, my = this.run; let saved = false; g.story.bark('It has started to rain, and the hides are out. Everybody runs in a different direction.'); g.asks.push({ id: 'twrain', at: () => S.spot.hide, r: 3, label: 'Help to get the hides in', hold: 1.3, story: true, run: () => { saved = true; } });
    void g.story.until(() => my !== this.run || saved || g.clockwork - t > 45).then(() => { g.asks = g.asks.filter((a) => a.id !== 'twrain'); if (this.site !== S) return; if (saved) { M.n++; this.log.push(`${S.id} hides`); g.story.bark('Four of you go in under one hide, with your arms up, laughing. It is the driest place for miles.'); } M.store.hide = saved ? M.store.hide : 0; S.dress(M); });
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g, s = g.save, here = !REG && !s.land && (s.day ? s.day >= 8 : s.done || s.chapter >= 8), key = here ? `home|${s.day}|${s.chapter}|${s.done}|${g.season}` : ''; if (!g.running) return; const t = REG && g.trip && !g.wiping && g.trip.r.id === REG.id && CAMPS[g.trip.r.id] && g.trip.kin().length ? g.trip : null, k1 = t ? `far|${t.r.id}` : key; if (k1 !== this.key) { const lent = this.lent; this.clear(); this.lent = lent && !!t; this.key = k1; this.taleT = 0; if (t) this.far(); else if (key) this.build(); }
    const h = g.sky.hour; if (this.hour >= 0 && g.clock && h < this.hour - 12) { this.book.d++; this.taleT = 0; } this.hour = h; const S = this.site; if (!S) return; const M = this.mem(S.id), d = g.me.dist(S.c);
    S.smoke.rotation.y = g.wind.a - Math.PI / 2; S.smoke.visible = g.sky.storm < 0.5; (S.smoke.material as MeshBasicMaterial).opacity = 0.2 * (1 - g.sky.night * 0.75) * (d < 12 ? d / 12 : 1); S.group.visible = d < 330; if (this.cold) this.cold.o.visible = g.me.dist(this.cold.c) < 160;
    if (!this.told && !M.seen && !this.quiet && d > 60 && !g.frozen && g.story.quiet && !g.asking && (this.evT += dt) > 40 && !g.foeNear(g.me.pos, 40)) { this.told = 1; this.evT = 0; g.story.bark('There is smoke by the river, one thin line of it. It is not theirs. They both look at it for a long time.'); }
    const b = blockAt(h) + (g.sky.storm > 0.55 ? 10 : 0); if (b !== this.b) { if (this.b >= 0 && !this.on && b < 6 && this.b < 6) { for (const a of S.crew) if (!S.camp) this.yields(M, S.id, a.i, a.job, this.book.d); else { const k = this.work(a)?.give; if (k && !this.lent && (a.i + this.book.d) % 2 === 0) M.store[k] = clamp(M.store[k] + 1, 0, 6); } S.dress(M); } this.b = b; this.turn(); } for (const a of S.crew) this.act(a, dt); if (S.camp && (this.herdT -= dt) < 0) { this.herdT = 4; this.herd(); }
    if (g.frozen || g.cam.cut || this.on || this.quiet) return;
    if (S.camp) { if (!this.open || g.foeNear(g.me.pos, 30)) return; if (d < 17 && !this.met && g.story.quiet && blockAt(h) < 6) { this.met = true; const first = !M.seen, C = S.camp.secret, L = first ? S.T.first : (M.know ?? 0) >= C.clues.length ? [C.after[M.seen % C.after.length]] : [S.T.back]; M.seen++; this.evT = g.clockwork + 14; g.keep(); this.log.push(`${S.id} met`); g.story.bark(L[0]); if (first) g.ui.tip('These people have work of their own, and it changes with the hour. Do it with them, or sit. If something seems odd, come back at another time of day.', 9); } if (this.met) this.hint(); return; }
    this.rain();
    if (d < 17 && !this.met && !g.foeNear(g.me.pos, 30) && blockAt(h) < 6) { this.met = true; const first = !M.seen; M.seen++; g.keep(); this.log.push(`${S.id} met`); g.checkpoint = { x: g.me.pos.x, z: g.me.pos.z }; const my = this.run, L = first ? S.T.first : [S.T.back]; if (first) { audio.play('found', 0.6); g.ui.found(S.T.name, '', ''); } g.story.bark(L[0]); this.evT = g.clockwork + 9; void g.story.wait(6.5).then(() => { if (my === this.run && L[1]) g.story.bark(L[1]); if (first && my === this.run) { g.note('camps'); g.ui.tip('These people have work of their own. Go up to anybody, and you can do it with them, or only sit. None of it has to be done.', 9); } }); for (const a of S.crew) if (a.i % 2 === 0 && !a.h.down) a.h.model.talk = 1.4; }
    if (this.ev && this.met && g.clockwork > this.evT && d < 20) { if (this.ev === 'lost' && blockAt(h) < 5) void this.lost(); else if (this.ev === 'row') void this.row(); else this.ev = ''; }
  }
}
