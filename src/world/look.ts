import { Color, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { SEASONS, type Season } from './season';

/** Places already drawn in the new look. The others keep the old one until they are done: add an id here to convert it. */
export const DONE = new Set(['home', 'charysh', 'teletskoye', 'kurai', 'belukha', 'yenisei', 'baikal', 'chara', 'lena', 'batagay', 'putorana', 'edge']);
const KEY = 'dn-look';
/** `q` is how finely things are drawn: 0 low, 1 medium, 2 high. `on` is the new look, wherever a place has one. */
export const look = { q: 2 as 0 | 1 | 2, on: true };
/** A phone starts low, anything with a mouse starts high; after that it is whatever the player last chose. */
export function loadLook(touch: boolean) { look.q = touch ? 0 : 2; try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as typeof look | null; if (s) { if ([0, 1, 2].includes(s.q)) look.q = s.q; look.on = s.on !== false; } } catch { /* no storage here */ } }
export function keepLook() { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* fine */ } }
/** Where the map is now. Set by setRegion; kept here so that this file needs nothing from the ground. */
export const here = { id: 'home' };
export const isNew = () => look.on && DONE.has(here.id);
export const LEVELS = ['low', 'medium', 'high'] as const;

/** Colours of the new look, by season. `a` and `b` are the two ends of the grass, `earth` the dark patches in it, `fall` what lies under the trees. */
export interface Tones { a: string; b: string; earth: string; fall: string; birch: string; larch: string; bush: string; bush2: string; heath: string; reed: string; spruce: string; leaves: number }
export const TONES: Record<Season, Tones> = {
  summer: { a: '#4d692f', b: '#8f9a42', earth: '#46482a', fall: '#6a5a34', birch: '#6f8f38', larch: '#557538', bush: '#4d6a30', bush2: '#6d8038', heath: '#5d6f38', reed: '#7a8644', spruce: '#46683c', leaves: 0.15 },
  autumn: { a: '#694c20', b: '#b48632', earth: '#46321a', fall: '#c07a1c', birch: '#e8a51c', larch: '#d8861a', bush: '#7c3a1e', bush2: '#9d6428', heath: '#6b4029', reed: '#a9884a', spruce: '#486338', leaves: 1 },
  winter: { a: '#6e6348', b: '#a59772', earth: '#4b4232', fall: '#6a5238', birch: '#c9b98a', larch: '#8b7a55', bush: '#6a5545', bush2: '#7d6a55', heath: '#64463a', reed: '#a08d64', spruce: '#435c4a', leaves: 0.2 },
  spring: { a: '#4f5f2c', b: '#949048', earth: '#453a22', fall: '#7a5c30', birch: '#9ab84c', larch: '#8db455', bush: '#718a42', bush2: '#8a9a4c', heath: '#6e713e', reed: '#938a50', spruce: '#496a3c', leaves: 0.3 },
};
/** What one place does differently, in the season the story comes there: its own colours, stone, air and weather on the ground. */
export interface Own { tones?: Partial<Tones>; stone?: [string, string]; /** Snow on the ground (the game calls it winter above 0.6). */ snow?: number;
  /** 0..1: how far wind and sun have cleared the snow from open ground; stones lying about; how much the hollows are green while the rises are bare. */ bare?: number; till?: number; rise?: number;
  /** Colour of the air by day, and how far one can see. */ top?: string; hor?: string; sun?: string; clear?: number;
  /** Flowers, five of them. */ flowers?: string[];
  /** Water: deep and shallow colour. */ deep?: string; shoal?: string }
export const OWN: Record<string, Own> = {
  // A dry, high, windy plain: straw and sage, grey gravel, larches in their first green, snow only on the mountains.
  kurai: { tones: { a: '#7f7a4c', b: '#cfae66', earth: '#77623f', fall: '#8a7048', larch: '#7f8f3e', bush: '#7f7a4c', bush2: '#a3935a', heath: '#8c8c66', reed: '#b09a5e', spruce: '#5f6f42', leaves: 0.15 }, stone: ['#5a4d40', '#94826a'], snow: 0.02, till: 0.45, rise: 0.8, flowers: ['#7d5bb8', '#efe9d2', '#e8c840', '#a487d8', '#e39a2e'], top: '#2f6bb0', hor: '#c9d3d2', sun: '#ffe6b8', clear: 1.5, deep: '#1d5560', shoal: '#8c8a68' },
  // Rock and ice above the last trees: grey schist with rust in it, stones left by the glacier, milky water under blue ice.
  belukha: { tones: { a: '#75603f', b: '#a98c5c', earth: '#4d4338', fall: '#5f4c36', larch: '#8b6f4c', bush: '#6e4c3a', bush2: '#80604a', heath: '#6b4436', reed: '#a08d64', spruce: '#38564a', leaves: 0.1 }, stone: ['#3c3b42', '#9a938c'], snow: 0.8, bare: 0.62, till: 1, rise: 0.5, top: '#2459a0', hor: '#b9cfe2', sun: '#fff0d0', clear: 1.3, deep: '#2a6d7c', shoal: '#7fa6a4' },
  // Dark, deep taiga in full summer, and red rocks standing in it.
  yenisei: { tones: { a: '#3a5a26', b: '#7c8c38', earth: '#40351f', fall: '#7a5228', birch: '#78a035', larch: '#5f8a38', bush: '#3f6e2a', bush2: '#7d9236', heath: '#5c6a30', reed: '#8a9444', spruce: '#2f5c38', leaves: 0.25 }, stone: ['#69413a', '#cb9474'], rise: 0.35, flowers: ['#c24a9a', '#f1ecd8', '#d65aa8', '#e6b52e', '#8d5fc4'], top: '#3a74a8', hor: '#cfd0bc', sun: '#ffdf9e', clear: 1.1, deep: '#123c44', shoal: '#6a6a42' },
  // Wind has the slopes bare and golden, the rock is orange with lichen, and the ice is clear down into the dark.
  baikal: { tones: { a: '#94713a', b: '#dcb469', earth: '#6b5136', fall: '#8a6236', larch: '#a08258', bush: '#7c5a40', bush2: '#94724c', heath: '#845038', reed: '#c0a468', spruce: '#4a6048', leaves: 0.2 }, stone: ['#5a4034', '#c0946a'], snow: 0.72, bare: 0.8, till: 0.3, rise: 0.7, top: '#1f5cb0', hor: '#c2d9ea', sun: '#ffe9c0', clear: 1.9, deep: '#04303f', shoal: '#5f8f8c' },
  // Dunes the colour of bread, with larches in the hollows and snow standing over them.
  chara: { tones: { a: '#5f6f33', b: '#b3a352', earth: '#6b5434', fall: '#8a6a3a', birch: '#7f9a3e', larch: '#677a3c', bush: '#5f7a38', bush2: '#8b8f44', heath: '#7f8a58', reed: '#9a944e', spruce: '#3f6638', leaves: 0.2 }, stone: ['#57504c', '#a3978a'], rise: 0.6, flowers: ['#d978a8', '#f3ecd4', '#e8b93a', '#c86aa8', '#8f7ac8'], top: '#336cae', hor: '#d6cbb0', sun: '#ffd596', clear: 1.4, deep: '#17454c', shoal: '#a08a5a' },
  // Pale gold towers over a river that has no other side.
  lena: { tones: { a: '#4a6c2c', b: '#a0a648', earth: '#5e4a2c', fall: '#80602e', birch: '#83a53c', larch: '#58763a', bush: '#4f7430', bush2: '#829a40', heath: '#6b7a3a', reed: '#8f9a4c', spruce: '#355f3a', leaves: 0.2 }, stone: ['#a5804f', '#f0cc92'], till: 0.12, rise: 0.5, flowers: ['#e0567a', '#f3ecd8', '#e8c23c', '#d84a5a', '#7a78d0'], top: '#3f78b0', hor: '#dcd0bc', sun: '#ffdca0', clear: 1.7, deep: '#1c4a58', shoal: '#8a7c56' },
  // Black mud and old ice coming out of the ground under a low, pale sun.
  batagay: { tones: { a: '#6a5a40', b: '#a08a62', earth: '#3f342b', fall: '#54432f', larch: '#6f5c42', bush: '#5a4438', bush2: '#6c5444', heath: '#5b3f36', reed: '#968260', spruce: '#3a5244', leaves: 0.1 }, stone: ['#2f2b2c', '#75706e'], snow: 0.78, bare: 0.45, till: 0.15, rise: 0.6, top: '#4a78a8', hor: '#e2cfc6', sun: '#ffd8a8', clear: 1.05, deep: '#122c36', shoal: '#4c4a40' },
  // The last low granite, pink and grey, and then feather grass, silver where the wind goes over it, under a very great deal of sky.
  edge: { tones: { a: '#8b8250', b: '#e2d3a2', earth: '#6d5a40', fall: '#a57f3c', birch: '#e3ad2e', larch: '#c98f2c', bush: '#7d6236', bush2: '#a8874a', heath: '#90875e', reed: '#c4b07a', spruce: '#5b6b43', leaves: 0.55 }, stone: ['#544a4a', '#c2aea2'], till: 0.18, rise: 0.55, flowers: ['#8a78b0', '#efe8d6', '#d9b64a', '#b58fb8', '#c98a4a'], top: '#5b93c9', hor: '#ece4d2', sun: '#ffe9c4', clear: 2.1, deep: '#274f5a', shoal: '#a29a72' },
  // Black steps, scarlet tundra, white water.
  putorana: { tones: { a: '#6d3f1f', b: '#c07a2c', earth: '#33261c', fall: '#b0611c', birch: '#e0a020', larch: '#dc9420', bush: '#a4331c', bush2: '#cf6a24', heath: '#93271f', reed: '#b08c4c', spruce: '#3f5a38', leaves: 0.8 }, stone: ['#1d1f24', '#62666c'], till: 0.45, rise: 0.75, top: '#30619c', hor: '#c3ccd4', sun: '#ffdba4', clear: 1.2, deep: '#0c2c38', shoal: '#4a5048' },
};
export const own = (): Own => (isNew() && OWN[here.id]) || {};
/** Uniforms only the new look reads. */
export const N = { uEarth: { value: new Color() }, uFall: { value: new Color() }, uLeaves: { value: 0 }, uBare: { value: 0 }, uTill: { value: 0 }, uRise: { value: 0 }, uMaw: { value: 0 }, uDeepC: { value: new Color() }, uShoalC: { value: new Color() } };
export const tones = (s: Season): Tones => ({ ...TONES[s], ...own().tones });
export function palette(s: Season) {
  const o = own(); N.uBare.value = o.bare ?? 0; N.uTill.value = o.till ?? 0; N.uRise.value = o.rise ?? 0.25; N.uMaw.value = isNew() && here.id === 'batagay' ? 1 : 0; N.uDeepC.value.set(o.deep ?? '#0b3a45'); N.uShoalC.value.set(o.shoal ?? '#5e6648');
  return { ...SEASONS[s], ...(isNew() ? tones(s) : null), ...(o.snow !== undefined && (s === 'winter' || s === 'spring') ? { snow: o.snow } : null) };
}

const urls = import.meta.glob('./data/*.{webp,bin}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const url = (n: string) => urls[`./data/${n}`];
type Name = 'bed' | 'broken' | 'turf' | 'litter' | 'clouds' | 'cliff_n' | 'cliff_m' | 'bark_c' | 'far' | 'mount';
export const pics = {} as Record<Name, Texture>;
export async function loadPics() {
  await Promise.all((['bed', 'broken', 'turf', 'litter', 'clouds', 'cliff_n', 'cliff_m', 'bark_c', 'far', 'mount'] as Name[]).map(async (n) => {
    if (!url(n + '.webp')) return; const im = new Image(); im.src = url(n + '.webp'); await im.decode(); const t = new Texture(im); if (n !== 'cliff_n' && n !== 'cliff_m' && n !== 'far') t.wrapS = t.wrapT = RepeatWrapping; if (n === 'litter' || n === 'bark_c') t.colorSpace = SRGBColorSpace;
    if (n === 'clouds') { t.wrapT = 1001; t.generateMipmaps = false; t.minFilter = LinearFilter; } else t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; t.needsUpdate = true; pics[n] = t;
  }));
}
/** Uniforms for photographed rock, shared by ground, cliffs, boulders and the cave. */
export const stoneU = () => ({ uBed: { value: pics.bed }, uBroken: { value: pics.broken } });
/** `crag(p, n, dist, cav, hue)`: bedded rock from any side. Bends n; gives colour (0..1 brightness in w). */
export const GLSL_CRAG = /* glsl */ `
uniform sampler2D uBed,uBroken;
vec4 tri(sampler2D t,vec3 q,vec3 w,float k){vec3 a=texture2D(t,q.zy).rgb-.5,b=texture2D(t,q.xz).rgb-.5,c=texture2D(t,q.xy).rgb-.5;
 return vec4((vec3(0.,a.b,a.g)*w.x+vec3(b.g,0.,-b.b)*w.y+vec3(c.g,c.b,0.)*w.z)*2.*k,a.r*w.x+b.r*w.y+c.r*w.z+.5);}
vec4 crag(vec3 p,inout vec3 n,float dist,float cav,float hue,vec3 A,vec3 B){
 vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;vec3 q=p;q.y+=.16*p.x-.11*p.z;
 vec4 g=vec4(0.,0.,0.,.5),f=g,r=g;float near=1.-smoothstep(30.,100.,dist),far=smoothstep(55.,150.,dist);
 // Beds close to; whole faces and gullies from far away, where a small pattern would only repeat itself.
 if(far<1.)g=tri(uBed,q/21.+.37,w,.9);if(far>0.)g=mix(g,tri(uBroken,vec3(p.x,p.y*.8,p.z)/83.+.2,w,1.15),far);vec4 b2=tri(uBroken,p.zyx/37.,w,.5);g.xyz+=b2.xyz;g.w+=(b2.w-.5)*.55;
 if(near>.0){f=tri(uBed,q/4.3,w,1.5);
 #ifdef FINE
 r=tri(uBroken,p/3.1,w,1.4);
 #endif
 }
 float pick=smoothstep(.4,.75,hue);f=mix(mix(f,r,.75*(1.-pick)),f,pick);
 float h=.5+(g.w-.5)*.8+(f.w-.5)*.75*near;n=normalize(n+g.xyz+f.xyz*near);
 vec3 c=mix(A*.85,B*1.12,clamp(h*1.25-.15,0.,1.));c*=mix(vec3(.84,.9,.97),vec3(1.12,1.03,.9),smoothstep(.25,.75,hue));c*=mix(.5,1.22,cav)*(.62+.72*h);return vec4(c,h);}`;
