import type { Animal, Brain } from '../actors/animal';
import { STATS, type Kind } from '../actors/beast';
import { MOODS, type Look, type Mood } from '../actors/human';
import type { Hunter } from '../actors/hunter';
import { clamp } from '../core/math';
import { NOTES, fresh, type Save, type Skill } from '../game/state';
import { CLUES } from '../game/threads';
import { WORDS } from '../game/words';
import { REGIONS } from '../world/regions';
import { WONDERS } from '../world/wonders';

/** What crosses the wire, and the checks on the way in. Nothing a player typed is ever sent, and nothing received is ever trusted as text or markup. */
export const KINDS = Object.keys(STATS) as Kind[];
export const BRAINS: Brain[] = ['prey', 'predator', 'brute', 'mammoth', 'gentle', 'hurtwolf', 'pal', 'script'];
export const POSE = ['crouch', 'headDown', 'headUp', 'jaw', 'lie', 'flop', 'rear', 'limp', 'trunk', 'wag', 'swing'] as const;
export const r2 = (v: number) => Math.round(v * 100) / 100, r3 = (v: number) => Math.round(v * 1000) / 1000;
export const num = (v: unknown, a = -1e5, b = 1e5) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0);
export const list = (v: unknown, max = 400): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);

export const MOOD: Mood[] = Object.keys(MOODS) as Mood[];
/** People: [x, z, yaw, speed, hp, maxHp, flags, aimPitch, throwT, jabT, dodgeT, staggerT, torch, spears, quiver, point, air, hop (-1 on the ground), landed, lame, work, mood] */
export type Body = number[];
export const F = { crouch: 1, aiming: 2, drawn: 4, down: 8, sit: 16, reach: 32, carry: 64, cloak: 128, shown: 256, talk: 512, stone: 1024, spear: 2048, crowd: 4096, swim: 8192, deck: 16384 };
export function body(h: Hunter): Body {
  const p = h.pose, m = h.model, f = (h.crouch ? F.crouch : 0) | (h.aiming ? F.aiming : 0) | (h.drawn ? F.drawn : 0) | (h.down ? F.down : 0) | (p.sit ? F.sit : 0) | (p.reach ? F.reach : 0) | (p.carry ? F.carry : 0) | (m.cloak.visible ? F.cloak : 0) | (m.root.visible ? F.shown : 0) | (m.talk > 0 ? F.talk : 0) | (h.armed === 'stone' ? F.stone : 0) | (h.armed === 'spear' ? F.spear : 0) | (h.crowd ? F.crowd : 0) | (h.swim ? F.swim : 0) | (h.deck ? F.deck : 0);
  return [r3(h.pos.x), r3(h.pos.z), r3(h.yaw), r2(h.speed), r2(h.hp), r2(h.maxHp), f, r2(h.aimPitch), r2(Math.min(9, h.throwT)), r2(Math.min(9, h.jabT)), r2(Math.min(9, h.dodgeT)), r2(Math.max(0, h.staggerT)), r2(h.torch), h.spears, h.quiver, p.point == null ? 9 : r2(p.point), r2(m.root.position.y - h.pos.y), p.hop === undefined ? -1 : r2(p.hop), r2(Math.min(9, p.landed ?? 9)), r2(h.lame), r2(p.work ?? 0), m.mood ? MOOD.indexOf(m.mood) + 1 : 0];
}
/** Animals: [id, kind, brain, x, z, yaw, speed, hp, mode, flags, hop, size, ...pose] */
export type Beast = [number, number, number, number, number, number, number, number, string, number, number, number, ...number[]];
export function beast(id: number, a: Animal): Beast {
  return [id, KINDS.indexOf(a.kind), BRAINS.indexOf(a.brain), r2(a.pos.x), r2(a.pos.z), r2(a.yaw), r2(a.speed), Math.round(Math.min(a.hp, 1e9)), a.mode, (a.dead ? 1 : 0) | (a.hostile ? 2 : 0) | (a.charging ? 4 : 0) | (a.taken ? 8 : 0), r2(a.model.root.position.y - a.pos.y), r2(a.model.root.scale.x), ...POSE.map((k) => r2(a.model.pose[k]))];
}

/** Only the markup this game's own lines use: <b>, <em>, <small>, <br> and key caps. Everything else becomes plain text. */
export function clean(v: unknown, max = 900): string {
  const t = document.createElement('template'); t.innerHTML = String(v ?? '').slice(0, max);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const walk = (n: Node): string => [...n.childNodes].map((c) => { if (c.nodeType === 3) return esc(c.textContent ?? ''); if (c.nodeType !== 1) return ''; const e = c as Element, k = e.tagName.toLowerCase(); if (['script', 'style', 'template', 'iframe', 'svg', 'math'].includes(k)) return ''; if (k === 'br') return '<br>'; if (['b', 'em', 'small'].includes(k)) return `<${k}>${walk(e)}</${k}>`; if (k === 'span' && e.className === 'key') return `<span class="key">${walk(e)}</span>`; return walk(e); }).join('');
  return walk(t.content);
}
export const plain = (v: unknown, max = 200) => String(v ?? '').slice(0, max);

/** The first player's save, rebuilt field by field from things this game knows about. */
export function cleanSave(v: unknown): Save {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, s = fresh(), rec = (q: unknown) => (q && typeof q === 'object' ? q : {}) as Record<string, unknown>;
  const ids = (q: unknown, ok: (s: string) => boolean) => list(q).filter((x): x is string => typeof x === 'string' && x.length < 40 && ok(x)), ints = (q: unknown) => list(q).filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 100);
  s.chapter = Math.floor(num(o.chapter, 0, 29)); s.best = Math.floor(num(o.best, 0, 30)); s.day = Math.floor(num(o.day, 0, 29)); s.tier = Math.floor(num(o.tier, 1, 4)); s.quiver = Math.floor(num(o.quiver, 1, 9)); s.trust = num(o.trust, 0, 1e4); s.attempts = num(o.attempts, 0, 1e4);
  for (const k of ['dennySpear', 'painted', 'cloak', 'wolf', 'done'] as const) s[k] = o[k] === true;
  const w = rec(o.words); for (const id of Object.keys(WORDS)) if (typeof w[id] === 'string' && WORDS[id].sounds.includes(w[id] as string)) s.words[id] = w[id] as string;
  const sk = rec(o.skills); for (const k of Object.keys(s.skills) as Skill[]) s.skills[k] = num(sk[k], 0, 1e5);
  const inv = rec(o.inv); for (const k of Object.keys(s.inv) as (keyof Save['inv'])[]) s.inv[k] = Math.floor(num(inv[k], 0, 999));
  s.notes = ids(o.notes, (x) => Object.hasOwn(NOTES, x)); s.wonders = ids(o.wonders, (x) => Object.hasOwn(WONDERS, x)); s.places = ids(o.places, (x) => /^\w+$/.test(x)); s.gifts = ids(o.gifts, (x) => /^\w+$/.test(x)); s.cairns = ints(o.cairns);
  s.clues = ids(o.clues, (x) => Object.hasOwn(CLUES, x)); for (const [k, x] of Object.entries(rec(o.chose)).slice(0, 60)) if (/^\w{1,30}$/.test(k) && typeof x === 'string' && /^\w{1,30}$/.test(x)) s.chose[k] = x;
  { const h = ints(o.his), p = ints(o.gap); if (h.length) s.his = h; if (p.length === 2) s.gap = [p[0], p[1]]; }
  s.land = typeof o.land === 'string' && Object.hasOwn(REGIONS, o.land) ? o.land : '';
  const l = rec(o.lands); for (const id of Object.keys(REGIONS)) if (l[id]) { const q = rec(l[id]); s.lands[id] = { step: Math.floor(num(q.step, 0, 20)), done: q.done === true, seen: q.seen === true, finds: ints(q.finds), stones: ints(q.stones), signs: Math.floor(num(q.signs, 0, 20)), ...(q.old === 'slain' || q.old === 'spared' ? { old: q.old } : {}) }; }
  if (o.west) { const q = rec(o.west), b = Math.floor(num(q.best, 0, 60)); s.west = { at: Math.floor(num(q.at, 0, 60)), best: b, have: ids(q.have, (x) => /^\w+$/.test(x)), seen: ids(q.seen, (x) => /^\w+$/.test(x)), snap: {} }; }
  return s;
}
const COL = /^#[0-9a-f]{6}$/i;
export function cleanLook(v: unknown): Look {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Look>, c = (q: unknown, d: string) => (typeof q === 'string' && COL.test(q) ? q : d);
  return { height: num(o.height, 0.8, 2.1) || 1.6, width: num(o.width, 0.6, 1.5) || 1, skin: c(o.skin, '#a87250'), hair: c(o.hair, '#4a2413'), hairLen: num(o.hairLen, 0, 0.6), beard: o.beard === true, brow: num(o.brow, 0, 1.2), hide: c(o.hide, '#8d6f4c'), hide2: c(o.hide2, '#5a3f28'), female: o.female === true, seed: Math.floor(num(o.seed, 0, 1e6)), ochre: o.ochre === true, tied: o.tied === true, ...(typeof o.base === 'string' && ['boy', 'girl', 'man', 'woman'].includes(o.base) ? { base: o.base } : {}), ...(typeof o.style === 'string' && /^\w{1,24}$/.test(o.style) ? { style: o.style } : {}) };
}
/** Lines with their own places: things to pick up, fires and so on. */
export interface Ask1 { id: string; x: number; z: number; r: number; label: string; hold: number }
export interface Snap {
  /** Host's game time, last command carried out. */ t: number; q: number;
  h: [Body, Body]; a: Beast[]; s: (number | string)[][]; e: (number | Body)[][]; f: number[][]; w: number[]; k: unknown[][]; g: number[] | null; c: number[] | null; u: number[]; i: number[]; z: [string, number][]; p: (number | string)[][]; m: (number | string)[][]; /** The raft: where, which way, and whether they are on it. */ r: number[] | null; /** Answers both can see: x, z, name, who wants it. */ o: [number, number, string, number][]; /** Something met on the road, grass on fire, birds. */ d: number[] | null; b: number[]; v: number[] | null;
}
export interface Cmds { c: [number, number, number, number][]; y: number; f: number; p: number; o: number }
/** Words that can be said at any time once they have been invented: this is the whole of the talking. */
export const SAY = ['friend', 'look', 'spear', 'wait', 'give', 'again'] as const;
