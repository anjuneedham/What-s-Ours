import { Low, PI2, Reso, SR, drift, finish, hold, len, type Out, type Rnd } from './dsp';

/**
 * The band. Throats, breath, stones, wood, skins, feet and a string of teeth.
 * Each function computes one note as samples (in a worker, once), so playing it back costs a phone almost nothing.
 */
type Make = (f: number, r: Rnd) => Out;
export interface Inst { make: Make; /** Lowest and highest note in Hz, or null if it has no pitch. */ range: [number, number] | null; /** Can be held. */ held?: boolean; pan: number; takes: number; /** Trim against the rest of the band. */ gain: number; label: string }

/* ---------- throats ---------- */
type V = [number, number, number][];
const VOW: Record<string, V> = {
  hum: [[250, 70, 1], [900, 160, 0.7], [2100, 260, 0.4]], oo: [[330, 70, 1], [760, 110, 0.75], [2240, 200, 0.18], [3300, 300, 0.09]],
  oh: [[480, 85, 1], [860, 110, 0.95], [2380, 200, 0.6], [3300, 300, 0.3]], ah: [[730, 100, 1], [1130, 120, 0.95], [2440, 190, 0.8], [3400, 280, 0.45]],
};
interface Sing { v: V; v2?: V; who?: number; dur?: number; breath?: number; vib?: number; scoop?: number; tract?: number; tilt?: number; spread?: number; attack?: number; rough?: number }
/** A folded pulse from the vocal cords, pushed through the shape of a mouth. Several throats never quite agree. */
function sing(f: number, r: Rnd, o: Sing): Out {
  const n = o.who ?? 1, dur = o.dur ?? 3.6, d = len(dur), tract = o.tract ?? (f > 210 ? 1.16 : f > 150 ? 1.06 : 0.97);
  for (let s = 0; s < n; s++) {
    const det = n > 1 ? (r() - 0.5) * (o.spread ?? 0.012) * 2 : 0, late = n > 1 ? r() * 0.09 : 0, tr = tract * (1 + (n > 1 ? (r() - 0.5) * 0.12 : 0)), at0 = (q: number, j: number) => (j ? q * tr : Math.max(q * tr, f * 1.03)), F = o.v.map(([q, b], j) => new Reso(at0(q, j), b)), wob = drift(r, 5.5), slow = drift(r, 0.7), am = drift(r, 3), tilt = new Low((o.tilt ?? 1500) * (0.9 + r() * 0.2)), vr = 4.5 + r() * 0.9, vp = r() * PI2, amp = 1 / Math.sqrt(n), T = [0.62 + r() * 0.05, 0.16];
    let ph = r(), jit = 1, shim = 1, was = 0, half = 0; const scoop = o.scoop ?? 0.05, at = o.attack ?? 0.16;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR - late; if (t < 0) continue; const vd = Math.min(1, Math.max(0, (t - 0.5) / 0.9)) * (o.vib ?? 0.006), fr = f * (1 + det) * (1 - scoop * Math.exp(-t / 0.07)) * (1 + Math.sin(PI2 * vr * t + vp) * vd + wob() * 0.0025 + slow() * 0.004) * jit;
      ph += fr / SR; if (ph >= 1) { ph -= 1; jit = 1 + (r() - 0.5) * 0.009; half ^= 1; shim = 1 + (r() - 0.5) * 0.09 - (half ? (o.rough ?? 0) : 0); }
      const a = T[0], b = T[1], g = ph < a ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / a) : ph < a + b ? Math.cos((Math.PI * (ph - a)) / (2 * b)) : 0, dg = (g - was) * (SR / fr) * 0.12; was = g;
      const nz = (r() * 2 - 1) * (o.breath ?? 0.05) * (0.35 + g), x = tilt.run(dg * shim) + nz; let y = 0; const k = o.v2 ? Math.min(1, t / dur * 1.6) : 0; if (o.v2 && i % 64 === 0) F.forEach((q, j) => q.set(at0(o.v[j][0] * (1 - k) + o.v2![j][0] * k, j), o.v[j][1]));
      for (let j = 0; j < F.length; j++) y += F[j].run(x) * (o.v2 ? o.v[j][2] * (1 - k) + o.v2[j][2] * k : o.v[j][2]);
      d[i] += y * amp * (1 - Math.exp(-t / at)) * (1 + am() * 0.12);
    }
  }
  finish(d, 0.16, 0.8, 0.004, 0.004); return hold(d, Math.min(1.1, dur * 0.35), 0.5);
}
/** Overtone singing: a very low pulse, and a narrow mouth that picks single harmonics out of it. */
function throat(f: number, r: Rnd): Out {
  const d = len(4.4), F = [new Reso(180, 60), new Reso(420, 80), new Reso(f * 8, 28), new Reso(f * 8, 28)], w = drift(r, 0.8), am = drift(r, 2.4), pick = [6, 8, 9, 10, 12, 8]; let ph = 0, was = 0, s = 1, half = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR; ph += (f * (1 + w() * 0.003)) / SR; if (ph >= 1) { ph -= 1; half ^= 1; s = (half ? 0.72 : 1) * (1 + (r() - 0.5) * 0.06); }
    const g = ph < 0.42 ? Math.sin((Math.PI * ph) / 0.42) ** 2 : 0, x = (g - was) * (SR / f) * 0.09 * s + (r() - 0.5) * 0.03; was = g;
    if (i % 96 === 0) { const q = (t / 4.4) * 5, k = Math.floor(q), e = Math.min(1, Math.max(0, (q - k - 0.55) / 0.45)), h = pick[k % 6] * (1 - e) + pick[(k + 1) % 6] * e; F[2].set(f * h, 26); F[3].set(f * h * 1.004, 34); }
    d[i] = (F[0].run(x) + F[1].run(x) * 0.5 + (F[2].run(x) + F[3].run(x)) * 9 * (1 - Math.exp(-t / 0.7))) * (1 - Math.exp(-t / 0.3)) * (1 + am() * 0.12);
  }
  finish(d, 0.16, 0.8); return hold(d, 0.8, 0.6);
}
/** A chanted breath: no note, only the throat opening. */
const breath: Make = (_f, r) => { const out = r() < 0.5, d = len(0.62), F = [new Reso(out ? 620 : 900, 220), new Reso(out ? 1250 : 1900, 300), new Reso(2700, 500)], g = drift(r, 24); for (let i = 0; i < d.length; i++) { const t = i / SR, x = (r() * 2 - 1) * (1 + g() * 0.4), e = Math.min(1, t / 0.05) * Math.exp(-Math.max(0, t - 0.09) / 0.12); d[i] = (F[0].run(x) + F[1].run(x) * 0.6 + F[2].run(x) * 0.16) * e; } return { d: finish(d, 0.13, 0.8, 0.004, 0.05) }; };
/** One shout from the chest, falling. */
const hoh: Make = (f, r) => { const d = len(0.5), n = 3; for (let s = 0; s < n; s++) { const F = VOW.oh.map(([q, b]) => new Reso(q * (0.95 + r() * 0.14), b * 1.3)), late = r() * 0.03, det = 1 + (r() - 0.5) * 0.05; let ph = 0, was = 0, sh = 1; for (let i = 0; i < d.length; i++) { const t = i / SR - late; if (t < 0) continue; const fr = f * det * (1.12 - 0.5 * Math.min(1, t / 0.42) ** 1.6); ph += fr / SR; if (ph >= 1) { ph -= 1; sh = 1 + (r() - 0.5) * 0.25; } const g = ph < 0.5 ? Math.sin(Math.PI * ph * 2 * 0.5) ** 2 : ph < 0.62 ? 1 - (ph - 0.5) / 0.12 : 0, x = (g - was) * (SR / fr) * 0.1 * sh + (r() * 2 - 1) * (0.12 + 0.5 * Math.exp(-t / 0.03)); was = g; let y = 0; F.forEach((q, j) => (y += q.run(x) * VOW.oh[j][2] * (j ? 1.6 : 1))); d[i] += y * Math.min(1, t / 0.012) * Math.exp(-Math.max(0, t - 0.1) / 0.1); } } return { d: finish(d, 0.2, 0.9) }; };

/* ---------- breath through things ---------- */
/** Bone flute: a few harmonics that lean on the breath, a chiff, and wind lost over the edge of the hole. */
const flute: Make = (f, r) => {
  const d = len(3.8), H = [1, 0.34, 0.15, 0.05, 0.02], P = H.map(() => r() * PI2), w = drift(r, 6), slow = drift(r, 1.1), puff = drift(r, 9), N = [new Reso(f, f * 0.09), new Reso(f * 2.01, f * 0.14), new Reso(f * 3.4, 700)], vr = 4.3 + r() * 0.8, sc = 0.02 + r() * 0.025; let ph = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR, on = 1 - Math.exp(-t / 0.075), v = Math.min(1, Math.max(0, (t - 0.55) / 1)), vb = Math.sin(PI2 * vr * t) * v, press = on * (1 + vb * 0.1 + puff() * 0.05 + slow() * 0.09), fr = f * (1 - sc * Math.exp(-t / 0.05)) * (1 + vb * 0.0045 + w() * 0.0014 + slow() * 0.0025); ph += (PI2 * fr) / SR;
    let y = 0; for (let h = 0; h < H.length; h++) if (f * (h + 1) < SR * 0.45) y += H[h] * press ** (1 + h * 1.4) * Math.sin(ph * (h + 1) + P[h]) * (h === 1 ? 1 + 0.9 * Math.exp(-t / 0.05) : 1);
    const nz = r() * 2 - 1, b = N[0].run(nz) * 0.5 + N[1].run(nz) * 0.3 + N[2].run(nz) * 0.16; d[i] = y + b * (0.55 * press + 1.6 * Math.exp(-t / 0.035));
  }
  finish(d, 0.15, 0.8); return hold(d, 1.3, 0.5);
};
/** A blade of grass between two thumbs: thin, buzzing, never in tune. "A sound like a bad flute." */
const reed: Make = (f, r) => { const d = len(3), F = [new Reso(f * 2.1, 260), new Reso(1500, 300), new Reso(2900, 500)], w = drift(r, 7), s = drift(r, 1.6); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph = (ph + (f * (1 - 0.07 * Math.exp(-t / 0.09)) * (1 + w() * 0.008 + s() * 0.008)) / SR) % 1; const x = Math.tanh((ph < 0.34 ? 1 - ph * 5.9 : -0.35) * 2) * (1 + (r() - 0.5) * 0.35); d[i] = (F[0].run(x) + F[1].run(x) * 0.5 + F[2].run(x) * 0.18) * (1 - Math.exp(-t / 0.06)); } finish(d, 0.12, 0.75); return hold(d, 0.9, 0.4); };
/** A hollow horn: lips that need a moment to agree, brighter as they are pushed. */
const horn: Make = (f, r) => { const d = len(3.6), F = [new Reso(380, 160), new Reso(900, 240), new Reso(1700, 420)], w = drift(r, 5), s = drift(r, 0.9), L = new Low(1500); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, on = 1 - Math.exp(-t / 0.13), p = on * (1 + s() * 0.12); ph += (PI2 * f * (1 - 0.045 * Math.exp(-t / 0.11) + (r() - 0.5) * 0.02 * Math.exp(-t / 0.08)) * (1 + w() * 0.0022)) / SR; const x = 2 * Math.exp((1 + 5 * p * p) * (Math.sin(ph) - 1)) - 0.6 + (r() - 0.5) * 0.05; L.set(1200 + 3600 * p); const y = L.run(x); d[i] = (y * 0.3 + F[0].run(y) * 0.9 + F[1].run(y) * 1.5 + F[2].run(y) * 1.4) * p; } finish(d, 0.15, 0.8); return hold(d, 1.1, 0.5); };
/** A slat of bone on a cord, whirled round. */
const bull: Make = (f, r) => { const d = len(5), F = new Reso(f, f * 0.22), G = new Reso(f * 2.2, f * 0.6), w = drift(r, 1.1), tilt = r() * PI2; let ph = 0, turn = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, up = Math.sin(Math.PI * Math.min(1, t / 5)); turn += (PI2 * (1.5 + 1.5 * up + w() * 0.2)) / SR; const fr = f * (0.72 + 0.42 * up) * (1 + 0.05 * Math.sin(turn)); if (i % 48 === 0) { F.set(fr, f * 0.24); G.set(fr * 2.1, f * 0.7); } ph += (PI2 * fr) / SR; const x = r() * 2 - 1, near = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(turn + tilt)) ** 1.6; d[i] = (Math.sin(ph) * 0.55 + Math.sin(ph * 2) * 0.16 + F.run(x) * 0.9 + G.run(x) * 0.4) * near * up ** 1.3; } return { d: finish(d, 0.15, 0.85, 0.05, 0.2) }; };

/* ---------- struck things ---------- */
function modes(dur: number, list: [number, number, number][], r: Rnd, hit = 0, hitF = 2000, hitT = 0.004) {
  const d = len(dur); for (const [f, t, a] of list) { if (f > SR * 0.46) continue; const w = (PI2 * f) / SR, c = 2 * Math.cos(w), ph = r() * 0.4, k = Math.exp(-1 / (t * SR)); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = a; for (let i = 0; i < d.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i] += y * e; e *= k; } }
  if (hit) { const F = new Reso(hitF, hitF * 0.7); for (let i = 0; i < d.length; i++) { const t = i / SR; if (t > hitT * 9) break; d[i] += F.run(r() * 2 - 1) * hit * Math.exp(-t / hitT) * 3; } } return d;
}
/** Hanging limestone. A bar's overtones, each doubled by a crack in the rock. */
const stone: Make = (f, r) => { const q = () => 1 + (r() - 0.5) * 0.012, L: [number, number, number][] = []; for (const [m, t, a] of [[1, 1.5, 1], [2.756, 0.75, 0.42], [5.404, 0.3, 0.2], [8.93, 0.1, 0.1]] as [number, number, number][]) { const g = f * m * q(); L.push([g, t, a], [g * (1.0016 + r() * 0.002), t * 0.8, a * 0.6]); } return { d: finish(modes(3, L, r, 0.7, 3600, 0.0018), 0.16, 0.8, 0.0006, 0.3) }; };
/** A standing trunk, knocked on. */
const wood: Make = (f, r) => ({ d: finish(modes(0.5, [[f, 0.075, 1], [f * 2.57 * (1 + r() * 0.02), 0.04, 0.6], [f * 4.3, 0.02, 0.35], [f * 0.52, 0.09, 0.4]], r, 0.9, 1500, 0.003), 0.17, 0.9, 0.0006) });
/** Hide pulled over a hollow log. The skin tightens as it is hit, so the note falls. */
function skin(f: number, r: Rnd, low: boolean): Out {
  const d = len(low ? 1.3 : 0.7), M: [number, number, number][] = [[1, low ? 0.3 : 0.16, 1], [1.594, low ? 0.16 : 0.1, 0.55], [2.136, 0.11, 0.38], [2.296, 0.09, 0.3], [2.653, 0.07, 0.24], [3.156, 0.05, 0.18]], P = M.map(() => r() * 0.5), F = new Reso(low ? 700 : 1700, low ? 700 : 1500), body = new Reso(f * 0.98, 24), k = 0.9 + r() * 0.2;
  for (let i = 0; i < d.length; i++) { const t = i / SR, b = 1 + (low ? 0.5 : 0.28) * Math.exp(-t / 0.028); let y = 0; for (let j = 0; j < M.length; j++) { P[j] += (PI2 * f * M[j][0] * b) / SR; y += Math.sin(P[j]) * M[j][2] * (j ? k : 1) * Math.exp(-t / M[j][1]); } const nz = r() * 2 - 1; d[i] = Math.tanh(y * 1.9 + 0.25) + F.run(nz) * 4.5 * Math.exp(-t / 0.009) + body.run(nz) * 2 * Math.exp(-t / 0.2); } return { d: finish(d, low ? 0.24 : 0.19, 0.95, 0.0008, 0.1) };
}
/** A heel on hard ground, with grit. */
const stomp: Make = (_f, r) => { const d = len(0.5), L = new Low(240), G = new Reso(1900, 1700), f = 62 + r() * 12; let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += (PI2 * f * (1 + 1.4 * Math.exp(-t / 0.018))) / SR; const n = r() * 2 - 1; d[i] = Math.sin(ph) * Math.exp(-t / 0.075) + Math.sin(ph * 2.3) * 0.4 * Math.exp(-t / 0.04) + L.run(n) * 3 * Math.exp(-t / 0.05) + G.run(n) * (r() < 0.3 ? 1 : 0.2) * 0.8 * Math.exp(-t / 0.045); } return { d: finish(d, 0.2, 0.95, 0.001, 0.05) }; };
const clap: Make = (_f, r) => { const d = len(0.32), F = [new Reso(1050 + r() * 250, 500), new Reso(2300, 900)], at = [0, 0.008 + r() * 0.008, 0.02 + r() * 0.01]; for (let i = 0; i < d.length; i++) { const t = i / SR; let e = 0; for (const a of at) if (t >= a) e += Math.exp(-(t - a) / (a > 0.017 ? 0.035 : 0.004)); const n = r() * 2 - 1; d[i] = (F[0].run(n) + F[1].run(n) * 0.5) * e; } return { d: finish(d, 0.15, 0.9, 0.0006, 0.04) }; };
/** Eleven deer teeth on a string: a few small collisions, thinning out. */
const teeth: Make = (_f, r) => { const d = len(0.6), n = 7 + Math.floor(r() * 5); for (let q = 0; q < n; q++) { const at = Math.floor((q ? r() ** 1.7 * 0.36 : 0) * SR), f = 2300 + r() * 3600, a = 0.35 + r() * 0.65, m: [number, number][] = [[f, 0.011], [f * 1.52, 0.007], [f * 0.45, 0.009]]; for (const [g, t] of m) for (let i = at; i < Math.min(d.length, at + SR * 0.06); i++) { const s = (i - at) / SR; d[i] += Math.sin(PI2 * g * s) * a * Math.exp(-s / t); } } return { d: finish(d, 0.1, 0.85, 0.0004, 0.05) }; };
/** Flint drawn over flint. */
const scrape: Make = (_f, r) => { const d = len(0.75), F = [new Reso(2600 + r() * 900, 260), new Reso(4300 + r() * 1500, 420), new Reso(900, 300)], g = drift(r, 34); let p = 0; const sp = 60 + r() * 50; for (let i = 0; i < d.length; i++) { const t = i / SR, e = Math.sin(Math.PI * (t / 0.75)) ** 0.8; p += (sp * (1 + t)) / SR; const grit = Math.max(0, Math.sin(PI2 * p)) ** 6, x = (r() * 2 - 1) * (0.25 + grit) * (1 + g() * 0.6); d[i] = (F[0].run(x) + F[1].run(x) * 0.7 + F[2].run(x) * 0.5) * e; } return { d: finish(d, 0.11, 0.85, 0.01, 0.1) }; };

/* ---------- the ground itself ---------- */
/** Water frozen into sheets, touched at the edge. */
const ice: Make = (f, r) => { const L: [number, number, number][] = [[f, 1.9, 1], [f * 1.003, 1.7, 0.7], [f * 2.32, 1.2, 0.34], [f * 4.25, 0.7, 0.18], [f * 6.63, 0.35, 0.08]]; const d = modes(3.4, L, r, 0.12, 4200, 0.002); for (let i = 0; i < d.length; i++) d[i] *= 1 - Math.exp(-i / SR / 0.02); return { d: finish(d, 0.14, 0.8, 0.002, 0.4) }; };
/** A lake cracking a long way off. High notes travel faster through a plate of ice, so every crack arrives as a falling "pew". */
const crack: Make = (_f, r) => { const d = len(3.2), n = 2 + Math.floor(r() * 2); for (let q = 0; q < n; q++) { let ph = 0; const at = q * (0.22 + r() * 0.5), k = 0.05 + r() * 0.06, a = q ? 0.3 + r() * 0.4 : 1, lo = 70 + r() * 50; for (let i = Math.floor(at * SR); i < d.length; i++) { const t = i / SR - at, f = lo + 3800 / (1 + (t / k) ** 1.5); ph += (PI2 * f) / SR; d[i] += Math.sin(ph) * a * Math.min(1, t / 0.004) * Math.exp(-t / 0.42) + Math.sin(ph * 0.5) * a * 0.3 * Math.exp(-t / 0.8); } } return { d: finish(d, 0.15, 0.85, 0.001, 0.4) }; };
/** Dunes that hum when they slide. */
const dune: Make = (f, r) => { const d = len(5), w = drift(r, 1.3), am = drift(r, 4), F = new Reso(3200, 2600); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, fr = f * (1 + w() * 0.012); a += (PI2 * fr) / SR; b += (PI2 * fr * 1.011) / SR; d[i] = (Math.sin(a) + Math.sin(b) * 0.8 + Math.sin(a * 2 + 1) * 0.5 + Math.sin(a * 3) * 0.2 + F.run(r() * 2 - 1) * 0.45) * (1 + am() * 0.3) * (1 - Math.exp(-t / 0.9)); } finish(d, 0.15, 0.8); return hold(d, 1.4, 0.8); };
/** Below notes: the pitch is under hearing, so what carries it is its overtones. */
const deep: Make = (f, r) => { const d = len(5), w = drift(r, 0.6), am = drift(r, 1.7), n = 7, P = Array.from({ length: n }, () => r() * PI2); for (let i = 0; i < d.length; i++) { const t = i / SR, k = PI2 * f * (1 + w() * 0.01) / SR; let y = 0; for (let h = 0; h < n; h++) { P[h] += k * (h + 1); y += Math.sin(P[h]) * [0.6, 1, 0.8, 0.5, 0.3, 0.16, 0.09][h]; } d[i] = y * (1 + am() * 0.28) * (1 - Math.exp(-t / 0.7)); } finish(d, 0.15, 0.85); return hold(d, 1.2, 0.8); };

export const INST: Record<string, Inst> = {
  hum: { label: 'Humming', range: [82, 520], held: true, pan: -0.12, takes: 2, gain: 1, make: (f, r) => sing(f, r, { v: VOW.hum, breath: 0.05, tilt: 2800, attack: 0.12 }) },
  oo: { label: 'Denny, singing', range: [165, 700], held: true, pan: -0.2, takes: 2, gain: 0.95, make: (f, r) => sing(f, r, { v: VOW.oo, v2: VOW.oh, breath: 0.08, tilt: 3400, vib: 0.007 }) },
  low: { label: 'Neander, singing', range: [62, 262], held: true, pan: 0.22, takes: 2, gain: 1, make: (f, r) => sing(f, r, { v: VOW.oh, breath: 0.08, tilt: 4200, vib: 0.004, tract: 0.93, rough: 0.16, scoop: 0.07 }) },
  kin: { label: 'Many voices', range: [98, 440], held: true, pan: 0, takes: 1, gain: 0.9, make: (f, r) => sing(f, r, { v: VOW.ah, who: 5, breath: 0.06, tilt: 4600, spread: 0.014, attack: 0.3, dur: 4 }) },
  far: { label: 'Voices far off', range: [98, 440], held: true, pan: 0.1, takes: 1, gain: 0.8, make: (f, r) => sing(f, r, { v: VOW.oo, who: 4, breath: 0.09, tilt: 1500, spread: 0.018, attack: 0.5, dur: 4 }) },
  throat: { label: 'Overtone singing', range: [55, 131], held: true, pan: 0.05, takes: 1, gain: 0.9, make: throat },
  hoh: { label: 'Shout', range: [90, 220], pan: 0.1, takes: 3, gain: 1, make: hoh },
  breath: { label: 'Breath', range: null, pan: -0.15, takes: 4, gain: 0.8, make: breath },
  flute: { label: 'Bone flute', range: [220, 1200], held: true, pan: -0.28, takes: 2, gain: 0.85, make: flute },
  reed: { label: 'Grass blade', range: [220, 900], held: true, pan: 0.3, takes: 1, gain: 0.7, make: reed },
  horn: { label: 'Hollow horn', range: [73, 350], held: true, pan: 0.3, takes: 1, gain: 0.95, make: horn },
  bull: { label: 'Whirled bone', range: [60, 190], pan: 0, takes: 2, gain: 0.8, make: bull },
  stone: { label: 'Ringing stone', range: [220, 1500], pan: 0.34, takes: 2, gain: 0.72, make: stone },
  wood: { label: 'Tree trunk', range: [130, 700], pan: 0.24, takes: 3, gain: 0.85, make: wood },
  drum: { label: 'Skin drum, low', range: [46, 110], pan: 0, takes: 3, gain: 1, make: (f, r) => skin(f, r, true) },
  tom: { label: 'Skin drum, high', range: [110, 300], pan: -0.24, takes: 3, gain: 0.9, make: (f, r) => skin(f, r, false) },
  stomp: { label: 'Stomp', range: null, pan: 0.08, takes: 4, gain: 0.95, make: stomp },
  clap: { label: 'Clap', range: null, pan: -0.1, takes: 4, gain: 0.8, make: clap },
  teeth: { label: 'String of deer teeth', range: null, pan: -0.36, takes: 4, gain: 0.75, make: teeth },
  scrape: { label: 'Flint on flint', range: null, pan: 0.4, takes: 3, gain: 0.7, make: scrape },
  ice: { label: 'Ice, touched', range: [260, 1500], pan: 0.3, takes: 2, gain: 0.65, make: ice },
  crack: { label: 'Ice, cracking', range: null, pan: -0.3, takes: 3, gain: 0.75, make: crack },
  dune: { label: 'Humming dune', range: [70, 150], held: true, pan: 0, takes: 1, gain: 0.85, make: dune },
  deep: { label: 'Under the ground', range: [30, 74], held: true, pan: 0, takes: 1, gain: 0.9, make: deep },
};
