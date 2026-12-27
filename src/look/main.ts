import { ACESFilmicToneMapping, BackSide, DirectionalLight, Fog, Group, LinearFilter, Mesh, ShaderMaterial, SphereGeometry, Texture, Vector3, type Object3D } from 'three';
import { loadPeople } from '../actors/people';
import { Game } from '../game/game';
import { loadRelief } from '../world/regions';
import { look } from '../world/look';
import { U } from '../world/season';
import { ground } from '../world/terrain';
import { BeastModel } from '../actors/beast';
import { C, loadMaps, rocks, skylight, tex } from './shade';
import { contacts } from './rig';
import { makeDenny, makeLead } from './denny';
import { lod, makeWolf } from './wolf';
import { land, world } from './world';

/** One test scene for a new look, on a page of its own: the same game, the same place and camera, before and after. */
const canvas = document.getElementById('view') as HTMLCanvasElement, AT = { x: 116, z: -211 }, TURN = 0.451;
export const VIEWS: Record<string, { eye: [number, number, number]; look: [number, number, number]; fov: number }> = {
  scene: { eye: [3.1, 1.35, 3.3], look: [-7.2, 2.7, -8], fov: 50 },
  figure: { eye: [2.1, 1.25, 3.1], look: [0.05, 0.86, 0], fov: 34 },
  face: { eye: [0.7, 1.56, 1.35], look: [0.06, 1.475, 0], fov: 18 },
  wolf: { eye: [-0.4, 0.95, 3.4], look: [-1.75, 0.55, 0.3], fov: 32 },
  head: { eye: [0.1, 0.95, 1.75], look: [-1.2, 0.8, 0.5], fov: 22 },
  cliff: { eye: [14, 2.6, 12], look: [-16, 24, -34], fov: 58 },
};
look.on = false; await Promise.all([loadPeople(), loadRelief()]);
const g = new Game(canvas), q = new URLSearchParams(location.search), W = window as unknown as Record<string, unknown>; g.gl.setAnimationLoop(null); g.setSeason('autumn'); g.sky.hour = 9.4; U.uTime.value = 20;
const old = new Group(), neu = new Group(), M = await loadMaps(), y0 = ground(AT.x, AT.z); g.scene.add(old, neu);
// Before: exactly what the game draws today.
g.neander.model.root.visible = false; const d0 = g.denny.model, w0 = new BeastModel('wolf', 1); old.add(w0.root); g.denny.model.root.position.set(AT.x, y0, AT.z); d0.root.rotation.y = -0.5; w0.root.position.set(AT.x - 1.75, ground(AT.x - 1.75, AT.z + 0.3), AT.z + 0.3); w0.root.rotation.y = 1.25;
// After.
const nw = await world(M, AT), env = await skylight(g.gl, TURN), st = await tex('sky', true, false); neu.add(nw.group); st.generateMipmaps = false; st.minFilter = LinearFilter; void Texture;
const sun = new DirectionalLight('#ffd69c', 5), az = (0.3359 - 0.5 - TURN) * Math.PI * 2, el = 0.5; export const SUN = new Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 1; c.far = 260; } sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2; sun.target.position.set(AT.x - 14, y0, AT.z - 10); sun.position.copy(sun.target.position).addScaledVector(SUN, 120); neu.add(sun, sun.target);
const dome = new Mesh(new SphereGeometry(1500, 40, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: st }, turn: { value: TURN }, haze: { value: C('#d6cdbd') } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float turn;uniform vec3 haze;void main(){vec3 v=normalize(d);float u=atan(v.z,v.x)/6.28318530718+.5+turn,e=asin(v.y)/3.14159265+.5;vec2 k=vec2(fract(u),(e-.45)/.55);vec3 c=textureGrad(t,k,vec2(0.),vec2(0.)).rgb;c=-log(max(1.-c,.02))/.9*1.05;c=mix(haze,c,smoothstep(.02,.16,v.y));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); dome.renderOrder = 10; dome.frustumCulled = false; neu.add(dome);

const she = await makeWolf(); neu.add(she.root); she.root.position.copy(w0.root.position); she.root.rotation.y = 1.25; she.play('idle', 0); W.wolf = she;
const me = await makeDenny(); neu.add(me.root); me.root.position.set(AT.x, y0, AT.z); me.rig.play('idle', 0); { for (let i = 0; i < 40; i++) d0.animate(0.05, 0, {}); d0.root.updateMatrixWorld(true); const hy = new Vector3().setFromMatrixPosition((d0 as unknown as { j: { head: Object3D } }).j.head.matrixWorld).y - d0.root.position.y; W.tall = hy; me.root.scale.setScalar(hy / 1.226); } W.denny = me; const ct = contacts([...['footL', 'footR'].map((k) => ({ bone: me.rig.bones[k], r: 0.17, lift: 0.08, fwd: 0.045 })), ...['toeFL', 'toeFR', 'toeHL', 'toeHR'].map((k) => ({ bone: she.bones[k], r: 0.12, lift: 0.05, fwd: 0.01 }))], ground); neu.add(ct.mesh); const wf = she.root.children.filter((o) => (o as Mesh).isMesh)[1] as Mesh;
/** 0 low, 1 medium, 2 high: for real phones. */
export function quality(k: number) { nw.quality(k); lod(wf, [7, 12, 18][k]); lod(me.fur as unknown as Mesh, [6, 10, 16][k]); for (const m of rocks as (typeof rocks[number] & { defines: Record<string, unknown> })[]) { m.defines = { ...m.defines }; if (k === 0) m.defines.LOW = 1; else delete m.defines.LOW; m.needsUpdate = true; } const s = [1024, 1536, 2048][k]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } g.gl.setPixelRatio(Math.min(devicePixelRatio, [1, 1.35, 2][k])); g.gl.setSize(innerWidth, innerHeight); W.q = k; }
const G = g as unknown as { soil: Object3D; lake: Object3D; flora: { group: Object3D; cull(e: Vector3, k: number): void }; birds: { mesh: Object3D }; beam: Object3D; homeOnly: Object3D }, tone = g.gl.toneMapping, fog0 = g.scene.fog, fog1 = new Fog('#c3bfb8', 70, 480); G.birds.mesh.visible = G.beam.visible = false;
export const ticks: ((dt: number) => void)[] = [];
export function mode(neo: boolean) {
  old.visible = d0.root.visible = !neo; neu.visible = neo; G.soil.visible = G.flora.group.visible = G.lake.visible = G.homeOnly.visible = !neo; g.sky.group.visible = !neo; g.fill.intensity = 0; g.scene.environment = neo ? env : null; g.scene.environmentIntensity = 1.3; g.scene.fog = neo ? fog1 : fog0; g.gl.toneMapping = neo ? ACESFilmicToneMapping : tone; g.gl.toneMappingExposure = neo ? 0.98 : 1.02; W.neo = neo;
}
export function view(k: string) { const v = VIEWS[k], c = g.cam3; c.fov = v.fov * (innerWidth < innerHeight ? 1.5 : 1); c.updateProjectionMatrix(); c.position.set(AT.x + v.eye[0], ground(AT.x + v.eye[0], AT.z + v.eye[2]) + v.eye[1], AT.z + v.eye[2]); c.lookAt(AT.x + v.look[0], y0 + v.look[1], AT.z + v.look[2]); W.view = k;
  LOOK.set(AT.x + v.look[0], y0 + v.look[1], AT.z + v.look[2]);
  // The same two, set the same way in both pictures.
  const [dy, dc, wy, wc, wx] = STAGE[k] ?? STAGE.scene; d0.root.rotation.y = me.root.rotation.y = dy; w0.root.rotation.y = she.root.rotation.y = wy; me.rig.play(dc); she.play(wc); w0.root.position.x = she.root.position.x = AT.x + wx; she.root.position.y = w0.root.position.y = ground(AT.x + wx, AT.z + 0.3); me.gaze.copy(k === 'face' || k === 'figure' ? c.position : she.root.position); if (me.gaze !== c.position && k !== 'face' && k !== 'figure') me.gaze.y += 0.75; me.mood = k === 'scene' ? { smile: 0.25, raise: 0.35 } : { smile: 0.5 }; }
const STAGE: Record<string, [number, string, number, string, number]> = { scene: [-1.15, 'offer', 1.35, 'wary', -1.7], cliff: [-1.15, 'offer', 1.35, 'wary', -1.7], figure: [0.3, 'idle', 1.0, 'idle', -1.75], face: [0.35, 'idle', 1.25, 'idle', -1.75], wolf: [-0.9, 'idle', 1.0, 'wary', -1.75], head: [-0.9, 'idle', 0.7, 'idle', -1.75] };
export function draw(dt: number) { const c = g.cam3; c.updateMatrixWorld(true); U.uTime.value += dt; if (W.neo) { she.mixer.update(dt); me.tick(dt); neu.updateMatrixWorld(true); ct.tick(); for (const f of ticks) f(dt); dome.position.copy(c.position); } else { d0.animate(dt, 0, {}); w0.animate(dt, 0); G.flora.cull(c.position, 1); g.sky.update(dt || 9, c.position, d0.root.position, 0); U.uEye.value.copy(c.position); } g.gl.render(g.scene, c); }
// Drag to walk round; the numbers in the corner are for trying it on a real phone.
const LOOK = new Vector3(), tmp = new Vector3(), Yup = new Vector3(0, 1, 0); { let px = 0, py = 0, on = false; canvas.addEventListener('pointerdown', (e) => { on = true; px = e.clientX; py = e.clientY; }); addEventListener('pointerup', () => { on = false; }); addEventListener('pointermove', (e) => { if (!on) return; const c = g.cam3, near = ['figure', 'face', 'wolf', 'head'].includes(W.view as string), o = near ? LOOK : tmp.set(AT.x, y0 + 0.9, AT.z), d = c.position.clone().sub(o).applyAxisAngle(Yup, (px - e.clientX) * 0.005); d.y = Math.max(0.05, d.y + (e.clientY - py) * 0.006 * d.length()); px = e.clientX; py = e.clientY; c.position.copy(o).add(d); c.position.y = Math.max(c.position.y, ground(c.position.x, c.position.z) + 0.25); c.lookAt(o.x, o.y + (near ? 0 : 0.5), o.z); }); }
const bar = document.getElementById('look')!, btn = (t: string, f: () => void, on: () => boolean) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); for (const h of bar.children) (h as unknown as { up(): void }).up(); }; (b as unknown as { up(): void }).up = () => b.classList.toggle('on', on()); bar.append(b); };
btn('Now', () => mode(false), () => !W.neo); btn('New', () => mode(true), () => !!W.neo); for (const k of Object.keys(VIEWS)) btn(k[0].toUpperCase() + k.slice(1), () => view(k), () => W.view === k); for (const [i, n] of ['Low', 'Medium', 'High'].entries()) btn(n, () => quality(i), () => W.q === i);
quality(Math.max(0, ['low', 'medium', 'high'].indexOf(q.get('quality') ?? 'high')));
mode(q.get('look') !== 'now'); view(q.get('view') ?? 'scene'); for (const h of bar.children) (h as unknown as { up(): void }).up(); void land;
/** Neander, only when he is asked for. */
async function him() { const n = await makeLead('neander'); neu.add(n.root); n.root.position.copy(me.root.position); n.root.scale.setScalar(me.root.scale.x * 1.042); n.rig.play('idle', 0); ticks.push((dt) => n.tick(dt)); W.neander = n; return n; }
Object.assign(W, { game: g, L: { mode, view, draw, quality, VIEWS, him } }); const fps = document.getElementById('fps')!; let fn = 0, ft = 0, last = performance.now(); if (!W.hold) g.gl.setAnimationLoop((t: number) => { const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; draw(dt); fn++; if ((ft += dt) > 1) { fps.textContent = `${Math.round(fn / ft)} frames a second, ${g.gl.info.render.calls} calls`; fn = ft = 0; } });
