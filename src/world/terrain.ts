import {
  BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, DataUtils, LinearFilter, Mesh, MeshLambertMaterial,
  PlaneGeometry, MeshStandardMaterial, RedFormat, Color,
} from 'three';
import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { CAVE } from './places';
import { reliefOf, type Region } from './regions';
import { GLSL_NOISE, U } from './season';

/** The live map. Home is hand-made; every other place is measured ground. All of these change in setRegion. */
export let HALF = 340, LIMIT = 256, REG: Region | null = null;
const N = 256;
let STEP = (HALF * 2) / N;
export const TEXEL = { N, STEP };
/** Uniforms that follow the map. */
export const G = { uHalf: { value: 340 }, uStep: { value: (340 * 2) / N }, uHome: { value: 1 }, uPeak: { value: 34 }, uSand: { value: 0 }, uDry: { value: 0 }, uRockA: { value: new Color(0.17, 0.16, 0.16) }, uRockB: { value: new Color(0.46, 0.41, 0.35) }, uWood: { value: new Color('#22361f') } };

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
  const e = smooth(236, 330, r), wall = smooth(244, 274, r);
  { const rg = (k: number, o: number) => 1 - Math.abs(noise(x * k + o, z * k - o)); h += wall * (46 + rg(0.045, 9) ** 2 * 16) + e * (26 + rg(0.013, 3) ** 2 * 52 + rg(0.031, 17) ** 2 * 26 + rg(0.075, 5) ** 2 * 9); }
  // The shelf the cave opens on to.
  h += 34 * Math.exp(-(x * x) / 2600 - (z + 232) ** 2 / 700);
  const c = Math.hypot(x - CAVE.x, (z - CAVE.z - 6) * 0.9);
  return lerp(CAVE.y, h, smooth(27, 62, c));
}

const home = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) home[j * (N + 1) + i] = shape(-HALF + i * STEP, -HALF + j * STEP);
let H = home;
/** Real ground inside, and at the edge a wall of mountains of our own, so the world ends in something you can look at. */
function walled(src: Float32Array, seed: number) {
  const h = new Float32Array(src), rg = (x: number, z: number, k: number, o: number) => 1 - Math.abs(noise(x * k + o, z * k - o));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -HALF + i * STEP, z = -HALF + j * STEP, r = Math.max(Math.abs(x), Math.abs(z)) * 0.8 + Math.hypot(x, z) * 0.2 + noise(x * 0.012 + seed, z * 0.012) * 16; const k = j * (N + 1) + i, w = smooth(584, 622, r), e = smooth(590, 680, r); if (w <= 0) continue;
    h[k] = Math.max(h[k], h[k] * 0.6 + w * 6) + w * (58 + rg(x, z, 0.04, seed) ** 2 * 26) + e * (40 + rg(x, z, 0.011, seed + 4) ** 2 * 96 + rg(x, z, 0.031, seed + 9) ** 2 * 30);
  }
  return h;
}
export function setRegion(r: Region | null) {
  REG = r; HALF = r ? 680 : 340; LIMIT = r ? 590 : 256; STEP = (HALF * 2) / N; TEXEL.STEP = STEP; H = r ? walled(reliefOf(r.id), r.lat) : home;
  G.uHalf.value = HALF; G.uStep.value = STEP; G.uHome.value = r ? 0 : 1; G.uPeak.value = r ? r.peak : 34; G.uSand.value = r?.sand ?? 0; G.uDry.value = r?.dry ?? 0;
  if (r) { G.uRockA.value.set(r.stone[0]); G.uRockB.value.set(r.stone[1]); } else { G.uRockA.value.setRGB(0.17, 0.16, 0.16); G.uRockB.value.setRGB(0.46, 0.41, 0.35); }
}
/** Deep water stops you; ice holds you up. */
export const DEEP = -1.25;

/** What feet stand on: the ground, or the ice over it. */
export function ground(x: number, z: number) { const h = bed(x, z); return REG?.ice && h < 0.04 ? 0.04 : h; }
/** Height of the rendered triangle under a point, so feet never float. */
export function bed(x: number, z: number) {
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
/** How near is running or standing water? For sound and for deciding where things live. */
export function shore(x: number, z: number) { if (!REG) return Math.abs(z - riverZ(x)); for (let d = 0; d < 70; d += 10) for (let a = 0; a < 6; a++) if (bed(x + Math.sin(a * 1.05) * d, z + Math.cos(a * 1.05) * d) < 0) return d; return 70; }
export const woods = (x: number, z: number) => REG ? smooth(-0.12, 0.3, fbm(x * 0.009 + 70, z * 0.009) + 0.05) : smooth(-0.02, 0.4, fbm(x * 0.013 + 70, z * 0.013) + 0.12 - smooth(95, 150, z) * 0.75);

export function makeTerrain() {
  const wood = new Float32Array(H.length), dens = REG ? Math.min(1, (REG.spruce + REG.larch + REG.birch) * 1.3) : 0.8, line = REG?.line ?? 52, pos = new Float32Array(H.length * 3), idx = new Uint32Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) {
    pos[k * 3] = -HALF + i * STEP; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = -HALF + j * STEP; wood[k] = woods(pos[k * 3], pos[k * 3 + 2]) * dens * smooth(line * 1.15, line * 0.8, H[k]) * smooth(1, 3, H[k]);
  }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1;
    idx.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(idx, 1)); g.setAttribute('aWood', new BufferAttribute(wood, 1)); g.computeVertexNormals();
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWood;varying float vWood;varying vec3 vW;varying vec3 vN0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN0=normal;vWood=aWood;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec3 vN0;varying float vWood;uniform float uSnow,uHome,uPeak,uSand,uDry;uniform vec3 uGrassA,uGrassB,uRockA,uRockB,uWood,uEye;${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `
      float big=fb(vW.xz*.035),mid=fb(vW.xz*.23+9.),fine=vn(vW.xz*2.3);
      vec3 n0=normalize(vN0);float grit=vn(vW.xz*9.)*.6+vn(vW.xz*23.)*.4;
      vec3 col=mix(uGrassA,uGrassB,smoothstep(.25,.7,big))*(.56+.34*mid+.3*grit);
      col=mix(col,vec3(.16,.13,.06)*(.7+.6*grit),smoothstep(.5,.75,vn(vW.xz*.6+4.)+.3*(grit-.5))*.35);
      vec3 dirt=vec3(.19,.125,.075)*(.55+.4*fine+.5*grit);
      col=mix(col,dirt,smoothstep(.56-uDry*.3,.7-uDry*.2,fb(vW.xz*.09+31.))*.75);
      float dune=uSand*(1.-smoothstep(170.,260.,length(vW.xz-vec2(60.,70.))+40.*(mid-.5)));vec3 sand=vec3(.62,.47,.28)*(.78+.12*sin(vW.x*1.7+vW.z*2.3+6.*mid)+.2*grit);col=mix(col,sand,dune);
      col=mix(col,uWood*(.7+.7*fine),vWood*smoothstep(210.,330.,distance(vW.xz,uEye.xz))*.85*(1.-uSnow*.35));
      float strata=fb(vec2(vW.x+vW.z,vW.y*5.)*.11);vec3 rock=mix(uRockA,uRockB,strata)*(.5+.35*fine+.4*vn(vec2(vW.x-vW.z,vW.y*3.)*.8));
      float steep=smoothstep(.86,.7,n0.y+.07*(mid-.5))*(1.-dune);
      col=mix(col,rock,steep);
      vec3 shore=mix(vec3(.3,.25,.18),vec3(.42,.39,.35),step(.55,vn(vW.xz*5.)))*(.5+.35*vn(vW.xz*4.)+.4*grit);shore*=.55+.45*smoothstep(.0,.5,vW.y);
      col=mix(shore,col,smoothstep(.35,1.6,vW.y+mid*.6));
      float cave=uHome*(1.-smoothstep(9.,24.,length((vW.xz-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)})))));
      col=mix(col,dirt*1.35,cave*.9);
      float peak=smoothstep(uPeak,uPeak+22.,vW.y+mid*16.)*smoothstep(.5,.75,n0.y);
      float snow=max(peak,smoothstep(1.05-uSnow*1.15,1.35-uSnow*1.15,n0.y*.55+mid*.75)*step(.01,uSnow))*(1.-cave*.92);
      col=mix(col,vec3(.83,.88,.95)*(.88+.14*mid),snow*smoothstep(.1,.7,vW.y));
      diffuseColor.rgb=col;`);
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}

export function makeWater() {
  const g = new PlaneGeometry(1360, 1360, 1, 1).rotateX(-Math.PI / 2);
  const m = new MeshStandardMaterial({ color: new Color('#2f5a60'), roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.84 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform float uSnow,uTime,uHome;uniform vec3 uEye,uHor,uTop;${GLSL_NOISE}`)
      .replace('#include <opaque_fragment>', `vec3 vd=normalize(uEye-vW);vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float fr=pow(1.-clamp(dot(vd,wn),0.,1.),3.);vec3 rf=reflect(-vd,wn);
      outgoingLight=mix(outgoingLight,mix(uHor,uTop,smoothstep(0.,.6,abs(rf.y)))*.8,(.12+.75*fr)*(1.-ice*.7));diffuseColor.a=mix(diffuseColor.a,1.,fr);
      #include <opaque_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float ice=smoothstep(.55,.9,uSnow)*max(1.-uHome,smoothstep(.3,.42,fb(vW.xz*.07)+.12));float crack=(1.-uHome)*ice*smoothstep(.035,.0,abs(vn(vW.xz*.11+vn(vW.xz*.7)*.5)-.5))*.8+(1.-uHome)*ice*smoothstep(.02,.0,abs(vn(vW.xz*.37+3.)-.5))*.4;
      vec2 fl=vec2(vW.x*.55-uTime*.9,vW.z*1.3);
      float edge=abs(vW.z-(-62.+sin(vW.x*.013)*26.+sin(vW.x*.031+1.)*9.));float foam=smoothstep(.7,.83,fb(fl*.9)+.16*vn(fl*5.))*.55+uHome*smoothstep(7.2,9.4,edge+.9*vn(fl*2.))*smoothstep(.35,.6,vn(vW.xz*3.+uTime*.5))*.6;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.84,.86),foam*.5*(1.-ice));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.62,.74,.8),vec3(.12,.36,.44),(1.-uHome)*smoothstep(.35,.6,fb(vW.xz*.05+7.))),vec3(.85,.9,.95),max(crack,fb(vW.xz*.5)*.7)),ice);
      diffuseColor.a=mix(diffuseColor.a,.97,ice);`)
      .replace('#include <normal_fragment_maps>', `
      vec2 q=vec2(vW.x*.8-uTime*1.1,vW.z*1.5);
      vec2 dn=vec2(vn(q+vec2(.2,0))-vn(q-vec2(.2,0)),vn(q+vec2(0,.2))-vn(q-vec2(0,.2)));
      normal=normalize(normal+(viewMatrix*vec4(dn.x,0.,dn.y,0.)).xyz*.55*(1.-ice));`);
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}
