import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, RepeatWrapping, type Texture } from 'three';
import { rng } from '../core/math';
import { U } from '../world/season';

/** Little hairs seen end on: r how far each reaches, g its own shade, b locks. */
let hair: DataTexture | null = null;
export function hairs() {
  if (hair) return hair; const S = 256, H = new Float32Array(S * S), T = new Float32Array(S * S), d = new Uint8Array(S * S * 4), r = rng(9); for (let k = 0; k < 7600; k++) { const x = r() * S, y = r() * S, h = 0.42 + 0.58 * r(), w = 1.15 + r() * 0.85, t = r(); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = Math.hypot(i + Math.floor(x) - x + 0.5, j + Math.floor(y) - y + 0.5) / w; if (q >= 1) continue; const a = ((Math.floor(y) + j) & 255) * S + ((Math.floor(x) + i) & 255), v = h * (1 - q * q * 0.8); if (v > H[a]) { H[a] = v; T[a] = t; } } }
  for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0, f = Math.PI / 128; d.set([H[i] * 255, T[i] * 255, 127 + 42 * Math.sin(x * f * 5 + 2 * Math.sin(y * f * 3)) + 42 * Math.sin(y * f * 6 + 2 * Math.cos(x * f * 4)) + 42 * Math.sin((x + y) * f * 9), 255], i * 4); }
  hair = new DataTexture(d, S, S, RGBAFormat); hair.wrapS = hair.wrapT = RepeatWrapping; hair.magFilter = LinearFilter; hair.minFilter = LinearMipmapLinearFilter; hair.generateMipmaps = true; hair.anisotropy = 8; hair.needsUpdate = true; return hair;
}
/** Fur over a baked skin: colour from the skin's own picture, combed the way it was sculpted. */
export function pelt(map: Texture | null, n: number, dens = 4.6, tint = '1.') {
  const m = new MeshStandardMaterial({ map, roughness: 0.86, vertexColors: false }); m.customProgramCacheKey = () => `pelt${n}${dens}${tint}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tH: { value: hairs() }, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL;attribute vec3 aD;varying float vH,vL;varying vec3 vO,vA;uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat h=(float(gl_InstanceID)+1.)/${n}.;float L=aL*.12;vH=h;vL=L;vO=position;vA=normal;
      vec3 sw=vec3(sin(uTime*2.1+position.z*7.),0.,cos(uTime*1.7+position.y*6.))*.06;transformed+=L*(normal*h*(.72-.3*h)+(aD*.95+sw)*h*h*.8);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH,vL;varying vec3 vO,vA;uniform sampler2D tH;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 an=abs(normalize(vA));vec2 vT=an.x>.62?vec2(vO.z*.5,vO.y):an.y>.62?vec2(vO.z*.5,vO.x):vO.xy;vec3 fo=fwidth(vO);
      vec4 k=mix(texture2D(tH,vT*${(dens * 2.7).toFixed(2)}),texture2D(tH,vT*${dens.toFixed(2)}),smoothstep(.012,.03,vL));float lk=texture2D(tH,vT*1.1).b*.6+texture2D(tH,vT*2.7+.3).b*.4,fr=clamp(length(fo)*${(dens * 60).toFixed(1)}-.25,0.,1.);
      if(vL<.0015||mix(k.r,.62,fr*.6)*(.42+1.0*lk)<vH*1.0)discard;
      diffuseColor.rgb*=${tint}*mix(.34+1.05*vH,1.02,fr*.3)*(.7+.6*k.g)*(.55+.9*lk);`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);outgoingLight+=diffuseColor.rgb*vH*(rm*.9*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03))+pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),4.)*directionalLights[0].color*.08);\n#include <opaque_fragment>`);
  };
  return m;
}
