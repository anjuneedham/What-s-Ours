/** Small sample-level building blocks. Everything in this folder that ends up as sound starts here; there are no recordings. */
export const SR = 24000;
export interface Out { d: Float32Array; /** Loop points in seconds, for sounds that can be held. */ a?: number; b?: number }
export type Rnd = () => number;
export const PI2 = Math.PI * 2;
export const len = (s: number) => new Float32Array(Math.max(1, Math.round(s * SR)));

export function seeded(s: string): Rnd {
  let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Two-pole resonator with its peak held near one, so formants and modes can be weighed by eye. */
export class Reso {
  private y1 = 0; private y2 = 0; private a = 0; private b = 0; private g = 0;
  constructor(f = 500, bw = 80) { this.set(f, bw); }
  set(f: number, bw: number) { const w = (PI2 * Math.min(f, SR * 0.46)) / SR, r = Math.exp((-Math.PI * bw) / SR); this.a = 2 * r * Math.cos(w); this.b = -r * r; this.g = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r); }
  run(x: number) { const y = this.g * x + this.a * this.y1 + this.b * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
export class Low { private y = 0; private k = 0; constructor(f: number) { this.set(f); } set(f: number) { this.k = 1 - Math.exp((-PI2 * f) / SR); } run(x: number) { return (this.y += this.k * (x - this.y)); } }
/** Piecewise curve through [time, value] points, eased. */
export function curve(p: [number, number][], t: number) {
  if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) { const k = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), e = k * k * (3 - 2 * k); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * e; } return p[p.length - 1][1];
}
/** Slow wandering between -1 and 1: hands and lungs are never quite steady. */
export function drift(r: Rnd, hz: number) { let a = r() * 2 - 1, b = r() * 2 - 1, k = 0; const s = hz / SR; return () => { k += s; if (k >= 1) { k -= 1; a = b; b = r() * 2 - 1; } const e = k * k * (3 - 2 * k); return a + (b - a) * e; }; }

/** Loudness of the busiest fifth of a second, with the lows a phone cannot play counted for little. */
export function loud(d: Float32Array) {
  const w = Math.min(d.length, Math.round(SR * 0.2)); let lp = 0, lp2 = 0, s = 0, m = 0; const q = new Float32Array(d.length), k = 1 - Math.exp((-PI2 * 110) / SR);
  for (let i = 0; i < d.length; i++) { lp += k * (d[i] - lp); const h = d[i] - lp * 0.8; lp2 += 0.5 * (h - lp2); const v = h * 0.8 + (h - lp2) * 0.7; q[i] = v * v; s += q[i]; if (i >= w) s -= q[i - w]; if (s > m) m = s; }
  return Math.sqrt(m / w);
}
/** Bring a sound to a wanted loudness without letting its peak past `top`; take out any offset and soften both ends. */
export function finish(d: Float32Array, want: number, top = 0.95, inS = 0.002, outS = 0.012): Float32Array {
  let dc = 0, y = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = x - dc + 0.9985 * y; dc = x; d[i] = y; }
  const l = loud(d) || 1; let p = 0, k = want / l; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); if (p * k > top) k = top / p;
  const a = Math.round(inS * SR), b = Math.min(d.length, Math.round(outS * SR)); for (let i = 0; i < d.length; i++) d[i] *= k * Math.min(1, (i + 1) / a) * Math.min(1, (d.length - i) / b); return d;
}
/** Fold the tail of a held sound back into its body, so it can be held for as long as a breath lasts. */
export function hold(d: Float32Array, from: number, x = 0.35): Out {
  const n = d.length, a = Math.round(from * SR), w = Math.round(x * SR), b = n - 1; for (let i = 0; i < w; i++) { const k = i / w, p = b - w + i, q = a - w + i; if (q >= 0) d[p] = d[p] * Math.cos((k * Math.PI) / 2) + d[q] * Math.sin((k * Math.PI) / 2); } return { d, a: a / SR, b: b / SR };
}
