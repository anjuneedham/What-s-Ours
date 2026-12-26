import { Color, DataTexture, FloatType, HalfFloatType, DataUtils, EquirectangularReflectionMapping, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, PMREMGenerator, RGBAFormat, RepeatWrapping, SRGBColorSpace, Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { GLSL_NOISE, U } from '../world/season';

const files = import.meta.glob('./data/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const image = (n: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(n)); im.src = files[`./data/${n}.webp`]; });
export async function tex(n: string, color = false, repeat = true) { const t = new Texture(await image(n)); if (repeat) t.wrapS = t.wrapT = RepeatWrapping; if (color) t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }
const pixels = async (n: string) => { const im = await image(n), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
/** The photographed sky as light: colour and strength come as two small pictures. `turn` swings the sun round to where the scene needs it. */
export async function skylight(gl: WebGLRenderer, turn: number) {
  const [c, m] = await Promise.all([pixels('light_c'), pixels('light_m')]), w = c.width, h = c.height, d = new Uint16Array(w * h * 4), off = Math.round(turn * w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + ((x + off + w) % w)) * 4, o = ((h - 1 - y) * w + x) * 4, k = (m.data[i] / 255) ** 2 * 8; for (let q = 0; q < 3; q++) d[o + q] = DataUtils.toHalfFloat((c.data[i + q] / 255) ** 2.2 * k * [1.1, 1, 0.84][q]); d[o + 3] = DataUtils.toHalfFloat(1); }
  const t = new DataTexture(d, w, h, RGBAFormat, HalfFloatType); t.mapping = EquirectangularReflectionMapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; const p = new PMREMGenerator(gl), r = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); void FloatType; return r;
}

export type Maps = Record<'side_c' | 'side_n' | 'face_c' | 'face_n' | 'moss_c' | 'moss_n' | 'cliff_n' | 'cliff_m', Texture>;
export const loadMaps = async (): Promise<Maps> => { const n = ['side_c', 'side_n', 'face_c', 'face_n', 'moss_c', 'moss_n', 'cliff_n', 'cliff_m'] as const, t = await Promise.all(n.map((k) => tex(k, k.endsWith('_c'), !k.startsWith('cliff')))); return Object.fromEntries(n.map((k, i) => [k, t[i]])) as Maps; };
const HEAD = /* glsl */ `
varying vec3 vW;varying vec3 vNw;uniform sampler2D sC,sN,fC,fN,mC,mN;
vec3 srf_n;
// One texture seen from three sides, so nothing stretches on a wall.
vec3 tw(vec3 n,float k){vec3 w=pow(abs(n),vec3(k));return w/(w.x+w.y+w.z);}
vec3 triC(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
float triH(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).b*w.x+texture2D(t,p.xz).b*w.y+texture2D(t,p.xy).b*w.z;}
vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float s){vec2 a=(texture2D(t,p.zy).xy*2.-1.)*s,b=(texture2D(t,p.xz).xy*2.-1.)*s,c=(texture2D(t,p.xy).xy*2.-1.)*s;
 return normalize(n+vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,-b.y)*w.y+vec3(c.x,c.y,0.)*w.z);}
vec3 grey(vec3 c,vec3 tint,float k){float l=dot(c,vec3(.3,.55,.15));return mix(c,l*tint,k);}
${GLSL_NOISE}
#ifdef LOW
#define LOW1(a,b) b
#else
#define LOW1(a,b) a
#endif
`;
/** Rock, soil and snow, decided by slope, height and the shape of the ground. `cliff` reads the baked large forms. */
export function rock(M: Maps, kind: 'cliff' | 'ground' | 'stone' | 'peak') {
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 }); m.customProgramCacheKey = () => 'look-' + kind;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { sC: { value: M.side_c }, sN: { value: M.side_n }, fC: { value: M.face_c }, fN: { value: M.face_n }, mC: { value: M.moss_c }, mN: { value: M.moss_n }, cN: { value: M.cliff_n }, cM: { value: M.cliff_m }, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;varying vec2 vU;' + (kind === 'cliff' ? 'attribute vec2 uv1;' : '')).replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      vW=(modelMatrix*wq).xyz;vNw=normalize(mat3(modelMatrix)*wn);vU=${kind === 'cliff' ? 'uv1' : 'vec2(0.)'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;uniform sampler2D cN,cM;' + HEAD)
      .replace('#include <map_fragment>', `
      vec3 n0=normalize(vNw);float ao=1.,cav=.5,hue=.5;float dist=length(vW-cameraPosition);
      ${kind === 'cliff' ? 'n0=normalize(texture2D(cN,vU).xyz*2.-1.);vec3 cm=texture2D(cM,vU).rgb;ao=cm.r;cav=cm.g;hue=cm.b;' : ''}
      vec3 w=tw(n0,5.);float big=fb(vW.xz*.045+vW.y*.06),mid=fb(vW.xz*.23+vW.y*.31);
      // Bedded rock on the walls at two sizes; broken rock in between; the Altai's cold grey over the photograph's warm sandstone.
      vec3 p1=vW/4.1,p2=vW/17.+.37;
      vec3 a=triC(sC,p1,w),b=LOW1(triC(sC,p2,w),a),f=triC(fC,vW/3.4,w);float hs=triH(sN,p1,w);
      vec3 bed=grey(mix(a,b,.4),vec3(.99,1.,1.02),.9),brk=grey(f,vec3(.99,1.,1.01),.88);bed=(bed/.17-1.)*.2*1.05+.2;brk=(brk/.26-1.)*.19*1.5+.19;bed=max(bed,.02);brk=max(brk,.02);
      float pick=smoothstep(.35,.65,mid*.6+hue*.5);vec3 rk=mix(brk,bed,pick);
      rk=mix(rk*vec3(.74,.78,.82),rk*vec3(1.22,1.17,1.08),smoothstep(.25,.75,hue*.75+big*.3))*mix(.62,1.18,cav);
      vec3 n1=triN(sN,p1,w,n0,1.7*pick+.2),n2=LOW1(triN(sN,p2,w,n0,1.1),n1);vec3 n3=triN(fN,vW/3.4,w,n0,1.7*(1.-pick*.6));
      vec3 N=normalize(n1+n2+n3);
      // Rust and lichen where water runs and sun reaches.
      vec3 mo=triC(mC,vW/2.6,w);float li=smoothstep(.52,.72,mid+.25*(cav-.5))*smoothstep(-.2,.5,n0.y+.25);rk=mix(rk,grey(mo,vec3(.95,.98,.9),.35)*1.1,li*${kind === 'stone' ? '.75' : '.42'});
      rk=mix(rk,rk*vec3(1.18,.95,.76),smoothstep(.6,.8,fb(vec2(vW.x*.5+vW.z*.5,vW.y*.06)+3.))*.4);
      rk*=vec3(1.05,1.02,.93)*${kind === 'stone' ? '1.3' : kind === 'cliff' ? '1.75' : '1.15'};vec3 col=rk;float rough_=.93;float up=n0.y;
      ${kind === 'ground' ? `
      // Soil and dead grass at the roots, broken rock where it steepens, moss in the damp.
      float st=1.-smoothstep(.72,.86,up+.09*(mid-.5)+.05*(hs-.5));vec3 so=grey(texture2D(fC,vW.xz/2.3).rgb,vec3(1.08,.9,.66),.55)*.5;
      vec3 turf=mix(vec3(.30,.165,.035),vec3(.20,.135,.03),smoothstep(.42,.66,big))*(.65+.7*vn(vW.xz*7.))*(.75+.5*vn(vW.xz*31.));
      float bare=smoothstep(.56,.68,fb(vW.xz*.11+4.));vec3 g0=mix(turf,so,bare*.8);g0=mix(g0,grey(mo,vec3(.8,.95,.45),.4)*.6,smoothstep(.55,.7,fb(vW.xz*.3+9.))*.5*(1.-bare));
      col=mix(g0,rk,st);vec3 ng=triN(fN,vW/2.3,w,n0,.75);ng=normalize(ng+vec3(vn(vW.xz*9.)-.5,0.,vn(vW.zx*9.+4.)-.5)*.35*(1.-bare));N=normalize(mix(ng,N,st));rough_=1.;` : ''}
      // Snow lies where it can lie: on ledges and in hollows, thin at the foot, whole on top.
      float hi=smoothstep(${kind === 'peak' ? '20.,130.' : '26.,62.'},vW.y+14.*(big-.5));
      float lie=smoothstep(.0,.16,N.y*.45+up*.55+.16*(mid-.5)-.1*(hs-.5)-mix(${kind === 'ground' ? '.93,.72' : kind === 'stone' ? '.86,.7' : '.66,.4'},hi)-.08*(cav-.5));
      ${kind === 'ground' ? 'lie=max(lie*st,smoothstep(.57,.63,fb(vW.xz*.085+21.)+.1*vn(vW.xz*1.7)-.05*hs)*(1.-st));' : ''}
      vec3 sn=vec3(.86,.89,.94)*(.94+.1*vn(vW.xz*3.));col=mix(col,sn,lie);N=normalize(mix(N,normalize(n0+vec3(vn(vW.xz*1.3)-.5,.0,vn(vW.zx*1.3+7.)-.5)*.25),lie*.85));rough_=mix(rough_,.72,lie);
      ${kind === 'peak' ? '' : 'col*=mix(vec3(1.),vec3(.72,.74,.8),0.);'}
      diffuseColor.rgb=col;srf_n=N;ao*=mix(.72,1.,smoothstep(.0,.55,hs));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough_;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(srf_n,0.)).xyz);vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.3,1.,ao)*vec3(1.75,1.62,1.45);reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(.55,1.,smoothstep(.1,.6,ao));');
  };
  rocks.push(m); return m;
}
export const rocks: MeshStandardMaterial[] = [];
export const C = (s: string) => new Color(s);
