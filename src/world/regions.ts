import relief from './data/relief.json';
import type { Season } from './season';

/** Ten real places. Relief is measured ground (see README for sources); season, planting and colour are ours. */
export interface Region {
  id: string; name: string; modern: string; lat: number; lon: number; km: number; vz: number; pin: [number, number]; h: string; season: Season; hour: number;
  /** Trees per attempt, 0..1, and how high up they grow, in game metres above the water. */
  spruce: number; larch: number; birch: number; line: number; bush: number; flower: number; rock: number; peak: number; sand?: number; dry?: number; ice?: boolean; stone: [string, string]; line1: string;
}
type R0 = Omit<Region, 'id' | 'lat' | 'lon' | 'km' | 'vz' | 'pin' | 'h'>;
const DATA = relief as unknown as Record<string, { lat: number; lon: number; km: number; vz: number; pin: [number, number]; h: string }>;
const LIST: Record<string, R0> = {
  charysh: { name: 'His Uncle’s River', modern: 'Charysh valley, Chagyrskaya Cave', season: 'summer', hour: 9, spruce: 0.12, larch: 0.3, birch: 0.34, line: 60, bush: 0.9, flower: 1, rock: 0.5, peak: 90, stone: ['#3a3632', '#7d7364'], line1: 'Neander’s family hunt here, where the plain runs into the hills.' },
  teletskoye: { name: 'The Long Water', modern: 'Lake Teletskoye', season: 'autumn', hour: 8, spruce: 0.62, larch: 0.2, birch: 0.36, line: 120, bush: 0.7, flower: 0.2, rock: 0.4, peak: 150, stone: ['#33363a', '#6f7270'], line1: 'A crack in the mountains, filled to the brim.' },
  belukha: { name: 'The White Mother', modern: 'Belukha, headwaters of the Katun', season: 'winter', hour: 10, spruce: 0.12, larch: 0.36, birch: 0, line: 44, bush: 0.3, flower: 0.2, rock: 1, peak: 52, stone: ['#3b3d44', '#8a8c92'], line1: 'The highest ground anyone has ever pointed at.' },
  kurai: { name: 'The Giant’s Ripples', modern: 'Kurai steppe', season: 'spring', hour: 11, spruce: 0, larch: 0.07, birch: 0, line: 60, bush: 0.35, flower: 0.8, rock: 0.5, peak: 70, dry: 0.3, stone: ['#4a4238', '#93866f'], line1: 'Ground shaped like the bottom of a river, with no river.' },
  yenisei: { name: 'The Standing Stones', modern: 'Krasnoyarsk Stolby, by the Yenisei', season: 'summer', hour: 7, spruce: 0.4, larch: 0.24, birch: 0.3, line: 90, bush: 0.8, flower: 0.6, rock: 0.7, peak: 120, stone: ['#5a4038', '#a8806c'], line1: 'Red rocks taller than trees, standing in the forest like people.' },
  baikal: { name: 'The Breathing Ice', modern: 'Olkhon Island, Lake Baikal', season: 'winter', hour: 12, spruce: 0, larch: 0.14, birch: 0, line: 50, bush: 0.2, flower: 0, rock: 0.8, peak: 90, dry: 0.35, ice: true, stone: ['#4a403c', '#9a8674'], line1: 'Water so deep that it groans when it freezes.' },
  chara: { name: 'The Sand That Walks', modern: 'Chara Sands, below the Kodar range', season: 'summer', hour: 17, spruce: 0.04, larch: 0.3, birch: 0.04, line: 40, bush: 0.4, flower: 0.2, rock: 0.2, peak: 60, sand: 1, stone: ['#5a4a38', '#a08a6a'], line1: 'Dunes, with snow mountains behind them.' },
  lena: { name: 'The River of Her Mother', modern: 'Diring Yuriakh, on the Lena', season: 'summer', hour: 6, spruce: 0.12, larch: 0.46, birch: 0.18, line: 90, bush: 0.6, flower: 0.8, rock: 0.4, peak: 110, stone: ['#6a4a34', '#b48a62'], line1: 'A river so wide that the far bank is weather.' },
  batagay: { name: 'The Mouth of Old Ice', modern: 'Batagay, Yana uplands', season: 'winter', hour: 13, spruce: 0, larch: 0.36, birch: 0, line: 60, bush: 0.4, flower: 0, rock: 0.3, peak: 100, stone: ['#2c2a2c', '#6a6a72'], line1: 'Ground that has been frozen longer than there have been stories.' },
  //#west
  // Off the long road, and on nobody's map until they have walked there.
  edge: { name: 'Where the Hills Stop', modern: 'Kolyvan steppe, the western edge of the Altai', season: 'autumn', hour: 7.6, spruce: 0, larch: 0.03, birch: 0.1, line: 34, bush: 0.4, flower: 0.12, rock: 0.55, peak: 80, dry: 0.25, stone: ['#4c4648', '#b3a49a'], line1: 'The last hills, and then nothing but grass.' },
  //#end
  putorana: { name: 'The Stair of the North', modern: 'Putorana plateau', season: 'autumn', hour: 15, spruce: 0.04, larch: 0.26, birch: 0.04, line: 26, bush: 0.7, flower: 0.1, rock: 0.9, peak: 46, stone: ['#26282c', '#5e6468'], line1: 'Black steps cut by nobody, going up.' },
};
export const REGIONS: Record<string, Region> = Object.fromEntries(Object.entries(LIST).map(([id, r]) => [id, { id, ...DATA[id], ...r }]));
/** The road, in the order the story walks it. The last two are for people who cannot stop. */
export const ROAD = ['charysh', 'teletskoye', 'belukha', 'kurai', 'yenisei', 'baikal', 'chara', 'lena', 'batagay', 'putorana'];
export const HOME = { ...DATA.home, name: 'The hill with an open mouth', modern: 'Denisova Cave, Anui valley' };
/** Great-circle distance in kilometres. */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h));
}
const N = 256, ready = new Map<string, Float32Array>();
/** Unpack every relief once: base64, gzip, zigzag, two-way delta. */
export async function loadRelief() {
  await Promise.all(Object.values(REGIONS).map(async (g) => {
    const s = atob(g.h), z = new Uint8Array(s.length); for (let i = 0; i < z.length; i++) z[i] = s.charCodeAt(i);
    const b = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), w = N + 1, q = new Int32Array(w * w), out = new Float32Array(w * w);
    for (let k = 0; k < q.length; k++) { const v = b[k] | (b[k + q.length] << 8), d = (v >>> 1) ^ -(v & 1), i = k % w, j = (k / w) | 0; q[k] = d + (i ? q[k - 1] : 0) + (j ? q[k - w] : 0) - (i && j ? q[k - w - 1] : 0); out[k] = (q[k] - 400) / 50; }
    ready.set(g.id, out);
  }));
}
export const reliefOf = (id: string) => ready.get(id)!;
