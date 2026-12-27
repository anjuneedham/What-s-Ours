import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, Group, LinearFilter, Mesh, MeshLambertMaterial, RGBAFormat, Sphere, Vector3 } from 'three';
import { rng } from '../core/math';
import { gapAt } from './gap';
import { GLSL_CRAG, N, look, pics, stoneU, url } from './look';
import { farU } from './far';
import { GLSL_CLOUD, detail } from './paint';
import { CAVE } from './places';
import { U } from './season';
import { G, HALF, LIMIT, REG, ground, slope } from './terrain';

/** What stands over the ground: r shade and fallen needles, g fallen leaves, b ground worn bare by feet. Painted by the planting. */
export const cover = { value: null as unknown as DataTexture };
const CN = 512; let px = new Uint8Array(CN * CN * 4);
export function clearCover() { px = new Uint8Array(CN * CN * 4); cover.value?.dispose(); const t = new DataTexture(px, CN, CN, RGBAFormat); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; cover.value = t; }
export function paint(x: number, z: number, r: number, k: [number, number, number]) {
  const s = CN / (HALF * 2), cx = (x + HALF) * s - 0.5, cz = (z + HALF) * s - 0.5, R = r * s; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(CN - 1, Math.ceil(cz + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(CN - 1, Math.ceil(cx + R)); i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d >= 1) continue; const f = 1 - d * d * (3 - 2 * d), o = (j * CN + i) * 4; for (let c = 0; c < 3; c++) if (k[c]) { const v = px[o + c] / 255; px[o + c] = 255 * (1 - (1 - v) * (1 - f * k[c])); } }
  cover.value.needsUpdate = true;
}

const FRAG = /* glsl */ `
uniform float uSnow,uPeak,uTime,uSun;uniform vec3 uGrassA,uGrassB,uRockA,uRockB,uEye;${GLSL_CRAG}`;
/** Snow on rock: on ledges and in hollows of high ground, everywhere in winter, never on what stands upright. */
const SNOWY = /* glsl */ `
vec3 SNOW(float m){return mix(vec3(.60,.68,.80),vec3(.80,.83,.87),m);}`;

/** The ground of the new look. Same mesh as ever: only what it is made of has changed. */
export function earthNew(far = false) {
  const m = new MeshLambertMaterial(), fine = look.q > 0; m.customProgramCacheKey = () => 'earth-new' + fine + far;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, N, detail(), stoneU(), { uTurf: { value: pics.turf }, uLitter: { value: pics.litter }, uCover: cover }, far ? { uMount: { value: pics.mount }, ...farU() } : null);
    // Far off, which way a slope faces comes from a picture of the mountains, so their ridges stay sharp however few triangles carry them.
    s.vertexShader = (far ? '#define FAR\n' : '') + s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aWood;varying float vWood;varying vec3 vW;varying vec3 vN0;varying float vRise;
      #ifdef FAR
      attribute vec3 aFar;
      #else
      attribute float aRise;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vW=position;vWood=aWood;
      #ifdef FAR
      vN0=aFar;vRise=0.;
      #else
      vN0=normal;vRise=aRise;
      #endif`);
    s.fragmentShader = (fine ? '#define FINE\n' : '') + (far ? '#define FAR\nuniform sampler2D uMount;uniform vec4 uFarR;uniform float uFarW,uStair;\n' : '') + s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec3 vN0;varying float vWood,vRise;uniform float uHome,uSand,uDry,uHalf,uLeaves,uBare,uTill,uRise,uMaw;uniform vec3 uWood,uEarth,uFall;uniform sampler2D uSoil,uTurf,uLitter,uCover;${FRAG}${GLSL_CLOUD}${SNOWY}`)
      .replace('#include <color_fragment>', `
      float dist=distance(vW.xz,uEye.xz),nearK=1.-smoothstep(16.,75.,dist),midK=1.-smoothstep(90.,260.,dist);
      vec4 s0=texture2D(uSoil,vW.xz/230.),s1=texture2D(uSoil,vW.xz/53.+.31),s2=texture2D(uSoil,vW.xz/13.+.17);
      vec3 t1=texture2D(uTurf,vW.xz/2.3).rgb-.5,t2=texture2D(uTurf,vW.zx/9.7+.3).rgb-.5,cov=vec3(0.);
      if(max(abs(vW.x),abs(vW.z))<uHalf)cov=texture2D(uCover,(vW.xz+uHalf)/(2.*uHalf)).rgb;
      float grit=t1.r*nearK+t2.r*.8*midK,big=s0.r,mid=s1.r;float rise=vRise;
      #ifdef FAR
      vec2 mu=vec2(vW.x*uFarR.x-vW.z*uFarR.y,vW.x*uFarR.y+vW.z*uFarR.x)*uFarW+uFarR.zw;vec3 mt=texture2D(uMount,mu).rgb;vec2 mn=mt.rg*2.-1.;vec2 mg=-mn/sqrt(max(.02,1.-dot(mn,mn)));
      mg=vec2(mg.x*uFarR.x+mg.y*uFarR.y,-mg.x*uFarR.y+mg.y*uFarR.x)*vN0.z+vN0.xy;if(uStair>0.){float sq=fract((vW.y+5.*(texture2D(uSoil,vW.xz/190.).r-.5))/uStair),rs=smoothstep(.50,.60,sq)*(1.-smoothstep(.92,.99,sq));mg*=mix(.32,2.6,rs);}
      vec3 n0=normalize(vec3(-mg.x,1.,-mg.y));rise=(mt.b-.5)*2.2*min(1.,vN0.z*2.);
      #else
      vec3 n0=normalize(vN0);
      #endif
      vec3 nb=n0;float flat0=n0.y;
      // Grass: gold and brown in broad drifts, dark where it is thin or damp, never one flat colour.
      vec3 col=mix(uGrassA,uGrassB,smoothstep(.28,.82,big*.4+mid*.35+s2.r*.25+grit*.5));
      float dark=smoothstep(.42,.66,s1.g*.45+s0.g*.3+s2.g*.25+.25*(s2.r-.5));col=mix(col,uEarth,dark*.62);
      float cr=smoothstep(.12,.75,rise+.35*(mid-.5)),lo_=smoothstep(.1,.8,-rise+.3*(mid-.5));col=mix(col,mix(uGrassB,uRockB,.35)*.92,cr*uRise*.7);col=mix(col,uGrassA*mix(vec3(1.),vec3(.78,.98,.72),step(uSnow,.5)),lo_*uRise*.75);
      col*=.72+1.5*(grit+.18);
      // Bare earth and small stones between the tufts.
      vec3 dirt=mix(uEarth*.9,uEarth*1.5+vec3(.03,.02,.01),smoothstep(-.3,.35,grit));
      float bare=smoothstep(.68-uDry*.3,.82-uDry*.2,s1.r*.5+s2.r*.2+s0.g*.35+grit*.18);bare=max(bare*.75,cov.b);col=mix(col,dirt*(1.+.35*cov.b),bare);
      float peb=texture2D(uSoil,vW.xz/3.7).b*(1.-smoothstep(8.,45.,dist));col=mix(col,mix(uRockA,uRockB,.45)*(.35+.5*peb)+dirt*.25,smoothstep(.5,.7,peb)*smoothstep(.55,1.,bare+.5*(s2.g-.5))*.75);
      // Under the trees: needles, moss, dead leaves and shade.
      vec3 lc=texture2D(uLitter,vW.xz/2.1).rgb;float moss=smoothstep(.0,.05,lc.g-lc.r*.86);lc=mix(lc,vec3(dot(lc,vec3(.33))),.25)*vec3(1.,.86,.66);
      vec3 floor_=mix(lc*.95,vec3(.075,.092,.028)*(.6+2.4*lc.g),moss*.75*smoothstep(.35,.6,s2.r+.2*s1.g));
      float leaf=smoothstep(.02,.10,lc.r-lc.g*1.12)*(.45+.9*s2.g);floor_=mix(floor_,uFall*(.35+1.6*lc.r),clamp(leaf*uLeaves*(cov.g*1.3+.12),0.,.92));
      float wood=max(cov.r,smoothstep(.45,.95,vWood)*.55*(1.-midK)),under=smoothstep(.16,.62,wood+.3*(s2.g-.5)+.5*grit);
      col=mix(col,floor_,under*midK*(1.-cov.b));col*=1.-.52*smoothstep(.2,1.,cov.r)*(1.-uSnow*.5);col*=1.-.3*max(0.,cov.r-.75);
      nb=normalize(nb+vec3(t1.g,0.,-t1.b)*1.3*nearK+vec3(t2.b,0.,-t2.g)*.7*midK);
      float dune=uSand*(1.-smoothstep(170.,260.,length(vW.xz-vec2(60.,70.))+40.*(mid-.5)));vec3 sand=mix(vec3(.56,.41,.25),vec3(.7,.55,.35),smoothstep(.3,.7,mid))*(.9+.3*grit);
      #ifndef FAR
      if(dune>0.){float ph=vW.x*2.3+vW.z*3.0+11.*mid+3.5*s2.r+2.*s0.r,fr_=1.-smoothstep(14.,70.,dist),cres=smoothstep(.15,.8,rise),lee=smoothstep(.1,.8,-rise);sand*=1.+.13*sin(ph)*fr_;sand=mix(sand,sand*vec3(1.12,1.08,1.),cres);sand=mix(sand,vec3(.36,.27,.16)*(.8+.5*s2.r),lee*.5*smoothstep(.4,.6,s1.g+.3*lee));
       nb.xz+=dune*(vec2(.61,.79)*cos(ph)*.30*fr_+(vec2(s1.r,s1.g)-.45)*.55*midK);
       float tuft_=smoothstep(.60,.70,s2.g*.6+s1.g*.4+.2*lee)*lee;sand=mix(sand,uGrassA*(.7+.8*grit),tuft_*.8);}
      #endif
      col=mix(col,sand,dune);
      // Distant forest: treetops as a stipple, lit from one side.
      float forest=vWood*smoothstep(200.,330.,dist)*(1.-uSnow*.3);vec4 tr=texture2D(uSoil,vW.xz/34.+.5);
      col=mix(col,mix(uWood*.5,uWood*1.4,tr.g)+uFall*uLeaves*.16*smoothstep(.45,.8,s2.r)*tr.g,clamp(forest*1.35*smoothstep(.12,.5,tr.g+forest*.5),0.,1.));
      // Rock where the ground is too steep to hold soil, broken stone at its foot.
      float steep=smoothstep(.85,.73,flat0+.12*(mid-.5)+.1*(s2.g-.5)+.12*t2.r)*(1.-dune);vec3 nr=n0;vec4 rk=vec4(col,.5);
      if(steep>.01){rk=crag(vW,nr,dist,.42+.35*s1.g+.2*s2.r,s0.g*.6+s1.r*.45,uRockA,uRockB);
       rk.rgb=mix(rk.rgb,uGrassA*(.5+.7*rk.w),smoothstep(.55,.74,n0.y+.22*(rk.w-.5)+.16*(s2.g-.5))*.85*(1.-smoothstep(uPeak*.8,uPeak*1.2,vW.y)));}
      float scree=smoothstep(.92,.8,flat0+.12*(s2.r-.5))*(1.-steep)*smoothstep(.42,.7,s1.g*.5+s0.r*.45+smoothstep(uPeak*.35,uPeak,vW.y)*.6+t2.r*.4)*(1.-dune);
      vec3 gravel=mix(uRockA,uRockB,clamp(.45+1.1*grit+.3*peb,0.,1.))*(.72+.5*s2.b);gravel=mix(gravel,dirt*1.25,.45*(1.-uTill)*(1.-smoothstep(uPeak*.7,uPeak,vW.y)));col=mix(col,gravel,scree*mix(.62,.85,uTill));
      col=mix(col,rk.rgb,steep);nb=normalize(mix(nb,nr,steep));
      vec3 shore=mix(mix(uRockA,vec3(.30,.24,.17),.6),mix(uRockB,vec3(.45,.41,.35),.5),clamp(peb*.9+s2.b*.6+grit,0.,1.))*(.72+.5*s2.r);shore*=.45+.55*smoothstep(-.1,.6,vW.y);
      col=mix(shore,col,smoothstep(.35,1.7,vW.y+mid*.7+grit*.6));
      float cave=uHome*(1.-smoothstep(9.,24.,length(vW.xz-vec2(${CAVE.x.toFixed(1)},${(CAVE.z + 4).toFixed(1)}))));col=mix(col,dirt*1.15,cave*.9);
      // Stones the ice or the flood left lying: grey spreads of them, thickest on the rises.
      float till=0.;if(uTill>0.){till=uTill*smoothstep(.40,.62,s1.g*.45+s2.r*.35+.22*rise+.25*(s0.r-.4))*(1.-steep)*smoothstep(1.,2.4,vW.y);vec3 st=mix(uRockA*.8,uRockB*1.1,clamp(.25+peb*.75+1.2*grit+.35*(s2.b-.3),0.,1.));col=mix(col,mix(st,dirt,.3)*(.55+.4*s2.r),till*.88);}
      // The slump at Batagay: a wet black floor, and round it the cut edge of ground frozen for half a million years, ice standing in it like teeth.
      float maw=0.;if(uMaw>0.){vec2 mq=vW.xz-vec2(48.,-28.);maw=(1.-smoothstep(105.,150.,length(mq*vec2(1.,.8))+26.*(mid-.5)))*uMaw;float floor2=1.-smoothstep(2.2,4.2,vW.y+1.6*(s2.r-.5)),cutf=smoothstep(.985,.955,flat0+.012*(s2.g-.5))*smoothstep(1.4,3.,vW.y);
       vec3 mud=mix(vec3(.050,.040,.034),vec3(.135,.105,.082),smoothstep(.3,.75,s2.r*.6+grit+.25*s2.g));float ang=atan(mq.y,mq.x)*48.,wedge=smoothstep(.52,.72,texture2D(uSoil,vec2(ang/31.,vW.y/60.)).r*.6+texture2D(uSoil,vec2(ang/9.,vW.y/33.+.4)).g*.5),bed_=texture2D(uSoil,vec2(ang/90.,vW.y/5.5)).r;
       vec3 face=mix(mix(vec3(.10,.075,.055),vec3(.23,.17,.12),bed_),mix(vec3(.30,.40,.46),vec3(.58,.68,.74),bed_),wedge*smoothstep(17.,11.,vW.y+3.*mid));col=mix(col,mud,maw*floor2*.95);col=mix(col,face*(.8+.8*(grit+.2)),maw*cutf*.95);maw*=max(floor2*.9,cutf);}
      // Snow: on high ground in any season, in hollows first, and thinner under the trees.
      float line=vW.y+34.*(s0.g-.4)+14.*(mid-.5),lie=n0.y+(rk.w-.5)*.75*steep+(nr.y-n0.y)*.35*steep;
      float peak=smoothstep(uPeak,uPeak+26.,line)*smoothstep(.40,.60,lie);
      float snow=max(peak,smoothstep(1.05-uSnow*1.15,1.3-uSnow*1.15,lie*.6+(mid*.6+s2.r*.25)*.8+grit*.3)*step(.01,uSnow)*(1.-.35*cov.r*s2.g))*(1.-cave*.92);snow*=smoothstep(.1,.7,vW.y)*mix(1.,smoothstep(.3,.56,lie),steep)*(1.-.75*till)*(1.-maw*mix(1.,.8,smoothstep(.5,.7,s1.g)));
      #ifdef FAR
      snow*=mix(1.,smoothstep(.44,.68,lie-.16*rise+.10*(s2.r-.5)),steep);
      #endif
      if(uBare>0.){float wind=smoothstep(.30,.62,mid*.5+s2.r*.28+s0.g*.22+.3*rise+.55*grit-.10*step(uPeak,vW.y));snow*=1.-uBare*wind*(1.-smoothstep(uPeak*.9,uPeak*1.5,vW.y)*.85);}
      col=mix(col,SNOW(smoothstep(.25,.7,s2.r*.5+mid*.5))*(.95+.35*grit),snow);nb.xz+=(vec2(s2.r,s1.r)-.5)*.34*snow*(1.-steep);
      col*=cloudy(vW.xz,uSoil,uTime,uSun);diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(nb),0.)).xyz);');
  };
  return m;
}

/* ---------- the rock wall round every place ---------- */
interface Wall { near: BufferGeometry[]; far: BufferGeometry[] }
let wall: Wall | null = null;
const W = 147; // metres of cliff in each of the three pieces
export async function loadCliffs() {
  const one = async (f: string) => {
    const raw = await new Response((await fetch(url(f))).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as { s: number; a: Record<'p' | 'uv' | 'i', [number, number, string]> }, at = 4 + n;
    const q = new Int16Array(raw, at + h.a.p[0], h.a.p[1]), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / h.s; const uv = new BufferAttribute(new Uint16Array(raw, at + h.a.uv[0], h.a.uv[1]), 2, true), idx = new Uint16Array(raw, at + h.a.i[0], h.a.i[1]);
    return [0, 1, 2].map((k) => { const x0 = -190 + k * W, mid = x0 + W / 2, p = new Float32Array(pos.length), out: number[] = []; for (let i = 0; i < pos.length; i += 3) { p[i] = pos[i] - mid; p[i + 1] = pos[i + 1]; p[i + 2] = pos[i + 2] + 238; }
      for (let i = 0; i < idx.length; i += 3) { const c = (pos[idx[i] * 3] + pos[idx[i + 1] * 3] + pos[idx[i + 2] * 3]) / 3; if (c >= x0 - 4 && c < x0 + W + 4) out.push(idx[i], idx[i + 1], idx[i + 2]); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('uv', uv); g.setIndex(out); g.computeVertexNormals(); g.boundingSphere = new Sphere(new Vector3(0, 34, -50), 118); return g; });
  };
  const [near, far] = await Promise.all([one('cliff_a.bin'), one('cliff_b.bin')]); wall = { near, far };
}
function cliffMat() {
  const m = new MeshLambertMaterial(), fine = look.q > 0; m.customProgramCacheKey = () => 'cliff-new' + fine;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uRockA: G.uRockA, uRockB: G.uRockB, uPeak: G.uPeak, cN: { value: pics.cliff_n }, cM: { value: pics.cliff_m } }, detail(), stoneU());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec2 vU;varying mat3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vU=uv;vM=mat3(modelMatrix);');
    s.fragmentShader = (fine ? '#define FINE\n' : '') + s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec2 vU;varying mat3 vM;uniform sampler2D cN,cM,uSoil;${FRAG}${GLSL_CLOUD}${SNOWY}`)
      .replace('#include <color_fragment>', `
      vec3 nb=normalize(vM*((texture2D(cN,vU).xyz*2.-1.)*vec3(1.,1.,1.6))),n0=nb,cm=texture2D(cM,vU).rgb;float dist=distance(vW,uEye);vec4 s1=texture2D(uSoil,vW.xz/41.+vW.y/57.);
      vec4 rk=crag(vW,nb,dist,cm.g,cm.b*.75+s1.r*.3,uRockA,uRockB);vec3 col=rk.rgb*1.12;
      // Rust where water runs, turf and moss on the ledges.
      col=mix(col,col*vec3(1.2,.95,.74),smoothstep(.55,.8,texture2D(uSoil,vec2((vW.x+vW.z)/17.,vW.y/140.)).r)*.5);
      col=mix(col,mix(uGrassA,uGrassB,s1.r*.6)*(.5+.7*rk.w),smoothstep(.5,.72,n0.y+.25*(s1.g-.5)+.2*(rk.w-.5))*.85*(1.-smoothstep(uPeak*.8,uPeak*1.2,vW.y)));
      float lie=n0.y*.8+nb.y*.25+(rk.w-.5)*.5,sn=max(smoothstep(uPeak,uPeak+26.,vW.y+30.*(s1.r-.5))*smoothstep(.34,.55,lie),smoothstep(.62-uSnow*.4,.82-uSnow*.4,lie+.25*(s1.r-.5))*smoothstep(.1,.5,uSnow));
      col=mix(col,SNOW(s1.r),sn);float ao=cm.r;col*=cloudy(vW.xz,uSoil,uTime,uSun);diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(nb,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.42,1.25,ao);reflectedLight.directDiffuse*=mix(.55,1.05,smoothstep(.1,.65,ao));');
  };
  return m;
}
/** How much of the ring is left out, and how far the rest may be sunk in the ground. Open places have none. */
const RING: Record<string, [number, number]> = { charysh: [0.42, 16], kurai: [1, 0], yenisei: [1, 0], baikal: [1, 0], chara: [1, 0], lena: [1, 0], batagay: [1, 0], edge: [1, 0] };
/** Cliffs on all sides, standing in front of ground too steep to climb. Each piece is slid outward until none of it is where anyone can walk, so nothing about where people go has changed. */
export function cliffs() {
  const o = new Group(), [thin, sink] = RING[REG?.id ?? 'home'] ?? [0, 0]; if (!wall || thin >= 1) return o; const m = cliffMat(), r = rng(REG ? Math.round(REG.lat * 31) : 19), k = REG ? 1.45 : 1, deep = 0.72, w = W * k * 0.84, R0 = REG ? 592 : 250, mix = REG ? 0.8 : 0.75, at = (t: number) => { const s = Math.sin(t), c = Math.cos(t), q = R0 / (mix * Math.max(Math.abs(s), Math.abs(c)) + 1 - mix); return [s * q, c * q] as const; };
  const drops: [Mesh, number, number][] = [], pts: [number, number, number][] = []; { const N = 1440; let run = w / 2, [x, z] = at(0); for (let i = 1; i <= N; i++) { const [X, Z] = at((i / N) * Math.PI * 2), d = Math.hypot(X - x, Z - z); run += d; if (run >= w) { const [xa, za] = at(((i - 9) / N) * Math.PI * 2), [xb, zb] = at(((i + 9) / N) * Math.PI * 2); pts.push([X, Z, Math.atan2(za === zb ? 0 : -(zb - za), xb - xa)]); run -= w; } x = X; z = Z; } }
  let i = 0; for (const [x0, z0, turn] of pts) {
    // Face the middle.
    let a = turn; if (Math.sin(a) * x0 + Math.cos(a) * z0 > 0) a += Math.PI; const q = r(), q2 = r(), n = i++, piece = (n * 2) % 3, fx = Math.sin(a), fz = Math.cos(a), sy = k * (0.92 + 0.26 * q2);
    // Rolling country has more hill than cliff. And nothing may stand in the way out of the home valley.
    if (q < thin) continue; if (!REG && x0 < -190 && [-62, -40, -20, 0, 20, 40, 62].some((t) => [0, 20, 40].some((b) => gapAt(x0 + fz * t - fx * b, z0 - fx * t - fz * b).d < 30))) continue;
    const p = wall.far[piece].attributes.position, spot = (d: number) => { const cx = x0 - fx * d, cz = z0 - fz * d; let y = 1e9; for (let t = -2; t <= 2; t++) for (const b of [4, -6]) y = Math.min(y, ground(cx + fz * t * w * 0.22 + fx * b, cz - fx * t * w * 0.22 + fz * b)); return { cx, cz, y: Math.max(y, -1.5) - 4 - sink * q2 }; };
    const pokes = (d: number) => { const { cx, cz, y } = spot(d); for (let v = 0; v < p.count; v++) { const lx = p.getX(v) * k, ly = p.getY(v) * sy, lz = p.getZ(v) * k * deep; if (Math.abs(p.getX(v)) > W / 2 + 6) continue; const X = cx + fz * lx + fx * lz, Z = cz - fx * lx + fz * lz; if (Math.max(Math.abs(X), Math.abs(Z)) > LIMIT + 0.5) continue; const h = ground(X, Z); if (y + ly > h - 0.2 && y + ly < h + 5 && slope(X, Z) < 1.1) return true; } return false; };
    let d = 0; while (d < 60 && pokes(d)) d += 2; const { cx, cz, y } = spot(d); if (y > (REG ? 150 : 60)) continue;
    const c = new Mesh(wall.far[piece], m); c.userData.lod = [wall.near[piece], wall.far[piece]]; c.position.set(cx, y, cz); c.rotation.y = a; c.scale.set(k, sy, k * deep); c.receiveShadow = true; c.updateMatrixWorld(); o.add(c); if (FALLS[REG?.id ?? '']?.includes(n)) for (const x of [-34, 27].slice(0, 1 + (n % 2))) drops.push([c, x + 9 * (q - 0.5), 3.2 + 3.2 * q2]);
  }
  if (drops.length) o.add(pour(drops));
  o.name = 'cliffs'; o.userData.free = () => { m.dispose(); const f = o.getObjectByName('falls') as Mesh | undefined; if (f) { f.geometry.dispose(); (f.material as MeshLambertMaterial).dispose(); } }; return o;
}
/** Which pieces of the ring have water coming over them. */
const FALLS: Record<string, number[]> = { putorana: [1, 4, 7, 9, 12, 15, 17, 20], teletskoye: [3, 10] };
/** White water down the face of a cliff: it follows the rock from ledge to ledge, spreading as it falls. */
function pour(list: [Mesh, number, number][]) {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], v = new Vector3(); for (const [c, x0, wide] of list) {
    const p = c.geometry.attributes.position as BufferAttribute, B = 26, hi: number[] = Array(B).fill(-1e9); let top = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x0) < 5) top = Math.max(top, p.getY(i)); top *= 0.93;
    for (let i = 0; i < p.count; i++) { if (Math.abs(p.getX(i) - x0) > 5) continue; const b = Math.floor((p.getY(i) / top) * B); if (b >= 0 && b < B) hi[b] = Math.max(hi[b], p.getZ(i)); }
    for (let b = 0; b < B; b++) if (hi[b] < -1e8) hi[b] = hi[b - 1] ?? hi.find((q) => q > -1e8) ?? 0; const st = pos.length / 3; let z = hi[B - 1]; for (let b = B - 1, k = 0; b >= 0; b--, k++) { z = Math.max(hi[b], z - 0.4); const t = k / (B - 1), w = wide * (0.55 + 1.5 * t); for (const s of [-1, 0, 1]) { v.set(x0 + s * w + Math.sin(t * 7 + x0) * 0.7, ((b + 0.9) / B) * top, z + 1.6 - Math.abs(s) * 1.3).applyMatrix4(c.matrixWorld); pos.push(v.x, v.y, v.z); uv.push((s + 1) / 2, t); } if (k) for (const q of [0, 1]) { const a = st + (k - 1) * 3 + q, e = a + 3; ix.push(a, e, a + 1, e, e + 1, a + 1); } }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new MeshLambertMaterial({ transparent: true, side: DoubleSide, depthWrite: false }); m.customProgramCacheKey = () => 'falls';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, detail()); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv;vY=position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;varying float vY;uniform sampler2D uSoil;uniform float uTime,uSnow;').replace('#include <color_fragment>', `float run=uTime*(1.-step(.6,uSnow))*.11;float a=texture2D(uSoil,vec2(vU.x*.11+vU.y*.05,vU.y*.55-run)).g,b=texture2D(uSoil,vec2(vU.x*.31,vU.y*1.3-run*1.7)).r,e=1.-abs(vU.x*2.-1.);
      diffuseColor.rgb=mix(vec3(.50,.62,.68),vec3(.93,.96,.97),smoothstep(.3,.7,a*.6+b*.5));diffuseColor.a=smoothstep(.0,.55,e+.7*(b-.5)-.25*vU.y*(1.-a))*smoothstep(.0,.03,vU.y)*mix(.95,.6,vU.y);`); };
  const o = new Mesh(g, m); o.userData.lod = null; o.name = 'falls'; return o;
}
/** Fine rock near by, a simpler copy of it far off. */
export function cullCliffs(o: Group, e: Vector3) { const lim = [130, 190, 330][look.q]; for (const c of o.children as Mesh[]) { if (!c.userData.lod) continue; const g = c.userData.lod[Math.hypot(c.position.x - e.x, c.position.z - e.z) < lim ? 0 : 1] as BufferGeometry; if (c.geometry !== g) c.geometry = g; } }
