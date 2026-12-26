import type { Mesh } from 'three';
import { MeshStandardMaterial, Vector3 } from 'three';
import { Mold, ball, loft, mix, spike } from '../actors/mold';
import { makeSpear } from '../actors/human';
import type { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { clamp, noise, wrapAngle } from '../core/math';
import { beacon } from '../world/fx';
import { ground } from '../world/terrain';
import type { Game } from './game';
import type { Save } from './state';
import type { Story } from './story';

/** What ties the chapters together: clues that are kept, choices that are remembered, and a few ways to ask for both. */
export type XZ = { x: number; z: number };

/* ---------- what they have noticed ---------- */
export const QUESTIONS: Record<string, string> = {
  left: 'Why did they go without her?', door: 'Who stands outside the cave?', him: 'What is he not saying?', father: 'Whose hand is on the wall?',
};
/** In the order they can be found. The road clues come last. */
export const CLUES: Record<string, { q: string; t: string; land?: string }> = {
  teeth: { q: 'left', t: 'Her mother’s deer teeth, put under a flat stone at the crossing. Eleven, and one empty knot.' },
  game: { q: 'left', t: 'Two red fingers dragged down a rock. It was a game: I went this way, come on.' },
  pebble: { q: 'left', t: 'A tall one was carrying a pebble with that same mark on it.' },
  hid: { q: 'left', t: 'She hid. They called until noon. The one at the back kept turning round.' },
  limp: { q: 'left', t: 'A woman makes the marks, far to the north. She walks with a limp.' },
  stone: { q: 'left', t: 'The mark was under the flat stone all along. Down the river.' },
  nights: { land: 'teletskoye', q: 'left', t: 'Twenty nights by a lake, with a bed for someone small. She was waiting for news.' },
  cold: { land: 'lena', q: 'left', t: '“The hill is cold,” he told her. He would not look at her, so she knew.' },
  hole: { q: 'door', t: 'After the first night: two feet and a round hole, by the door.' },
  seat: { q: 'door', t: 'A flat place in the moss, with a view of the cave.' },
  drag: { q: 'door', t: 'Somebody pulled Neander out of the wind, and left. Two feet and a hole.' },
  knife: { q: 'door', t: 'The bear took the berries. A blade took the meat.' },
  warm: { q: 'door', t: 'The ash at the seat was warm. The wolf did not growl.' },
  news: { land: 'teletskoye', q: 'door', t: 'The same feet and the same hole, at the lake, coming to where her mother waited.' },
  stick: { land: 'kurai', q: 'door', t: 'An old man of her mother’s people. Four times he walked back to look, and four times he said nothing.' },
  smoke: { q: 'him', t: 'There was smoke in the east. He pushed her arm down.' },
  waited: { q: 'him', t: 'His people waited three nights. One bed apart, with food by it.' },
  two: { q: 'father', t: 'North-east, near someone else’s fire: two hollows, one wide and one narrow. The wide one faced the white trees.' },
  lesson: { q: 'father', t: 'By the white trees: scratches on a stone. Somebody was teaching somebody else to say water.' },
  line: { q: 'father', t: 'East, past the old camp: a carved tooth, under a very old cairn. It has the same line as Neander’s.' },
  grave: { q: 'father', t: 'Under the oldest tree: red earth, and two knees, and two very small ones. Her mother could not leave him either.' },
  shelter: { q: 'door', t: 'Under the rocks east of the cave: a bed for one, and nine people made of clay. No, ten.' },
  why: { q: 'him', t: 'He saw one small fire with one person beside it, and could not go on.' },
};
/** Road clues are known once the place that holds them has been walked. */
export const known = (save: Save, id: string) => save.clues.includes(id) || !!(CLUES[id].land && save.lands[CLUES[id].land!]?.done);
export function clue(s: Story, id: string) { const g = s.g; if (!CLUES[id] || g.save.clues.includes(id)) return; g.save.clues.push(id); audio.play('learn'); g.ui.pop('She will remember that'); g.keep(); }
/** What they did, or '' if this save never came to it. Every later scene has a version for ''. */
export const chose = (s: { save: Save }, id: string) => s.save.chose[id] ?? '';
/** `['smoke', 'hide']` means they did; `['smoke', '!hide']` means they did not, or never came to it. */
export const allowed = (save: Save, f?: [string, string]) => !f || (f[1][0] === '!' ? (save.chose[f[0]] ?? '') !== f[1].slice(1) : (save.chose[f[0]] ?? '') === f[1]);

export interface Opt { v: string; label: string; at: XZ }
/** Two things that could be done, both standing there in the light. Doing one is the answer. */
export async function pick(s: Story, id: string, t: string, sub: string, opts: Opt[]) {
  const g = s.g, mid = { x: opts.reduce((n, o) => n + o.at.x, 0) / opts.length, z: opts.reduce((n, o) => n + o.at.z, 0) / opts.length }; s.goal(t, sub, () => (g.me.dist(mid) > 22 ? mid : null)); s.options = opts.map((o) => o.at);
  const beams = opts.map((o) => { const b = beacon(); b.position.set(o.at.x, ground(o.at.x, o.at.z), o.at.z); g.scene.add(b); s.marks.push(b); return b; });
  const v = await new Promise<string>((res) => opts.forEach((o, i) => g.asks.push({ id: 'pick' + i, at: () => o.at, r: 3, label: o.label, hold: 1.1, story: true, run: () => { g.asks = g.asks.filter((a) => !a.id.startsWith('pick')); audio.play('pick'); res(o.v); } })));
  beams.forEach((b) => g.scene.remove(b)); s.options = null; s.goal(''); g.save.chose[id] = v; g.keep(); return v;
}
/** An answer given with an arm: hold a hand out toward one thing or another. */
export async function answer(s: Story, id: string, t: string, sub: string, opts: { v: string; at: XZ }[]) {
  const g = s.g; if (g.me !== g.denny && g.duo) g.swap(); const near = opts.map((o) => { const y = g.me.yawTo(o.at); return { x: g.me.pos.x + Math.sin(y) * 7, z: g.me.pos.z + Math.cos(y) * 7 }; }); s.options = opts.map((o) => o.at);
  const beams = near.map((p) => { const b = beacon(); b.position.set(p.x, ground(p.x, p.z), p.z); g.scene.add(b); s.marks.push(b); return b; });
  g.pointing = true; s.goal(t, `${sub}. Look, and hold ${s.k('G', 'the hand button')}`); let held = 0, on = -1, stop = false;
  void s.every((dt) => { const i = g.pointed > 0 ? opts.findIndex((o) => Math.abs(wrapAngle(g.me.yawTo(o.at) - g.cam.yaw)) < 0.34) : -1; held = i >= 0 && i === on ? held + dt : 0; on = i; return (stop = held > 0.7); });
  await s.until(() => stop); g.pointing = false; g.me.pose.point = null; s.options = null; beams.forEach((b) => g.scene.remove(b)); s.goal(''); g.save.chose[id] = opts[on].v; g.keep(); return opts[on].v;
}

/* ---------- looking closely ---------- */
/** How much stands between a camera and what it looks at. */
export function hid(g: Game, from: XZ, to: XZ) { let n = 0; const L = Math.hypot(from.x - to.x, from.z - to.z), v = new Vector3(); for (let d = 0; d < L - 0.6; d += 0.4) { const x = from.x + ((to.x - from.x) * d) / L, z = from.z + ((to.z - from.z) * d) / L; v.set(x, 0, z); g.flora.collide(v, 0.4); if (Math.hypot(v.x - x, v.z - z) > 0.03) n += d < 1 ? 4 : 1; } return n; }
/** The turn nearest the one we want that has open air and level ground. */
export function open(g: Game, at: XZ, a: number, d: number) {
  let best = a, low = 1e9; for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI]) { const q = { x: at.x + Math.sin(a + o) * d, z: at.z + Math.cos(a + o) * d }, w = hid(g, q, at) + Math.abs(ground(at.x, at.z) - ground(q.x, q.z)) * 1.5 + Math.abs(o) * 0.25; if (w < low) { low = w; best = a + o; } } return best;
}
export type SeeOpt = { d?: number; up?: number; look?: number; stand?: boolean; from?: number };
/** She crouches over a thing, he stands by, and the camera comes down to it. */
export async function see(s: Story, at: XZ, lines: (string | [string, Hunter])[], o: SeeOpt = {}) {
  const g = s.g, d = o.d ?? 2.9, a = open(g, at, o.from ?? Math.atan2(g.me.pos.x - at.x, g.me.pos.z - at.z) + 0.6, d); s.cine(); const side = a + 2.1, D = g.denny, N = g.neander;
  D.put(at.x + Math.sin(side) * 0.95, at.z + Math.cos(side) * 0.95, side + Math.PI); D.face = at; D.crouch = !o.stand; if (N.model.root.visible) { const b = a - 2.2; N.put(at.x + Math.sin(b) * 1.5, at.z + Math.cos(b) * 1.5, b + Math.PI); N.face = at; } if (g.wolf) { g.wolf.put(at.x + Math.sin(a + Math.PI) * 2.6, at.z + Math.cos(a + Math.PI) * 2.6, a); g.wolf.mode = 'sit'; }
  s.shot({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d, up: o.up ?? 1.5 }, { x: at.x + Math.sin(a + 0.2) * d * 0.82, z: at.z + Math.cos(a + 0.2) * d * 0.82, up: (o.up ?? 1.5) * 0.88 }, { ...at, up: o.look ?? 0.45 }, undefined, 5 + lines.length * 4.5, 42);
  for (const l of lines) await (typeof l === 'string' ? s.line(l) : s.line(l[0], l[1])); D.crouch = false; if (g.wolf) g.wolf.mode = 'idle'; s.play();
}
/** Go somewhere, look, and be told what it is. */
export async function find(s: Story, at: XZ, t: string, label: string, lines: (string | [string, Hunter])[], o: { sub?: string; r?: number; id?: string } & SeeOpt = {}) { await s.act(t, label, at, o.r ?? 3, 0.9, o.sub ?? ''); await see(s, at, lines, o); if (o.id) clue(s, o.id); }
/** Quick looks at several things in one place, in any order, before anybody says what they mean. */
export async function search(s: Story, t: string, sub: string, list: { at: XZ; label: string; say: string }[]) {
  const g = s.g, left = list.slice(); let busy = 0; const go = () => { s.goal(`${t} (${list.length - left.length} of ${list.length})`, sub, () => left.slice().sort((a, b) => g.me.dist(a.at) - g.me.dist(b.at))[0]?.at ?? null); }; go();
  for (const it of list) void s.use(it.label, it.at, 2.6, 0.8, () => s.time > busy).then(() => { left.splice(left.indexOf(it), 1); busy = s.time + 1.2; s.bark(it.say); go(); if (!left.length) s.goal(''); });
  await s.until(() => !left.length); await s.wait(1); await s.until(() => s.quiet);
}

/* ---------- things on the ground ---------- */
export function prop(s: Story, m: Mesh | Mold, p: XZ, yaw = 0, fur = 0.25) { const o = m instanceof Mold ? m.build(fur) : m; o.position.set(p.x, ground(p.x, p.z), p.z); o.rotation.y = yaw; s.g.scene.add(o); s.marks.push(o); return o; }
export function rock(m: Mold, x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, a = '#4f4a42', b = '#7f766a') { const g = ball(0, 0, 0, 1, 1, 1, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.36 * (0.5 + 0.5 * noise(p.getX(i) * 2 + s, p.getY(i) * 2 + p.getZ(i) * 1.7 + s)); p.setXYZ(i, p.getX(i) * k * rx, p.getY(i) * k * ry, p.getZ(i) * k * rz); } g.computeVertexNormals(); return m.add(g, (px, py, pz) => mix(a, b, 0.5 + noise(px * 1.7 + pz + s, py * 2.4) * 0.8), [x, y, z]); }
/** Two red fingers, dragged down. */
export function fingers(m: Mold, x: number, y: number, z: number, k = 1) { for (const q of [-1, 1]) m.add(loft([[x + q * 0.055 * k, y + 0.2 * k, z, 0.03 * k, 0.014], [x + q * 0.052 * k, y, z + 0.012, 0.034 * k, 0.016], [x + q * 0.05 * k, y - 0.26 * k, z, 0.016 * k, 0.01]], 7), '#c23a1a'); return m; }
/** A stone with the mark on it, facing `yaw`. */
export function marked(s: Story, p: XZ, yaw: number, small = false) { const m = new Mold(); rock(m, 0, 0.5, 0, 0.85, 0.95, 0.6, p.x); fingers(m, small ? -0.12 : 0, 0.72, 0.56, 1.1); if (small) fingers(m, 0.2, 0.62, 0.55, 0.6); return prop(s, m, p, yaw); }
/** The flat stone at the crossing; later, standing on its edge. */
export function slab(s: Story, p: XZ, up = false, yaw = 0) { const m = new Mold(); if (up) { rock(m, 0, 0.55, 0, 0.8, 0.72, 0.2, 4, '#4f4a42', '#7a7166'); fingers(m, 0.02, 0.66, 0.21, 1.5); rock(m, 0.3, 0.05, -0.3, 0.5, 0.25, 0.4, 9); } else rock(m, 0, 0.12, 0, 0.8, 0.2, 0.7, 4, '#4f4a42', '#7a7166'); return prop(s, m, p, yaw); }
/** Two feet and a round hole: somebody who walks with a stick. */
export function stick(s: Story, from: XZ, to: XZ, n = 22) {
  s.prints(from, to, n, 1.35); const a = Math.atan2(to.x - from.x, to.z - from.z), snow = s.g.snowy, m = new Mold(), o0 = { x: from.x, z: from.z }; const y0 = ground(o0.x, o0.z);
  for (let i = 1; i < n; i += 2) { const t = i / n, x = from.x + (to.x - from.x) * t - Math.cos(a) * 0.62, z = from.z + (to.z - from.z) * t + Math.sin(a) * 0.62, y = ground(x, z) - y0; m.add(loft([[0, 0.012, 0, 0.15], [0, 0.03, 0, 0.12]], 12), snow ? '#c9d4de' : '#6d5a42', [x - o0.x, y, z - o0.z]).add(loft([[0, 0.03, 0, 0.085], [0, 0.036, 0, 0.07]], 10), '#120b06', [x - o0.x, y, z - o0.z]); }
  prop(s, m, o0, 0, 0).castShadow = false;
}
/** A spear left standing, with a strip of hide on it. */
export function flag(s: Story, p: XZ) { const o = makeSpear(); o.position.set(p.x, ground(p.x, p.z) + 0.75, p.z); o.rotation.set(0.12, 0, 0.08); s.g.scene.add(o); s.marks.push(o); prop(s, new Mold().add(loft([[0, 1.5, 0, 0.03, 0.02], [0.16, 1.42, 0, 0.09, 0.015], [0.34, 1.2, 0.05, 0.07, 0.01], [0.4, 0.98, 0.05, 0.02, 0.01]], 6), '#8d5a34'), p); }
/** A thread of smoke, a long way off. */
export function smoke(s: Story, p: XZ, h = 34) { const m = new Mold(); m.add(loft([[0, 0, 0, 0.35], [0.4, h * 0.25, 0, 0.7], [-0.3, h * 0.5, 0.3, 1], [1.4, h * 0.75, 0.2, 1.3], [4, h, 0, 0.7]], 9), (_x, y) => mix('#cfc9c0', '#8f97a3', y / h)); const o = prop(s, m, p, 0.6, 0); o.castShadow = false; o.material = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, roughness: 1 }); return o; }
export function pile(s: Story, p: XZ, yaw = 0) { const m = new Mold(); for (let i = 0; i < 15; i++) { const r = Math.floor(i / 5), q = i % 5; m.add(loft([[-0.8 + (i % 3) * 0.06, 0, 0, 0.07], [0, 0.01, 0, 0.085], [0.8 - (i % 2) * 0.09, 0, 0, 0.05]], 7, 'z'), i % 2 ? '#7a6048' : '#5a4634', [0, 0.1 + r * 0.16, (q - 2) * 0.18 + (r % 2) * 0.08]); } return prop(s, m, p, yaw); }
export function bed(m: Mold, x: number, z: number, a: number, k = 1, c = '#6f7a3c') { for (let i = 0; i < 16; i++) { const t = (i / 16 - 0.5) * 1.7 * k; m.add(spike([x + Math.sin(a) * t - Math.cos(a) * 0.45 * k, 0.05, z + Math.cos(a) * t + Math.sin(a) * 0.45 * k], [x + Math.sin(a) * t + Math.cos(a) * 0.45 * k, 0.09, z + Math.cos(a) * t - Math.sin(a) * 0.45 * k], 0.07, 0.03), i % 3 ? c : '#8b8a4c'); } return m; }
/** A dead fire: a ring of stones and grey ash. */
export function ash(m: Mold, x: number, z: number, k = 1) { for (let i = 0; i < 9; i++) { const a = i * 0.7; rock(m, x + Math.sin(a) * 0.75 * k, 0.08, z + Math.cos(a) * 0.75 * k, 0.2 * k, 0.16 * k, 0.18 * k, i, '#4d4a45', '#8a8378'); } return m.add(loft([[x, 0.01, z, 0.62 * k], [x, 0.07, z, 0.4 * k]], 14), '#59534c'); }

/* ---------- things to do ---------- */
/** Throwing at something that does not mind. */
export async function stump(s: Story, at: XZ, n: number, says: string[], t = 'Hit the stump', sub = 'From where you stand. High up: it has a face') {
  const g = s.g, m = new Mold(), y = Math.atan2(g.me.pos.x - at.x, g.me.pos.z - at.z); m.add(loft([[0, -0.2, 0, 0.5], [0, 0.3, 0, 0.42], [0, 1.2, 0, 0.4], [0.02, 1.78, 0, 0.36], [0, 1.84, 0, 0.2]], 12), (x, v, z) => mix('#5a4836', '#94795a', 0.5 + noise(x * 6 + z * 5, v) * 0.8)); for (const q of [-1, 1]) m.add(ball(q * 0.13, 1.52, 0.35, 0.05, 0.06, 0.03), '#c23a1a'); m.add(ball(0, 1.32, 0.37, 0.12, 0.03, 0.03), '#c23a1a'); prop(s, m, at, y);
  let hits = 0; const c = new Vector3(at.x, ground(at.x, at.z) + 1.3, at.z), p = new Vector3(), q = new Vector3(); const show = () => s.goal(n > 1 ? `${t} (${hits} of ${n})` : t, sub, () => (g.me.dist(at) > 18 ? at : null)); show(); s.options = [at];
  const w = s.every((dt) => { for (const sp of g.spears) if (sp.state === 'fly') { q.copy(sp.vel).multiplyScalar(dt * 1.4); p.subVectors(c, sp.pos); p.addScaledVector(q, -clamp(p.dot(q) / Math.max(1e-6, q.lengthSq()))); if (Math.hypot(p.x, p.z) < 0.75 && Math.abs(p.y) < 0.85 && g.me.dist(at) > 5) { sp.state = 'lie'; sp.t = 0; sp.pos.set(at.x + Math.sin(y) * 0.9, ground(at.x, at.z) + 0.1, at.z + Math.cos(y) * 0.9); sp.mesh.position.copy(sp.pos); audio.play('head', 0.7); g.ui.pop('There!', true); g.gain('aim', 1); if (says[hits]) s.bark(says[hits]); hits++; show(); } } });
  let none = 0; const again = s.every((dt) => { none = g.me.spears ? 0 : none + dt; if (none > 7) { none = 0; for (const q of g.spears) g.scene.remove(q.mesh); g.spears = []; g.denny.spears = g.denny.quiver; g.neander.spears = g.neander.quiver; s.bark('He goes and gets it for her. He is counting how many times.'); } });
  await s.until(() => hits >= n); w(); again(); s.options = null; s.goal(''); await s.wait(1); await s.until(() => s.quiet);
}
