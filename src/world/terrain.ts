import {
  BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, DataUtils, LinearFilter, Mesh, MeshLambertMaterial,
  PlaneGeometry, MeshStandardMaterial, RedFormat, Color,
} from 'three';
import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { CAVE } from './places';
import { GLSL_NOISE, U } from './season';

export const HALF = 340;
export const LIMIT = 262;
const N = 256;
const STEP = (HALF * 2) / N;

export const riverZ = (x: number) => -62 + Math.sin(x * 0.013) * 26 + Math.sin(x * 0.031 + 1) * 9;

function shape(x: number, z: number) {
  const steppe = smooth(85, 150, z);
  let h = 6 + fbm(x * 0.009, z * 0.009) * lerp(17, 5, steppe) + fbm(x * 0.035 + 40, z * 0.035) * lerp(3.4, 1.2, steppe);
  // The lookout: one honest hill in the middle of everything.
  h += 21 * Math.exp(-((x - 62) ** 2 + (z - 78) ** 2) / 900);
  // Wet ground where the great moose feeds.
  const marsh = Math.exp(-((x + 175) ** 2 + (z - 70) ** 2) / 2600);
  h = lerp(h, 0.35 + noise(x * 0.09, z * 0.09) * 1.1, marsh * 0.95);
  const d = Math.abs(z - riverZ(x));
  h = lerp(-0.75, Math.max(h, 1.2), smooth(5, 24, d));
  // Everything beyond the valley is mountain.
  const r = Math.max(Math.abs(x), Math.abs(z)) * 0.75 + Math.hypot(x, z) * 0.25;
  const e = smooth(228, 335, r);
  { const rg = (k: number, o: number) => 1 - Math.abs(noise(x * k + o, z * k - o)); h += e * (34 + rg(0.013, 3) ** 2 * 52 + rg(0.031, 17) ** 2 * 26 + rg(0.075, 5) ** 2 * 9); }
  // The shelf the cave opens on to.
  h += 34 * Math.exp(-(x * x) / 2600 - (z + 232) ** 2 / 700);
  const c = Math.hypot(x - CAVE.x, (z - CAVE.z - 6) * 0.9);
  return lerp(CAVE.y, h, smooth(27, 62, c));
}

const H = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = shape(-HALF + i * STEP, -HALF + j * STEP);

/** Height of the rendered triangle under a point, so feet never float. */
export function ground(x: number, z: number) {
  const gx = clamp((x + HALF) / STEP, 0, N - 0.001), gz = clamp((z + HALF) / STEP, 0, N - 0.001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, w = N + 1;
  const a = H[j * w + i], b = H[(j + 1) * w + i], c = H[(j + 1) * w + i + 1], d = H[j * w + i + 1];
  return u + v < 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
export const slope = (x: number, z: number) => Math.hypot(ground(x + 1.5, z) - ground(x - 1.5, z), ground(x, z + 1.5) - ground(x, z - 1.5)) / 3;

export function heightTexture() {
  const data = new Uint16Array(H.length);
  for (let i = 0; i < H.length; i++) data[i] = DataUtils.toHalfFloat(H[i]);
  const t = new DataTexture(data, N + 1, N + 1, RedFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  return t;
}
export const TEXEL = { N, STEP };

export function makeTerrain() {
  const pos = new Float32Array(H.length * 3), idx = new Uint32Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) {
    pos[k * 3] = -HALF + i * STEP; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = -HALF + j * STEP;
  }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1;
    idx.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(idx, 1)); g.computeVertexNormals();
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN0=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec3 vN0;uniform float uSnow;uniform vec3 uGrassA,uGrassB;${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `
      float big=fb(vW.xz*.035),mid=fb(vW.xz*.23+9.),fine=vn(vW.xz*2.3);
      vec3 n0=normalize(vN0);float grit=vn(vW.xz*9.)*.6+vn(vW.xz*23.)*.4;
      vec3 col=mix(uGrassA,uGrassB,smoothstep(.25,.7,big))*(.56+.34*mid+.3*grit);
      col=mix(col,vec3(.16,.13,.06)*(.7+.6*grit),smoothstep(.5,.75,vn(vW.xz*.6+4.)+.3*(grit-.5))*.35);
      vec3 dirt=vec3(.19,.125,.075)*(.55+.4*fine+.5*grit);
      col=mix(col,dirt,smoothstep(.56,.7,fb(vW.xz*.09+31.))*.75);
      float strata=fb(vec2(vW.x+vW.z,vW.y*5.)*.11);vec3 rock=mix(vec3(.17,.16,.16),vec3(.46,.41,.35),strata)*(.5+.35*fine+.4*vn(vec2(vW.x-vW.z,vW.y*3.)*.8));
      float steep=smoothstep(.86,.7,n0.y+.07*(mid-.5));
      col=mix(col,rock,steep);
      vec3 shore=mix(vec3(.3,.25,.18),vec3(.42,.39,.35),step(.55,vn(vW.xz*5.)))*(.5+.35*vn(vW.xz*4.)+.4*grit);shore*=.55+.45*smoothstep(.0,.5,vW.y);
      col=mix(shore,col,smoothstep(.35,1.6,vW.y+mid*.6));
      float cave=1.-smoothstep(9.,24.,length((vW.xz-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)}))));
      col=mix(col,dirt*1.35,cave*.9);
      float peak=smoothstep(34.,56.,vW.y+mid*16.)*smoothstep(.5,.75,n0.y);
      float snow=max(peak,smoothstep(1.05-uSnow*1.15,1.35-uSnow*1.15,n0.y*.55+mid*.75)*step(.01,uSnow))*(1.-cave*.92);
      col=mix(col,vec3(.83,.88,.95)*(.88+.14*mid),snow*smoothstep(.1,.7,vW.y));
      diffuseColor.rgb=col;`);
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}

export function makeWater() {
  const g = new PlaneGeometry(HALF * 2, HALF * 2, 1, 1).rotateX(-Math.PI / 2);
  const m = new MeshStandardMaterial({ color: new Color('#2f5a60'), roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.84 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform float uSnow,uTime;uniform vec3 uEye,uHor,uTop;${GLSL_NOISE}`)
      .replace('#include <opaque_fragment>', `vec3 vd=normalize(uEye-vW);vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float fr=pow(1.-clamp(dot(vd,wn),0.,1.),3.);vec3 rf=reflect(-vd,wn);
      outgoingLight=mix(outgoingLight,mix(uHor,uTop,smoothstep(0.,.6,abs(rf.y)))*.8,(.12+.75*fr)*(1.-ice*.7));diffuseColor.a=mix(diffuseColor.a,1.,fr);
      #include <opaque_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float ice=smoothstep(.55,.9,uSnow)*smoothstep(.3,.42,fb(vW.xz*.07)+.12);
      vec2 fl=vec2(vW.x*.55-uTime*.9,vW.z*1.3);
      float edge=abs(vW.z-(-62.+sin(vW.x*.013)*26.+sin(vW.x*.031+1.)*9.));float foam=smoothstep(.7,.83,fb(fl*.9)+.16*vn(fl*5.))*.55+smoothstep(7.2,9.4,edge+.9*vn(fl*2.))*smoothstep(.35,.6,vn(vW.xz*3.+uTime*.5))*.6;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.84,.86),foam*.5*(1.-ice));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.62,.74,.8),vec3(.85,.9,.95),fb(vW.xz*.5)),ice);
      diffuseColor.a=mix(diffuseColor.a,.97,ice);`)
      .replace('#include <normal_fragment_maps>', `
      vec2 q=vec2(vW.x*.8-uTime*1.1,vW.z*1.5);
      vec2 dn=vec2(vn(q+vec2(.2,0))-vn(q-vec2(.2,0)),vn(q+vec2(0,.2))-vn(q-vec2(0,.2)));
      normal=normalize(normal+(viewMatrix*vec4(dn.x,0.,dn.y,0.)).xyz*.55*(1.-ice));`);
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}
