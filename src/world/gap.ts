import { clamp, lerp, noise, smooth } from '../core/math';

/** The way out of the home valley, through the western hills: centre line, mouth first. Agreed with the people who write what happens there. */
export const GAP = [[-232, 30], [-256, 28], [-278, 16], [-292, -6], [-298, -30]] as const;
const LEN = GAP.map((p, i) => (i ? Math.hypot(p[0] - GAP[i - 1][0], p[1] - GAP[i - 1][1]) : 0)), ALL = LEN.reduce((a, b) => a + b);
/** How far a point is from the centre line, and how far along it (metres from the mouth). */
export function gapAt(x: number, z: number) {
  let d = 1e9, s = 0, l = 0; for (let i = 1; i < GAP.length; i++) { const [ax, az] = GAP[i - 1], ux = GAP[i][0] - ax, uz = GAP[i][1] - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), e = Math.hypot(x - ax - ux * t, z - az - uz * t); if (e < d) { d = e; s = l + t * LEN[i]; } l += LEN[i]; } return { d, s };
}
/** The ground there: a floor some thirty metres wide that climbs a little, between hills left as they were. */
export function cut(x: number, z: number, h: number) {
  if (x > -205 || x < -335 || z < -80 || z > 80) return h; const { d, s } = gapAt(x, z); if (d > 70) return h;
  const floor = lerp(2.4, 8, smooth(4, 72, s)) + 16 * smooth(76, ALL, s) + 0.5 * noise(x * 0.07, z * 0.07 + 5), wide = 15 + 2.5 * noise(x * 0.05 + 3, z * 0.05), side = Math.max(0, d - wide), top = floor + side * 0.35 + side * side * 0.085;
  // Round the join, so the wall leaves the floor as a slope of fallen stone and not a crease.
  const k = 5, q = clamp(0.5 + (0.5 * (h - top)) / k, 0, 1); return lerp(h, top, q) - k * q * (1 - q);
}
/** Clear ground either side of the centre line: no trunk or boulder in the way. */
export const gapClear = (x: number, z: number) => x < -200 && gapAt(x, z).d < 7;
