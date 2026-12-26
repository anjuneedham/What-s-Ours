import { STEMS, type Stem } from './compose';
import type { Bank } from './bank';

/** The desk: who goes where, how much echo each part gets, and what steps back when something important happens. */
export class Mix {
  readonly out: GainNode; readonly music: GainNode; readonly sfx: GainNode; readonly voice: GainNode; readonly amb: GainNode; readonly stem = {} as Record<Stem, GainNode>; readonly room: GainNode;
  readonly musicSend: GainNode; readonly sfxSend: GainNode; readonly tap: DynamicsCompressorNode; private hush = 1; private duckEnd = 0; private lineG: GainNode; private duckG: GainNode; private verb: ConvolverNode;
  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx, g = (v: number) => { const n = c.createGain(); n.gain.value = v; return n; };
    this.out = g(1); this.tap = c.createDynamicsCompressor(); this.tap.threshold.value = -9; this.tap.knee.value = 7; this.tap.ratio.value = 14; this.tap.attack.value = 0.003; this.tap.release.value = 0.22;
    // The browser's limiter adds make-up gain of its own; this takes it off again.
    this.out.connect(this.tap).connect(g(0.64)).connect(c.destination); this.music = g(0.62); this.duckG = g(1); this.lineG = g(1); this.sfx = g(0.8); this.voice = g(0.62); this.amb = g(0.55); const air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 1300; air.gain.value = 5; this.music.connect(air).connect(this.duckG).connect(this.lineG).connect(this.out); for (const b of [this.sfx, this.voice, this.amb]) b.connect(this.out);
    this.verb = c.createConvolver(); this.verb.normalize = false; this.room = g(0.7); this.room.connect(this.verb).connect(this.out); this.musicSend = g(1); this.musicSend.connect(this.room); this.sfxSend = g(0.05); this.sfx.connect(this.sfxSend).connect(this.room); this.voice.connect(this.sfxSend);
    const wet: Record<Stem, number> = { ground: 0.24, voice: 0.36, answer: 0.32, pulse: 0.13, colour: 0.5 }; for (const s of STEMS) { const n = (this.stem[s] = g(1)), w = g(wet[s]); n.connect(this.music); n.connect(w).connect(this.musicSend); }
  }
  /** The echo arrives once it has been worked out. */
  echo(bank: Bank) { const a = bank.get('room:0'), b = bank.get('room:1'); if (!a || !b || this.verb.buffer) return !!this.verb.buffer; const R = this.ctx.sampleRate, k = a.b.sampleRate / R, x = this.ctx.createBuffer(2, Math.floor((a.b.length - 1) / k), R);
    // An echo has to be at the sound card's own rate; energy per second stays the same.
    [a, b].forEach((q, e) => { const s = q.b.getChannelData(0), d = x.getChannelData(e), g = k; for (let i = 0; i < d.length; i++) { const p = i * k, j = Math.floor(p); d[i] = (s[j] + (s[j + 1] - s[j]) * (p - j)) * g; } }); this.verb.buffer = x; return true; }
  /** Music steps back to `to` for `hold` seconds. Overlapping calls keep the deepest. */
  duck(to: number, hold: number, t = this.ctx.currentTime) { const deep = t < this.duckEnd ? Math.min(this.hush, to) : to; this.hush = deep; this.duckEnd = Math.max(this.duckEnd, t + hold); for (const g of [this.duckG.gain, this.musicSend.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(deep, t, 0.05); g.setTargetAtTime(1, this.duckEnd, 0.55); } }
  /** While somebody is telling something. */
  under(sec: number, t = this.ctx.currentTime) { const g = this.lineG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.72, t, 0.25); g.setTargetAtTime(1, t + sec, 0.8); }
}
