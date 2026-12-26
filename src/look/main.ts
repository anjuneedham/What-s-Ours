import { ACESFilmicToneMapping, BackSide, DirectionalLight, Fog, Group, LinearFilter, Mesh, ShaderMaterial, SphereGeometry, Texture, Vector3, type Object3D } from 'three';
import { loadPeople } from '../actors/people';
import { Game } from '../game/game';
import { loadRelief } from '../world/regions';
import { U } from '../world/season';
import { ground } from '../world/terrain';
import { BeastModel } from '../actors/beast';
import { C, loadMaps, skylight, tex } from './shade';
import { makeWolf } from './wolf';
import { land, world } from './world';

/** One test scene for a new look, on a page of its own: the same game, the same place and camera, before and after. */
const canvas = document.getElementById('view') as HTMLCanvasElement, AT = { x: 116, z: -211 }, TURN = 0.451;
export const VIEWS: Record<string, { eye: [number, number, number]; look: [number, number, number]; fov: number }> = {
  scene: { eye: [6.2, 1.75, 4.6], look: [-9, 3.4, -10], fov: 50 },
  figure: { eye: [2.1, 1.25, 3.1], look: [0.05, 0.86, 0], fov: 34 },
  face: { eye: [0.62, 1.42, 1.05], look: [0.03, 1.34, 0], fov: 22 },
  wolf: { eye: [-0.4, 0.95, 3.4], look: [-1.75, 0.55, 0.3], fov: 32 },
  head: { eye: [0.1, 0.95, 1.75], look: [-1.2, 0.8, 0.5], fov: 22 },
  cliff: { eye: [14, 2.6, 12], look: [-16, 24, -34], fov: 58 },
};
await Promise.all([loadPeople(), loadRelief()]);
const g = new Game(canvas), q = new URLSearchParams(location.search), W = window as unknown as Record<string, unknown>; g.gl.setAnimationLoop(null); g.setSeason('autumn'); g.sky.hour = 9.4; U.uTime.value = 20;
const old = new Group(), neu = new Group(), M = await loadMaps(), y0 = ground(AT.x, AT.z); g.scene.add(old, neu);
// Before: exactly what the game draws today.
g.neander.model.root.visible = false; const d0 = g.denny.model, w0 = new BeastModel('wolf', 1); old.add(w0.root); g.denny.model.root.position.set(AT.x, y0, AT.z); d0.root.rotation.y = -0.5; w0.root.position.set(AT.x - 1.75, ground(AT.x - 1.75, AT.z + 0.3), AT.z + 0.3); w0.root.rotation.y = 1.25;
// After.
const nw = await world(M, AT), env = await skylight(g.gl, TURN), st = await tex('sky', true, false); neu.add(nw); st.generateMipmaps = false; st.minFilter = LinearFilter; void Texture;
const sun = new DirectionalLight('#ffe2b8', 4.4), az = (0.3359 - 0.5 - TURN) * Math.PI * 2, el = 0.5; export const SUN = new Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 1; c.far = 260; } sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2; sun.target.position.set(AT.x - 14, y0, AT.z - 10); sun.position.copy(sun.target.position).addScaledVector(SUN, 120); neu.add(sun, sun.target);
const dome = new Mesh(new SphereGeometry(1500, 40, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: st }, turn: { value: TURN }, haze: { value: C('#b9c9da') } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float turn;uniform vec3 haze;void main(){vec3 v=normalize(d);float u=atan(v.z,v.x)/6.28318530718+.5+turn,e=asin(v.y)/3.14159265+.5;vec2 k=vec2(fract(u),(e-.45)/.55);vec3 c=textureGrad(t,k,vec2(0.),vec2(0.)).rgb;c=-log(max(1.-c,.02))/.9*1.05;c=mix(haze,c,smoothstep(.02,.16,v.y));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); dome.renderOrder = 10; dome.frustumCulled = false; neu.add(dome);

const she = await makeWolf(); neu.add(she.root); she.root.position.copy(w0.root.position); she.root.rotation.y = 1.25; she.play('idle', 0); W.wolf = she;
const G = g as unknown as { soil: Object3D; lake: Object3D; flora: { group: Object3D; cull(e: Vector3, k: number): void }; birds: { mesh: Object3D }; beam: Object3D; homeOnly: Object3D }, tone = g.gl.toneMapping, fog0 = g.scene.fog, fog1 = new Fog('#a9bdd4', 60, 430); G.birds.mesh.visible = G.beam.visible = false;
export const ticks: ((dt: number) => void)[] = [];
export function mode(neo: boolean) {
  old.visible = d0.root.visible = !neo; neu.visible = neo; G.soil.visible = G.flora.group.visible = G.lake.visible = G.homeOnly.visible = !neo; g.sky.group.visible = !neo; g.fill.intensity = 0; g.scene.environment = neo ? env : null; g.scene.environmentIntensity = 0.95; g.scene.fog = neo ? fog1 : fog0; g.gl.toneMapping = neo ? ACESFilmicToneMapping : tone; g.gl.toneMappingExposure = neo ? 0.98 : 1.02; W.neo = neo;
}
export function view(k: string) { const v = VIEWS[k], c = g.cam3; c.fov = v.fov * (innerWidth < innerHeight ? 1.5 : 1); c.updateProjectionMatrix(); c.position.set(AT.x + v.eye[0], ground(AT.x + v.eye[0], AT.z + v.eye[2]) + v.eye[1], AT.z + v.eye[2]); c.lookAt(AT.x + v.look[0], y0 + v.look[1], AT.z + v.look[2]); W.view = k; }
export function draw(dt: number) { const c = g.cam3; c.updateMatrixWorld(true); U.uTime.value += dt; if (W.neo) { she.mixer.update(dt); for (const f of ticks) f(dt); dome.position.copy(c.position); } else { d0.animate(dt, 0, {}); w0.animate(dt, 0); G.flora.cull(c.position, 1); g.sky.update(dt || 9, c.position, d0.root.position, 0); U.uEye.value.copy(c.position); } g.gl.render(g.scene, c); }
const bar = document.getElementById('look')!, btn = (t: string, f: () => void, on: () => boolean) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); for (const h of bar.children) (h as unknown as { up(): void }).up(); }; (b as unknown as { up(): void }).up = () => b.classList.toggle('on', on()); bar.append(b); };
btn('Now', () => mode(false), () => !W.neo); btn('New', () => mode(true), () => !!W.neo); for (const k of Object.keys(VIEWS)) btn(k[0].toUpperCase() + k.slice(1), () => view(k), () => W.view === k);
mode(q.get('look') !== 'now'); view(q.get('view') ?? 'scene'); for (const h of bar.children) (h as unknown as { up(): void }).up(); void land;
Object.assign(W, { game: g, L: { mode, view, draw, VIEWS } }); let last = performance.now(); if (!W.hold) g.gl.setAnimationLoop((t: number) => { const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; draw(dt); });
