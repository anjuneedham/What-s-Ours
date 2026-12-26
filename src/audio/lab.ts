import { Bank } from './bank';
import { seeded } from './dsp';
import { Mix } from './mix';
import { Score } from './score';
import type { Mood } from './compose';

/** Offline rendering, for checking the score with numbers and for saving cues as WAV. */
const bank = () => (kept ??= new Bank(4e8)); let kept: Bank | null = null;
export interface Take { l: Float32Array; r: Float32Array; log: { t: number; name: string }[]; played: number; missed: number; dropped: number; peak: number; notes: [number, string, number, number, string][] }
/** `dry` composes without rendering: an hour takes seconds. */
export async function render(seconds: number, seed: string, script: (t: number) => Mood, act?: (t: number, s: Score, m: Mix) => void, voices = 20, rate = 32000, dry = false): Promise<Take> {
  const b = bank(); b.get('room:0'); b.get('room:1'); await b.idle();
  for (let pass = 0; ; pass++) {
    const c = new OfflineAudioContext(2, Math.round(seconds * rate), rate), m = new Mix(c), notes: Take['notes'] = []; m.echo(b); const s = new Score(c, b, m, seeded(seed), voices); s.onNote = (e, t) => notes.push([+t.toFixed(3), e.i, +e.hz.toFixed(1), +e.v.toFixed(2), e.s]);
    for (let t = 0; t < seconds; t += 0.09) { s.set(script(t)); act?.(t, s, m); s.tick(t, 0.32); } if (b.busy && pass < 6) { await b.idle(); continue; } if (s.missed && pass < 6) continue;
    const o = dry ? null : await c.startRendering(), none = new Float32Array(0); return { l: o?.getChannelData(0) ?? none, r: o?.getChannelData(1) ?? none, log: s.log, played: s.played, missed: s.missed, dropped: s.dropped, peak: s.peak, notes };
  }
}
export function wav(l: Float32Array, r: Float32Array, rate = 32000) { const n = l.length, b = new DataView(new ArrayBuffer(44 + n * 4)), w = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { b.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true); b.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); } return new Blob([b.buffer], { type: 'audio/wav' }); }
