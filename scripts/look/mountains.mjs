/** Far mountains for the land: rock lifted up and cut down by running water until it has real valleys, spurs and ridges. The square repeats without a seam.
 *  node scripts/look/mountains.mjs OUT.raw  then  python3 scripts/look/mountains.py OUT.raw */
import fs from 'node:fs';
const N = 1024, M = N - 1, L = 2400, C = L / N, STEPS = +(process.env.STEPS || 170); let s = 12345; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const field = (f, oct, gain) => { const o = new Float32Array(N * N); let a = 1; for (let k = 0; k < oct; k++, a *= gain) { const n = f << k, g = Float32Array.from({ length: n * n }, () => r() * 2 - 1); for (let y = 0; y < N; y++) { const v = (y / N) * n, j = v | 0, t = v - j, ty = t * t * (3 - 2 * t); for (let x = 0; x < N; x++) { const u = (x / N) * n, i = u | 0, q = u - i, tx = q * q * (3 - 2 * q), p = (I, J) => g[(J % n) * n + (I % n)]; o[y * N + x] += a * ((p(i, j) * (1 - tx) + p(i + 1, j) * tx) * (1 - ty) + (p(i, j + 1) * (1 - tx) + p(i + 1, j + 1) * tx) * ty); } } } return o; };
const lift = field(3, 3, 0.5), rough = field(16, 5, 0.6), hard = field(7, 4, 0.55), bend = field(4, 4, 0.5), z = new Float32Array(N * N), base = new Uint8Array(N * N);
for (let i = 0; i < z.length; i++) { z[i] = 4 + rough[i] * 3 + lift[i] * 8; base[i] = Math.abs(bend[i]) < 0.022 ? 1 : 0; if (base[i]) z[i] = 0; }
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], rec = new Int32Array(N * N), dl = new Float32Array(N * N), A = new Float32Array(N * N), order = new Int32Array(N * N), first = new Int32Array(N * N), next = new Int32Array(N * N), stack = new Int32Array(N * N);
function route() {
  first.fill(-1); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { rec[i] = i; dl[i] = 1; if (base[i]) continue; let best = 0; for (let k = 0; k < 8; k++) { const j = ((y + DY[k]) & M) * N + ((x + DX[k]) & M), d = k & 1 ? C * 1.41421 : C, q = ((z[i] - z[j]) / d) * (0.72 + 0.56 * r()); if (q > best) { best = q; rec[i] = j; dl[i] = d; } } if (rec[i] !== i) { next[i] = first[rec[i]]; first[rec[i]] = i; } }
  let n = 0; for (let i = 0; i < N * N; i++) if (rec[i] === i) { let t = 0; stack[t++] = i; while (t) { const c = stack[--t]; order[n++] = c; for (let d = first[c]; d >= 0; d = next[d]) stack[t++] = d; } } A.fill(C * C); for (let k = n - 1; k >= 0; k--) { const i = order[k]; if (rec[i] !== i) A[rec[i]] += A[i]; }
}
for (let it = 0; it < STEPS; it++) {
  route(); const dt = 1, K = 0.03; for (let k = 0; k < order.length; k++) { const i = order[k]; if (base[i]) continue; const up = 2.5 * (0.75 + 0.55 * lift[i]); z[i] += up * dt; const j = rec[i]; if (j === i) continue; const f = (K * dt * Math.pow(A[i], 0.46)) / dl[i] * (1.25 - 0.5 * hard[i]); z[i] = (z[i] + f * z[j]) / (1 + f);
    // No face stands steeper than its rock can bear; hard beds bear more, so faces break into steps.
    const band = Math.sin((z[i] + 70 * hard[i] + 16 * rough[i]) * 0.13), steep = (it > STEPS - 40 ? 1.35 + 0.45 * band : 1.35) * (1 + 0.45 * hard[i] + 0.25 * rough[i]), top = z[j] + steep * dl[i]; if (z[i] > top) z[i] = top; }
}
let hi = 0; for (const v of z) hi = Math.max(hi, v); console.log('highest', hi); const o = new Float32Array(z.length * 2); o.set(z); route(); o.set(A, z.length); fs.writeFileSync(process.argv[2], Buffer.from(o.buffer));
