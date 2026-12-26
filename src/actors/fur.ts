import { BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RGBAFormat, RepeatWrapping, Vector3, type Object3D } from 'three';
import { rng } from '../core/math';
import { U } from '../world/season';

/** Fur drawn as a stack of thin shells over a surface: each shell keeps only the hairs long enough to reach it.
 *  One mesh, one draw. Every vertex says how long its hair is (`aF.x`, metres), how it is marked (`aF.y`), and the pale of its tips (`aF.z`). */
let strands: DataTexture | null = null;
function hairs() {
  if (strands) return strands; const S = 256, d = new Uint8Array(S * S * 4), r = rng(404), H = new Float32Array(S * S), T = new Float32Array(S * S);
  for (let k = 0; k < 5200; k++) {
    // Hairs lean together in little locks, so the coat breaks up instead of standing like a brush.
    const x = r() * S, y = r() * S, lock = 0.5 + 0.5 * Math.sin(x * 0.147 + 2 * Math.sin(y * 0.0982)) * Math.cos(y * 0.1227 + Math.sin(x * 0.0736)), h = 0.35 + 0.65 * r() * (0.45 + 0.55 * lock), w = 1.5 + r() * 1.3, t = r();
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = Math.hypot(i, j) / w; if (q >= 1) continue; const a = (((Math.floor(y) + j) & 255) * S + ((Math.floor(x) + i) & 255)), v = h * (1 - q * q * 0.75); if (v > H[a]) { H[a] = v; T[a] = t; } }
  }
  for (let i = 0; i < S * S; i++) { d[i * 4] = H[i] * 255; d[i * 4 + 1] = T[i] * 255; const x = i % S, y = (i / S) | 0; d[i * 4 + 2] = 127 + 60 * Math.sin(x * 0.0491) * Math.cos(y * 0.0736 + 1) + 60 * Math.sin(y * 0.0491 + Math.sin(x * 0.0245) * 2); d[i * 4 + 3] = 255; }
  strands = new DataTexture(d, S, S, RGBAFormat); strands.wrapS = strands.wrapT = RepeatWrapping; strands.magFilter = LinearFilter; strands.minFilter = LinearMipmapLinearFilter; strands.generateMipmaps = true; strands.anisotropy = 4; strands.needsUpdate = true; return strands;
}
let made: MeshStandardMaterial | null = null;
export function coat() {
  if (made) return made; const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }); m.customProgramCacheKey = () => 'coat';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tH: { value: hairs() }, uTime: U.uTime, uWind: U.uWind, uSnow: U.uSnow });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aF;attribute vec2 aT;varying vec3 vF;varying vec2 vT;varying float vH;uniform float uTime,uWind;
      float shell(int i){float r=0.,f=.5;for(int k=0;k<4;k++){r+=f*float((i>>k)&1);f*=.5;}return r+.03125;}`)
      // The first few shells already span the coat, so far-off fur can be drawn with only those.
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vH=shell(15-gl_InstanceID);vF=aF;vT=aT;vec3 dn=vec3(0.,-1.,0.);dn-=normal*dot(dn,normal);
      transformed+=max(aF.x,0.)*(normal*vH*(1.-.3*vH)+dn*vH*vH*.62+vec3(sin(uTime*2.3+position.y*9.),0.,cos(uTime*1.9+position.x*8.))*vH*vH*uWind*.12);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;varying vec2 vT;varying float vH;uniform sampler2D tH;uniform float uSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec4 h=texture2D(tH,vT*3.1);float lk=texture2D(tH,vT*vec2(1.35,.42)+.02*vH).r,lk2=texture2D(tH,vT*vec2(.55,.2)+.6).r,lg=smoothstep(.012,.05,vF.x);
      if(vF.x<.0015||h.r*mix(1.,.62+.75*lk,lg)<vH*1.02)discard;
      vec4 b=texture2D(tH,vT*.83+.3);float g=h.g;
      // 1 grizzled, 2 rosettes, 3 pale rings (seal), 4 dark mantle hairs.
      if(vF.y>.5&&vF.y<1.5)diffuseColor.rgb=mix(diffuseColor.rgb,g>.6?vec3(.6,.55,.48):vec3(.035,.03,.027),step(.35,abs(g-.5)*2.)*.6*smoothstep(.2,.7,vH));
      else if(vF.y>1.5&&vF.y<2.5)diffuseColor.rgb*=mix(1.,.24,smoothstep(.56,.66,texture2D(tH,vT*1.9).b*.65+b.b*.4));
      else if(vF.y>2.5&&vF.y<3.5){float q=abs(texture2D(tH,vT*1.6).b-.52);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.49,.45),smoothstep(.13,.04,q)*.65);}
      else if(vF.y>4.5)diffuseColor.rgb*=.2;
      else if(vF.y>3.5)diffuseColor.rgb*=mix(1.,.45,smoothstep(.5,.8,b.b)*vH);
      float far=clamp(length(fwidth(vT))*340.-.35,0.,1.);diffuseColor.rgb*=mix((.3+.95*vH)*(.72+.5*g),.72+.25*vH,far*.85)*mix(1.,.42+.72*lk+.55*lk2,lg*.9);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.05,vF.z*smoothstep(.45,1.,vH));`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal+(texture2D(tH,vT*3.1+.004).r-texture2D(tH,vT*3.1-.004).r)*.5);vec3 nonPerturbedNormal=normal;')
      .replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);outgoingLight+=diffuseColor.rgb*rm*vH*.8*(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)/max(diffuseColor.rgb,vec3(.03));
      #include <opaque_fragment>`);
  };
  return (made = m);
}
export const SHELLS = 16;
const eye = new Vector3(), here = new Vector3();
/** How many coats were drawn in the last frame: a crowd wears cheaper fur, a pair the best there is. */
let frame = -1, now = 0, last = 0;
/** Fewer shells with distance. */
export function thin(o: Mesh, big = 1) {
  o.onBeforeRender = (gl, _s, cam: Object3D) => { const f = gl.info.render.frame; if (f !== frame) { frame = f; last = now; now = 0; } now++; const g = o.geometry as InstancedBufferGeometry; const d = eye.setFromMatrixPosition(cam.matrixWorld).distanceTo(here.setFromMatrixPosition(o.matrixWorld)) / big * (1 + Math.max(0, last - 5) * 0.14); g.instanceCount = d < 7 ? 16 : d < 16 ? 8 : d < 45 ? 4 : 2; };
  o.castShadow = false; o.receiveShadow = true; return o;
}
/** Give an existing surface a coat. `f` returns the hair at each point: length, marking, pale tips, and colour. */
export function furred(g0: BufferGeometry, f: (p: Vector3, n: Vector3, c: Color) => [number, number, number], scale = 1) {
  const g = new InstancedBufferGeometry(); g.instanceCount = SHELLS; const p = g0.attributes.position, n = g0.attributes.normal, c0 = g0.attributes.color, N = p.count, F = new Float32Array(N * 3), T = new Float32Array(N * 2), C = new Float32Array(N * 3), v = new Vector3(), w = new Vector3(), c = new Color();
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i); if (c0) c.fromBufferAttribute(c0 as BufferAttribute, i); else c.set('#6b5238'); F.set(f(v, w, c), i * 3); C.set([c.r, c.g, c.b], i * 3); const ax = Math.abs(w.x), ay = Math.abs(w.y); T.set(ax > 0.6 ? [v.z * scale, v.y * scale] : ay > 0.75 ? [v.x * scale, v.z * scale] : [v.x * scale + v.z * 0.4 * scale, v.y * scale], i * 2); }
  // Only the parts that have hair.
  const src = g0.index!, keep: number[] = []; for (let i = 0; i < src.count; i += 3) { const a = src.getX(i), b = src.getX(i + 1), d = src.getX(i + 2); if (F[a * 3] > 0.002 || F[b * 3] > 0.002 || F[d * 3] > 0.002) keep.push(a, b, d); }
  g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('aF', new BufferAttribute(F, 3)); g.setAttribute('aT', new BufferAttribute(T, 2)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(keep); return g;
}
