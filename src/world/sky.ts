import { BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { clamp, damp, lerp, smooth } from '../core/math';
import { GLSL_NOISE, U } from './season';

const C = (s: string) => new Color(s);
const NIGHT = { top: C('#070d1c'), hor: C('#1b2a42'), sun: C('#8fb0e6'), hemi: C('#4b6492'), gnd: C('#1c2230') };
const DUSK = { top: C('#3a4a72'), hor: C('#e39a62'), sun: C('#ffab66'), hemi: C('#9a92a8'), gnd: C('#4b3a30') };
const DAY = { top: C('#3f7fb8'), hor: C('#bcd3da'), sun: C('#fff0d2'), hemi: C('#b4cede'), gnd: C('#6a6047') };

export class Sky {
  sun = new DirectionalLight('#fff', 3);
  hemi = new HemisphereLight('#fff', '#444', 1);
  group = new Group();
  /** 0..24 hours. */
  hour = 15; /** How far the air lets you see; wider in open country. */ reach = 1;
  storm = 0; stormTo = 0;
  night = 0;
  private dir = new Vector3();
  private u = { top: { value: C('#000') }, hor: { value: C('#000') }, sunC: { value: C('#000') }, dir: { value: this.dir }, night: { value: 0 }, storm: { value: 0 }, aur: { value: 0 }, uTime: U.uTime };
  private a = C('#000');

  constructor(private scene: Scene, shadow: number) {
    const m = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,dir;uniform float night,storm,aur,uTime;${GLSL_NOISE}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
       vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62));
       float s=max(dot(v,dir),0.);
       c+=sunC*(pow(s,900.)*4.*(1.-night)+pow(s,14.)*.22*(1.-night*.7))*(1.-storm);
       float moon=smoothstep(.9991,.9994,s)*night;c+=vec3(.85,.9,1.)*moon*(.75+.25*vn(v.xy*90.));
       vec2 q=v.xz/(y+.16);
       float cl=smoothstep(mix(.52,.2,storm),mix(.86,.62,storm),fb(q*.95+uTime*.006)+.12*fb(q*4.));
       vec3 cc=mix(mix(vec3(.95),hor,.45)*mix(1.,.16,night),hor*.8,storm);
       c=mix(c,cc,cl*smoothstep(.02,.22,y)*.8);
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
    const mix = (k: 'top' | 'hor' | 'sun' | 'hemi' | 'gnd', out: Color) => out.copy(DUSK[k]).lerp(DAY[k], day).lerp(NIGHT[k], this.night);
    mix('top', this.u.top.value); mix('hor', this.u.hor.value); mix('sun', this.u.sunC.value);
    const grey = this.a.setScalar(lerp(0.52, 0.085, this.night)); grey.b *= 1.12;
    this.u.top.value.lerp(grey, this.storm * 0.85); this.u.hor.value.lerp(grey, this.storm * 0.8);
    U.uHor.value.copy(this.u.hor.value); U.uTop.value.copy(this.u.top.value); this.u.night.value = this.night; this.u.storm.value = this.storm; this.u.aur.value = clamp(U.uSnow.value * 1.2);
    const f = this.scene.fog as Fog; f.color.copy(this.u.hor.value); f.near = lerp(55, 8, this.storm); f.far = lerp(470 * this.reach, 85, this.storm);
    mix('sun', this.sun.color); this.sun.intensity = lerp(lerp(2.5, 3.4, day), 1.05, this.night) * (1 - this.storm * 0.75);
    mix('hemi', this.hemi.color); mix('gnd', this.hemi.groundColor);
    this.hemi.intensity = lerp(lerp(2.3, 1.6, day), 2.6, this.night) * lerp(1, 0.55, inCave);
    // Snap the shadow frustum to its texels so edges don't crawl.
    const t = 76 / this.sun.shadow.mapSize.x;
    this.sun.target.position.set(Math.round(focus.x / t) * t, focus.y, Math.round(focus.z / t) * t);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 90);
    this.group.children[0].position.copy(eye);
  }
}
