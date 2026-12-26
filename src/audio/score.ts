import { Bank, noteKey, type Clip } from './bank';
import { Arranger, type Ev, type Mood, type Section, type State } from './compose';
import type { Rnd } from './dsp';
import { INST } from './instruments';
import type { Mix } from './mix';

interface Live { g: GainNode; s: AudioBufferSourceNode; t: number; end: number; /** When it stops mattering to the voice count. */ thin: number }
const HARD = new Set<State>(['fight', 'tension', 'triumph', 'loss', 'silence']);
/** Seconds of quiet after a piece has ended. The valley is meant to be heard too. */
export const RESTS: Record<State, [number, number]> = { explore: [45, 110], night: [60, 130], cave: [45, 95], storm: [40, 90], scene: [3, 8], tension: [0, 0], fight: [0, 0], triumph: [25, 50], loss: [20, 40], title: [12, 22], silence: [2, 2] };

/** Plays what the arranger writes. Runs on the audio clock a little ahead of time, so a slow frame never makes a late note. */
export class Score {
  mood: Mood | null = null; private over: { state: State; themes: string[]; until: number; suite: string } | null = null; private arr: Arranger; private now0 = 0;
  private sec: Section | null = null; private t0 = 0; private i = 0; private next: { s: Section; t: number; late: number } | null = null; private at = 0; private bow = false; private state: State = 'silence'; private suite = ''; private live: Live[] = []; private take = 0;
  /** For the auditioning page and the tests. */
  log: { t: number; name: string }[] = []; played = 0; missed = 0; dropped = 0; peak = 0; onNote: ((e: Ev, t: number) => void) | null = null;
  constructor(private ctx: BaseAudioContext, private bank: Bank, private mix: Mix, private r: Rnd, public voices = 20) { this.arr = new Arranger(r); this.at = ctx.currentTime + 1.5; }

  get playing() { return this.sec?.name ?? ''; }
  get resting() { return this.sec ? 0 : Math.max(0, this.at - this.now0); }
  get alive() { return this.live.length; }
  private spb(s = this.sec!) { return 60 / s.bpm; }
  private want(): Mood { const m = this.mood!; return this.over ? { ...m, suite: this.over.suite, state: this.over.state, themes: this.over.themes.length ? this.over.themes : m.themes } : m; }

  /** Ask for something by hand. It has the floor until its piece is over. */
  cue(state: State, themes: string[], t: number, hold = 90, suite = '') { this.over = { state, themes, until: t + hold, suite }; this.state = 'silence'; this.arr.reset(); }
  free() { this.over = null; }
  set(m: Mood) { this.mood = m; }

  /** Call often. Everything that starts before now + ahead is handed to the audio thread. */
  tick(now: number, ahead = 0.3) {
    if (!this.mood) return; const gap = now - this.now0; this.now0 = now; if (this.over && now > this.over.until) this.over = null;
    // After a long hiccup, carry on from here instead of rushing through what was missed.
    if (gap > ahead + 0.25 && this.sec) { const s = gap - ahead; this.t0 += s; this.at += s; if (this.next) this.next.t += s; }
    for (let k = this.live.length - 1; k >= 0; k--) if (this.live[k].end < now) this.live.splice(k, 1);
    const m = this.want(); if (m.state !== this.state) { this.suite = m.suite ?? ''; this.turn(m.state, now); } else if ((m.suite ?? '') !== this.suite) { this.suite = m.suite ?? ''; if (!HARD.has(this.state)) { this.next = null; if (!this.sec) this.at = Math.min(this.at, now + (this.suite ? 0.9 : 12)); } } const to = now + ahead;
    if (this.sec) { const q = this.spb(); while (this.i < this.sec.ev.length && this.t0 + this.sec.ev[this.i].b * q < to) { const e = this.sec.ev[this.i++]; this.note(e, Math.max(now + 0.005, this.t0 + e.b * q), q); } if (this.t0 + this.sec.beats * q < to) this.sec = null; }
    if (!this.next && this.at - now < 1.7) { const s = this.bow ? null : this.arr.next(m); this.bow = false; if (s) { s.ev.sort((a, b) => a.b - b.b); for (const e of s.ev) this.bank.ask(noteKey(e.i, e.hz, 0)); this.next = { s, t: Math.max(this.at, now + 0.06), late: 0 }; } else { if (this.over) { this.over = null; if (!HARD.has(this.mood.state)) { this.state = this.mood.state; this.suite = this.mood.suite ?? ''; } } const [a, b] = RESTS[m.state]; this.at = Math.max(this.at, now) + a + this.r() * (b - a); } }
    if (!this.sec && this.next && this.next.t < to) {
      const n = this.next, most = this.state === 'fight' ? 0.5 : 2.5; if (n.late < most && n.s.ev.some((e) => !this.any(e))) { n.t += 0.1; n.late += 0.1; return; }
      this.sec = n.s; this.t0 = n.t; this.i = 0; this.next = null; const q = this.spb(); this.at = this.t0 + (n.s.beats + n.s.rest) * q; this.log.push({ t: n.t, name: n.s.name }); if (this.log.length > 400) this.log.shift(); this.tick(now, ahead);
    }
  }
  /** The mood has changed. Danger does not wait for the end of a phrase, but it does wait for the beat. */
  private turn(to: State, now: number) {
    const from = this.state; this.state = to; this.next = null; const hard = HARD.has(to) || HARD.has(from);
    if (hard) {
      let t = now + 0.08, end = false; if (this.sec) { const q = this.spb(), bar = HARD.has(to) || q > 0.6 ? 1 : 4, k = Math.ceil((t - this.t0) / (q * bar)) * q * bar + this.t0; if (k - t < 1.4) t = k; end = true; }
      const tau = to === 'fight' ? 0.12 : to === 'tension' ? 0.5 : 0.35; for (const l of this.live) { if (l.t >= t - 0.02) { try { l.s.stop(now); } catch { /* already over */ } } else if (l.end > t) l.g.gain.setTargetAtTime(0, t, tau); } this.sec = null; this.at = t;
      if (from === 'fight' && !HARD.has(to) && end) { this.note({ b: 0, d: 2, i: 'drum', hz: this.mood!.place.root, v: 0.6, s: 'pulse' }, t, 0.6); this.at = t + (to === 'scene' ? 2.5 : 12 + this.r() * 14); }
      else if (from === 'tension' && !HARD.has(to)) this.at = t + (to === 'scene' ? 1.5 : 9 + this.r() * 12); return;
    }
    if (to === 'scene') { this.arr.reset(); if (!this.sec) this.at = Math.min(this.at, now + 0.7); this.level('pulse', 0.25, now, 0.8); } else { this.level('pulse', 1, now, 2); if (from === 'scene' && this.sec) this.bow = true; if (!this.sec) this.at = Math.min(this.at, now + 14 + this.r() * 22); }
  }
  level(stem: Ev['s'], v: number, t: number, tau = 0.4) { this.mix.stem[stem].gain.setTargetAtTime(v, t, tau); }
  private any(e: Ev): Clip | null { const n = INST[e.i].takes; for (let k = 0; k < n; k++) { const key = noteKey(e.i, e.hz, k); if (this.bank.has(key)) return this.bank.get(key); } this.bank.ask(noteKey(e.i, e.hz, 0)); return null; }

  /** One note: a buffer, a level, a place in the room. */
  note(e: Ev, t: number, q = 0.5) {
    const I = INST[e.i]; this.take = (this.take + 1 + Math.floor(this.r() * 2)) % 12; const c = this.bank.get(noteKey(e.i, e.hz, this.take)) ?? this.any(e); if (!c) { this.missed++; return; }
    // Out of voices: let the softer parts go first.
    const busy = this.live.reduce((n, l) => n + (l.thin > t ? 1 : 0), 0); if (busy >= this.voices || (busy >= this.voices * 0.75 && (e.s === 'colour' || e.v < 0.3))) { this.dropped++; return; }
    const x = this.ctx, s = x.createBufferSource(), g = x.createGain(), rate = I.range ? e.hz / c.hz : 0.94 + this.r() * 0.12, d = I.held ? Math.max(0.12, e.d * q) : c.b.duration / rate, rel = Math.min(0.32, 0.07 + d * 0.1), v = e.v * I.gain, end = t + d + (I.held ? rel * 6 : 0);
    s.buffer = c.b; s.playbackRate.setValueAtTime(rate * (e.g ?? 1), t); if (e.g) s.playbackRate.setTargetAtTime(rate, t + 0.02, 0.055); if (I.held && c.loop && (d + rel * 6) * rate > c.loop[1]) { s.loop = true; s.loopStart = c.loop[0]; s.loopEnd = c.loop[1]; }
    if (I.held) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, (e.a ?? 0.03) * 0.5); g.gain.setTargetAtTime(0, t + d, rel); } else g.gain.setValueAtTime(v, t);
    let last: AudioNode = g; if (x.createStereoPanner) { const p = x.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, (e.p ?? I.pan) + (this.r() - 0.5) * 0.12)); g.connect(p); last = p; } s.connect(g); last.connect(this.mix.stem[e.s]); s.start(t); s.stop(end); s.onended = () => { s.disconnect(); g.disconnect(); last.disconnect(); };
    this.live.push({ g, s, t, end, thin: I.held ? t + d + rel * 2 : t + Math.min(d, 0.9) }); this.played++; this.peak = Math.max(this.peak, busy + 1); this.onNote?.(e, t);
  }
}
