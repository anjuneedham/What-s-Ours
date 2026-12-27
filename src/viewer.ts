/** Dev-only turntable: /viewer.html?m=cat&a=0.6 — see every model without playing to it. */
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer, Vector3 } from 'three';
import { BeastModel, type Kind } from './actors/beast';
import { GROW, HumanModel, type Look } from './actors/human';
import { loadLeads } from './actors/lead';
import { loadPeople } from './actors/people';
await Promise.all([loadPeople(), loadLeads()]);
const q = new URLSearchParams(location.search);
const r = new WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; document.body.append(r.domElement);
const s = new Scene(); s.background = new Color('#a9bcc0');
const l = new DirectionalLight('#fff0d2', 3.4); l.position.set(6, 9, 7); l.castShadow = true; s.add(l, new HemisphereLight('#b4cede', '#6a6047', 1.5));
const f = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: '#7c8a4e' })); f.receiveShadow = true; s.add(f);
const a = +(q.get('a') ?? 0.7), m = q.get('m') ?? 'denny', d = +(q.get('d') ?? 4), h = +(q.get('h') ?? 1), sp = +(q.get('s') ?? 0);
const pose = JSON.parse(q.get('p') ?? '{}');
if (m === 'denny' || m === 'neander') {
  const hm = new HumanModel(GROW[+(q.get('y') ?? 3)][m === 'denny' ? 0 : 1]); s.add(hm.root);
  hm.spearHand.visible = !!pose.aim || q.has('spear'); hm.spearWrap.visible = q.has('wrap'); hm.cloak.visible = q.has('cloak');
  for (let i = 0; i < 90; i++) hm.animate(1 / 30, sp, pose);
} else if (m === 'four') { for (const [i, b] of (['girl', 'woman', 'boy', 'man'] as const).entries()) { const hm = new HumanModel({ ...GROW[3][i > 1 ? 1 : 0], beard: b === 'man', base: b, ochre: i === 0, style: undefined, tied: false, seed: 5 + i * 3, height: [1.5, 1.55, 1.55, 1.66][i], skin: ['#8a5a3c', '#a87650', '#c4916b', '#b98560'][i] } as Look); hm.root.position.x = (i - 1.5) * 0.95; s.add(hm.root); for (let k = 0; k < 90; k++) hm.animate(1 / 30, sp, pose); }
} else { const b = new BeastModel(m as Kind); Object.assign(b.pose, pose); s.add(b.root); for (let i = 0; i < 90; i++) b.animate(1 / 30, sp); }
const c = new PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100); c.position.set(Math.sin(a) * d, h + d * 0.12, Math.cos(a) * d); c.lookAt(new Vector3(0, h, 0));
r.render(s, c); (window as unknown as { ready: boolean }).ready = true;
