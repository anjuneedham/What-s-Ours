import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, type DirectionalLight, type Object3D, type Scene } from 'three';
import { H, bodyGeo, eyeAt, hairGeo, type Base } from './people';

/** People seen from a distance, and everybody's shadow: skin, clothes and hair welded into one simple body on the same bones. One draw instead of eight. */
const made = new Map<string, BufferGeometry>();
let mat: MeshStandardMaterial | null = null;
export const plain = () => (mat ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
/** Weld every corner that falls in the same small cube, and drop the triangles that close up. */
export function lightGeo(b: Base, key: string, cloth: BufferGeometry, skin: string, hair: string, style: string | null, cell = 0.034) {
  const id = b + key; if (made.has(id)) return made.get(id)!;
  const pos: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], at: number[] = [], ix: number[] = [], cells = new Map<number, number>(), sk = new Color(skin), hr = new Color(hair);
  const add = (g: BufferGeometry, tone: (i: number) => [number, number, number], part: number, ok?: (i: number) => boolean) => {
    const p = g.attributes.position, wi = g.attributes.skinIndex, wv = g.attributes.skinWeight, map = new Int32Array(p.count).fill(-1), x = g.index;
    const weld = (i: number) => {
      if (map[i] >= 0) return map[i]; const k = (((Math.round(p.getX(i) / cell) + 128) * 256 + Math.round(p.getY(i) / cell) + 64) * 256 + Math.round(p.getZ(i) / cell) + 128) * 4 + part; let v = cells.get(k);
      if (v === undefined) { v = at.length; cells.set(k, v); at.push(0); pos.push(0, 0, 0); col.push(...tone(i)); for (let q = 0; q < 4; q++) { si.push(wi.getComponent(i, q)); sw.push(wv.getComponent(i, q)); } }
      const n = at[v]++; for (let q = 0; q < 3; q++) pos[v * 3 + q] = (pos[v * 3 + q] * n + p.getComponent(i, q)) / (n + 1); return (map[i] = v);
    };
    for (let i = 0; i < x!.count; i += 3) { const a = x!.getX(i), c = x!.getX(i + 1), d = x!.getX(i + 2); if (ok && !(ok(a) && ok(c) && ok(d))) continue; const A = weld(a), C = weld(c), D = weld(d); if (A !== C && C !== D && A !== D) ix.push(A, C, D); }
  };
  // Skin only where it shows: face, neck and arms. Under the hide it would push through.
  const body = bodyGeo(b, 0), bare = ['head', 'neck', 'foreL', 'foreR', 'handL', 'handR', 'finL', 'finR', 'tipL', 'tipR', 'thumbL', 'thumbR'].map((n) => H.bones.indexOf(n)), wi = body.attributes.skinIndex, wv = body.attributes.skinWeight, p = body.attributes.position, e = eyeAt(b), hd = H.bones.indexOf('head');
  const share = (i: number, l: number[]) => { let t = 0; for (let k = 0; k < 4; k++) if (l.includes(wi.getComponent(i, k))) t += wv.getComponent(i, k); return t; };
  add(body, (i) => { const y = p.getY(i) - e.y, z = p.getZ(i) - e.z, scalp = share(i, [hd]) > 0.6 && (y > 0.07 || (z < -0.09 && y > -0.06)); return scalp ? [hr.r * 0.5, hr.g * 0.5, hr.b * 0.5] : [sk.r * 0.68, sk.g * 0.68, sk.b * 0.68]; }, 0, (i) => share(i, bare) > 0.5);
  const c = cloth.attributes.color, q = cloth.attributes.aQ; add(cloth, (i) => { const m = (c.getX(i) + c.getY(i) + c.getZ(i)) * 0.075; return [c.getX(i) * 0.25 + m * 0.25, c.getY(i) * 0.25 + m * 0.3, c.getZ(i) * 0.25 + m * 0.35]; }, 1, (i) => q.getW(i) >= 0.02);
  if (style) add(hairGeo(b, style), () => [hr.r * 0.4, hr.g * 0.42, hr.b * 0.45], 2);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(si), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(sw), 4)); g.setIndex(ix); g.computeVertexNormals(); made.set(id, g); return g;
}

/** Bodies whose light shape stands in for them while the sun's shadows are drawn, and steps aside before the picture is. */
const shades = new Set<{ o: Object3D; seen: boolean }>();
export const shade = (o: Object3D) => { const s = { o, seen: false }; shades.add(s); return s; };
export function shadeWith(scene: Scene, sun: DirectionalLight) {
  const up = sun.shadow.updateMatrices.bind(sun.shadow); sun.shadow.updateMatrices = (l) => { for (const s of shades) s.o.visible = true; up(l); };
  scene.onAfterRender = () => { for (const s of shades) { s.o.visible = s.seen; if (!rooted(s.o, scene)) shades.delete(s); } };
}
const rooted = (o: Object3D, s: Object3D) => { let q: Object3D | null = o; while (q && q !== s) q = q.parent; return !!q; };
