import { SOUND, speech } from './creatures';
import { SR, len, seeded, type Out } from './dsp';
import { INST } from './instruments';

/** Four semitones between rendered notes; the player bends the nearest one by two at most. */
export const ZONE = 4;
export const zoneHz = (z: number) => 55 * 2 ** ((z * ZONE) / 12);
/** The pitch actually rendered for a zone, kept inside what the instrument can do. */
export const noteHz = (inst: string, z: number) => { const g = INST[inst].range; return g ? Math.min(g[1] * 1.12, Math.max(g[0] * 0.9, zoneHz(z))) : z; };
/** Turn a key into sound: `i:flute:7:0` an instrument, `s:howl:1` a creature or thing, `w:mara:205` a word, `room:0` the echo of the cave. */
export function make(key: string): Out {
  const [k, a, b] = key.split(':'), r = seeded(key);
  if (k === 'i') return INST[a].make(noteHz(a, +b), r);
  if (k === 's') return SOUND[a].make(r); if (k === 'w') return speech(a, +b, r); if (k === 'room') return room(+a, r); return { d: len(0.01) };
}
/** One ear of a rock chamber: a few early slaps, then a tail that darkens as it dies. */
function room(ear: number, r: () => number): Out {
  const s = 2.3, d = len(s); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, k = 1 - Math.exp((-6.28 * (5200 * Math.exp(-t / 0.55) + 420)) / SR); y += k * (r() * 2 - 1 - y); d[i] = (y / Math.sqrt(k)) * Math.exp(-t / 0.42) * Math.min(1, t / 0.02) * 0.5; }
  for (const [t, a] of [[0.011, 0.7], [0.019, -0.5], [0.031, 0.45], [0.046, 0.3], [0.067, -0.25]]) d[Math.round((t + ear * 0.0035 * (1 + r())) * SR)] += a * 3; let e = 0; for (const v of d) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < d.length; i++) d[i] *= g; return { d };
}
