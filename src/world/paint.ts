import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { rng } from '../core/math';

/** Two small tiling textures, painted once at load and shared by everything made of stone or earth.
 *  They are mipmapped, so far cliffs stay calm instead of shimmering, and one lookup costs less than the noise it replaces. */
const S = 512, M = S - 1;
/** Tiling smooth noise with `f` cells across (u) and `g` down (v), in 0..1. */
function octave(out: Float32Array, f: number, g: number, amp: number, seed: number, ridge = false) {
  const r = rng(seed), L = new Float32Array(f * g); for (let i = 0; i < L.length; i++) L[i] = r();
  const xs = new Int32Array(S), xt = new Float32Array(S); for (let x = 0; x < S; x++) { const u = (x / S) * f, i = Math.floor(u), t = u - i; xs[x] = i; xt[x] = t * t * (3 - 2 * t); }
  for (let y = 0; y < S; y++) {
    const v = (y / S) * g, j = Math.floor(v), t0 = v - j, t = t0 * t0 * (3 - 2 * t0), a = j * f, b = ((j + 1) % g) * f;
    for (let x = 0; x < S; x++) { const i = xs[x], k = (i + 1) % f, w = xt[x], p = L[a + i] + (L[a + k] - L[a + i]) * w, q = L[b + i] + (L[b + k] - L[b + i]) * w; let n = p + (q - p) * t; if (ridge) n = 1 - Math.abs(n * 2 - 1); out[y * S + x] += n * amp; }
  }
}
const fractal = (f: number, g: number, n: number, seed: number, ridge = false, gain = 0.5) => { const o = new Float32Array(S * S); let a = 1, s = 0; for (let i = 0; i < n; i++) { octave(o, f << i, g << i, a, seed + i * 17, ridge); s += a; a *= gain; } for (let i = 0; i < o.length; i++) o[i] /= s; return o; };
function pack(n: (i: number, x: number, y: number) => [number, number, number, number]) {
  const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, c = n(i, x, y); for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k] < 0 ? 0 : c[k] > 1 ? 255 : c[k] * 255; }
  const t = new DataTexture(d, S, S, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Cliff face: u runs along it, v up it. rg = slope of the surface, b = its height (light ledges, dark cracks), a = grain. */
function paintRock() {
  const warp = fractal(3, 3, 4, 11), soft = fractal(6, 5, 5, 23), crack = fractal(10, 4, 4, 37, true, 0.6), block = fractal(7, 9, 5, 61, true, 0.55), fine = fractal(32, 32, 4, 51), r = rng(5), K = 15, hard = Array.from({ length: K }, () => r()), wide = Array.from({ length: K }, () => 0.35 + r() * 0.65), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, s = (y / S) * K + (warp[i] - 0.5) * 3.4 + (soft[i] - 0.5) * 0.9, l = Math.floor(s), f = s - l, m = ((l % K) + K) % K;
    // A bed of hard stone stands out, wears back under its own lip, and the soft bed above it slopes away.
    const lip = f < wide[m] ? 0.55 + 0.45 * (f / wide[m]) : 1 - (f - wide[m]) / (1.001 - wide[m]); const bed = hard[m] * lip;
    const c = Math.max(0, (crack[i] - 0.8) * 5); h[i] = 0.17 * bed + 0.45 * soft[i] + 0.42 * block[i] + 0.17 * fine[i] - 0.34 * c * c * (0.4 + hard[m]);
  }
  let lo = 9, hi = -9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) / (hi - lo);
  return pack((i, x, y) => { const dx = h[y * S + ((x + 1) & M)] - h[y * S + ((x - 1) & M)], dy = h[((y + 1) & M) * S + x] - h[((y - 1) & M) * S + x]; return [0.5 + dx * 3.2, 0.5 + dy * 3.2, h[i], fine[i]]; });
}
/** Earth: r = broad soft patches, g = tufts and clumps, b = scattered pebbles, a = grain. */
function paintSoil() {
  const soft = fractal(4, 4, 5, 71), tuft = fractal(22, 22, 4, 83, true, 0.62), grain = fractal(64, 64, 3, 97), peb = new Float32Array(S * S), r = rng(9);
  for (let k = 0; k < 620; k++) { const cx = r() * S, cy = r() * S, a = 1.6 + r() ** 3 * 8, b = a * (0.6 + r() * 0.4), q = r() * 3.14, ca = Math.cos(q), sa = Math.sin(q), tone = 0.55 + r() * 0.45, R = Math.ceil(a); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (x * ca + y * sa) / a, v = (y * ca - x * sa) / b, d = u * u + v * v; if (d < 1) { const i = ((Math.floor(cy) + y) & M) * S + ((Math.floor(cx) + x) & M); peb[i] = Math.max(peb[i], tone * (1 - d * d * 0.7)); } } }
  return pack((i) => [(soft[i] - 0.5) * 1.7 + 0.5, (tuft[i] - 0.5) * 1.9 + 0.35, peb[i], (grain[i] - 0.5) * 1.6 + 0.5]);
}
let made: { uRock: { value: DataTexture }; uSoil: { value: DataTexture } } | null = null;
export const detail = () => (made ??= { uRock: { value: paintRock() }, uSoil: { value: paintSoil() } });

/** `stone(p, n, s)`: rock seen from any side. Bends n, returns (height, grain) for colour. `s` is metres per tile. */
export const GLSL_ROCK = /* glsl */ `
uniform sampler2D uRock,uSoil;
vec2 stone(vec3 p,inout vec3 n,float s,float k){vec3 q=p;q.y+=.2*p.x-.13*p.z;q/=s;vec3 w=pow(abs(n),vec3(3.));w/=w.x+w.y+w.z;
 vec4 a=texture2D(uRock,q.zy),b=texture2D(uRock,q.xy),c=texture2D(uRock,q.xz*.7+.37);vec2 A=a.rg-.5,B=b.rg-.5,C=c.rg-.5;
 vec3 g=vec3(B.x*w.z+C.x*w.y,A.y*w.x+B.y*w.z,A.x*w.x+C.y*w.y);n=normalize(n-k*(g-n*dot(g,n)));return a.ba*w.x+b.ba*w.z+c.ba*w.y;}`;
/** Slow cloud shadows over open ground: 1 in sun, less in shade. */
export const GLSL_CLOUD = /* glsl */ `
float cloudy(vec2 p,sampler2D t,float time,float sun){float c=texture2D(t,(p+time*vec2(5.,2.2))/760.).r;return 1.-.42*sun*smoothstep(.5,.72,c);}`;
