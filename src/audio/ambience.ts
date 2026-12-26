import type { Bank } from './bank';
import { SOUND } from './creatures';
import type { Rnd } from './dsp';
import type { Mix } from './mix';

/** What the air is doing. */
export interface Air { storm: number; fire: number; water: number; cave: boolean; season: string; hour: number; night: number; /** Trees about. */ trees: number; high: number; place: string; /** Something is hunting: the birds have already noticed. */ hush: boolean }
/** Who sings, when. Weight, then the hours between which they are heard. Species are modern ones that live in the Altai and beyond. */
const BIRDS: Record<string, [string, number, number, number][]> = {
  summer: [['warbler', 5, 3, 21], ['thrush', 4, 3, 10], ['thrush', 3, 18, 22], ['cuckoo', 1.6, 4, 19], ['tit', 1.5, 6, 20], ['raven', 0.4, 6, 20], ['owl', 2, 22, 28], ['owl', 2, 0, 4]],
  spring: [['lark', 4, 4, 18], ['thrush', 4, 4, 11], ['warbler', 3, 5, 20], ['cuckoo', 1.4, 5, 18], ['crane', 1, 6, 18], ['tit', 2, 6, 19], ['owl', 2, 21, 28], ['owl', 2, 0, 5]],
  autumn: [['crane', 1.6, 7, 18], ['tit', 2.4, 7, 18], ['raven', 1.3, 7, 18], ['thrush', 0.6, 7, 11], ['owl', 2.4, 20, 28], ['owl', 2.4, 0, 6]],
  winter: [['raven', 1.4, 8, 17], ['tit', 1.7, 9, 16], ['owl', 1.4, 18, 28], ['owl', 1.4, 0, 7]],
};
/** Birds per minute when it is calm. */
const RATE: Record<string, number> = { summer: 9, spring: 9, autumn: 4, winter: 1.8 };

interface Bed { s: AudioBufferSourceNode; g: GainNode }
/** Wind, water, fire, insects and birds. Beds only exist while they can be heard. */
export class Ambience {
  private beds = new Map<string, Bed & { to: number; low: number }>(); private wind: { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode }[] = []; private gust = 0.4; private gustTo = 0.4; private nextGust = 0; private nextBird = 4; private nextDrip = 3; private nextCrack = 9; nodes = 0;
  constructor(private ctx: BaseAudioContext, private bank: Bank, private mix: Mix, private r: Rnd) {}
  private loop(key: string, rate: number, out: AudioNode) { const c = this.bank.get(key); if (!c) return null; const s = this.ctx.createBufferSource(); s.buffer = c.b; s.loop = true; s.loopStart = c.loop?.[0] ?? 0; s.loopEnd = c.loop?.[1] ?? c.b.duration; s.playbackRate.value = rate; s.connect(out); s.start(this.ctx.currentTime, s.loopStart + this.r() * (s.loopEnd - s.loopStart) * 0.9); return s; }
  private bed(name: string, v: number, t: number, rate = 1) {
    let b = this.beds.get(name); if (v < 0.004) { if (b && b.to >= 0.004) { b.to = 0; b.low = t; b.g.gain.setTargetAtTime(0, t, 0.5); } else if (b && t - b.low > 3) { b.s.stop(); b.s.disconnect(); b.g.disconnect(); this.beds.delete(name); } return; }
    if (!b) { const g = this.ctx.createGain(); g.gain.value = 0; const s = this.loop('s:' + name + ':0', rate, g); if (!s) return; g.connect(this.mix.amb); b = { s, g, to: 0, low: 0 }; this.beds.set(name, b); } if (Math.abs(b.to - v) > 0.004) { b.to = v; b.g.gain.setTargetAtTime(v, t, 0.35); }
  }
  /** About eight times a second. */
  update(t: number, a: Air, one: (name: string, vol: number, far: number, pan: number) => void) {
    const c = this.ctx, r = this.r; if (!this.wind.length) { const mk = (type: BiquadFilterType, f: number, q: number, rate: number) => { const g = c.createGain(), fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; const s = this.loop('s:gust:0', rate, fl); if (!s) return null; fl.connect(g).connect(this.mix.amb); return { g, f: fl, s }; }; const L = [mk('lowpass', 260, 0.6, 0.71), mk('bandpass', 620, 3.2, 1), mk('bandpass', 3100, 0.7, 1.19)]; if (L.every((x) => x)) this.wind = L as typeof this.wind; }
    // Gusts come one at a time, build quickly and leave slowly.
    if (t > this.nextGust) { this.gustTo = 0.12 + r() ** 1.6 * (0.7 + a.storm * 0.5); this.nextGust = t + 2.5 + r() * 7; } this.gust += (this.gustTo - this.gust) * (this.gustTo > this.gust ? 0.09 : 0.035);
    if (this.wind.length) {
      const [low, song, leaf] = this.wind, w = (0.2 + a.storm * 1 + a.high * 0.25) * (0.45 + this.gust), out = a.cave ? 0.3 : 1; low.g.gain.setTargetAtTime(w * 0.75 * out, t, 0.5); low.f.frequency.setTargetAtTime(a.cave ? 120 : 190 + this.gust * 260 + a.storm * 260, t, 0.5);
      song.g.gain.setTargetAtTime((0.05 + a.storm * 0.75 + a.high * 0.16) * this.gust ** 1.7 * (a.cave ? 0.7 : 1), t, 0.6); song.f.frequency.setTargetAtTime((a.cave ? 210 : 420) + this.gust * 420 + a.storm * 160, t, 0.7);
      leaf.g.gain.setTargetAtTime(a.cave ? 0 : (a.season === 'winter' ? 0.03 + a.storm * 0.3 : 0.2 * a.trees + a.storm * 0.25) * this.gust, t, 0.7);
    }
    this.bed('river', a.water * 0.62, t); this.bed('blaze', a.fire * 0.75, t); const warm = a.season === 'summer' ? 1 : a.season === 'autumn' ? 0.35 : 0, calm = a.cave || a.storm > 0.4 || a.hush ? 0 : 1;
    const day = Math.max(0, 1 - Math.abs(a.hour - 14.5) / 5.5); this.bed('hopper', warm * calm * day * 0.42, t); this.bed('cricket', warm * calm * a.night * 0.5, t);
    if (a.fire > 0.06 && r() < 0.34 + a.fire * 0.3) one('pop', a.fire * (0.35 + r() ** 3 * 1.5), 0.1, (r() - 0.5) * 0.4);
    if (a.cave && t > this.nextDrip) { one('drip', 0.35 + r() * 0.4, 0.3, (r() - 0.5) * 1.4); this.nextDrip = t + 1.6 + r() ** 2 * 11; }
    if (a.place === 'baikal' && t > this.nextCrack) { one('i:crack', 0.3 + r() * 0.5, 0.5, (r() - 0.5) * 1.5); this.nextCrack = t + 9 + r() * 32; }
    if (t > this.nextBird) {
      const early = a.hour > 3.5 && a.hour < 8 ? 1.9 : a.night > 0.5 ? 0.3 : 1, rate = (RATE[a.season] ?? 4) * early * calm * (0.35 + a.trees * 0.65) * (['batagay', 'belukha', 'baikal'].includes(a.place) ? 0.4 : 1); this.nextBird = t + (rate > 0 ? (60 / rate) * (0.25 + r() * 1.5) : 4); if (!rate) return;
      const wet = ['teletskoye', 'lena', 'yenisei'].includes(a.place) && a.season !== 'winter', L = [...(BIRDS[a.season] ?? []), ...(wet ? [['loon', 2.2, 0, 28] as [string, number, number, number]] : [])].filter((b) => a.hour >= b[2] && a.hour < b[3]); let k = r() * L.reduce((s, b) => s + b[1], 0); const b = L.find((q) => (k -= q[1]) < 0); if (!b || !SOUND[b[0]]) return;
      const far = 0.25 + r() * 0.7, pan = (r() - 0.5) * 1.6; one(b[0], 0.75 - far * 0.45, far, pan); if (r() < 0.45) { const again = b[0] === 'cuckoo' ? 4 + Math.floor(r() * 5) : 1 + Math.floor(r() * 2); for (let i = 1; i <= again; i++) setTimeout(() => one(b[0], (0.75 - far * 0.45) * 0.95, far, pan), i * (b[0] === 'cuckoo' ? 1500 : 2300 + r() * 900)); }
    }
  }
}
