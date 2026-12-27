import { CanvasTexture, SRGBColorSpace } from 'three';
import { rng } from '../core/math';

/** Fine strands, eight to a sheet: five full ribbons, three sparse wisps. Painted here, so they cost no file. */
export function strands() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(4); g.lineCap = 'round'; const w = S / 8; for (let k = 0; k < 8; k++) { const n = k < 5 ? 46 : 9; g.save(); g.beginPath(); g.rect(k * w + 1, 0, w - 2, S); g.clip(); for (let i = 0; i < n; i++) { const x = k * w + w * (0.5 + (r() - 0.5) * 0.86 * (0.6 + 0.4 * r())), a = r() < 0.5 ? 0 : r() * 0.12, b = 0.6 + r() * 0.4, d = (r() - 0.5) * w * 0.3, l = 120 + r() * 135; for (let q = 0; q < 14; q++) { const t0 = a + (b - a) * (q / 14), t1 = a + (b - a) * ((q + 1.15) / 14), f = Math.sin(Math.min(1, (q + 0.7) / 3) * 1.57) * Math.min(1, (14 - q) / 4), X = (t: number) => x + d * t * t + Math.sin(t * 7 + i) * 1.6; g.strokeStyle = `rgba(${l},${l},${l},${0.85 * f})`; g.lineWidth = (k < 5 ? 1.9 : 1.5) * (1 - t0 * 0.5); g.beginPath(); g.moveTo(X(t0), t0 * S); g.lineTo(X(t1), t1 * S); g.stroke(); } } g.restore(); }
  const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
