import { BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, Scene, ShaderChunk, ShaderMaterial, SphereGeometry, Vector3, type Texture } from 'three';
import { clamp, damp, lerp, smooth } from '../core/math';
import { here, isNew, own, pics } from './look';
import { GLSL_NOISE, U } from './season';

/** Air. Three's flat fog becomes haze that lies in the valleys, thins with height, never quite swallows a mountain in clear weather,
 *  and catches the sun when you look toward it. In a storm (short fog range) it closes in completely, as before. */
ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogV;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogV=mvPosition.xyz*mat3(viewMatrix);\n#endif';
ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogV;uniform float fogNear;uniform float fogFar;\n#endif';
ShaderChunk.fog_fragment = `#ifdef USE_FOG
{float cl=smoothstep(110.,400.,fogFar),dd=length(vFogV),hy=cameraPosition.y+vFogV.y;
 float thin=exp(-max(hy-12.,0.)/170.),fa=(1.-exp(-pow(dd/(fogFar*1.55),1.15)*mix(.55,1.25,thin)))*mix(.8,.93,thin),fb0=smoothstep(fogNear,fogFar,vFogDepth);
 vec3 fc=fogColor,fd=vFogV/max(dd,.001);
 #ifdef RE_Direct
  #if NUM_DIR_LIGHTS > 0
   float sg=max(dot(normalize((viewMatrix*vec4(fd,0.)).xyz),directionalLights[0].direction),0.);fc+=directionalLights[0].color*(pow(sg,6.)*.05+pow(sg,40.)*.05)*cl;
  #endif
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fc,fc*vec3(.8,.93,1.1),cl*(1.-fa)),mix(fb0,fa,cl));}
#endif`;
const C = (s: string) => new Color(s);
const NIGHT = { top: C('#070d1c'), hor: C('#1b2a42'), sun: C('#8fb0e6'), hemi: C('#4b6492'), gnd: C('#1c2230') };
const DUSK = { top: C('#41557f'), hor: C('#dda274'), sun: C('#ffb070'), hemi: C('#a59db4'), gnd: C('#5a463a') };
const DAY = { top: C('#4680ae'), hor: C('#c0d0d4'), sun: C('#ffeccb'), hemi: C('#b9cbd6'), gnd: C('#77694c') };

/** The new look: a deeper blue overhead, warmer sun, cooler shade. */
const DAY2 = { top: C('#35689f'), hor: C('#b8cbd6'), sun: C('#ffe3b0'), hemi: C('#a9c0dc'), gnd: C('#6b5636') };
const DUSK2 = { top: C('#3a4c7c'), hor: C('#dfa06c'), sun: C('#ffa35c'), hemi: C('#a297b6'), gnd: C('#5a4232') };
let air = { id: '', c: DAY2 }; /** Daylight as it is in this place. */ const dayAt = () => { if (air.id !== here.id) { const o = own(); air = { id: here.id, c: { ...DAY2, ...(o.top ? { top: C(o.top) } : null), ...(o.hor ? { hor: C(o.hor) } : null), ...(o.sun ? { sun: C(o.sun) } : null) } }; } return air.c; };
export class Sky {
  sun = new DirectionalLight('#fff', 3);
  hemi = new HemisphereLight('#fff', '#444', 1);
  group = new Group();
  /** 0..24 hours. */
  hour = 15; /** How far the air lets you see; wider in open country. */ reach = 1;
  storm = 0; stormTo = 0;
  night = 0;
  private dir = new Vector3();
  private u = { top: { value: C('#000') }, hor: { value: C('#000') }, sunC: { value: C('#000') }, dir: { value: this.dir }, night: { value: 0 }, storm: { value: 0 }, aur: { value: 0 }, uTime: U.uTime, neu: { value: 0 }, clouds: { value: null as Texture | null } };
  private a = C('#000');

  constructor(private scene: Scene, shadow: number) {
    const m = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,dir;uniform float night,storm,aur,uTime,neu;uniform sampler2D clouds;${GLSL_NOISE}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
       vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62));
       float s=max(dot(v,dir),0.);
       c+=sunC*(pow(s,1400.)*5.*(1.-night)+pow(s,60.)*.22*(1.-night)+pow(s,9.)*.2*(1.-night*.75)*(1.-.6*y))*(1.-storm);
       float moon=smoothstep(.9991,.9994,s)*night;c+=vec3(.85,.9,1.)*moon*(.75+.25*vn(v.xy*90.));
       // Clouds have a lit side and a belly: the same field read again a little nearer the sun.
       vec2 q=v.xz/(y+.17);vec2 dr=vec2(uTime*.006,uTime*.003),sd=normalize(dir.xz+.001)*.16;
       float n0=fb(q*.8+dr)+.16*fb(q*3.4+dr*2.),n1=fb((q+sd)*.8+dr);
       float cl=smoothstep(mix(.5,.2,storm),mix(.78,.6,storm),n0);
       float lit=clamp(.62+(n0-n1)*2.6-(cl-.5)*.35,0.,1.);
       vec3 cc=mix(mix(hor*.62+top*.12,vec3(.98,.97,.94)*.5+hor*.3+sunC*.24,lit)*mix(1.,.13,night),hor*mix(.72,.86,lit),storm);
       cc+=sunC*pow(s,10.)*(1.-cl)*.5*(1.-night)*(1.-storm);
       float veil=smoothstep(.45,.8,fb(vec2(v.x*2.2+v.z,y*9.)+dr*3.))*smoothstep(.0,.12,y)*smoothstep(.5,.2,y)*.35;
       if(neu>.5){
        // Photographed cloud, coloured by the hour. In a storm the painted cloud above takes over.
        float e=asin(clamp(v.y,-1.,1.))/3.14159265;vec2 k=vec2(fract(atan(v.z,v.x)/6.2831853+.31+uTime*.00025),clamp(.0154+e*1.969,.012,.999));vec3 ph=textureGrad(clouds,k,vec2(0.),vec2(0.)).rgb;
        // Overhead the picture is pinched, so it gives way to thin high cloud.
        float zen=smoothstep(.86,.97,v.y),d2=mix(ph.r,smoothstep(.55,.8,n0)*.5,zen),l2=mix(ph.g,.7,zen);d2*=smoothstep(-.01,.05,y);
        float haze=1.-smoothstep(.0,.2,y);vec3 dark_=mix(top*.55+hor*.32,hor*.8,haze*.7),lite=hor*.42+sunC*.62+vec3(.05);vec3 c2=mix(dark_,lite,smoothstep(.12,.8,l2))*mix(1.,.16,night);c2=mix(c2,hor*mix(1.,.8,night),haze*.45);
        c2+=sunC*pow(s,12.)*(1.-d2*.6)*.35*(1.-night);float kk=1.-smoothstep(.15,.6,storm);cc=mix(cc,c2,kk);cl=mix(cl,d2,kk);veil*=1.-kk;c=mix(c,c2,ph.b*.25*kk*(1.-zen));}
       c=mix(c,mix(hor,cc,.6),veil*(1.-storm)*(1.-night*.8));c=mix(c,cc,cl*mix(smoothstep(.03,.2,y)*.85,.96,neu*(1.-storm)));
       vec2 g=v.xz/(1.+y)*170.;vec2 id=floor(g);float h=h21(id);
       float st=step(.982,h)*smoothstep(.42,.05,length(fract(g)-.5-.25*(vec2(h21(id+3.),h21(id+7.))-.5)))*(.5+.5*sin(uTime*2.+h*900.)*.6);
       c+=st*night*(1.-cl)*(1.-storm)*smoothstep(.02,.25,y);
       float band=v.x*1.7+fb(vec2(v.x*2.2,uTime*.03))*1.5;
       float cur=pow(.5+.5*sin(band*5.+v.z*2.),5.)*smoothstep(.12,.32,y)*smoothstep(.95,.4,y)*(.4+.6*vn(vec2(v.x*26.+uTime*.35,uTime*.1)));
       c+=(vec3(.08,.75,.42)*(1.-y)+vec3(.4,.12,.55)*y*1.3)*cur*aur*night*(1.-storm)*step(v.z,.3)*1.1;
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`,
    });
    const dome = new Mesh(new SphereGeometry(900, 32, 20), m); dome.frustumCulled = false; dome.renderOrder = 10;
    this.group.add(dome, this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = shadow > 0; this.sun.shadow.mapSize.set(shadow || 512, shadow || 512);
    const c = this.sun.shadow.camera; c.left = c.bottom = -38; c.right = c.top = 38; c.near = 1; c.far = 190;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
    scene.fog = new Fog('#fff', 60, 420);
  }
  update(dt: number, eye: Vector3, focus: Vector3, inCave: number) {
    this.storm = damp(this.storm, this.stormTo, 0.5, dt);
    const el = Math.sin(((this.hour - 6) / 12) * Math.PI);
    this.night = smooth(0.06, -0.2, el);
    const day = smooth(0.08, 0.5, el);
    const az = ((this.hour - 6) / 12) * Math.PI;
    if (el > -0.08) this.dir.set(Math.cos(az), Math.max(el, 0.1) * 0.95 + 0.04, 0.55).normalize();
    else this.dir.set(-Math.cos(az) * 0.6, Math.max(-el, 0.3), 0.5).normalize();
    const neu = isNew(), D = neu ? dayAt() : DAY, E = neu ? DUSK2 : DUSK; this.u.neu.value = neu ? 1 : 0; this.u.clouds.value = pics.clouds ?? null;
    const mix = (k: 'top' | 'hor' | 'sun' | 'hemi' | 'gnd', out: Color) => out.copy(E[k]).lerp(D[k], day).lerp(NIGHT[k], this.night);
    mix('top', this.u.top.value); mix('hor', this.u.hor.value); mix('sun', this.u.sunC.value);
    const grey = this.a.setScalar(lerp(0.52, 0.085, this.night)); grey.b *= 1.12;
    this.u.top.value.lerp(grey, this.storm * 0.85); this.u.hor.value.lerp(grey, this.storm * 0.8);
    U.uHor.value.copy(this.u.hor.value); U.uTop.value.copy(this.u.top.value); this.u.night.value = this.night; this.u.storm.value = this.storm; this.u.aur.value = clamp(U.uSnow.value * 1.2);
    const f = this.scene.fog as Fog; f.color.copy(this.u.hor.value); f.near = lerp(55, 8, this.storm); f.far = lerp(470 * (1 + (this.reach - 1) * 0.55) * (own().clear ?? 1), 85, this.storm);
    U.uSun.value = (1 - this.night) * (1 - this.storm) * (1 - inCave); U.uSunDir.value.copy(this.dir);
    mix('sun', this.sun.color); this.sun.intensity = lerp(neu ? lerp(3, 4.3, day) : lerp(2.7, 3.5, day), 1.05, this.night) * (1 - this.storm * 0.75);
    mix('hemi', this.hemi.color); mix('gnd', this.hemi.groundColor);
    this.hemi.intensity = lerp(neu ? lerp(2.5, 2.25, day) : lerp(2.4, 1.75, day), 2.6, this.night) * lerp(1, 0.55, inCave);
    // Snap the shadow frustum to its texels so edges don't crawl.
    const t = 76 / this.sun.shadow.mapSize.x;
    this.sun.target.position.set(Math.round(focus.x / t) * t, focus.y, Math.round(focus.z / t) * t);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 90);
    this.group.children[0].position.copy(eye);
  }
}
