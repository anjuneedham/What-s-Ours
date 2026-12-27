import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedBufferGeometry, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, SRGBColorSpace, ShaderChunk, SkinnedMesh, SphereGeometry, Texture, Vector2, Vector3, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../core/math';
import { look } from '../world/look';
import { geometry, open, read, steps, type Pack } from '../look/rig';
import { pelt } from '../look/pelt';
import { strands } from '../look/strands';
import lashUrl from './data/lash.webp?url';

/** Denny and Neander in the new look, one model for each year (scripts/blender/leads.sh). HumanModel moves them; this is what they are made of.
 *  The lighter copies are other index lists over the same points, so nothing about a face shifts with the picture setting. */
export type Who = 'denny' | 'neander';
const bins = import.meta.glob('../look/data/{denny,neander}*.bin', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const pics = import.meta.glob('../look/data/{denny,neander}*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const packs = new Map<string, Pack>(), tag = (who: Who, age: number) => who + (age > 14 ? age : '');
export const packOf = (who: Who, age: number) => (look.on ? packs.get(tag(who, age)) : undefined);
export async function loadLeads() { await Promise.all(Object.entries(bins).map(async ([k, url]) => { packs.set(k.slice(k.lastIndexOf('/') + 1, -4), await open(url)); })); }

const wanted = new Map<string, Promise<HTMLImageElement>>();
const image = (url: string) => { let p = wanted.get(url); if (!p) { p = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('picture')); im.src = url; }); wanted.set(url, p); } return p; };
const cut = (p: Pack, pre: string, q: number) => new BufferAttribute(steps(p, pre + (q ? `i${q}` : 'i')), 1);
function morphs(p: Pack, pre: string, more = 0) { return (p.faces as string[]).map((k) => { const q = read(p, pre + k), f = new Float32Array(q.length + more * 3); for (let i = 0; i < q.length; i++) f[i] = q[i] / 160000; return new BufferAttribute(f, 3); }); }
/** Two eyes as part of the skin, each on its own small bone. `aE` tells the skin which points are eye. */
function eyes(p: Pack, seg: number) {
  const [i0, i1] = p.iris as [string, string], [ex, ey, ez, er] = p.eye as number[], A = new Color(i0), B = new Color(i1), dark = new Color('#1a0d07'), white = new Color('#cfc5ba'), red = new Color('#a87a6a'), n = p.bones.length;
  return [1, -1].map((s, b) => {
    const g = new SphereGeometry(er, seg, Math.round(seg * 0.75)); g.rotateX(Math.PI / 2); const P = g.attributes.position, c = new Float32Array(P.count * 3), v = new Vector3(), k = new Color(), rim = seg > 20 ? 0 : 0.05;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const a = Math.acos(Math.min(1, Math.max(-1, v.z))), th = Math.atan2(v.y, v.x); if (a < 0.205 + rim) k.set('#050302'); else if (a < 0.43 + rim) k.copy(A).lerp(B, smooth(0.38, 0.23, a) * (0.55 + 0.35 * Math.sin(th * 23 + 2 * Math.sin(th * 5)))).lerp(dark, smooth(0.35, 0.43, a)); else k.copy(white).lerp(red, smooth(0.8, 1.35, a)); const sh = 0.55 + 0.45 * smooth(0.95, 0.1, v.y); c.set([k.r * sh, k.g * sh, k.b * sh], i * 3); if (a < 0.6) { const q = 1 + 0.035 * smooth(0.55, 0.1, a); P.setXYZ(i, P.getX(i) * q, P.getY(i) * q, P.getZ(i) * q); } }
    g.computeVertexNormals(); g.translate(s * ex, ey, ez); return { g, c, bone: n + b };
  });
}
function skinGeo(p: Pack, q: number) {
  const g = geometry(p, 's_'), N = g.attributes.position.count, E = eyes(p, q === 0 ? 32 : q === 1 ? 24 : 14), M = E.reduce((a, e) => a + e.g.attributes.position.count, 0), out = new BufferGeometry(), grow = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(a: T, k: number) => { const r = new (a.constructor as new (n: number) => T)((N + M) * k); r.set(a); return r; };
  const ps = grow(g.attributes.position.array as Float32Array, 3), ns = grow(g.attributes.normal.array as Int8Array, 3), uv = grow(g.attributes.uv.array as Uint16Array, 2), bi = grow(g.attributes.skinIndex.array as Uint8Array, 4), bw = grow(g.attributes.skinWeight.array as Uint8Array, 4), aE = new Float32Array((N + M) * 4), ix = [...cut(p, 's_', q).array]; let o = N;
  for (const e of E) { const P = e.g.attributes.position, n = e.g.attributes.normal; for (let i = 0; i < P.count; i++) { const k = o + i; ps.set([P.getX(i), P.getY(i), P.getZ(i)], k * 3); ns.set([n.getX(i) * 127, n.getY(i) * 127, n.getZ(i) * 127], k * 3); bi[k * 4] = e.bone; bw[k * 4] = 255; aE.set([e.c[i * 3], e.c[i * 3 + 1], e.c[i * 3 + 2], 1], k * 4); } for (const v of e.g.index!.array) ix.push(v + o); o += P.count; }
  out.setAttribute('position', new BufferAttribute(ps, 3)); out.setAttribute('normal', new BufferAttribute(ns, 3, true)); out.setAttribute('uv', new BufferAttribute(uv, 2, true)); out.setAttribute('skinIndex', new BufferAttribute(bi, 4)); out.setAttribute('skinWeight', new BufferAttribute(bw, 4, true)); out.setAttribute('aE', new BufferAttribute(aE, 4)); out.setIndex(ix); out.morphAttributes.position = morphs(p, 'm_', M); out.morphTargetsRelative = true; return out;
}
/** Skin: a little light goes through and comes out red. Eyes: wet, with the sky in them. */
function flesh() {
  const m = new MeshStandardMaterial({ color: '#b98a68', roughness: 0.56 }); m.customProgramCacheKey = () => 'lead-flesh';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aE;varying vec4 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aE;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vE;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vE.a>.5)diffuseColor.rgb=vE.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vE.a>.5?.16:roughness;').replace('#include <normal_fragment_maps>', 'vec3 sm_=normal;\n#include <normal_fragment_maps>\nif(vE.a>.5)normal=sm_;')
      .replace('#include <opaque_fragment>', `vec3 V=normalize(vViewPosition);float nl=dot(sm_,directionalLights[0].direction),rm=pow(1.-abs(dot(normal,V)),3.);
      if(vE.a>.5){vec3 R=reflect(-V,normal);float up=dot(R,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);outgoingLight+=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02))*(.05+.95*rm)*smoothstep(.05,.5,up)*.42;}
      else outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.05,.018,.01)*smoothstep(-.4,.05,nl)*smoothstep(.45,.05,nl)+vec3(1.1,.62,.45)*rm*.3*reflectedLight.indirectDiffuse;\n#include <opaque_fragment>`);
  }; return m;
}
const HAIRLIGHT = `float bk=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.),rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(bk*.35+rm*.05)*vec3(1.2,.85,.6)*CARD+rm*.35*reflectedLight.indirectDiffuse;\n#include <opaque_fragment>`;
let sheet: CanvasTexture | null = null; const strand = () => (sheet ??= strands());
function shades(p: Pack) { const [R, G, B] = p.hair as number[], s = read(p, 'k_sh'), c = new Float32Array(s.length * 3); for (let i = 0; i < s.length; i++) { const k = s[i] / 127; c.set([R * k, G * k ** 1.1, B * k], i * 3); } return new BufferAttribute(c, 3); }
/** Solid hair and loose hair in one drawing: their two pictures lie side by side on one sheet. */
function oneHair(p: Pack, q: number) {
  const a = geometry(p, 'h_'), b = geometry(p, 'k_'); a.setIndex(cut(p, 'h_', q)); b.setIndex(cut(p, 'k_', q)); a.setAttribute('color', new BufferAttribute(new Float32Array(a.attributes.position.count * 3).fill(1), 3)); b.setAttribute('color', shades(p));
  for (const [g, off] of [[a, 0], [b, 0.5]] as const) { const u = g.attributes.uv, f = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { f[i * 2] = u.getX(i) * 0.5 + off; f[i * 2 + 1] = off ? u.getY(i) : 1 - u.getY(i); } g.setAttribute('uv', new BufferAttribute(f, 2)); }
  return mergeGeometries([a, b])!;
}
/** What is seen of them from far away, and what throws their shadow: everything in one plain skin, coloured from its own pictures once they are there. */
function farGeo(p: Pack, pictures: Promise<HTMLImageElement>[]) {
  const parts = (['s_', 'c_', 'h_'] as const).map((pre) => { const g = geometry(p, pre), ix = steps(p, pre + 'i3'), o = new BufferGeometry(), map = new Map<number, number>(), keep: number[] = [], idx = Array.from(ix, (v) => { let k = map.get(v); if (k === undefined) { k = keep.length; map.set(v, k); keep.push(v); } return k; }); for (const [k, n] of [['position', 3], ['normal', 3], ['skinIndex', 4], ['skinWeight', 4], ['uv', 2]] as const) { const a = g.attributes[k] as BufferAttribute, t = new (a.array.constructor as new (n: number) => Float32Array)(keep.length * n); keep.forEach((v, i) => { for (let j = 0; j < n; j++) t[i * n + j] = a.array[v * n + j]; }); o.setAttribute(k, new BufferAttribute(t, n, a.normalized)); } o.setAttribute('color', new BufferAttribute(new Float32Array(keep.length * 3).fill(0.12), 3)); o.setIndex(idx); return o; });
  const g = mergeGeometries(parts)!; void Promise.all(pictures).then((im) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d', { willReadFrequently: true })!, col = g.attributes.color as BufferAttribute; let o = 0; parts.forEach((q, i) => { x.drawImage(im[i], 0, 0, 128, 128); const d = x.getImageData(0, 0, 128, 128).data, u = q.attributes.uv; for (let k = 0; k < u.count; k++, o++) { const at = (Math.min(127, ((1 - u.getY(k)) * 128) | 0) * 128 + Math.min(127, (u.getX(k) * 128) | 0)) * 4, f = i === 0 ? 0.95 : 0.9; col.setXYZ(o, (d[at] / 255) ** 2.2 * f, (d[at + 1] / 255) ** 2.2 * f, (d[at + 2] / 255) ** 2.2 * f); } }); col.needsUpdate = true; }).catch(() => { /* it stays plain */ });
  g.deleteAttribute('uv'); return g;
}
/** Their own plain shadow must not lie on them in patches: the light is asked for a little way out from the skin. */
function clearOf<M extends Material>(m: M) { const was = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m), k = key(); m.customProgramCacheKey = () => k + 'clear'; m.onBeforeCompile = (s, r) => { was(s, r); s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', ShaderChunk.shadowmap_vertex.replaceAll('.shadowNormalBias', '.shadowNormalBias+.055')); }; return m; }
let plainM: MeshStandardMaterial | null = null, thinD: MeshDepthMaterial | null = null;
/** The plain body is not quite the shape of the fine one, so its shadow is drawn a finger's breadth inside it; otherwise it would fall on them in patches. */
function slim() { const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=position.y>1.18?vec3(0.,1.27,-.005)+(position-vec3(0.,1.27,-.005))*.7:position-normal*.014;'); }; return m; }

/** The drawn parts of one lead at one age and one picture setting. `put` hangs a skin on the skeleton. */
export class Lead {
  fine: SkinnedMesh[] = []; far: SkinnedMesh; private faces: SkinnedMesh[] = []; private names: string[]; private tex: Texture[] = []; private mats: Material[] = []; private gone = false;
  constructor(readonly who: Who, readonly age: number, readonly p: Pack, put: (g: BufferGeometry, m: Material, shadow?: boolean) => SkinnedMesh) {
    const q = 2 - look.q, id = tag(who, age), url = (k: string) => pics[`../look/data/${id}_${k}.webp`], own = <M extends Material>(m: M) => { this.mats.push(m); return m; };
    const wear = (m: MeshStandardMaterial, key: 'map' | 'normalMap', k: string) => { void image(url(k)).then((im) => { if (this.gone) return; const t = new Texture(im); if (key === 'map') t.colorSpace = SRGBColorSpace; t.anisotropy = q === 2 ? 2 : 8; t.needsUpdate = true; this.tex.push(t); m[key] = t; if (key === 'map') m.color.set('#fff'); m.needsUpdate = true; }).catch(() => { /* plain colour then */ }); };
    this.names = p.faces as string[];
    const skin = own(flesh()); wear(skin, 'map', 's_c'); if (q < 2) wear(skin, 'normalMap', 's_n'); const face = put(skinGeo(p, q), skin); this.faces.push(face); this.fine.push(face);
    const cloth = own(new MeshStandardMaterial({ color: '#6b513a', roughness: 0.92, side: DoubleSide })); wear(cloth, 'map', 'c_c'); if (q < 2) { cloth.normalScale = new Vector2(1.1, 1.1); wear(cloth, 'normalMap', 'c_n'); }
    const cg = geometry(p, 'c_'); cg.setIndex(cut(p, 'c_', q)); this.fine.push(put(cg, cloth));
    if (q === 2) {
      const m = own(new MeshStandardMaterial({ vertexColors: true, transparent: true, alphaTest: 0.12, side: DoubleSide, forceSinglePass: true, roughness: 0.92 })); m.customProgramCacheKey = () => 'lead-hair1' + p.eye + who; const eye = p.eye as number[]; m.onBeforeCompile = (s) => {
        // With few loose hairs left, the solid hair is streaked the way it is combed: to the knot at the back for her, down from the crown for him.
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHair;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvHair=position-vec3(0.,${(eye[1] + 0.02).toFixed(4)},-.005);if(uv.x<.5&&dot(vHair,vHair)<.021)transformed+=normalize(vHair)*.0055;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHair;').replace('#include <color_fragment>', `#include <color_fragment>\nif(vMapUv.x<.5){if(dot(vHair,vHair)<.021){float ha=${who === 'denny' ? 'atan(vHair.x,vHair.y-vHair.z*.25)' : 'atan(vHair.x,vHair.z+.02)'};float hs=sin(ha*61.+2.*sin(ha*17.))*.5+sin(ha*143.+3.*sin(ha*29.))*.35;diffuseColor.rgb*=1.+hs*.42*smoothstep(.0,.05,length(vHair.${who === 'denny' ? 'xy' : 'xz'}));}}`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vMapUv.x>.5)normal=normalize(vNormal);').replace('#include <opaque_fragment>', 'outgoingLight-=totalSpecular*.75;\n' + HAIRLIGHT.replace('CARD', '(vMapUv.x>.5?1.:.25)'));
      };
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; this.tex.push(t); m.map = t; void image(url('h_c')).then((im) => { const x = c.getContext('2d')!; x.drawImage(im, 0, 0, 512, 512); x.drawImage(strand().image as HTMLCanvasElement, 512, 0, 512, 512); t.needsUpdate = true; m.map = t; m.needsUpdate = true; }).catch(() => { /* plain */ });
      const h = put(oneHair(p, q), m); h.renderOrder = 2; this.fine.push(h);
    } else {
      const m = own(new MeshStandardMaterial({ color: '#4a2a18', roughness: 0.8, side: DoubleSide })); wear(m, 'map', 'h_c'); wear(m, 'normalMap', 'h_n'); m.normalScale = new Vector2(1.1, 1.1); const hg = geometry(p, 'h_'); hg.setIndex(cut(p, 'h_', q)); this.fine.push(put(hg, m));
      const l = own(new MeshStandardMaterial({ map: strand(), vertexColors: true, transparent: true, alphaTest: 0.03, depthWrite: false, side: DoubleSide, forceSinglePass: true, roughness: 0.75 })); l.customProgramCacheKey = () => 'lead-loose'; l.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', HAIRLIGHT.replace('CARD', '1.')); };
      const kg = geometry(p, 'k_'); kg.setIndex(cut(p, 'k_', q)); kg.setAttribute('color', shades(p)); const k = put(kg, l, false); k.renderOrder = 2; this.fine.push(k);
      // Upper lashes only, which is all that shows.
      const lg = geometry(p, 'l_'), P = lg.attributes.position, i = lg.index!, up: number[] = [], y = (p.eye as number[])[1]; for (let t = 0; t < i.count; t += 3) if (P.getY(i.getX(t)) + P.getY(i.getX(t + 1)) + P.getY(i.getX(t + 2)) > y * 3 + 0.003) up.push(i.getX(t), i.getX(t + 1), i.getX(t + 2)); lg.setIndex(up); lg.morphAttributes.position = morphs(p, 'lm_'); lg.morphTargetsRelative = true;
      const lm = own(new MeshStandardMaterial({ color: p.lash as string, transparent: true, alphaTest: 0.04, opacity: 0, depthWrite: false, side: DoubleSide, forceSinglePass: true, roughness: 0.8 })); void image(lashUrl).then((im) => { const t = new Texture(im); t.needsUpdate = true; this.tex.push(t); lm.map = t; lm.opacity = 0.85; lm.needsUpdate = true; }).catch(() => { /* none */ }); const lash = put(lg, lm, false); this.faces.push(lash); this.fine.push(lash);
    }
    // Fur: the same skin again, a little further out each time, only where hair grows.
    const n = [16, 11, 5][q], fg = new InstancedBufferGeometry(); fg.instanceCount = n; for (const k of Object.keys(cg.attributes)) fg.setAttribute(k, cg.attributes[k]); const L = cg.attributes.aL as BufferAttribute, src = cg.index!, keep: number[] = []; for (let i = 0; i < src.count; i += 3) { const t = [src.getX(i), src.getX(i + 1), src.getX(i + 2)]; if (Math.max(...t.map((v) => L.getX(v))) > 0.03) keep.push(...t); } fg.setIndex(keep);
    const fur = own(pelt(null, n, 4.2)); fur.color.set('#4a3728'); wear(fur, 'map', 'c_c'); const f = put(fg, fur, false); f.receiveShadow = true; this.fine.push(f);
    for (const m of this.mats) clearOf(m);
    this.far = put(farGeo(p, ['s_c', 'c_c', 'h_c'].map((k) => image(url(k)))), (plainM ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }))); this.far.customDepthMaterial = (thinD ??= slim());
  }
  /** One made face, 0 to 1 and a little either way. */
  set(k: string, v: number) { const i = this.names.indexOf(k); for (const f of this.faces) f.morphTargetInfluences![i] = v; }
  /** Let the pictures go when they have grown out of them. */
  free() { this.gone = true; for (const t of this.tex) t.dispose(); for (const m of this.mats) m.dispose(); for (const f of [...this.fine, this.far]) f.geometry.dispose(); for (const k of Object.keys(pics)) if (k.includes(`/${tag(this.who, this.age)}_`)) wanted.delete(pics[k]); }
}
