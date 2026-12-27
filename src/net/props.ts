import { BufferAttribute, BufferGeometry, Euler, Mesh, MeshBasicMaterial, MeshStandardMaterial, Texture, PlaneGeometry, type Material, Quaternion, Vector3, type Object3D } from 'three';
import { skin } from '../actors/mold';
import type { Game } from '../game/game';
import { beacon } from '../world/fx';
import type { Link, Msg } from './link';
import { num, r2, r3 } from './pack';

/**
 * Things the story puts on the ground: stones with her mark, a dropped pebble, prints, the light over a choice, a shadow on the wall.
 * The first game sends each shape once, in small pieces, and then only where it stands. New chapters need no code here,
 * as long as what they place goes through `story.marks` or the props of a place on the road.
 */
const PIECE = 900, LIMIT = 400000;
const pack64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const open64 = (s: unknown) => Uint8Array.from(atob(typeof s === 'string' ? s : ''), (c) => c.charCodeAt(0));
const bytes = (a: Uint16Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

function shape(o: Object3D): string | null {
  const m = o as Mesh; if (!m.isMesh) return null; const mat = m.material as Material & { map?: Texture; opacity: number }, img = mat.map?.image as { toDataURL?: (t: string, q: number) => string } | undefined;
  if (img?.toDataURL) { const w = (m.geometry as PlaneGeometry).parameters?.width ?? 1; return JSON.stringify({ k: 'pic', w: r2(w), d: img.toDataURL('image/png', 1) }); }
  const g = m.geometry, p = g.attributes.position, c = g.attributes.color; if (!c) return mat.type === 'ShaderMaterial' ? '{"k":"beam"}' : null; if (p.count > 20000) return null;
  g.computeBoundingBox(); const b = g.boundingBox!, lo = b.min.toArray(), sz = b.max.clone().sub(b.min).toArray().map((v) => v || 1), P = new Uint16Array(p.count * 3), C = new Uint8Array(p.count * 3);
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = Math.round(((p.getComponent(i, k) - lo[k]) / sz[k]) * 65535); C[i * 3 + k] = Math.round(Math.min(1, Math.max(0, Math.sqrt(c.getComponent(i, k)))) * 255); }
  return JSON.stringify({ k: 'geo', lo: lo.map(r3), sz: sz.map(r3), p: pack64(bytes(P)), c: pack64(C), i: g.index ? pack64(bytes(Uint16Array.from(g.index.array))) : '', f: num(parseFloat(mat.customProgramCacheKey().slice(4)), 0, 1), s: +m.castShadow, o: mat.transparent ? r2(mat.opacity) : 1 });
}
function build(s: string): Mesh | null {
  const o = JSON.parse(s) as Record<string, unknown>; if (o.k === 'beam') return beacon();
  if (o.k === 'pic') { if (typeof o.d !== 'string' || !/^data:image\/png;base64,[\w+/=]+$/.test(o.d)) return null; const t = new Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = o.d; const w = num(o.w, 0.1, 12); return new Mesh(new PlaneGeometry(w, w), new MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, fog: false })); }
  if (o.k !== 'geo') return null; const lo = o.lo as unknown[], sz = o.sz as unknown[], P = new Uint16Array(open64(o.p).buffer), C = open64(o.c), I = o.i ? new Uint16Array(open64(o.i).buffer) : null, n = P.length / 3; if (!Array.isArray(lo) || !Array.isArray(sz) || !Number.isInteger(n) || n > 20000 || C.length !== P.length || (I && (I.length % 3 || I.length > 120000 || I.some((v) => v >= n)))) return null;
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) { p[i] = num(lo[i % 3], -200, 200) + (P[i] / 65535) * num(sz[i % 3], 0, 200); c[i] = (C[i] / 255) ** 2; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('color', new BufferAttribute(c, 3)); if (I) g.setIndex(new BufferAttribute(I, 1)); g.computeVertexNormals();
  const a = num(o.o, 0, 1), m = new Mesh(g, a < 1 ? new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: a, depthWrite: false, roughness: 1 }) : skin(Math.round(num(o.f, 0, 1) * 20) / 20)); m.castShadow = o.s === 1; m.receiveShadow = true; return m;
}

/** The first game's half. */
export class PropsOut {
  private seen = new Map<Object3D, { id: number; last: string; hot: number }>(); private shapes = new Map<string, number>(); private queue: Msg[] = []; private n = 1; private trip: unknown = null; private base = new Set<Object3D>(); private skip = new WeakSet<Object3D>();
  constructor(private g: Game, private link: Link) {}
  /** Somebody new is watching, or has just changed place: start again. */
  reset() { this.seen.clear(); this.shapes.clear(); this.queue = [['gone', 0]]; }
  /** The other game makes these for itself. */
  leave(f: () => void) { const k = this.g.story.marks.length; f(); for (const o of this.g.story.marks.slice(k)) this.skip.add(o); }
  /** Which props a place starts with; both games lay those out alike. */
  watch() { const t = this.g.trip; if (t !== this.trip) { this.trip = t; this.base = new Set(t ? t['props'].children : []); } }
  step(dt: number) {
    const g = this.g, raft = g.raft['mesh'], met = g.road['litter'].flatMap((l) => l.o?.children ?? []); this.met = new Set(met); const all = [...g.story.marks, ...met, ...(raft ? [raft] : []), ...(g.trip ? g.trip['props'].children.filter((o) => !this.base.has(o)) : [])], now = new Set(all.filter((o) => o.parent && !this.skip.has(o)));
    for (const [o, e] of this.seen) if (!now.has(o)) { this.seen.delete(o); if (e.id) this.queue.push(['gone', e.id]); }
    for (const o of now) {
      let e = this.seen.get(o); if (!e) { const s = shape(o); this.seen.set(o, (e = { id: s ? this.n++ : 0, last: '', hot: 0 })); if (s) { let k = this.shapes.get(s); if (!k) { this.shapes.set(s, (k = this.n++)); const parts = Math.ceil(s.length / PIECE); for (let i = 0; i < parts; i++) this.queue.push(['shape', k, i, parts, s.slice(i * PIECE, (i + 1) * PIECE)]); } this.queue.push(['mark', e.id, k, ...this.at(o)]); } }
      if (!e.id) continue; const at = this.at(o), s = at.join(); if (s !== e.last) { e.last = s; e.hot = 1; } else e.hot -= dt;
    }
    for (let i = 0; i < 3 && this.queue.length; i++) this.link.tell(...this.queue.shift()!);
  }
  private met = new Set<Object3D>(); private P = new Vector3(); private Q = new Quaternion(); private S = new Vector3(); private E = new Euler();
  private at(o: Object3D) { let p = o.position, r = o.rotation, k = o.scale; if (this.met.has(o)) { o.updateWorldMatrix(true, false); o.matrixWorld.decompose((p = this.P), this.Q, (k = this.S)); r = this.E.setFromQuaternion(this.Q); } const m = (o as Mesh).material as Material & { map?: unknown }; return [r2(p.x), r2(p.y), r2(p.z), r3(r.x), r3(r.y), r3(r.z), r2(k.x), r2(k.y), +o.visible, m.map ? r2(m.opacity) : 1]; }
  /** The ones that have moved or changed in the last second. */
  moved() { return [...this.seen].filter(([, e]) => e.id && e.hot > 0).slice(0, 12).map(([o, e]) => [e.id, ...this.at(o)]); }
}

/** The second game's half. */
export class PropsIn {
  private parts = new Map<number, string[]>(); private shapes = new Map<number, string>(); private marks = new Map<number, Mesh>();
  constructor(private g: Game) {}
  get size() { return this.marks.size; }
  clear() { for (const m of this.marks.values()) this.g.scene.remove(m); this.marks.clear(); this.shapes.clear(); this.parts.clear(); }
  hear(m: Msg): boolean {
    const id = num(m[1], 0, 1e9);
    if (m[0] === 'shape') { const n = Math.floor(num(m[3], 1, LIMIT / PIECE)), i = Math.floor(num(m[2], 0, n - 1)); if (typeof m[4] !== 'string' || m[4].length > PIECE || this.shapes.size > 600) return true; const a = this.parts.get(id) ?? []; a[i] = m[4]; this.parts.set(id, a); if (a.filter((x) => x !== undefined).length === n) { this.shapes.set(id, a.join('')); this.parts.delete(id); } return true; }
    if (m[0] === 'gone' && !id) { this.clear(); return true; }
    if (m[0] === 'gone') { const o = this.marks.get(id); if (o) this.g.scene.remove(o); this.marks.delete(id); return true; }
    if (m[0] === 'mark') { const s = this.shapes.get(num(m[2], 0, 1e9)); if (!s || this.marks.has(id) || this.marks.size > 600) return true; const o = build(s); if (o) { this.marks.set(id, o); this.g.scene.add(o); this.set(o, m.slice(3)); } return true; }
    return false;
  }
  moved(v: (number | string)[][]) { for (const r of v) { const o = this.marks.get(num(r[0])); if (o) this.set(o, r.slice(1)); } }
  private set(o: Mesh, v: unknown[]) { o.position.set(num(v[0]), num(v[1]), num(v[2])); o.rotation.set(num(v[3], -9, 9), num(v[4], -99, 99), num(v[5], -9, 9)); const s = num(v[6], 0, 20); o.scale.set(s, num(v[7], 0, 20), s); o.visible = v[8] === 1; const m = o.material as MeshBasicMaterial; if (m.map) m.opacity = num(v[9], 0, 1); }
}
