import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, NormalBlending, PointLight, Points, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, clamp, noise } from '../core/math';
import { Mold, loft, mix } from '../actors/mold';
import { boulderGeo } from './cave';
import { ground } from './terrain';
import { GLSL_NOISE, U } from './season';

const N = 700;
class Pool {
  pts: Points; private p = new Float32Array(N * 3); private c = new Float32Array(N * 4); private s = new Float32Array(N);
  private d = Array.from({ length: N }, () => ({ v: new Vector3(), l: 0, m: 1, g: 0, s0: 0, s1: 0, a: 1 })); private i = 0;
  constructor(add: boolean) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(this.p, 3)); g.setAttribute('c', new BufferAttribute(this.c, 4)); g.setAttribute('s', new BufferAttribute(this.s, 1));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? AdditiveBlending : NormalBlending,
      vertexShader: 'attribute vec4 c;attribute float s;varying vec4 vc;void main(){vc=c;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=s*620./max(.5,-q.z);}',
      fragmentShader: `varying vec4 vc;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,${add ? '0.' : '.35'},d)*vc.a;if(a<.01)discard;gl_FragColor=vec4(vc.rgb,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    });
    this.pts = new Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 12;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, col: Color, life: number, s0: number, s1: number, g: number, a: number) {
    const i = (this.i = (this.i + 1) % N), d = this.d[i]; d.v.set(vx, vy, vz); d.l = d.m = life; d.g = g; d.s0 = s0; d.s1 = s1; d.a = a; this.p.set([x, y, z], i * 3); this.c.set([col.r, col.g, col.b, a], i * 4);
  }
  update(dt: number) {
    for (let i = 0; i < N; i++) {
      const d = this.d[i]; if (d.l <= 0) { this.s[i] = 0; this.c[i * 4 + 3] = 0; continue; }
      d.l -= dt; d.v.y -= d.g * dt; this.p[i * 3] += d.v.x * dt; this.p[i * 3 + 1] += d.v.y * dt; this.p[i * 3 + 2] += d.v.z * dt;
      const t = 1 - d.l / d.m; this.s[i] = d.s0 + (d.s1 - d.s0) * t; this.c[i * 4 + 3] = Math.max(0, d.a * (1 - t));
    }
    for (const k of ['position', 'c', 's']) this.pts.geometry.attributes[k].needsUpdate = true;
  }
}

export class Fx {
  group = new Group(); private soft = new Pool(false); private glow = new Pool(true); private snow: Points; snowing = 0; private cs = new Map<string, Color>();
  constructor(flakes: number) {
    const g = new BufferGeometry(), p = new Float32Array(flakes * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random() * 44;
    g.setAttribute('position', new BufferAttribute(p, 3));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uEye: U.uEye, uDrift: U.uDrift, amt: { value: 0 } },
      vertexShader: `uniform float uTime,amt;uniform vec2 uDrift;uniform vec3 uEye;varying float a;void main(){vec3 q=position;float k=fract(position.x*7.31+position.z*3.17);
       q+=vec3(uDrift.x*(3.+k*2.+amt*3.),-uTime*(1.5+k*1.6),uDrift.y*(3.+k*2.+amt*3.))+vec3(sin(uTime+k*30.)*.5,0.,cos(uTime*.8+k*20.)*.5);
       q=mod(q-uEye+22.,44.)-22.+uEye;vec4 v=viewMatrix*vec4(q,1.);a=step(k,amt)*smoothstep(22.,14.,-v.z)*smoothstep(.4,1.5,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=(16.+22.*k)/max(1.,-v.z)*2.;}`,
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float q=smoothstep(1.,.3,d)*a*.85;if(q<.01)discard;gl_FragColor=vec4(.93,.95,1.,q);}',
    });
    this.snow = new Points(g, m); this.snow.frustumCulled = false; this.snow.renderOrder = 13; this.group.add(this.soft.pts, this.glow.pts, this.snow);
    // What hangs in the air: pollen by day, fireflies on summer nights, leaves in autumn.
    const ag = new BufferGeometry(), ap = new Float32Array(260 * 3); for (let i = 0; i < ap.length; i++) ap[i] = Math.random() * 30; ag.setAttribute('position', new BufferAttribute(ap, 3));
    this.airU = { uTime: U.uTime, uEye: U.uEye, uWind: U.uWind, uDrift: U.uDrift, leaf: { value: 0 }, night: { value: 0 }, amt: { value: 1 } };
    this.air = new Points(ag, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.airU,
      vertexShader: `uniform float uTime,uWind,leaf,night,amt;uniform vec2 uDrift;uniform vec3 uEye;varying float a,k,sp;void main(){vec3 q=position;k=fract(position.x*7.31+position.z*3.17);
       q+=mix(vec3(uDrift.x*.5,sin(uTime*.5+k*40.)*.6,uDrift.y*.5),vec3(uDrift.x*1.3,-uTime*(.7+k*.5),uDrift.y*1.3),leaf)+vec3(sin(uTime*.9+k*30.),0.,cos(uTime*.7+k*20.))*.7;
       q=mod(q-uEye+15.,30.)-15.+uEye;vec4 v=viewMatrix*vec4(q,1.);sp=uTime*(2.+k*3.)+k*20.;float tw=mix(.55,pow(.5+.5*sin(uTime*1.7+k*60.),4.),night*(1.-leaf));
       a=amt*tw*step(k,mix(1.,.4,leaf))*smoothstep(15.,9.,-v.z)*smoothstep(.8,2.2,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=mix(16.+16.*k,85.,leaf)*mix(1.,1.7,night*(1.-leaf))/max(1.,-v.z);}`,
      fragmentShader: `varying float a,k,sp;uniform float leaf,night;void main(){vec2 u=gl_PointCoord-.5;float c=cos(sp),s=sin(sp);u=mat2(c,-s,s,c)*u;u.x/=mix(1.,.25+.3*abs(sin(sp*.7)),leaf);float d=length(u)*2.;
       float q=mix(smoothstep(1.,0.,d)*.55,step(d,.85),leaf)*a;if(q<.02)discard;gl_FragColor=vec4(mix(mix(vec3(1.,.95,.72),vec3(.8,1.,.35),night),mix(vec3(.75,.36,.08),vec3(.86,.6,.13),k),leaf),q);}` }));
    this.air.frustumCulled = false; this.air.renderOrder = 13; this.group.add(this.air);
  }
  private air: Points; airU: Record<string, { value: unknown }>;
  mood(leaf: boolean, night: number, amt: number) { this.airU.leaf.value = leaf ? 1 : 0; this.airU.night.value = night; this.airU.amt.value = amt; this.air.visible = amt > 0.01; }
  private col(c: string) { if (!this.cs.has(c)) this.cs.set(c, new Color(c)); return this.cs.get(c)!; }
  puff(p: Vector3, c: string, n: number, v: number) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.soft.emit(p.x, p.y + 0.08, p.z, Math.sin(a) * s, Math.random() * v * 1.2, Math.cos(a) * s, this.col(c), 0.35 + Math.random() * 0.5, 0.05, 0.16 + v * 0.06, 3.5, 0.65); } }
  /** One fleck carried on the wind. */
  wisp(x: number, y: number, z: number, vx: number, vz: number, c: string, life = 1.6, s = 0.045, a = 0.6, up = 0.1, grow = 0.7) { this.soft.emit(x, y, z, vx, up, vz, this.col(c), life, s, s * grow, 0, a); }
  flame(x: number, y: number, z: number, k: number) {
    const a = Math.random() * TAU, r = Math.random() * 0.24 * k;
    this.glow.emit(x + Math.sin(a) * r, y + 0.1, z + Math.cos(a) * r, -Math.sin(a) * r * 0.8, 0.9 + Math.random() * 1.1 * k, -Math.cos(a) * r * 0.8, this.col(Math.random() < 0.5 ? '#ff7a1c' : '#ffb347'), 0.35 + Math.random() * 0.45 * k, 0.42 * k, 0.05, -0.6, 0.5);
    if (Math.random() < 0.09) this.glow.emit(x, y + 0.4, z, (Math.random() - 0.5) * 0.9, 1.6 + Math.random(), (Math.random() - 0.5) * 0.9, this.col('#ffcf7a'), 1.5, 0.035, 0.01, -0.3, 1);
    if (Math.random() < 0.12) this.soft.emit(x, y + 0.9, z, U.uDir.value.x * U.uWind.value * 1.6 + (Math.random() - 0.5) * 0.3, 0.9, U.uDir.value.y * U.uWind.value * 1.6 + (Math.random() - 0.5) * 0.3, this.col('#6d6a66'), 3, 0.25, 1.1, -0.05, 0.16);
  }
  update(dt: number) { this.soft.update(dt); this.glow.update(dt); (this.snow.material as ShaderMaterial).uniforms.amt.value = this.snowing; this.snow.visible = this.snowing > 0.01; }
}

export class Fire {
  group = new Group(); light = new PointLight('#ff9440', 0, 17, 1.5); fuel = 0; private t = 0;
  constructor(readonly x: number, readonly z: number, readonly y = ground(x, z), readonly temp = false) {
    const m = new Mold();
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + (i % 3) * 0.05, g = boulderGeo(i % 5 + 21, 9, 9), q = 0.12 + (i % 4) * 0.014; g.scale(q, q * 0.72, q * 0.9); g.computeVertexNormals(); m.add(g, (_x, y, z) => mix(i % 2 ? '#7a7166' : '#57504a', '#1d1815', clamp(0.35 + z * 5 - y * 2)), [Math.sin(a) * 0.57, 0.045, Math.cos(a) * 0.57], [0, a + Math.PI, 0]); }
    // Logs burned to charcoal at the middle, still wood at the ends.
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.2; m.add(loft([[0, -0.02, 0, 0.052], [0.006, 0.2, 0.01, 0.05], [0, 0.42, 0.02, 0.044], [0.008, 0.62, 0, 0.034], [0, 0.7, 0, 0.02]], 8), (_x, y) => mix('#6a4a30', '#120d0a', clamp(y * 2.6) + noise(y * 20, i) * 0.2), [Math.sin(a) * 0.42, 0.03, Math.cos(a) * 0.42], [Math.cos(a) * -(0.85 + (i % 3) * 0.12), 0, Math.sin(a) * (0.85 + (i % 3) * 0.12)]); }
    m.add(loft([[0, 0, 0, 0.47], [0, 0.035, 0, 0.4], [0, 0.06, 0, 0.18]], 16), (x, y, z) => mix('#8d8780', '#241d19', 0.5 + noise(x * 14, z * 14 + y) * 0.8)); this.group.add(m.build(0.3)); this.group.position.set(x, this.y, z);
    this.light.position.set(0, 0.95, 0); this.group.add(this.light);
  }
  get lit() { return this.fuel > 0; }
  update(dt: number, fx: Fx, keep: number) {
    this.t += dt; if (this.fuel > 0) this.fuel = Math.max(0, this.fuel - dt * keep); const k = this.lit ? 0.55 + 0.45 * Math.min(1, this.fuel / 60) : 0;
    this.light.intensity = k * (30 + Math.sin(this.t * 11) * 3 + Math.sin(this.t * 23.7) * 3); if (k && Math.random() < dt * 60) fx.flame(this.x, this.y, this.z, k);
  }
}

/** A line of prints as one thing to draw: a hundred feet across the snow cost no more than one. */
export function track(all: Mesh[]): Mesh | null { if (!all.length) return null; for (const m of all) { m.updateMatrix(); m.geometry = m.geometry.clone().applyMatrix4(m.matrix); } const m = new Mesh(mergeGeometries(all.map((q) => q.geometry)), all[0].material); m.receiveShadow = all[0].receiveShadow; m.renderOrder = all[0].renderOrder; all.forEach((q) => q.geometry.dispose()); return m; }
/** Hoof prints pressed into the ground, brightening with the Tracking skill. */
export function print(x: number, z: number, yaw: number, size: number) {
  const m = new Mold(); for (const s of [-1, 1]) m.add(loft([[0, 0, -0.14, 0.03, 0.008], [0, 0, 0, 0.055, 0.012], [0, 0, 0.13, 0.02, 0.006]], 7), '#2a1c10', [s * 0.062, 0, 0], [0, s * 0.08, 0]);
  const k = m.build(0); k.castShadow = false; k.scale.setScalar(size); k.position.set(x, ground(x, z) + 0.025, z); k.rotation.y = yaw; return k;
}
/** A soft column of ochre light over whatever the story is pointing at. */
export function beacon() {
  const g = loft([[0, 0, 0, 0.5], [0, 14, 0, 0.35]], 16);
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: U.uTime, a: { value: 1 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform float uTime,a;${GLSL_NOISE} void main(){float k=pow(1.-p.y/14.,2.2)*(.6+.4*vn(vec2(atan(p.x,p.z)*3.,p.y*.8-uTime)));gl_FragColor=vec4(vec3(1.,.55,.2)*k*a*.42,1.);}` });
  const b = new Mesh(g, m); b.frustumCulled = false; return b;
}
