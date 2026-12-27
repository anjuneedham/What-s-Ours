import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, RGBAFormat, RepeatWrapping, UnsignedByteType, type Material } from 'three';
import { TAU, rng } from '../core/math';
import { back } from './far';
import { N, isNew, look, pics } from './look';
import { GLSL_CLOUD, detail } from './paint';
import { GLSL_NOISE, U } from './season';
import { G, HALF, TEXEL, hm } from './terrain';

/* Water lies at height 0 everywhere. How deep it is comes from the ground; nothing here changes where one can wade or swim. */
const S = 256, M = S - 1;
const tex = (d: Uint8Array) => { const t = new DataTexture(d, S, S, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
/** Small waves: many short crests from many directions, none of them long enough to read as a line. rg = slope, b = height. */
function waves() {
  const r = rng(77), h = new Float32Array(S * S); for (let k = 0; k < 46; k++) { const a = (r() - 0.5) * 2.9, f = 3 + 15 * r() ** 1.4, u = Math.round(Math.cos(a) * f), v = Math.round(Math.sin(a) * f), p = r() * TAU, w = 1 / Math.hypot(u, v, 1.5) ** 1.05, sh = r() * TAU, U1 = Math.round((r() - 0.5) * 4), V1 = Math.round((r() - 0.5) * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] += w * Math.sin(((x * u + y * v) / S) * TAU + p + 0.9 * Math.sin(((x * V1 + y * U1) / S) * TAU + sh)); }
  let s = 0; for (const v of h) s += v * v; s = Math.sqrt(s / h.length); const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, gx = h[y * S + ((x + 1) & M)] - h[y * S + ((x - 1) & M)], gy = h[((y + 1) & M) * S + x] - h[((y - 1) & M) * S + x]; d.set([gx / s, gy / s, h[i] / s].map((v, k) => Math.max(0, Math.min(255, 127.5 + v * (k < 2 ? 330 : 42)))), i * 4); d[i * 4 + 3] = 255; } return tex(d);
}
/** Ice: r = cracks, wide and fine; g = thin healed lines; b = bubbles and cloud frozen into it. */
function frost() {
  const d = new Uint8Array(S * S * 4), cell = (n: number, seed: number) => { const r = rng(seed), P = Array.from({ length: n * n }, () => [r(), r(), r()]), o = new Float32Array(S * S), w = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * n + 0.16 * Math.sin((y / S) * TAU * 3) + 0.07 * Math.sin((y / S) * TAU * 11 + 2), v = (y / S) * n + 0.16 * Math.sin((x / S) * TAU * 2 + 1) + 0.07 * Math.sin((x / S) * TAU * 9), i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, ia = 0, ib = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = ((((j + q) % n) + n) % n) * n + ((((i + p) % n) + n) % n), e = Math.hypot(i + p + P[k][0] - u, j + q + P[k][1] - v); if (e < a) { b = a; ib = ia; a = e; ia = k; } else if (e < b) { b = e; ib = k; } } o[y * S + x] = b - a; w[y * S + x] = (P[ia][2] * 7.3 + P[ib][2] * 7.3) % 1; } return [o, w] as const; };
  const [a, wa] = cell(4, 5), [b, wb] = cell(11, 8), r = rng(3), bub = new Float32Array(S * S); for (let k = 0; k < 260; k++) { const cx = r() * S, cy = r() * S, R = 0.7 + r() ** 3 * 4, v = 0.35 + r() * 0.65; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const e = Math.hypot(x, y) / R; if (e < 1) { const i = ((Math.floor(cy) + y) & M) * S + ((Math.floor(cx) + x) & M); bub[i] = Math.max(bub[i], v * (1 - e * e * 0.6)); } } }
  for (let i = 0; i < S * S; i++) { const w1 = 0.012 + 0.05 * wa[i] ** 3, c1 = Math.max(0, 1 - a[i] / w1) * (0.35 + 0.65 * wa[i]), c2 = wb[i] > 0.45 ? Math.max(0, 1 - b[i] / 0.045) * wb[i] : 0; d[i * 4] = 255 * Math.min(1, c1); d[i * 4 + 1] = 255 * Math.min(1, c2); d[i * 4 + 2] = 255 * bub[i]; d[i * 4 + 3] = 255; } return tex(d);
}
let made: { uWave: { value: DataTexture }; uFrost: { value: DataTexture } } | null = null;

/** River and lake of the new look. The waves are one small picture laid down four times at different sizes and turns, so nothing lines up twice; wind patches far larger than any of them carry the eye. */
function newWater() {
  const m = new MeshLambertMaterial({ transparent: true }), fine = look.q > 0; made ??= { uWave: { value: waves() }, uFrost: { value: frost() } }; m.customProgramCacheKey = () => 'water-new' + fine;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G, N, detail(), made, { hm, clouds: { value: pics.clouds } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = (fine ? '#define FINE\n' : '') + s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;uniform float uSnow,uTime,uHome,uHalf,uStep,uSun,uWind;uniform vec3 uEye,uHor,uTop,uSunDir,uDeepC,uShoalC;uniform vec2 uDir;uniform sampler2D uSoil,hm,uWave,uFrost,clouds;${GLSL_NOISE}${GLSL_CLOUD}
      mat2 T(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
      vec2 wv(vec2 p,float a,float k,vec2 v){mat2 R=T(a);vec2 g=texture2D(uWave,(R*(p-v*uTime))/k).rg-.5;return g*R;}
      vec3 skyAt(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uTop,smoothstep(-.05,.95,y)*.85);vec2 k=vec2(fract(atan(d.z,d.x)/6.2831853+.31+uTime*.00025),clamp(.0154+asin(clamp(d.y,0.,1.))/3.14159*1.969,.012,.999));
       vec3 ph=textureGrad(clouds,k,vec2(.02,0.),vec2(0.,.03)).rgb;return mix(c,mix(uTop*.5+uHor*.35,uHor*.55+vec3(.42,.38,.32)*uSun,ph.g),ph.r*.55*smoothstep(.0,.12,y)*(.35+.65*uSun));}`)
      .replace('#include <color_fragment>', `
      float dw=distance(vW,uEye);vec2 p=vW.xz;vec3 vd=(uEye-vW)/dw;float gz=clamp(vd.y,0.,1.);
      float out_=step(uHalf-3.,max(abs(p.x),abs(p.y))),deep=mix(-texture2D(hm,((p+uHalf)/uStep+.5)/${(TEXEL.N + 1).toFixed(1)}).r,3.,out_);
      vec4 b1=texture2D(uSoil,(T(.4)*p)/610.+uTime*.0006),b2=texture2D(uSoil,(T(1.9)*p)/197.-uTime*.0011),b3=texture2D(uSoil,(T(2.7)*p)/43.);
      float ice=0.;if(uSnow>.55)ice=smoothstep(.55,.7,uSnow)*max(1.-uHome,smoothstep(.3,.42,fb(p*.07)+.12));
      // The river at home runs west to east; open water only drifts with the wind.
      vec2 run=mix(uDir*.55,vec2(1.1,.05),uHome);float gust=smoothstep(.34,.70,b1.r*.55+b2.r*.45),rough=mix(.32,1.,gust)*(.65+.5*uWind);
      float n1=1.-smoothstep(5.,34.,dw),n2=1.-smoothstep(22.,150.,dw),n3=1.-smoothstep(120.,620.,dw);
      vec2 g=vec2(0.);g+=wv(p,.3,2.7,run*1.25)*.36*n1;
      #ifdef FINE
      g+=wv(p,5.6,1.05,run*1.4)*.26*(1.-smoothstep(3.,14.,dw));
      #endif
      g+=wv(p,2.1,7.9,run*.9)*.30*n2;g+=wv(p,4.4,23.7,run*1.6)*.24*n3;g+=wv(p,1.2,71.,run*2.2)*.16;
      g*=rough*smoothstep(-.05,.5,deep)*mix(1.,.6,smoothstep(200.,900.,dw));
      vec3 wn=normalize(vec3(-g.x*1.55,1.,-g.y*1.55));
      // The bed shows at the edge and fades as it gets deeper; steep looks go deeper than flat ones.
      float thick=max(deep,0.)/max(.32,gz*.75+.25),murk=1.-exp(-thick*1.15),edge=smoothstep(-.03,.07,deep);
      vec3 body=mix(uShoalC*.62,uDeepC,smoothstep(.1,.95,murk));body*=.82+.36*b2.r+.1*(b3.r-.5);body+=uShoalC*.05*smoothstep(.1,.5,g.x+g.y);
      float a=mix(.10,.97,murk)*edge;
      // A thin wet line where it meets the land, moving a little.
      float wash=smoothstep(.13,.03,abs(deep-.07-.045*sin(uTime*.9+b3.r*9.)))*smoothstep(.45,.8,b3.g+.25*b2.g);
      vec3 col=body;
      float under=0.;if(ice>.0){
       // Ice: look down through it to dark water; cracks stand in it at different depths, and wind has left snow on it.
       vec2 par=-vd.xz/max(.25,gz)*.35;vec4 c1=texture2D(uFrost,(T(.5)*p)/37.),c2=texture2D(uFrost,(T(1.7)*(p+par))/11.3),c3=texture2D(uFrost,(T(3.)*p)/171.),c4=texture2D(uFrost,(T(2.2)*(p+par*2.))/6.1);
       float nr=1.-smoothstep(12.,60.,dw),mr=1.-smoothstep(60.,240.,dw);float cr=max(c3.r*.85,max(c1.r*.9*mr,max(c1.g*.45*mr,max(c2.r*.6,c2.g*.35)*nr)));
       vec3 clear_=mix(uDeepC*.8,vec3(.03,.24,.29),smoothstep(.3,.7,b2.r))+vec3(.02,.10,.11)*b3.r;clear_=mix(clear_,vec3(.15,.33,.36),(1.-smoothstep(.1,1.1,deep))*.65);clear_+=vec3(.3,.42,.44)*c4.b*nr*.55+vec3(.10,.2,.2)*smoothstep(.5,.75,b3.g)*.5;
       col=mix(clear_,vec3(.66,.79,.83),clamp(cr,0.,1.));vec2 sp=T(.95)*p;vec4 st=texture2D(uSoil,sp/vec2(83.,15.)),fn=texture2D(uSoil,sp/vec2(5.3,2.1));float drift=smoothstep(.53,.63,b1.r*.24+b2.r*.24+st.r*.42+.10*b3.r+.10*(fn.r-.5)*nr+.05*(1.-smoothstep(0.,1.2,deep)));under=drift;
       col=mix(col,vec3(.72,.77,.84)*(.84+.2*b3.r+.16*mix(.5,fn.r,nr)),drift*(.86+.1*st.r));col=mix(body,col,ice);a=mix(a,edge*mix(.93,.99,drift),ice);wn=normalize(mix(wn,vec3((b3.r-.5)*.10*drift+(fn.r-.5)*.35*drift*nr,1.,(b3.g-.4)*.08*drift+(fn.a-.5)*.12*drift*nr),ice));wash*=1.-ice;}
      col=mix(col,vec3(.72,.78,.78),wash*.55);a=max(a,wash*.5*edge);
      col*=cloudy(p,uSoil,uTime,uSun);diffuseColor=vec4(col,a);`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(mix(vec3(0.,1.,0.),wn,.6),0.)).xyz);')
      .replace('#include <opaque_fragment>', `
      float fr=.02+.98*pow(1.-clamp(dot(vd,wn),0.,1.),5.);fr=mix(fr,min(fr,.62),smoothstep(150.,900.,dw)*rough);fr*=mix(1.,.55*(1.-under),ice);
      vec3 rf=reflect(-vd,wn);rf.y=abs(rf.y)+.02;vec3 sk=skyAt(normalize(rf));
      // Land across the water darkens what comes back lowest.
      sk*=mix(.62,1.,smoothstep(.0,.3,rf.y+.25*(g.x+g.y)));
      float wide=mix(520.,90.,smoothstep(10.,300.,dw)*rough),shine=pow(max(dot(normalize(rf),uSunDir),0.),wide)*mix(9.,1.6,smoothstep(10.,300.,dw))*uSun;
      outgoingLight=mix(outgoingLight,sk*.9,fr*edge)+vec3(1.,.9,.72)*shine*(1.-under)*edge*mix(1.,.5,ice);diffuseColor.a=max(diffuseColor.a,min(1.,fr*edge+shine*.5*edge));
      #include <opaque_fragment>`);
  };
  return m;
}

const mats: { old?: Material; neu?: Material; q?: number } = {};
export function makeWater() { const g = new PlaneGeometry(1360, 1360, 1, 1).rotateX(-Math.PI / 2), o = new Mesh(g, (mats.old ??= oldWater())); o.receiveShadow = true; fillWater(o); return o; }
/** Give the water the look and the size this place needs. Where the land is open to the horizon the water runs on past the map. */
export function fillWater(o: Mesh) {
  const neu = look.on; if (neu && mats.q !== look.q) { mats.neu?.dispose(); mats.neu = newWater(); mats.q = look.q; } o.material = neu ? mats.neu! : mats.old!; const wide = isNew() && back()?.cut ? 3.1 : 1; o.scale.set((HALF / 680) * wide, 1, (HALF / 680) * wide);
}

/** The water of the old look, unchanged. */
function oldWater() {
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
  return m;
}
