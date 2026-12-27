import {
  BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, DataUtils, LinearFilter, Mesh, MeshLambertMaterial,
  PlaneGeometry, MeshStandardMaterial, RedFormat, Color, Sphere, Vector3,
} from 'three';
import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { cut } from './gap';
import { CAVE } from './places';
import { reliefOf, type Region } from './regions';
import { GLSL_CLOUD, GLSL_ROCK, detail } from './paint';
import { GLSL_NOISE, U } from './season';
import { cliffs, earthNew } from './land';
import { here, isNew } from './look';

/** The live map. Home is hand-made; every other place is measured ground. All of these change in setRegion. */
export let HALF = 340, LIMIT = 256, REG: Region | null = null;
const N = 256;
let STEP = (HALF * 2) / N;
export const TEXEL = { N, STEP };
/** The ground as a texture: grass stands on it, water knows how deep it is. */
export const hm = { value: null as unknown as DataTexture };
/** Uniforms that follow the map. */
export const G = { uHalf: { value: 340 }, uStep: { value: (340 * 2) / N }, uHome: { value: 1 }, uPeak: { value: 120 }, uSand: { value: 0 }, uDry: { value: 0 }, uRockA: { value: new Color(0.17, 0.16, 0.16) }, uRockB: { value: new Color(0.46, 0.41, 0.35) }, uWood: { value: new Color('#22361f') } };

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

/** The mountains nobody can reach: ridges with side spurs, standing further back and higher the further out they are. `d` is metres past the last step anyone can take. */
export interface Rim { amp: number; near: number; stair?: number; seed: number }
const RIMS: Record<string, [number, number, number?]> = { charysh: [300, 0.8], teletskoye: [560, 1], belukha: [900, 1.2], kurai: [680, 0.8], yenisei: [260, 0.9], baikal: [430, 0.8], chara: [820, 0.9], lena: [170, 0.8], batagay: [260, 0.8], putorana: [430, 1.1, 34] };
let RIM: Rim = { amp: 640, near: 1, seed: 3 };
function mountain(x: number, z: number, d: number) {
  const s = RIM.seed, wx = x + noise(x * 0.004 + s, z * 0.004) * 70 + noise(x * 0.017, z * 0.017 + s) * 12, wz = z + noise(x * 0.004, z * 0.004 + s + 9) * 70 + noise(x * 0.017 + 5, z * 0.017 + s) * 12;
  const rg = (k: number, o: number) => { const n = noise(wx * k + o + s, wz * k - o); return 1 - Math.sqrt(n * n + 0.004) * 1.02; }, a = rg(0.0027, 3), b = rg(0.0068, 7), c = rg(0.016, 13), e = rg(0.037, 5);
  // Low wooded shoulders first; the high ground stands well behind them.
  const far = (d * d) / (d * d + 430 * 430), swell = 0.5 + 0.5 * noise(x * 0.0022 + s + 40, z * 0.0022);
  let h = 25 * RIM.near + Math.min(d, 120) * 0.1 * RIM.near + 15 * noise(wx * 0.012 + s, wz * 0.012) * RIM.near + 7 * c * RIM.near + far * RIM.amp * (0.12 + 0.62 * a * a * (0.55 + 0.6 * swell) + 0.2 * b * b * a + 0.09 * c * c + 0.035 * e);
  if (RIM.stair) { const q = h / RIM.stair, l = Math.floor(q), f = q - l; h = (l + smooth(0.62, 0.92, f)) * RIM.stair + (h % 9) * 0.35; }
  return h;
}
/** `plan` is the ground as first surveyed. It equals the real ground everywhere you can walk; planting reads it so no tree ever moves when the far mountains are reshaped. */
const home = new Float32Array((N + 1) * (N + 1)), home0 = new Float32Array(home.length), plan0 = new Float32Array(home.length);
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -HALF + i * STEP, z = -HALF + j * STEP, m = Math.max(Math.abs(x), Math.abs(z)), d = m - LIMIT - 7, k = j * (N + 1) + i; home0[k] = shape(x, z); home[k] = cut(x, z, d > 0 ? lerp(home0[k], mountain(x, z, d), smooth(0, 30, d)) : home0[k]); }
let H = home, P = home0;
/** Real ground inside, and at the edge a wall of mountains of our own, so the world ends in something you can look at. */
function walled(src: Float32Array, seed: number) {
  const h = new Float32Array(src); plan0.set(src); const rg = (x: number, z: number, k: number, o: number) => 1 - Math.abs(noise(x * k + o, z * k - o));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -HALF + i * STEP, z = -HALF + j * STEP, r = Math.max(Math.abs(x), Math.abs(z)) * 0.8 + Math.hypot(x, z) * 0.2 + noise(x * 0.012 + seed, z * 0.012) * 16; const k = j * (N + 1) + i, w = smooth(584, 622, r), e = smooth(590, 680, r); if (w <= 0) continue;
    const d = Math.max(Math.abs(x), Math.abs(z)) - LIMIT - 13; const was = Math.max(h[k], h[k] * 0.6 + w * 6) + w * (58 + rg(x, z, 0.04, seed) ** 2 * 26) + e * (40 + rg(x, z, 0.011, seed + 4) ** 2 * 96 + rg(x, z, 0.031, seed + 9) ** 2 * 30);
    plan0[k] = was; h[k] = d > 0 ? lerp(was, Math.max(h[k] * 0.55, 0) + mountain(x, z, d), smooth(0, 46, d)) : was;
  }
  return h;
}
export function setRegion(r: Region | null) {
  REG = r; here.id = r?.id ?? 'home'; HALF = r ? 680 : 340; LIMIT = r ? 590 : 256; STEP = (HALF * 2) / N; TEXEL.STEP = STEP; { const q = r && RIMS[r.id]; RIM = q ? { amp: q[0], near: q[1], stair: q[2], seed: r.lat } : { amp: 640, near: 1, seed: 3 }; } H = r ? walled(reliefOf(r.id), r.lat) : home; P = r ? plan0 : home0;
  G.uHalf.value = HALF; G.uStep.value = STEP; G.uHome.value = r ? 0 : 1; G.uPeak.value = r ? r.peak : 120; G.uSand.value = r?.sand ?? 0; G.uDry.value = r?.dry ?? 0;
  if (r) { G.uRockA.value.set(r.stone[0]); G.uRockB.value.set(r.stone[1]); } else { G.uRockA.value.setRGB(0.17, 0.16, 0.16); G.uRockB.value.setRGB(0.46, 0.41, 0.35); }
}
/** Deep water stops you; ice holds you up. */
export const DEEP = -1.25;

/** What feet stand on: the ground, or the ice over it. */
export function ground(x: number, z: number) { const h = bed(x, z); return REG?.ice && h < 0.04 ? 0.04 : h; }
/** Height of the rendered triangle under a point, so feet never float. */
export function bed(x: number, z: number, H0 = H) {
  const gx = clamp((x + HALF) / STEP, 0, N - 0.001), gz = clamp((z + HALF) / STEP, 0, N - 0.001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, w = N + 1;
  const a = H0[j * w + i], b = H0[(j + 1) * w + i], c = H0[(j + 1) * w + i + 1], d = H0[j * w + i + 1];
  return u + v < 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
export const slope = (x: number, z: number) => Math.hypot(ground(x + 1.5, z) - ground(x - 1.5, z), ground(x, z + 1.5) - ground(x, z - 1.5)) / 3;
export const plan = (x: number, z: number) => { const h = bed(x, z, P); return REG?.ice && h < 0.04 ? 0.04 : h; };
export const planSlope = (x: number, z: number) => Math.hypot(plan(x + 1.5, z) - plan(x - 1.5, z), plan(x, z + 1.5) - plan(x, z - 1.5)) / 3;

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

/** Forest as colour, for hills too far away for trees. */
const canopy = (x: number, z: number, h: number, dens: number, line: number) => woods(x, z) * dens * smooth(line * 1.15, line * 0.8, h) * smooth(1, 3, h);
export function makeTerrain() {
  hm.value?.dispose(); hm.value = heightTexture();
  const wood = new Float32Array(H.length), dens = REG ? Math.min(1, (REG.spruce + REG.larch + REG.birch) * 1.3) : 0.8, line = REG?.line ?? 52, pos = new Float32Array(H.length * 3), idx = new Uint32Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) {
    pos[k * 3] = -HALF + i * STEP; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = -HALF + j * STEP; wood[k] = canopy(pos[k * 3], pos[k * 3 + 2], H[k], dens, line);
  }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1;
    idx.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(idx, 1)); g.setAttribute('aWood', new BufferAttribute(wood, 1)); g.computeVertexNormals();
  if (!isNew()) { const m = earth(), mesh = new Mesh(g, m), back = ranges(m, dens, line); mesh.receiveShadow = true; mesh.add(back); g.addEventListener('dispose', () => back.geometry.dispose()); return mesh; }
  // Cut into squares that share one set of points, so that what is behind the camera costs nothing.
  const m = earthNew(), back = ranges(m, dens, line), rock = cliffs(), Q = 4, s = N / Q, parts: Mesh[] = []; for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) {
    const q = new BufferGeometry(), ix = new Uint32Array(s * s * 6); for (let j = 0; j < s; j++) { const o = ((b * s + j) * N + a * s) * 6; ix.set(idx.subarray(o, o + s * 6), j * s * 6); } for (const n of Object.keys(g.attributes)) q.setAttribute(n, g.attributes[n]); q.setIndex(new BufferAttribute(ix, 1));
    let lo = 1e9, hi = -1e9; for (let j = b * s; j <= (b + 1) * s; j++) for (let i = a * s; i <= (a + 1) * s; i++) { const y = H[j * (N + 1) + i]; lo = Math.min(lo, y); hi = Math.max(hi, y); } const c = new Vector3(-HALF + (a + 0.5) * s * STEP, (lo + hi) / 2, -HALF + (b + 0.5) * s * STEP); q.boundingSphere = new Sphere(c, Math.hypot((s * STEP) / 2, (s * STEP) / 2, (hi - lo) / 2)); const p = new Mesh(q, m); p.receiveShadow = true; parts.push(p);
  }
  const mesh = parts[0]; mesh.add(...parts.slice(1), back, rock); mesh.userData.cliffs = rock; mesh.geometry.addEventListener('dispose', () => { back.geometry.dispose(); parts.slice(1).forEach((p) => p.geometry.dispose()); rock.userData.free?.(); }); return mesh;
}
/** Everything past the edge of the map: the same ground carried on outward, so that there is always something behind the hills. */
function ranges(m: MeshLambertMaterial, dens: number, line: number) {
  const A = 384, R = 30, far = 1500, pos = new Float32Array((A + 1) * (R + 1) * 3), wood = new Float32Array((A + 1) * (R + 1)), idx: number[] = [], w = N + 1;
  for (let j = 0, k = 0; j <= R; j++) for (let i = 0; i <= A; i++, k++) {
    const a = (i / A) * Math.PI * 2, c = Math.sin(a), s = Math.cos(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)), t = j / R, r = HALF - 9 + far * t ** 1.75, x = c * lerp(sq * r, r * 1.12, smooth(0, 0.5, t)), z = s * lerp(sq * r, r * 1.12, smooth(0, 0.5, t)); let h: number;
    const ex = clamp(x, -HALF, HALF), ez = clamp(z, -HALF, HALF), eh = H[Math.round((ez + HALF) / STEP) * w + Math.round((ex + HALF) / STEP)];
    if (j === 0) h = eh - 7; else { const d = Math.max(Math.abs(x), Math.abs(z)) - LIMIT; h = lerp(eh, mountain(x, z, Math.max(d, 60)), smooth(0, 90, r - HALF)); }
    if (j === R) h = -40; pos.set([x, h, z], k * 3); wood[k] = canopy(x, z, h, dens, line * 1.7);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aWood', new BufferAttribute(wood, 1)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal; for (let j = 0; j <= R; j++) { const p = j * (A + 1), q = p + A, x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), z = n.getZ(p) + n.getZ(q), l = Math.hypot(x, y, z) || 1; n.setXYZ(p, x / l, y / l, z / l); n.setXYZ(q, x / l, y / l, z / l); } }
  const o = new Mesh(g, m); o.name = 'ranges'; return o;
}
function earth() {
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, detail());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWood;varying float vWood;varying vec3 vW;varying vec3 vN0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN0=normal;vWood=aWood;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec3 vN0;varying float vWood;uniform float uSnow,uHome,uPeak,uSand,uDry,uTime,uSun;uniform vec3 uGrassA,uGrassB,uRockA,uRockB,uWood,uEye;${GLSL_ROCK}${GLSL_CLOUD}`)
      .replace('#include <color_fragment>', `
      float dist=distance(vW.xz,uEye.xz),nearK=1.-smoothstep(18.,70.,dist);
      vec4 s0=texture2D(uSoil,vW.xz/230.),s1=texture2D(uSoil,vW.xz/53.+.31),s2=texture2D(uSoil,vW.xz/13.+.17),s3=texture2D(uSoil,vW.xz/2.6);
      float big=s0.r,mid=s1.r,grit=mix(.5,s3.a,nearK),tuft=mix(s2.g,s3.g,.45*nearK);
      vec3 n0=normalize(vN0),nb=n0;float flat0=n0.y;
      // Grass: warm and cool patches, darker between the tufts, straw where it is dry.
      vec3 col=mix(uGrassA,uGrassB,smoothstep(.3,.95,big*.65+mid*.35));
      col=mix(col,uGrassA*vec3(.72,.86,.92),smoothstep(.5,.78,s1.g)*.5);col=mix(col,uGrassB*vec3(1.12,.98,.78),smoothstep(.55,.85,s2.r)*.35);
      col*=.5+.42*tuft+.24*grit;
      vec3 litter=mix(vec3(.12,.09,.05),vec3(.2,.13,.065),s3.a)*(.7+.6*s2.g);col=mix(col,litter,smoothstep(.3,.75,vWood+.35*(s2.r-.5))*.6*(1.-smoothstep(120.,260.,dist)));
      vec3 dirt=mix(vec3(.155,.105,.066),vec3(.25,.18,.115),s2.r)*(.62+.6*grit);
      float peb=mix(.35,s3.b,nearK);dirt=mix(dirt,mix(uRockA,uRockB,.75)*(.5+.6*peb),step(.02,peb)*nearK*.75);
      col=mix(col,dirt,smoothstep(.66-uDry*.3,.8-uDry*.2,s1.r*.6+s0.g*.4+.16*(s2.g-.5))*.85);
      float dune=uSand*(1.-smoothstep(170.,260.,length(vW.xz-vec2(60.,70.))+40.*(mid-.5)));float rip=sin(vW.x*1.9+vW.z*2.5+9.*mid+2.*s2.r);
      vec3 sand=mix(vec3(.56,.41,.25),vec3(.7,.55,.35),smoothstep(.3,.7,mid))*(.86+.07*rip+.16*grit);col=mix(col,sand,dune);nb.xz+=vec2(.6,.8)*cos(vW.x*1.9+vW.z*2.5+9.*mid+2.*s2.r)*.13*dune*(1.-smoothstep(40.,140.,dist));
      // Distant forest: treetops as a stipple, lit from one side.
      float forest=vWood*smoothstep(190.,320.,dist)*(1.-uSnow*.3);vec4 tr=texture2D(uSoil,vW.xz/34.+.5);
      col=mix(col,mix(uWood*.55,uWood*1.5+uGrassA*.12,tr.g)*mix(vec3(1.),uGrassB*1.8,(1.-uSnow)*.25),clamp(forest*1.35*smoothstep(.12,.5,tr.g+forest*.5),0.,1.));
      // Stone: beds and cracks near to, whole buttresses far off.
      float steep=smoothstep(.87,.74,flat0+.13*(mid-.5)+.09*(s2.g-.5))*(1.-dune);
      vec2 r1=vec2(.5),r2=vec2(.5);vec3 nr=n0;
      if(steep>.01){vec3 vq=vW;vq.y+=9.*(s0.r-.5)+.45*vW.x*.3;r1=stone(vq*vec3(1.,.8,1.),nr,170.,1.05);r2=stone(vq,nr,dist>130.?41.:17.,.95);}
      float bedK=r1.x*.55+r2.x*.45;vec3 rock=mix(uRockA*.8,uRockB*1.12,smoothstep(.22,.72,bedK+.16*(big-.5)));
      rock=mix(rock,rock*vec3(1.16,.98,.82),smoothstep(.5,.8,s0.g)*.6);rock*=(.5+.8*r2.x)*(.82+.36*r2.y);
      rock=mix(rock,uGrassA*.62,smoothstep(.62,.8,flat0+.2*(r2.x-.5))*smoothstep(.35,.62,mid)*.8*(1.-uSnow)*(1.-smoothstep(uPeak*.7,uPeak,vW.y)));
      // Broken stone lies at the foot of steep ground.
      float scree=smoothstep(.93,.8,flat0+.1*(s2.r-.5))*(1.-steep)*smoothstep(.45,.75,s1.g*.55+s0.r*.5+smoothstep(uPeak*.35,uPeak,vW.y)*.6)*(1.-dune);
      vec3 gravel=mix(uRockA,uRockB,.35+.6*tuft)*(.6+.7*max(peb,s2.b*.8));col=mix(col,gravel,scree*.9);
      col=mix(col,rock,steep);nb=normalize(mix(nb,nr,steep));
      vec3 shore=mix(mix(uRockA,vec3(.33,.27,.19),.6),mix(uRockB,vec3(.48,.44,.38),.5),max(s3.b,s2.b*.9))*(.55+.35*s2.r+.35*grit);shore*=.5+.5*smoothstep(-.1,.55,vW.y);
      col=mix(shore,col,smoothstep(.35,1.7,vW.y+mid*.7));
      float cave=uHome*(1.-smoothstep(9.,24.,length((vW.xz-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)})))));
      col=mix(col,dirt*1.25,cave*.9);
      // Snow lies in hollows and on ledges first; wind keeps the steep and the sharp bare.
      float line=vW.y+34.*(s0.g-.4)+14.*(mid-.5),lie=flat0+.5*(r2.x-.5)*steep+.42*(r1.x-.5)*steep-.22*steep*smoothstep(.75,.4,flat0);
      float peak=smoothstep(uPeak,uPeak+26.,line)*smoothstep(.42,.62,lie);
      float snow=max(peak,smoothstep(1.05-uSnow*1.15,1.3-uSnow*1.15,lie*.6+(mid*.6+s2.r*.25)*.8)*step(.01,uSnow))*(1.-cave*.92);snow*=smoothstep(.1,.7,vW.y)*mix(1.,smoothstep(.27,.6,lie),steep);
      vec3 ice=mix(vec3(.55,.64,.78),vec3(.76,.79,.83),smoothstep(.25,.7,s2.r*.5+mid*.5))*(.93+.12*grit);
      col=mix(col,ice,snow);nb.xz+=(vec2(s2.r,s1.r)-.5)*.34*snow*(1.-steep)+(vec2(s2.g,s2.r)-.45)*.16*(1.-snow)*(1.-steep)*(1.-smoothstep(60.,200.,dist));
      col*=cloudy(vW.xz,uSoil,uTime,uSun);
      diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(nb),0.)).xyz);');
  };
  return m;
}

export function makeWater() {
  const g = new PlaneGeometry(1360, 1360, 1, 1).rotateX(-Math.PI / 2);
  const m = new MeshStandardMaterial({ color: new Color('#26474b'), roughness: 0.2, metalness: 0, transparent: true, opacity: 0.9 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, detail(), { hm });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform float uSnow,uTime,uHome,uHalf,uStep,uSun;uniform vec3 uEye,uHor,uTop,uSunDir;uniform sampler2D uSoil,hm;${GLSL_NOISE}`)
      .replace('#include <opaque_fragment>', `vec3 vd=normalize(uEye-vW);float fr=.03+.97*pow(1.-clamp(dot(vd,wn),0.,1.),5.);vec3 rf=reflect(-vd,wn);rf.y=abs(rf.y);
      vec3 sky=mix(uHor*.92,uTop,smoothstep(0.,.55,rf.y));float glint=pow(max(dot(rf,uSunDir),0.),420.)*7.*uSun;
      // Hills and trees across the water darken what it gives back near the horizon.
      sky*=mix(.62,1.,smoothstep(.02,.2,rf.y+.05*(wn.x+wn.z)));
      outgoingLight=mix(outgoingLight,sky*.85,fr*(1.-ice*.75))+vec3(1.,.93,.8)*glint*(1.-ice);diffuseColor.a=mix(diffuseColor.a,1.,fr*edge);
      #include <opaque_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float dw=distance(vW,uEye),deep=.0-texture2D(hm,((vW.xz+uHalf)/uStep+.5)/${(TEXEL.N + 1).toFixed(1)}).r;
      if(max(abs(vW.x),abs(vW.z))>uHalf-2.)deep=2.;
      float ice=smoothstep(.55,.9,uSnow)*max(1.-uHome,smoothstep(.3,.42,fb(vW.xz*.07)+.12));float crack=(1.-uHome)*ice*smoothstep(.035,.0,abs(vn(vW.xz*.11+vn(vW.xz*.7)*.5)-.5))*.8+(1.-uHome)*ice*smoothstep(.02,.0,abs(vn(vW.xz*.37+3.)-.5))*.4;
      // The current runs with the river at home and drifts with the wind on open water.
      vec2 fl=vec2(vW.x-uTime*mix(.5,1.15,uHome),vW.z+uTime*.12*(1.-uHome));
      vec4 w1=texture2D(uSoil,fl*vec2(.055,.085)),w2=texture2D(uSoil,(fl*vec2(.6,.8)+vec2(-uTime*.5,uTime*.3))*.21+.4),w3=texture2D(uSoil,fl*.011+.2);
      float shallow=1.-smoothstep(.05,.95,deep),edge=smoothstep(-.02,.22,deep+.05*(w2.r-.5));
      vec3 deepC=mix(vec3(.018,.066,.075),vec3(.03,.1,.105),w3.r),shoalC=vec3(.17,.2,.13);
      diffuseColor.rgb=mix(deepC,shoalC,shallow*.75);diffuseColor.a=mix(.95,.5,shallow)*edge;
      float lace=smoothstep(.72,.9,w2.g*.6+w1.g*.5)*(uHome*smoothstep(.5,.75,w3.g+.3*shallow)*.4+smoothstep(.42,.1,deep)*.7)*edge;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.8,.82),lace*(1.-ice));diffuseColor.a=max(diffuseColor.a,lace*.8);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.55,.67,.74),vec3(.07,.27,.35),(1.-uHome)*smoothstep(.35,.6,fb(vW.xz*.05+7.))),vec3(.78,.84,.9),max(crack,fb(vW.xz*.5)*.62)),ice);
      diffuseColor.a=mix(diffuseColor.a,.97*smoothstep(-.02,.06,deep),ice);
      // Ripples: small near to, long swells far off, calmer with distance so they never shimmer.
      vec2 dn=(vec2(w1.r,texture2D(uSoil,fl*vec2(.055,.085)+vec2(.37,.61)).r)-.5)*.34+(w2.ra-.5)*vec2(.16,.1)*smoothstep(60.,6.,dw);dn*=mix(1.,.45,smoothstep(20.,260.,dw))*(1.-ice);
      vec3 wn=normalize(vec3(dn.x,1.,dn.y));`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);');
  };
  const mesh = new Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}
