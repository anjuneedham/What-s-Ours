import { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import type { Game } from '../game/game';
import { CHAPTERS } from '../game/chapters';
import { DAYS } from '../game/days';
import { fresh, load, type Save } from '../game/state';
import { REGIONS } from '../world/regions';
import { cleanSave } from './pack';

/**
 * Three saves, a backup code, how hard it is, and whether the picture shakes. All of it stays on the device.
 * The game itself only ever knows one save, under KEY. The save being played is always there, so old saves load as they did;
 * the other two wait under KEY.s0, .s1 and .s2, and changing over swaps them and starts the page again.
 */
const KEY = 'denny-neander-30', AT = 'denny-neander-slot', SET = 'denny-neander-set', SLOTS = 3, MARK = 'DN-save-1.';
const HARD = { gentle: { n: 'gentle', harm: 0.5, need: 0.5 }, made: { n: 'as made', harm: 1, need: 1 }, hard: { n: 'hard', harm: 1.5, need: 1.5 } } as const; type Level = keyof typeof HARD;
export const set: { hard: Level; still: boolean } = { hard: 'made', still: false };
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const parse = (t: string | null) => { try { const s = JSON.parse(t ?? 'null') as Save | null; return s?.v === 1 ? s : null; } catch { return null; } };
const slot = () => { const n = Number(read(AT)); return Number.isInteger(n) && n >= 0 && n < SLOTS ? n : 0; };
const name = (s: Save | null) => !s ? 'empty' : s.land && REGIONS[s.land] ? REGIONS[s.land].name : s.day && DAYS[s.day] ? DAYS[s.day].t : s.done ? 'the open valley' : `chapter ${Math.min(s.chapter, CHAPTERS.length - 1) + 1}`;

/** Change over to another save. Nothing is dropped unless every write before it worked. */
function change(g: Game, to: number) {
  const from = slot(); if (to === from) return true; const live = read(KEY), next = read(`${KEY}.s${to}`);
  try { if (live) localStorage.setItem(`${KEY}.s${from}`, live); else localStorage.removeItem(`${KEY}.s${from}`); localStorage.setItem(AT, String(to)); if (next) localStorage.setItem(KEY, next); else localStorage.removeItem(KEY); localStorage.removeItem(`${KEY}.s${to}`); } catch { try { localStorage.setItem(AT, String(from)); if (live) localStorage.setItem(KEY, live); } catch { /* full */ } return false; }
  g.keep = () => {}; location.reload(); return true;
}

/** Anything a save may hold that this version does not know by name, kept only if it is plain and small. A code can come from anywhere, so no markup. */
function plainly(v: unknown, deep = 0): unknown {
  if (typeof v === 'boolean' || v === null || (typeof v === 'number' && Number.isFinite(v))) return v; if (typeof v === 'string') return /^[^<>&"'`]{0,60}$/.test(v) ? v : ''; if (deep > 4 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.slice(0, 400).map((x) => plainly(x, deep + 1)).filter((x) => x !== undefined); const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v as object).slice(0, 400)) if (/^[\w-]{1,40}$/.test(k) && k !== '__proto__') { const q = plainly(x, deep + 1); if (q !== undefined) o[k] = q; } return o;
}
export function code(s: Save) { return MARK + btoa(Array.from(new TextEncoder().encode(JSON.stringify(s)), (c) => String.fromCharCode(c)).join('')); }
export function decode(t: string): Save | null {
  t = t.replace(/\s/g, ''); if (!t.startsWith(MARK) || t.length > 4e5) return null;
  try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(MARK.length)), (c) => c.charCodeAt(0)))) as Save; if (o?.v !== 1) return null; const p = plainly(o) as Record<string, unknown>, known = cleanSave(o), had = fresh(); for (const k of Object.keys(had)) delete p[k]; const kept = plainly(o.kept) as Save['kept']; if (kept && typeof kept === 'object') { const c = cleanSave(kept); known.kept = { words: c.words, dennySpear: c.dennySpear, tier: c.tier, quiver: c.quiver, painted: c.painted, cloak: c.cloak, wolf: c.wolf, skills: c.skills }; } return { ...p, ...known } as Save; } catch { return null; }
}

export function keep(g: Game) {
  const o = parse2(read(SET)); if (o.hard && Object.hasOwn(HARD, o.hard)) set.hard = o.hard; set.still = o.still === true;
  const hurt = Hunter.prototype.hurt; Hunter.prototype.hurt = function (d, from, push, game) { return hurt.call(this, this.crowd ? d : d * HARD[set.hard].harm, from, push, game); };
  const live = g['live']; g['live'] = function (dt) { const f = g.food, w = g.warm, q = g.body.water; live.call(g, dt); const k = HARD[set.hard].need; if (k !== 1) { if (g.food < f) g.food = Math.max(0, f - (f - g.food) * k); if (g.body.water < q) g.body.water = Math.max(0, q - (q - g.body.water) * k); if (g.warm < w) g.warm = Math.max(0, w - (w - g.warm) * k); } };
  let shake = g.shake; Object.defineProperty(g, 'shake', { get: () => (set.still ? 0 : shake), set: (v: number) => { shake = v; } });
  const book = g.ui.book; g.ui.book = function (tab) { book.call(this, tab); const at = document.querySelector('.book .set'); if (at) at.insertBefore(box(g), at.querySelector('h3')); };
  const title = g.ui.title; g.ui.title = function () { title.call(this); const at = document.querySelector<HTMLElement>('.title .menu'); if (!at) return; const b = button(`Saves: ${slot() + 1} of ${SLOTS}`, () => { audio.start(); const d = document.createElement('div'); d.className = 'set'; d.append(box(g), button('Back', () => g.ui.title())); document.querySelectorAll<HTMLElement>('.title>h1,.title>p,.title>.keys').forEach((e) => (e.style.display = 'none')); at.style.cssText = 'max-height:88vh;overflow-y:auto;pointer-events:auto;display:block'; at.replaceChildren(d); }); at.append(b); }; if (g.ui.open === 'title') g.ui.title();
}
function parse2(t: string | null) { try { return (JSON.parse(t ?? '{}') ?? {}) as Partial<typeof set>; } catch { return {}; } }
function button(t: string, f: (b: HTMLButtonElement) => void) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = () => { audio.play('ui'); f(b); }; return b; }
function sure(b: HTMLButtonElement, t: string) { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = t; return false; }

/** The part added to the menu. */
function box(g: Game) {
  const d = document.createElement('div'); d.className = 'set'; const save = () => { try { localStorage.setItem(SET, JSON.stringify(set)); } catch { /* private mode */ } }; const levels = Object.keys(HARD) as Level[];
  const say = document.createElement('p'); say.setAttribute('role', 'status'); say.hidden = true; const tell = (t: string) => { say.textContent = t; say.hidden = !t; };
  d.append(button(`Danger, hunger and cold: ${HARD[set.hard].n}`, (b) => { set.hard = levels[(levels.indexOf(set.hard) + 1) % levels.length]; save(); b.textContent = `Danger, hunger and cold: ${HARD[set.hard].n}`; }), button(`Picture shakes: ${set.still ? 'no' : 'yes'}`, (b) => { set.still = !set.still; save(); b.textContent = `Picture shakes: ${set.still ? 'no' : 'yes'}`; }));
  if (/[?&]coop\b/.test(location.search)) return d; // Two windows share one store: no changing saves while playing together.
  const row = document.createElement('div'); row.className = 'chs'; const here = slot(); for (let i = 0; i < SLOTS; i++) { const b = document.createElement('button'); b.textContent = `Save ${i + 1}: ${name(i === here ? load() : parse(read(`${KEY}.s${i}`)))}${i === here ? ' (this one)' : ''}`; b.disabled = i === here; if (b.disabled) b.style.opacity = '1'; b.onclick = () => { audio.play('ui'); if (!change(g, i)) tell('There is no room left to save on this device.'); }; row.append(b); }
  const t = document.createElement('textarea'); t.hidden = true; t.style.cssText = 'width:100%;height:80px;background:#1d1510;color:#efe4cb;border-radius:8px;font:13px monospace;pointer-events:auto;user-select:text';
  t.onkeydown = (e) => e.stopPropagation(); t.onkeyup = (e) => e.stopPropagation(); const put = button('Put it in place of this save', (b) => { const s = decode(t.value); if (!s) { tell('That is not one of this game’s backup codes.'); return; } if (!sure(b, `Replace this save with ${name(s)}?`)) return; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { tell('There is no room left to save on this device.'); return; } g.keep = () => {}; location.reload(); }); put.hidden = true;
  d.append(row, button('Make a backup code', () => { const s = load(); if (!s) { tell('There is nothing to back up yet.'); return; } t.hidden = false; t.readOnly = true; put.hidden = true; t.value = code(s); t.setAttribute('aria-label', 'Your backup code'); t.select(); void navigator.clipboard?.writeText(t.value).catch(() => {}); tell('Copy this somewhere safe. It holds this save and nothing about you.'); }), button('Use a backup code', () => { t.hidden = put.hidden = false; t.readOnly = false; t.value = ''; t.setAttribute('aria-label', 'Backup code'); t.focus(); tell('Paste the code here.'); }), t, put, say);
  return d;
}
