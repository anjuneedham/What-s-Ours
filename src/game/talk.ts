import type { Look } from '../actors/human';
import type { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { FOLK, SIGNS, type Act, type Beat, type Sign } from './folk';
import type { Game } from './game';

/** What somebody they have met remembers of them. */
export interface Tie { n: number; did: string[]; at: number }
export interface Ties { signs: Sign[]; who: Record<string, Tie> }

const I = (d: string) => `<svg viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`, HAND = '<path d="M20 58C16 46 14 40 9 34c-2-4 3-6 6-3l6 7V14c0-5 6-5 6 0v16V9c0-5 7-5 7 0v21V12c0-5 6-5 6 0v20V19c0-5 6-5 6 0v21c0 9-3 13-5 18Z"/>';
export const PIC: Record<Act, string> = {
  open: I(HAND), point: I('<path d="M6 40c8-2 12-8 20-8h28c5 0 5 7 0 7H36c4 1 4 6 0 7 3 2 2 6-2 6H20c-6 0-9-3-14-4Z"/><path d="M58 20l-8-6M60 30h-8M50 24"/>'), give: I('<path d="M6 44c8 10 44 10 52 0-6-3-10 0-14 2-6-6-18-6-24 0-4-2-8-5-14-2Z"/><path d="M22 34c0-14 20-14 20 0-4 5-16 5-20 0ZM32 12v8"/>'),
  copy: I('<circle cx="20" cy="16" r="7"/><circle cx="44" cy="16" r="7"/><path d="M20 23v18M8 20l12 10M20 41l-7 16M20 41l7 16M44 23v18M56 20L44 30M44 41l-7 16M44 41l7 16"/>'), sit: I('<circle cx="30" cy="16" r="8"/><path d="M29 24l-4 20h20l4 14M27 32l14 6M10 58h46"/>'), word: I('<path d="M8 12h48v28H32L20 54V40H8Z"/><path d="M20 26h24"/>'),
};
export const NAME: Record<Act, string> = { open: 'Show empty hands', point: 'Point', give: 'Hold out food', copy: 'Do what they did', sit: 'Sit down', word: 'Say a word' };
const POSE: Record<Act, Hunter['pose']> = { open: { reach: true }, point: { point: 0.05 }, give: { reach: true }, copy: {}, sit: { sit: true }, word: {} };

/** People who do not share a word with them. You answer with your body, they answer back, and next time they remember which. */
export class Talk {
  private busy = false; readonly mem: () => Ties;
  constructor(private g: Game) { this.mem = () => (g.save.ties ??= { signs: [], who: {} }); }
  knows(s: Sign) { return this.mem().signs.includes(s); }
  /** Somebody who could turn up now: not seen in a while, and with something left between you. */
  next(): string | null { const m = this.mem(), n = this.g.road.mem.n, L = Object.keys(FOLK).filter((id) => { const t = m.who[id]; return (this.g.people.can(id === 'knapper' && !this.g.people.alive(id) ? 'ketti' : id)) && (id !== 'knapper' || this.g.people.get(this.g.people.alive(id) ? id : 'ketti')!.dist(this.g.me.pos) < 75) && (t?.n ?? 0) < FOLK[id].visits.length && (!t || n - t.at >= 4) && !(FOLK[id].warm && this.g.season === 'winter'); }), old = L.filter((id) => m.who[id]); const P = old.length && Math.random() < 0.6 ? old : L; return P.length ? P[Math.floor(Math.random() * P.length)] : null; }
  look(id: string): Partial<Look> { return FOLK[id].look; }

  private ask(beat: Beat, told: string): Promise<Act> {
    const g = this.g, L = Object.keys(beat.r).filter((a) => a !== 'give' || g.save.inv.cooked + g.save.inv.berries > 0) as Act[], d = document.createElement('div'); g.ui.open = 'talk'; document.exitPointerLock?.(); g.input.clear(); d.className = 'hands'; d.innerHTML = L.map((a, i) => `<button data-a="${a}">${PIC[a]}<b>${NAME[a]}</b>${g.input.touch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join(''); { const p = document.createElement('p'); p.textContent = told; d.prepend(p); } g.ui.say(''); g.ui.el('over').append(d);
    return new Promise((res) => { const done = (a: Act) => { removeEventListener('keydown', key); d.remove(); g.ui.open = ''; audio.play('ui'); res(a); }, key = (e: KeyboardEvent) => { const i = +e.key - 1; if (L[i]) done(L[i]); }; addEventListener('keydown', key); d.querySelectorAll('button').forEach((b) => (b.onclick = () => done(b.dataset.a as Act))); });
  }
  /** One meeting, start to finish. Returns what they did, in order. */
  async meet(id: string, h: Hunter): Promise<Act[]> {
    if (this.busy) return []; this.busy = true; const g = this.g, s = g.story, F = FOLK[id], M = this.mem(), tie = (M.who[id] ??= { n: 0, did: [], at: 0 }), V = F.visits[Math.min(tie.n, F.visits.length - 1)], did: Act[] = [], me = g.denny; g.road.mine = true; const back = s.keepGoal();
    try {
      s.cine(); const a = me.yawTo(h.pos); if (me.dist(h.pos) > 3.2 || me.dist(h.pos) < 1.7) me.put(h.pos.x - Math.sin(a) * 2.4, h.pos.z - Math.cos(a) * 2.4, a); const n = g.neander, b = me.yawTo(h.pos); n.put(me.pos.x + Math.cos(b) * 1.4 - Math.sin(b) * 0.7, me.pos.z - Math.sin(b) * 1.4 - Math.cos(b) * 0.7, b); h.face = me.pos; me.face = h.pos; n.face = h.pos; s.two(me, h, 2.9); const open = typeof V.open === 'function' ? V.open(tie.did) : V.open; for (const t of [open].flat()) if (t) await s.line(t);
      for (const B of V.beats) {
        if (B.when && !B.when(tie.did, did)) continue; const known = B.sign && this.knows(B.sign); h.pose = { ...(B.pose ?? {}) }; s.two(me, h, 2.7, h); const t = typeof B.t === 'function' ? B.t(tie.did) : B.t; await s.line(t); if (B.sign) { if (known) { audio.play('learn'); await s.line(`She knows that one: ${SIGNS[B.sign]}.`); } else g.ui.say('<em>She has not seen that one before.</em>'); }
        const act = await this.ask(B, t); did.push(act); me.pose = act === 'copy' ? { ...(B.pose ?? { reach: true }) } : { ...POSE[act] }; if (act === 'give') { const i = g.save.inv; if (i.cooked) i.cooked--; else i.berries--; } if (act === 'word') audio.speak(g.save.words.friend ?? 'hoa', me.pitch);
        const r = B.r[act]!; for (const q of [typeof r === 'function' ? r(tie.did) : r].flat()) await s.line(q); if (B.sign && !known && (act === 'copy' || B.teach?.includes(act))) { M.signs.push(B.sign); g.ui.pop(`You know that now: ${SIGNS[B.sign]}`); audio.play('learn'); await s.wait(1.2); } me.pose = {};
      }
      if (V.end) await s.line(typeof V.end === 'function' ? V.end([...tie.did, ...did], did) : V.end); tie.n++; tie.did.push(...did); tie.at = g.road.mem.n; g.keep(); g.note('gesture');
    } finally { this.busy = false; g.road.mine = false; h.pose = {}; h.face = null; me.pose = {}; }
    s.play(); back(); return did;
  }
}
