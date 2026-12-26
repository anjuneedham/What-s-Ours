import type { Rnd } from './dsp';
import { INST } from './instruments';
import { MIRROR, STAYS, THEMES, UNDER, beatsOf, pitch, type Note, type Place } from './themes';

export type State = 'explore' | 'night' | 'cave' | 'storm' | 'scene' | 'tension' | 'fight' | 'triumph' | 'loss' | 'title' | 'silence';
export type Stem = 'ground' | 'voice' | 'answer' | 'pulse' | 'colour';
export const STEMS: Stem[] = ['ground', 'voice', 'answer', 'pulse', 'colour'];
/** One note: when and for how long in beats, on what, how hard. */
export interface Ev { b: number; d: number; i: string; hz: number; v: number; s: Stem; /** Slide in from this ratio. */ g?: number; /** Attack in seconds. */ a?: number; /** Where it stands, -1 left to 1 right. */ p?: number }
export interface Section { name: string; bpm: number; beats: number; ev: Ev[]; /** Beats of nothing afterwards. */ rest: number }
export interface Mood { state: State; place: Place; /** 0 alone, 1 to 4 their years together. */ stage: number; themes: string[]; /** 0..1, how bad or how busy. */ heat: number; foe: string; /** A written scene of its own; see SUITES. */ suite?: string }

/* ---------- small tools ---------- */
const gauss = (r: Rnd) => (r() + r() + r() - 1.5) * 0.8, pick = <T,>(r: Rnd, a: T[]) => a[Math.floor(r() * a.length)];
/** The octave where a whole tune fits an instrument, as near as possible to where it is wanted. */
function seat(p: Place, notes: Note[], inst: string, want: number) {
  const g = INST[inst].range; if (!g) return want; let best = want, s0 = 1e9; for (let o = -2; o <= 4; o++) { let s = Math.abs(o - want) * 0.9; for (const [k, , x] of notes) if (k !== null) { const f = pitch(p, k, o, x ?? 1); if (f < g[0]) s += Math.log2(g[0] / f) * 9; if (f > g[1]) s += Math.log2(f / g[1]) * 9; } if (s < s0) { s0 = s; best = o; } } return best;
}
const HOME_OCT: Record<string, number> = { hum: 2, oo: 2, low: 0, kin: 1, far: 1, throat: 0, flute: 2, reed: 2, horn: 1, bull: 0, stone: 2, wood: 2, ice: 2, dune: 0, deep: -1, tom: 1, drum: 0, hoh: 1 };
interface Say { at?: number; stretch?: number; shift?: number; vol?: number; stem?: Stem; /** Late by this many beats, and unsure of it. */ lag?: number; loose?: number; grace?: number; oct?: number; join?: number; pan?: number }
/** Someone sings a tune. Phrases swell and fall, hands are never exactly on the beat, and singers slide into the longer notes. */
function line(out: Ev[], m: Mood, r: Rnd, notes: Note[], inst: string, o: Say = {}) {
  const st = o.stretch ?? 1, sh = o.shift ?? 0, N = notes.map(([k, d, x]): Note => [k === null ? null : k + sh, d, x]), oct = seat(m.place, N, inst, o.oct ?? HOME_OCT[inst] ?? 1), total = beatsOf(N), loose = (o.loose ?? 1) * 0.022, short = !INST[inst].held; let b = 0, was = 0;
  for (const [k, d, x] of N) {
    if (k !== null) {
      const f = pitch(m.place, k, oct, x ?? 1), arch = 0.74 + 0.3 * Math.sin((Math.PI * (b + d * 0.4)) / total), v = (o.vol ?? 0.7) * arch * (1 + gauss(r) * 0.1) * (d < 0.75 ? 0.86 : 1), at = (o.at ?? 0) + (o.lag ?? 0) + b * st + gauss(r) * loose + (was ? 0 : 0.01);
      if (o.grace && d >= 1 && r() < o.grace) { const q = pitch(m.place, k + (r() < 0.7 ? 1 : -1), oct); out.push({ b: Math.max(0, at - 0.13), d: 0.13, i: inst, hz: q, v: v * 0.55, s: o.stem ?? 'voice', a: 0.012 }); }
      const slide = was && !short && d >= 1 && r() < 0.4 ? Math.max(0.84, Math.min(1.19, was / f)) : undefined; out.push({ b: Math.max(0, at), d: short ? d * st : d * st * (o.join ?? 0.94), i: inst, hz: f, v, s: o.stem ?? 'voice', g: slide, p: o.pan }); was = f;
    } else was = 0; b += d;
  } return (o.at ?? 0) + (o.lag ?? 0) + total * st;
}
const cell = (t: string, from = 0, n = 99): Note[] => { const N = THEMES[t].notes.slice(from, from + n); while (N.length && N[0][0] === null) N.shift(); while (N.length && N[N.length - 1][0] === null) N.pop(); return N; };
/** A long note underneath: the place itself, breathing in and out rather than droning on. */
function ground(out: Ev[], m: Mood, r: Rnd, beats: number, vol = 0.34, inst = m.place.ground) {
  let b = 0; while (b < beats - 2) { const d = Math.min(beats - b, 7 + r() * 6), five = m.place.steady.includes(4) && r() < 0.35, N: Note[] = [[five ? 4 : 0, 1]], oct = seat(m.place, N, inst, inst === 'deep' ? -1 : inst === 'kin' || inst === 'far' || inst === 'hum' ? 1 : 0); out.push({ b, d, i: inst, hz: pitch(m.place, N[0][0]!, oct - (five && oct > 0 ? 1 : 0)), v: vol * (0.8 + r() * 0.35), s: 'ground', a: 1.6 }); if (r() < 0.4) out.push({ b: b + 0.6, d: d - 0.8, i: inst, hz: pitch(m.place, 0, oct) * 1.0035, v: vol * 0.5, s: 'ground', a: 2 }); b += d + (r() < 0.5 ? r() * 3 : -1.2); }
}
/** The place talking to itself: a few struck or breathed things on the steady steps of its scale. */
function colour(out: Ev[], m: Mood, r: Rnd, from: number, to: number, every: number, vol = 0.4) {
  let b = from + r() * every * 0.6; while (b < to - 0.5) { const i = pick(r, m.place.colour), k = pick(r, m.place.steady) + (r() < 0.25 ? 7 : 0), n = r() < 0.3 && !INST[i].held ? 2 + Math.floor(r() * 2) : 1, oct = seat(m.place, [[k, 1]], i, HOME_OCT[i] ?? 1); for (let q = 0; q < n; q++) out.push({ b: b + q * (0.33 + r() * 0.2), d: INST[i].held ? 2 + r() * 3 : 1, i, hz: pitch(m.place, k + (q ? pick(r, [-1, 1, 2]) : 0), oct), v: vol * (0.6 + r() * 0.55) * (q ? 0.7 : 1), s: 'colour', a: INST[i].held ? 0.7 : undefined }); b += every * (0.55 + r() * 0.95); }
}
/** A line of beats written as text: X hard, x soft, o a ghost, . nothing. */
function beat(out: Ev[], m: Mood, r: Rnd, pat: string, i: string, at: number, per: number, step: number, vol: number, loose = 1, chance = 1) { [...pat].forEach((c, q) => { if (c === '.' || c === ' ' || (c !== 'X' && r() > chance)) return; out.push({ b: Math.max(0, at + q * per + gauss(r) * 0.018 * loose), d: 1, i, hz: pitch(m.place, step, seat(m.place, [[step, 1]], i, HOME_OCT[i] ?? 1)) * (1 + gauss(r) * 0.012), v: vol * (c === 'X' ? 1 : c === 'x' ? 0.72 : 0.4) * (1 + gauss(r) * 0.14), s: 'pulse' }); }); }
/** Let the end of a free phrase lean back. */
function ease(s: Section): Section { const L = s.beats, f = (b: number) => b + 0.035 * Math.max(0, b - (L - 4)) ** 2; s.ev.forEach((e) => { const a = f(e.b), z = f(e.b + e.d); e.b = a; e.d = z - a; }); s.beats = Math.ceil(f(L)); return s; }

/* ---------- who sings, at which age ---------- */
const DENNY = ['hum', 'hum', 'oo', 'oo', 'oo'], singer = (m: Mood, r: Rnd, t: string) => (t === 'denny' ? DENNY[m.stage] : t === 'neander' ? 'low' : t === 'mammoth' || t === 'old' ? pick(r, THEMES[t].by) : r() < 0.42 ? m.place.lead : t === 'friend' && m.stage < 4 ? pick(r, THEMES[t].by.slice(0, 2)) : pick(r, THEMES[t].by));
/** How well the two can sing together. Alone; then copying, late and wrong; then taking turns; then overlapping; then both at once. */
export const BOND = [{ gap: 9, lag: 0, loose: 1.4 }, { gap: 3, lag: 0.38, loose: 2.6 }, { gap: 1, lag: 0.16, loose: 1.7 }, { gap: -2, lag: 0.06, loose: 1.2 }, { gap: -4, lag: 0, loose: 0.9 }];

type Form = (m: Mood, r: Rnd, t: string, n?: number) => Section;
const sec = (name: string, m: Mood, r: Rnd, ev: Ev[], beats: number, rest = 0, k = 1): Section => ease({ name, bpm: m.place.bpm * k * (0.95 + r() * 0.1), beats: Math.ceil(beats), ev, rest });
const variant = (r: Rnd): Say => ({ stretch: pick(r, [1, 1, 1, 1.25, 1.5]), shift: pick(r, [0, 0, 0, 0, -3, 4]), grace: pick(r, [0, 0.12, 0.3]) });
export const FORMS: Record<string, Form> = {
  /** The ground before anyone sings. */
  open: (m, r) => { const L = 8 + Math.floor(r() * 5), ev: Ev[] = []; ground(ev, m, r, L, 0.32); colour(ev, m, r, 2, L, 3.4, 0.4); return sec('open', m, r, ev, L); },
  /** One voice, sometimes only the start of what it knows. */
  alone: (m, r, t) => { const ev: Ev[] = [], th = THEMES[t], bit = m.stage === 0 || r() < 0.3, i = singer(m, r, t), v = variant(r); v.stretch = (v.stretch ?? 1) * (th.slow ?? 1) * (bit ? 1.15 : 1); const e = line(ev, m, r, bit ? cell(t, 0, th.cut) : cell(t), i, { ...v, at: 1, vol: 0.72 }); if (r() < 0.65) ground(ev, m, r, e + 1, 0.26); if (r() < 0.5) colour(ev, m, r, 3, e, 5, 0.3); return sec('alone ' + t, m, r, ev, e + 2, 2 + Math.floor(r() * 4)); },
  /** She asks, he answers, as well as they can by now. */
  call: (m, r, t) => {
    const ev: Ev[] = [], th = THEMES[t], B = BOND[m.stage], two = t === 'denny' || t === 'neander' || t === 'friend', a = two ? DENNY[m.stage] : singer(m, r, t), b = two ? 'low' : m.place.second, k = th.slow ?? 1, first = two ? (m.stage < 2 ? cell('denny', 0, 3) : cell('friend', 0, 6)) : cell(t, 0, th.cut);
    const back: Note[] = !two ? cell(t, th.cut) : m.stage === 0 ? [] : m.stage === 1 ? (r() < 0.5 ? [[3, 1], [2, 1], [0, 3]] : cell('neander', 0, 4)) : m.stage === 2 ? cell('neander', 0, 4) : cell('friend', 6); let e = line(ev, m, r, first, a, { at: 0.5, vol: 0.72, stretch: k, grace: 0.1 });
    if (back.length) e = Math.max(e, line(ev, m, r, back, b, { at: Math.max(1, e + (two ? B.gap : 0)), lag: two ? B.lag : 0, loose: two ? B.loose : 1, vol: 0.74, stem: 'answer', stretch: k })); else e += B.gap; if (r() < 0.6) ground(ev, m, r, e, 0.24); return sec('call ' + t, m, r, ev, e + 1.5, 1 + Math.floor(r() * 4));
  },
  /** The same tune a little later and lower: two people who have started to finish each other's sentences. */
  canon: (m, r, t) => { const ev: Ev[] = [], th = THEMES[t], k = th.slow ?? 1, a = singer(m, r, t), b = a === 'low' ? 'hum' : 'low', N = cell(t), e1 = line(ev, m, r, N, a, { at: 0, vol: 0.68, stretch: k }), e = line(ev, m, r, N.slice(0, Math.max(4, N.length - 2)), b, { at: th.notes[2][1] > 2 ? 3 : 4, vol: 0.6, stem: 'answer', stretch: k, shift: r() < 0.4 ? -3 : 0 }); if (r() < 0.5) ground(ev, m, r, e, 0.22); return sec('canon ' + t, m, r, ev, Math.max(e, e1) + 1, 2); },
  /** Both at once, each on their own line, and neither line is the tune. */
  together: (m, r, t) => { const ev: Ev[] = [], th = THEMES[t], k = th.slow ?? 1, N = cell(t), e = line(ev, m, r, N, t === 'friend' ? 'oo' : singer(m, r, t), { vol: 0.72, stretch: k }); if (t === 'friend') { line(ev, m, r, UNDER, 'low', { vol: 0.7, stem: 'answer', oct: 1 }); if (r() < 0.55) line(ev, m, r, N, 'flute', { vol: 0.34, stem: 'colour', at: 0.03, loose: 2 }); } else line(ev, m, r, N, 'kin', { vol: 0.42, stem: 'answer', stretch: k, loose: 3 }); ground(ev, m, r, e, 0.26); return sec('together ' + t, m, r, ev, e + 1, 2); },
  /** Feet. A tune that goes with walking, and never quite the same feet twice. */
  walk: (m, r, t) => {
    const ev: Ev[] = [], th = THEMES[t], five = t === 'road', bar = five ? 5 : 4, k = 1, N = cell(t), L = Math.ceil(beatsOf(N) / bar) * bar + bar, P = m.place.pulse, a = five ? ['X..x.', 'X.x..', 'x..X.'] : ['X.x.', 'X..x', 'x.X.'], A = pick(r, a);
    for (let b = 0; b < L; b += bar) { beat(ev, m, r, r() < 0.2 ? pick(r, a) : A, P[0], b, 1, 0, 0.36, 1.4, 0.9); if (b >= bar && r() < 0.8) beat(ev, m, r, five ? pick(r, ['.x.x..x.x.', '..x..xx...']) : pick(r, ['..x...xx', '.x.x..x.', '...x..x.']), P[1], b, 0.5, 4, 0.24, 1.4, 0.75); if (P[2] && b >= bar * 2 && r() < 0.5) beat(ev, m, r, five ? '....x' : '..x.', P[2], b, 1, 2, 0.2, 1.2, 0.8); }
    line(ev, m, r, N, singer(m, r, t), { at: bar, vol: 0.66, stretch: k, grace: 0.2 }); if (m.stage > 2 && r() < 0.6) line(ev, m, r, cell(t, 0, th.cut), 'low', { at: bar * 2, vol: 0.4, stem: 'answer' }); return { name: 'walk ' + t, bpm: (m.place.bpm + 16) * (0.97 + r() * 0.06), beats: L, ev, rest: bar };
  },
  /** Nobody sings. The place does. */
  place: (m, r) => { const L = 12 + Math.floor(r() * 9), ev: Ev[] = []; ground(ev, m, r, L, 0.28); colour(ev, m, r, 1, L, 2.4, 0.46); if (r() < 0.4) line(ev, m, r, [[m.place.steady[1], 3], [m.place.steady[2], 2], [0, 5]], m.place.lead, { at: 4, vol: 0.4 }); return sec('place', m, r, ev, L, 2); },
  /** The last three notes again, slower, and something small set down. */
  close: (m, r, t) => { const ev: Ev[] = [], N = cell(t).slice(-3), e = line(ev, m, r, N, singer(m, r, t), { at: 0.5, vol: 0.5, stretch: 1.6 }); ground(ev, m, r, e + 2, 0.22); const i = pick(r, ['stone', 'teeth', 'wood', 'ice']); ev.push({ b: e + 1, d: 2, i, hz: pitch(m.place, 0, seat(m.place, [[0, 1]], i, 2)), v: 0.34, s: 'colour' }); return sec('close ' + t, m, r, ev, e + 4); },
};

/* ---------- written scenes: the moments that matter most ---------- */
const soft = (ev: Ev[], m: Mood, i: string, b: number, v: number, step = 0, oct = HOME_OCT[i] ?? 0, d = 2, p?: number) => ev.push({ b, d, i, hz: pitch(m.place, step, seat(m.place, [[step, 1]], i, oct)), v, s: i === 'drum' || i === 'stomp' ? 'ground' : 'colour', p });
const calfCall: Note[] = [[7, 1], [3, 1], [0, 2.5]];
Object.assign(FORMS, {
  /** Something done for nothing. Said once, said again lower by whoever is beside them, and left there. */
  kind: (m, r) => { const ev: Ev[] = [], N = THEMES.kind.notes, e = line(ev, m, r, N, m.stage > 1 && r() < 0.5 ? 'oo' : 'hum', { at: 0.5, vol: 0.55, stretch: 1.25 }), z = m.stage ? line(ev, m, r, N.slice(-2), 'low', { at: e - 1, vol: 0.46, stem: 'answer', stretch: 1.3, lag: BOND[m.stage].lag }) : e; ground(ev, m, r, z, 0.2, 'hum'); return sec('kind', m, r, ev, z + 1, 4); },
  /** The hurt wolf, before she trusts them. Half a howl, a long wait, and a hand held out. */
  tend: (m, r) => { const ev: Ev[] = [], e = line(ev, m, r, cell('wolf', 0, 2 + Math.floor(r() * 2)), 'far', { at: 0.5, vol: 0.46, stretch: 1.2, pan: -0.4 }), z = line(ev, m, r, THEMES.kind.notes.slice(0, r() < 0.4 ? 2 : 4), 'hum', { at: e + 2 + r() * 2, vol: 0.46, stretch: 1.2, pan: 0.2 }); if (r() < 0.6) soft(ev, m, 'breath', e + 1, 0.3); ground(ev, m, r, z, 0.18, 'deep'); return sec('tend', m, r, ev, z + 2, 5); },
  /** She stands halfway. On one side her own people howl; on the other two voices sing the end of the friendship tune, and stop before its last note. */
  choice: (m, r) => {
    const ev: Ev[] = [], left = () => { const a = line(ev, m, r, cell('wolf', 0, 4), 'far', { at: b, vol: 0.62, pan: -0.75 }); line(ev, m, r, cell('wolf', 0, 3), 'far', { at: b + 2 + r(), vol: 0.44, pan: -0.5, shift: r() < 0.5 ? 3 : -3 }); return a; }, right = () => { const N = cell('friend', 6).slice(0, 5), a = line(ev, m, r, N, 'oo', { at: b, vol: 0.44, pan: 0.6, stem: 'answer' }); line(ev, m, r, UNDER.slice(4, 8), 'low', { at: b, vol: 0.42, pan: 0.75, stem: 'answer', oct: 1 }); return a; }; let b = 1; const first = r() < 0.7; b = (first ? left() : right()) + 0.5; b = (first ? right() : left()) + 1;
    b = line(ev, m, r, r() < 0.5 ? [[4, 1.5], [8, 2.5], [7, 2]] : [[4, 2], [7, 3]], 'reed', { at: b, vol: 0.3, pan: 0 }) + 1; for (let q = 0; q < b; q += 2) { soft(ev, m, 'drum', q, 0.26); soft(ev, m, 'drum', q + 0.4, 0.15); } ground(ev, m, r, b, 0.26, 'deep'); return sec('choice', m, r, ev, b, 1, 0.95);
  },
  /** Her howl comes down, for the first time, on their ground note. */
  stays: (m, r) => { const ev: Ev[] = [], e = line(ev, m, r, STAYS, 'oo', { at: 0.5, vol: 0.62, pan: -0.1 }); line(ev, m, r, [[0, 5], [-3, 3], [-4, 2], [-1, 1], [0, 5]], 'low', { at: 2.5, vol: 0.5, stem: 'answer', oct: 1, pan: 0.3 }); line(ev, m, r, cell('wolf', 0, 2), 'far', { at: e + 0.5, vol: 0.3, pan: -0.8, stretch: 1.3 }); soft(ev, m, 'teeth', e - 3, 0.3); ground(ev, m, r, e, 0.24, 'hum'); return sec('stays', m, r, ev, e + 5, 6, 0.9); },
  /** Three pulls. The little one's call is the mammoth tune, too high and too fast; the answer is a hum and three heavy breaths. */
  rescue: (m, r) => { const ev: Ev[] = []; let b = line(ev, m, r, calfCall, 'reed', { at: 0.5, vol: 0.42, stretch: 0.8, pan: 0.3 }) + 0.5; const z = line(ev, m, r, THEMES.kind.notes, m.stage > 2 && r() < 0.5 ? 'oo' : 'hum', { at: b, vol: 0.52, stretch: 1.1 }); for (const q of [b + 1, b + 4, b + 7]) { soft(ev, m, 'breath', q, 0.42); soft(ev, m, 'drum', q + 0.5, 0.34); soft(ev, m, 'stomp', q + 0.52, 0.2); } b = Math.max(z, b + 8); if (r() < 0.6) line(ev, m, r, cell('neander', 0, 4), 'low', { at: b - 3, vol: 0.4, stem: 'answer', stretch: 1.1 }); ground(ev, m, r, b, 0.26, r() < 0.5 ? 'deep' : 'hum'); return sec('rescue', m, r, ev, b + 1.5, 2); },
  /** Walking it home. Two sizes of feet, one of them always catching up. */
  little: (m, r) => { const ev: Ev[] = [], L = 16; for (let q = 0; q < L; q += 2) { soft(ev, m, 'stomp', q, 0.3); soft(ev, m, 'tom', q + 0.66 + r() * 0.1, 0.17, 4); if (r() < 0.8) soft(ev, m, 'tom', q + 1.3 + r() * 0.12, 0.14, 7); if (r() < 0.3) soft(ev, m, 'tom', q + 1.62, 0.12, 4); } line(ev, m, r, calfCall, 'reed', { at: 1 + r(), vol: 0.34, stretch: 0.6, pan: 0.4 }); line(ev, m, r, r() < 0.5 ? cell('denny', 0, 3) : THEMES.kind.notes, 'hum', { at: 5, vol: 0.5 }); if (r() < 0.7) line(ev, m, r, calfCall, 'reed', { at: 10 + r() * 2, vol: 0.28, stretch: 0.55, pan: 0.5, shift: r() < 0.5 ? 2 : 0 }); ground(ev, m, r, L, 0.18, 'hum'); return { name: 'little', bpm: m.place.bpm + 14, beats: L, ev, rest: 4 }; },
  /** She comes for it, and does not charge. Her tune and Denny's, together, are one shape and its reflection. */
  mirror: (m, r) => { const ev: Ev[] = [], k = 1.15, e = line(ev, m, r, THEMES.mammoth.notes, 'throat', { at: 1, vol: 0.72, stretch: k, pan: -0.25, loose: 2 }); line(ev, m, r, MIRROR, 'oo', { at: 1.1, vol: 0.52, stretch: k, pan: 0.25, stem: 'answer', loose: 1.6 }); const z = line(ev, m, r, THEMES.kind.notes, 'low', { at: e + 1, vol: 0.42, stem: 'answer', stretch: 1.2 }); if (r() < 0.6) line(ev, m, r, calfCall, 'reed', { at: e - 3, vol: 0.22, stretch: 0.8, pan: 0.5 }); ground(ev, m, r, z, 0.32, 'deep'); return sec('mirror', m, r, ev, z + 2, 5, 0.92); },
  /** An evening. Somebody hums a piece of something, somebody turns a stick over. */
  hearth: (m, r, t) => { const ev: Ev[] = [], N = r() < 0.6 ? cell('home') : cell(t), a = Math.floor(r() * 2) * 3, e = line(ev, m, r, N.slice(a, a + 3 + Math.floor(r() * 4)), r() < 0.7 ? 'hum' : 'low', { at: 1 + r() * 2, vol: 0.48, stretch: 1.2, loose: 2 }); for (let q = 0; q < 3; q++) if (r() < 0.6) soft(ev, m, pick(r, ['wood', 'breath', 'stone', 'teeth']), r() * e, 0.16 + r() * 0.12, pick(r, m.place.steady)); return sec('hearth', m, r, ev, e + 3, 6 + Math.floor(r() * 8), 0.9); },
  /** She goes with them. Her howl and theirs, further off each time; the hand is still held out, and nothing takes it. */
  goes: (m, r) => { const ev: Ev[] = [], a = line(ev, m, r, cell('wolf', 0, 4), 'far', { at: 0.5, vol: 0.55, pan: -0.3 }), b = line(ev, m, r, cell('wolf', 0, 3), 'far', { at: a + 1, vol: 0.36, pan: -0.6, stretch: 1.2 }), e = line(ev, m, r, cell('wolf', 0, 2), 'far', { at: b + 2, vol: 0.2, pan: -0.85, stretch: 1.5 }), z = line(ev, m, r, THEMES.kind.notes.slice(0, 3), 'hum', { at: e + 1.5, vol: 0.46, stretch: 1.3, pan: 0.2 }); ground(ev, m, r, z, 0.2, 'hum'); return sec('goes', m, r, ev, z + 4, 8, 0.88); },
  /** The herd stands round one who is finished. Her tune, by one voice fewer each time, and no drum anywhere. */
  finished: (m, r, _t, n = 0) => { const ev: Ev[] = [], N = THEMES.mammoth.notes, k = Math.min(n, 3), e = line(ev, m, r, k < 2 ? N : N.slice(0, 3), 'throat', { at: 1, vol: 0.62 - k * 0.1, stretch: 1.25, pan: -0.15, loose: 2 }); if (k < 1) line(ev, m, r, N.slice(0, 3), 'horn', { at: 2.2, vol: 0.3, stretch: 1.25, pan: 0.35, oct: 1 }); if (k < 2) line(ev, m, r, calfCall, 'reed', { at: e - 2, vol: 0.18, stretch: 1.1, pan: 0.5 }); const z = line(ev, m, r, THEMES.kind.notes, r() < 0.5 ? 'hum' : 'low', { at: e + 1.5, vol: 0.44, stretch: 1.35 }); soft(ev, m, 'breath', z + 1, 0.3); ground(ev, m, r, z, 0.28, 'deep'); return sec('finished', m, r, ev, z + 4, 5, 0.86); },
  /** Everything that got out of the fire, on one bank. Two notes from each of them, taking care not to touch, over one ground. */
  truce: (m, r) => { const ev: Ev[] = [], who: [string, string, number][] = [['wolf', 'far', -0.7], ['old', 'horn', 0.6], ['danger', 'low', -0.3], ['play', 'reed', 0.4], ['denny', 'hum', 0.1], ['neander', 'low', 0.25]]; let b = 1; for (let q = 0; q < 4; q++) { const [t, i, p] = who.splice(Math.floor(r() * who.length), 1)[0]; b = line(ev, m, r, t === 'danger' ? [[0, 2], [-1, 2]] : cell(t, 0, 2), i, { at: b, vol: 0.4, stretch: 1.5, pan: p }) + 1 + r(); } ground(ev, m, r, b, 0.32, 'hum'); return sec('truce', m, r, ev, b + 1, 3, 0.88); },
  /** Two feet and a round hole. */
  watcher: (m, r) => { const ev: Ev[] = [], L = 15; for (let q = 0; q < L - 2; q += 3) { soft(ev, m, 'stomp', q, 0.2, 0, 0, 1, -0.5 + q * 0.06); soft(ev, m, 'stomp', q + 0.8, 0.17, 0, 0, 1, -0.45 + q * 0.06); soft(ev, m, 'wood', q + 1.5, 0.34, 0, 3, 1, -0.4 + q * 0.06); } line(ev, m, r, THEMES.mother.notes.slice(0, 3), 'low', { at: 3, vol: 0.34, stretch: 1.2, loose: 1.6 }); if (r() < 0.5) soft(ev, m, 'breath', 11.5, 0.24); ground(ev, m, r, L, 0.2, 'deep'); return sec('watcher', m, r, ev, L, 5, 0.95); },
  /** He is not there. Her half of the friendship tune, and then the exact length of his, empty. */
  without: (m, r) => { const ev: Ev[] = [], F = THEMES.friend.notes, e = line(ev, m, r, F.slice(0, 6), r() < 0.6 ? 'hum' : 'oo', { at: 0.5, vol: 0.5, stretch: 1.2, loose: 1.5 }); ground(ev, m, r, e, 0.18, 'hum'); return sec('without', m, r, ev, e + 1.2 * F.slice(6).reduce((q, x) => q + x[1], 0), 8, 0.9); },
  /** And here it is. */
  back: (m, r) => { const ev: Ev[] = [], F = THEMES.friend.notes, e = line(ev, m, r, F.slice(6), 'low', { at: 1, vol: 0.55, stretch: 1.25, pan: 0.3 }), z = line(ev, m, r, F.slice(-4), 'oo', { at: e + 1, vol: 0.46, stretch: 1.2, pan: -0.2 }); line(ev, m, r, UNDER.slice(-4), 'low', { at: e + 1, vol: 0.42, stretch: 1.2, pan: 0.25, stem: 'answer' }); ground(ev, m, r, z, 0.24, 'hum'); return sec('back', m, r, ev, z + 3, 6, 0.92); },
  /** The same note, at last. */
  truth: (m, r) => { const ev: Ev[] = [], N = THEMES.truth.notes, e = line(ev, m, r, N, 'hum', { at: 0.5, vol: 0.5, stretch: 1.2, pan: -0.15 }); line(ev, m, r, N, 'low', { at: 0.5, vol: 0.48, stretch: 1.2, pan: 0.2, stem: 'answer', oct: 1 }); return sec('truth', m, r, ev, e + 3, 6, 0.9); },
  /** Something is not being said. The friendship tune gets as far as the turn, and somebody closes a hand over it. */
  unsaid: (m, r) => { const ev: Ev[] = [], e = line(ev, m, r, THEMES.friend.notes.slice(0, 5), 'hum', { at: 0.5, vol: 0.46, stretch: 1.1 }); line(ev, m, r, [[0, 2, 1.067]], 'low', { at: e - 0.5, vol: 0.34, stem: 'answer', stretch: 1.4 }); soft(ev, m, 'wood', e + 0.1, 0.26); return sec('unsaid', m, r, ev, e + 4, 6, 0.92); },
  /** Keeping the fire in while something walks round it. The home tune, hummed to keep the hummer brave, and each time cut short. */
  vigil: (m, r) => { const ev: Ev[] = [], L = 18, a = Math.floor(r() * 2) * 2, N = THEMES.home.notes.slice(a, a + 2 + Math.floor(r() * 3)), e = line(ev, m, r, N, r() < 0.75 ? 'hum' : 'low', { at: 1 + r(), vol: 0.46, stretch: 1.15, loose: 1.6 }); line(ev, m, r, [[r() < 0.5 ? 7 : 4, 2.5]], 'far', { at: e + 1.5 + r() * 2, vol: 0.24 + m.heat * 0.16, pan: r() < 0.5 ? -0.8 : 0.8, shift: 0 }); for (let q = 0; q < L; q += 3) { soft(ev, m, 'drum', q, 0.2 + m.heat * 0.14); soft(ev, m, 'drum', q + 0.45, 0.12 + m.heat * 0.08); } if (r() < 0.6) soft(ev, m, 'breath', e + 0.6, 0.3); if (r() < 0.5) soft(ev, m, 'teeth', e + 4, 0.16, 0, 0, 1, r() < 0.5 ? -0.7 : 0.7); ground(ev, m, r, L, 0.22, 'deep'); return sec('vigil', m, r, ev, L, 3, 0.95); },
  /** Making something. The tapping stops to look at what it has done, and starts again. */
  craft: (m, r) => { const ev: Ev[] = [], L = 20; for (let b = 0; b < L; ) { const n = 2 + Math.floor(r() * 4); for (let q = 0; q < n; q++) { soft(ev, m, 'wood', b + q * 0.5 + gauss(r) * 0.03, 0.26 + (q === n - 1 ? 0.14 : 0), q === n - 1 ? 4 : 0); if (q === n - 1 && r() < 0.5) soft(ev, m, 'stone', b + q * 0.5 + 0.02, 0.18, 7); } b += n * 0.5 + 1 + Math.floor(r() * 3); if (r() < 0.25) soft(ev, m, 'scrape', b - 1, 0.14); } line(ev, m, r, cell('work'), r() < 0.6 ? 'hum' : 'low', { at: 3, vol: 0.44, loose: 2 }); return sec('craft', m, r, ev, L, 4); },
  /** Real cold. Breath, one struck thing a long way off, two notes, and nothing. */
  cold: (m, r, t) => { const ev: Ev[] = [], L = 12 + Math.floor(r() * 5); soft(ev, m, 'breath', 0.5, 0.3); soft(ev, m, 'breath', 3.4 + r(), 0.24); soft(ev, m, 'ice', 2 + r() * 3, 0.3, pick(r, m.place.steady), 2, 4); line(ev, m, r, cell(t, 0, 2), 'far', { at: 5, vol: 0.4, stretch: 1.6 }); if (r() < 0.5) soft(ev, m, 'ice', 9 + r() * 2, 0.22, pick(r, m.place.steady), 2, 4); return sec('cold', m, r, ev, L, 8, 0.85); },
} as Record<string, Form>);
/** Which forms make up each written scene. They go round until the scene is over, and no two rounds are alike. */
export const SUITES: Record<string, [string, string][][]> = {
  tend: [[['tend', 'wolf'], ['kind', 'kind']], [['tend', 'wolf'], ['tend', 'wolf']]], choice: [[['choice', 'wolf'], ['choice', 'wolf'], ['choice', 'wolf']]], stays: [[['stays', 'wolf']]], rescue: [[['rescue', 'kind'], ['rescue', 'kind']]], little: [[['little', 'kind'], ['little', 'kind'], ['kind', 'kind']]], mirror: [[['mirror', 'mammoth'], ['kind', 'kind']]],
  kind: [[['kind', 'kind']]], hearth: [[['hearth', 'home'], ['hearth', 'home']], [['hearth', 'friend']], [['hearth', 'home'], ['craft', 'work']]], goes: [[['goes', 'wolf']]], finished: [[['finished', 'mammoth'], ['finished', 'mammoth'], ['finished', 'mammoth']]], truce: [[['truce', 'home'], ['truce', 'home']]], watcher: [[['watcher', 'watcher']]], without: [[['without', 'friend'], ['without', 'friend']]], back: [[['back', 'friend']]], truth: [[['truth', 'truth']]], unsaid: [[['unsaid', 'friend']]], vigil: [[['vigil', 'home'], ['vigil', 'home']]], craft: [[['craft', 'work'], ['craft', 'work']], [['craft', 'work'], ['hearth', 'home']]], cold: [[['cold', 'denny'], ['cold', 'home']], [['cold', 'friend'], ['alone', 'friend']]],
};

/* ---------- being hunted ---------- */
interface Beat { bpm: number; per: number; bar: number; low: string[]; high: string[]; extra: string[]; on: [string, string, string] }
const HUNT: Record<string, Beat> = {
  /** Packs run in threes: it never lands where the last one did. */
  pack: { bpm: 132, per: 1 / 3, bar: 4, low: ['X..x..X..x..', 'X....xX..x..', 'X..x.....x.x'], high: ['..x..x..x.xx', '..x.x...x..x', '.xx...x..xx.'], extra: ['x.xx.xx.xx.x', '..x..x..x..x'], on: ['drum', 'tom', 'wood'] },
  /** Cats wait. Most of this is holes. */
  cat: { bpm: 112, per: 0.25, bar: 4, low: ['X.....x.........', 'X.........x.....', 'X.....xx........'], high: ['........x..x...x', '....x........xx.', '..........x..x..'], extra: ['....x.......x...', '..x.......x..x..'], on: ['drum', 'tom', 'scrape'] },
  /** Big things have weight and are in no hurry. */
  big: { bpm: 88, per: 0.25, bar: 4, low: ['X.......X...x...', 'X.....x.X.......', 'X.......X.x.x...'], high: ['....x.......x.xx', '....x..x....x...', '......x.....x.x.'], extra: ['..x...x...x...x.', '....X.......X...'], on: ['drum', 'tom', 'stomp'] },
};
const HUNTER: Record<string, string> = { wolf: 'pack', hyena: 'pack', cat: 'cat', lion: 'cat', bear: 'big', moose: 'big', rhino: 'big', mammoth: 'big' };
function fight(m: Mood, r: Rnd, n: number): Section {
  const H = HUNT[HUNTER[m.foe] ?? 'pack'], ev: Ev[] = [], L = 8, h = m.heat, thin = n > 3 && n % 5 === 4, fill = n % 4 === 3, S = H.bar / H.per; const A = pick(r, H.low), B = pick(r, H.high), X = pick(r, H.extra);
  for (let b = 0; b < L; b += H.bar) { const last = fill && b + H.bar >= L; beat(ev, m, r, A, H.on[0], b, H.per, 0, 0.82, 0.6, 0.94); if (!thin && (h > 0.25 || n > 0)) beat(ev, m, r, last ? 'x'.repeat(S / 2) + 'xXxXXX'.repeat(3).slice(0, S / 2) : B, H.on[1], b, H.per, last ? 2 : 4, 0.6, 0.7, last ? 0.8 : 0.9); if (!thin && h > 0.45) beat(ev, m, r, X, H.on[2], b, H.per, 4, 0.42, 0.9, 0.85); }
  if (r() < 0.75) line(ev, m, r, r() < 0.6 ? cell('danger') : [[0, 2.5], [0, 1.5, 1.067], [0, 3]], 'horn', { vol: 0.42 + h * 0.2, stem: 'ground', oct: 0 }); if (n % 2 === 1 || h > 0.7) for (const b of [3, 7]) if (r() < 0.4 + h * 0.4) ev.push({ b: b + gauss(r) * 0.03, d: 0.6, i: 'hoh', hz: pitch(m.place, r() < 0.5 ? 0 : 4, 1), v: 0.5 + h * 0.2, s: 'voice' });
  // In the middle of it, one of them calls. How the other answers depends on how long they have known each other.
  if (n % 3 === 2) { line(ev, m, r, cell('denny', 0, 3), m.stage ? 'oo' : 'hum', { vol: 0.72, stretch: 0.75 }); if (m.stage > 1) line(ev, m, r, cell('neander', 0, 4), 'low', { at: m.stage > 2 ? 2.5 : 4, vol: 0.74, stem: 'answer', stretch: 0.66, lag: BOND[m.stage].lag }); }
  if (m.stage === 0) for (let b = 1; b < L; b += 2) ev.push({ b: b + gauss(r) * 0.04, d: 0.5, i: 'breath', hz: 1, v: 0.5, s: 'colour' });
  if (n === 0) ev.push({ b: 0, d: 2, i: 'drum', hz: pitch(m.place, 0, 0), v: 1, s: 'pulse' }, { b: 0.02, d: 1, i: 'stomp', hz: 1, v: 0.8, s: 'pulse' }, { b: 0.05, d: 3, i: 'scrape', hz: 1, v: 0.6, s: 'colour' }); return { name: 'fight ' + (HUNTER[m.foe] ?? 'pack'), bpm: H.bpm * (1 + h * 0.06), beats: L, ev, rest: 0 };
}
function tension(m: Mood, r: Rnd, n: number): Section {
  const ev: Ev[] = [], L = 8, h = m.heat; for (let b = 0; b < L; b += 2) { beat(ev, m, r, 'X.o.', 'drum', b, 0.33, 0, 0.4 + h * 0.3, 1, 0.9); beat(ev, m, r, 'x.o.', 'tom', b + 0.01, 0.33, 0, 0.16 + h * 0.2, 1, 0.9); if (h > 0.6) beat(ev, m, r, '....x.', 'drum', b, 0.33, 0, 0.28, 1); } if (n % 2 === 0) ground(ev, m, r, L, 0.3 + h * 0.1, m.place.ground === 'deep' || r() < 0.5 ? 'deep' : 'throat');
  if (r() < 0.55) ev.push({ b: r() * 5, d: 2, i: 'scrape', hz: 1, v: 0.3 + h * 0.2, s: 'colour' }); if (r() < 0.6) ev.push({ b: 1 + r() * 5, d: 1, i: 'breath', hz: 1, v: 0.38, s: 'colour' }); if (n % 3 === 1 || (h > 0.5 && r() < 0.5)) line(ev, m, r, cell('danger', 0, 3 + Math.floor(r() * 4)), pick(r, ['low', 'horn']), { at: r() * 1.5, vol: 0.36, oct: 0 });
  // Low drums do not come out of a phone. A dry tick after each beat does, and is all the warning a phone player gets.
  for (let b = 1; b < L; b += 2) soft(ev, m, 'wood', b + 0.33, 0.2 + h * 0.2, r() < 0.7 ? 0 : 4, 3); if (r() < 0.35 + h * 0.4) soft(ev, m, 'teeth', 2 + Math.floor(r() * 4) + 0.66, 0.2 + h * 0.15);
  return { name: 'tension', bpm: 60 + h * 22, beats: L, ev, rest: 0 };
}
function triumph(m: Mood, r: Rnd): Section {
  const ev: Ev[] = [], N = m.stage === 0 ? cell('denny', 0, 3) : m.stage < 3 ? cell('friend', 6) : cell('friend'), L = Math.ceil(beatsOf(N) / 4) * 4 + 4; for (let b = 0; b < L - 4; b += 4) { beat(ev, m, r, 'X..xX.x.', 'drum', b, 0.5, 0, 0.62, 1, 0.95); if (m.stage) beat(ev, m, r, '..X...X.', 'clap', b, 0.5, 0, 0.4, 1.3, 0.95); if (m.stage > 1) beat(ev, m, r, pick(r, ['.x.x.x.x', '.xx..xx.']), 'stomp', b, 0.5, 0, 0.36, 1.4, 0.85); }
  line(ev, m, r, N, m.stage ? 'oo' : 'hum', { vol: 0.76 }); if (m.stage) line(ev, m, r, m.stage < 3 ? N : UNDER, 'low', { vol: 0.66, stem: 'answer', lag: BOND[m.stage].lag, loose: BOND[m.stage].loose }); if (m.stage > 2) line(ev, m, r, N, 'kin', { vol: 0.4, stem: 'colour', loose: 3 }); ev.push({ b: L - 4, d: 3, i: 'drum', hz: pitch(m.place, 0, 0), v: 0.7, s: 'pulse' }); return { name: 'triumph', bpm: 96, beats: L, ev, rest: 4 };
}
function loss(m: Mood, r: Rnd): Section { const ev: Ev[] = []; const e = line(ev, m, r, cell('home', 0, 6), m.stage > 1 && r() < 0.5 ? 'low' : 'hum', { at: 1.5, vol: 0.62, stretch: 1.3 }); ground(ev, m, r, 9, 0.24, 'deep'); ev.push({ b: e + 1, d: 1, i: 'breath', hz: 1, v: 0.4, s: 'colour' }); return sec('loss', m, r, ev, e + 3, 6, 0.8); }

/** The arranger: given the moment and what has just been played, write the next few bars. */
export class Arranger {
  private plan: [string, string][] = []; private last: string[] = []; private n = 0; private was = ''; constructor(private r: Rnd) {}
  reset() { this.plan = []; this.n = 0; }
  private theme(m: Mood) { const L = m.themes.filter((t) => THEMES[t]), fresh = L.filter((t) => !this.last.slice(-Math.min(2, L.length - 1)).includes(t)), t = L.length ? (this.r() < 0.6 || fresh.length < 2 ? fresh[0] ?? L[0] : pick(this.r, fresh)) : 'friend'; this.last.push(t); if (this.last.length > 8) this.last.shift(); return t; }
  /** Null means: enough for now. Let the wind have it. */
  next(m: Mood): Section | null {
    const r = this.r; const key = m.state + (m.suite ?? ''); if (key !== this.was) { this.reset(); this.was = key; } const n = this.n++;
    if (m.state === 'silence') return null; if (m.state === 'fight') return fight(m, r, n); if (m.state === 'tension') return tension(m, r, n);
    if (m.state === 'triumph') return n ? null : triumph(m, r); if (m.state === 'loss') return n ? null : loss(m, r);
    if (!this.plan.length) { if (n) { this.n = 0; return null; } const a = this.theme(m); this.plan = this.sketch(m, a); }
    const [f, t] = this.plan.shift()!; const s = FORMS[f](m, r, t, n); if (m.state === 'scene') { s.ev = s.ev.filter((e) => e.s !== 'pulse'); s.bpm *= 0.92; s.rest += 2; } return s;
  }
  private sketch(m: Mood, a: string): [string, string][] {
    const r = this.r, late = m.stage >= 3, join = m.stage >= 4 ? 'together' : late ? 'canon' : 'call', other = () => (m.themes.length > 1 ? this.theme(m) : a), walks = ['road', 'people', 'play', 'friend', 'again', 'neander'].includes(a);
    if (m.suite && SUITES[m.suite]) return pick(r, SUITES[m.suite]).slice(); if (a === 'kind') return [['kind', a]]; if (a === 'work') return pick(r, SUITES.craft).slice();
    switch (m.state) {
      case 'title': return [['open', a], ['alone', 'mother'], ['together', 'friend'], ['close', 'friend']];
      case 'scene': return pick(r, [[['alone', a], [join, a]], [['call', a], ['alone', a]], [['open', a], ['alone', a]]] as [string, string][][]);
      case 'storm': return pick(r, [[['call', 'denny']], [['alone', 'denny'], ['call', 'friend']], [['place', a]]] as [string, string][][]);
      case 'cave': return pick(r, [[['open', a], ['alone', a], ['close', a]], [['alone', a], ['call', 'friend']], [['alone', a], [join, a]]] as [string, string][][]);
      case 'night': return pick(r, [[['place', a], ['alone', a]], [['alone', a], ['close', a]], [['open', a], ['call', a]]] as [string, string][][]);
      default: return pick(r, [[['open', a], ['alone', a], [join, a], ['close', a]], [['open', a], ['call', a], ['close', a]], walks ? [['walk', a], ['walk', a], ['alone', other()]] : [['alone', a], ['place', a], [join, a]], [['place', a], ['alone', a]], [['alone', a], ['call', other()], ['close', a]]] as [string, string][][]);
    }
  }
}
