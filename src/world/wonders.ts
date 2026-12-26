import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Euler, Vector3 } from 'three';
import { boulderGeo } from './cave';
import { Mold, ball, loft, mix, spike, type Ring } from '../actors/mold';
import { TAU, noise, rng } from '../core/math';
import { ground, riverZ } from './terrain';

/** A place worth walking to. Each one leaves the player permanently better at living here. */
export interface Wonder { x: number; z: number; name: string; line: string; perk: string; glyph: string }
export const WONDERS: Record<string, Wonder> = {
  spring: { x: 150, z: -138, name: 'The Breathing Pool', line: 'Warm water, out of cold ground. They lie in it until their fingers wrinkle.', perk: 'Cold bites a quarter less.', glyph: 'water' },
  larch: { x: -196, z: -34, name: 'The Oldest Tree', line: 'It was old before either of their peoples came. From its roots you can hear everything that walks.', perk: 'Prey notices you later.', glyph: 'tree' },
  bones: { x: 148, z: 168, name: 'Where Mammoths Lie Down', line: 'The bones are clean and the paths between them are fresh. The living still visit.', perk: 'Your throws hit great beasts harder.', glyph: 'mammoth' },
  ochre: { x: -118, z: -116, name: 'The Red Cliff', line: 'The hill bleeds when you scratch it. It does not wash off.', perk: 'Head strikes do more.', glyph: 'gentle' },
  lick: { x: -118, z: 150, name: 'The Salt Lick', line: 'Every hoof in the valley has worn this hollow. Even the shy ones come.', perk: 'You take two more meat from every hunt.', glyph: 'moose' },
  arch: { x: 188, z: 18, name: 'The Open Hand', line: 'A door with no cave behind it. The wind goes through all day.', perk: 'You run faster.', glyph: 'cave' },
  hearth: { x: 84, z: -28, name: 'Someone Else’s Fire', line: 'Cold ash, under moss, under more moss. Somebody sat here when the mountains were different.', perk: 'You find an extra piece of wood each time.', glyph: 'fire' },
  honey: { x: -64, z: 112, name: 'The Humming Tree', line: 'Neander puts his whole arm in. It is worth it. Mostly.', perk: 'Food fills you more.', glyph: 'tree' },
  crag: { x: 196, z: -62, name: 'Eagle’s Table', line: 'Wolves, foxes, half a fish. She throws down what she cannot finish.', perk: 'Your rolls carry you further.', glyph: 'spear' },
  star: { x: -176, z: 168, name: 'The Stone That Fell', line: 'Heavier than it should be, and it rings. No rock in the valley is like it.', perk: 'Your spears strike harder.', glyph: 'stone' },
  hide: { x: 36, z: 146, name: 'The Shed Coat', line: 'She rubs here every spring. The rock is polished and the thorns are full of her hair.', perk: 'Blows hurt a little less.', glyph: 'mammoth' },
  otter: { x: -148, z: 0, name: 'The Built River', line: 'Something small made this lake, one stick at a time.', perk: 'Water no longer slows or chills you.', glyph: 'water' },
};
WONDERS.otter.z = riverZ(WONDERS.otter.x) + 13;

/** Neander's people mark their road with stones. In order, they tell what happened to them. */
export const CAIRNS: { x: number; z: number; t: string }[] = [
  { x: -72, z: 50, t: 'Stones, one on another. He touches the top one, then his own chest. His people were here.' },
  { x: -8, z: 56, t: 'One small stone more than last time. Somebody has been born.' },
  { x: 38, z: 34, t: 'A worn tooth under the lowest stone. Somebody old has stopped walking.' },
  { x: 96, z: 58, t: 'The stones lean east. They are following the herds.' },
  { x: 128, z: 26, t: 'One stone sits apart from the others. He looks at it for a long time. That one is him.' },
  { x: 156, z: -14, t: 'Charcoal in the grass. They waited here, three fires, maybe four. They waited for someone.' },
  { x: 178, z: 66, t: 'Fewer stones. The winter was hard on them too.' },
  { x: 176, z: 112, t: 'A blue feather under the top stone. His sister’s. He puts it in his hair and does not make a sound.' },
  { x: 108, z: 132, t: 'The lone stone has been carried all this way and set on top.' },
  { x: 76, z: 186, t: 'A spear laid flat, pointing back toward the cave. Come after us, or: we know where you are.' },
  { x: 172, z: -100, t: 'New stones, clean underneath. These are days old, not years.' },
  { x: 56, z: -104, t: 'The stones lean west now. They are coming back.' },
];

const at = (g: Group, x: number, z: number, m: Mold, fur = 0.4) => { const k = m.build(fur); g.add(k); g.position.set(x, ground(x, z), z); return g; };
const rockC = (a: string, b: string) => (x: number, y: number, z: number) => mix(a, b, 0.5 + noise(x * 1.7 + z, y * 2.4) * 0.8);
/** One stone, cleft along its joints rather than round. */
function boulder(m: Mold, x: number, y: number, z: number, rx: number, ry: number, rz: number, a: string, b: string, s: number) { const g = boulderGeo(Math.abs(Math.round(s * 13)) + 5, rx > 0.7 ? 15 : 9, 10); g.scale(rx * 1.16, ry * 1.16, rz * 1.16); g.computeVertexNormals(); m.add(g, rockC(a, b), [x, y, z], [0, s * 1.3, 0]); }

const BUILD: Record<string, (m: Mold, r: () => number) => void> = {
  spring: (m, r) => { for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; boulder(m, Math.sin(a) * 4.3, 0.1, Math.cos(a) * 4.3, 0.8 + r() * 0.5, 0.5 + r() * 0.5, 0.7, '#b9a78c', '#d9cbb0', i); } m.add(loft([[0, 0.02, 0, 4.2], [0, 0.22, 0, 4.1]], 26), () => mix('#3f9a9a', '#8fd0c4', r() * 0.4)); },
  larch: (m, r) => { m.add(loft([[0, -0.6, 0, 2.3], [0, 0.6, 0, 1.45], [0.2, 4, 0, 1.05], [0, 10, 0.3, 0.75], [0.3, 17, 0, 0.42], [0.2, 23, 0, 0.1]], 14), rockC('#4b3526', '#7d6048')); for (let i = 0; i < 8; i++) { const a = i * 0.8; m.add(loft([[Math.sin(a) * 0.9, 0.7, Math.cos(a) * 0.9, 0.42], [Math.sin(a) * 2.6, 0.12, Math.cos(a) * 2.6, 0.26], [Math.sin(a) * 4.4, -0.2, Math.cos(a) * 4.4, 0.06]], 7), '#5a4230'); } for (let i = 0; i < 34; i++) { const a = i * 2.4, y = 5.5 + i * 0.5, l = 5.4 - i * 0.13; m.add(spike([0.1, y, 0], [Math.sin(a) * l, y + 0.9, Math.cos(a) * l], 0.16, 0.2), '#5d4632'); for (let k = 0; k < 26; k++) { const q = 0.3 + r() * 0.75, sx = Math.sin(a) * l * q + (r() - 0.5) * 1.1, sz = Math.cos(a) * l * q + (r() - 0.5) * 1.1, sy = y + 0.2 + q * 0.6; m.add(spike([sx, sy, sz], [sx + (r() - 0.5) * 0.7, sy - 0.35 - r() * 0.4, sz + (r() - 0.5) * 0.7], 0.13, 0, 4), mix('#a87a24', '#e0b048', r()).getStyle()); } } },
  bones: (m, r) => { for (let i = 0; i < 3; i++) { const ox = [-4, 3.5, 0.5][i], oz = [0, -3, 5][i]; for (let k = 0; k < 7; k++) for (const s of [-1, 1]) m.add(loft([[ox + s * 0.2, 0.2, oz + k * 0.55, 0.09], [ox + s * 1.35, 1.2, oz + k * 0.55, 0.085], [ox + s * 1.05, 2.3, oz + k * 0.55, 0.06], [ox + s * 0.35, 2.75, oz + k * 0.55, 0.02]], 7), mix('#d9ccb0', '#a6977a', r()).getStyle()); m.add(loft([[ox, 0.25, oz - 0.6, 0.18], [ox, 0.3, oz + 4, 0.14]], 8), '#c4b697'); } for (const s of [-1, 1]) m.add(loft([[s * 1.2, 0, -7, 0.24], [s * 2.8, 2.1, -7.4, 0.2], [s * 2.4, 4.1, -7, 0.13], [s * 0.5, 5, -6.6, 0.03]], 10), '#e6dbc0'); boulder(m, -1, 0.8, -1, 0.9, 1.05, 0.9, '#cfc2a4', '#b0a183', 4); },
  ochre: (m, r) => { for (let i = 0; i < 9; i++) boulder(m, (i - 4) * 2.4, 2.2 + r() * 2.4, -3 - r() * 2, 2.6, 4 + r() * 2.4, 2.4, '#8e3518', '#c4602c', i * 3); for (let i = 0; i < 8; i++) boulder(m, (r() - 0.5) * 13, 0.2, 0.4 + r() * 2, 0.6, 0.5, 0.6, '#a63d1c', '#d17a3c', i); },
  lick: (m, r) => { for (let i = 0; i < 10; i++) { const a = i * 0.63; boulder(m, Math.sin(a) * 3.4, 0.25, Math.cos(a) * 3.4, 1.1 + r() * 0.6, 0.8 + r() * 0.9, 1, '#cfc8bb', '#f0ebe0', i); } },
  arch: (m) => {
    // One rib of rock, worn through by wind: two leaning legs, a thin back, harder beds left standing proud.
    const R: Ring[] = []; for (let i = 0; i <= 44; i++) { const u = i / 44, a = u * Math.PI, w = Math.sin(a); R.push([-Math.cos(a) * (3.45 - 0.5 * w), -0.6 + Math.pow(w, 0.62) * 9.3, 0.25 * Math.sin(u * 5), 1.62 - w * 0.72 + 0.12 * Math.sin(u * 19), 1.5 - w * 0.55]); }
    const g = loft(R, 26, 'z'), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), bed = 0.5 + 0.5 * Math.sin(y * 3.4 + x * 0.5 + noise(x, z) * 1.6), k = 0.17 * bed + 0.32 * noise(x * 1.1 + 3, y * 0.9 + z), l = Math.hypot(z, 0.6) || 1; p.setXYZ(i, x + Math.sign(x) * k * 0.5 * (Math.abs(x) > 2.6 ? 1 : -0.4), y + k * 0.22, z + (z / l) * k); } g.computeVertexNormals(); m.add(g, (x, y, z) => mix('#6f6557', '#b8ab94', 0.5 + 0.35 * Math.sin(y * 3.4 + x * 0.5) + noise(x * 2 + z, y * 2) * 0.35));
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, a = i * 1.9; boulder(m, s * 3.5 + Math.sin(a) * 1.9, 0.12, Math.cos(a) * 1.8, 0.4 + (i % 4) * 0.14, 0.34 + (i % 3) * 0.1, 0.42, '#6f6557', '#b0a48f', i); }
  },
  hearth: (m, r) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; boulder(m, Math.sin(a) * 1.3, 0.12, Math.cos(a) * 1.3, 0.34, 0.26, 0.34, '#4d5a35', '#7a7566', i); } m.add(loft([[0, 0, 0, 1.1], [0, 0.07, 0, 0.9]], 16), '#2a2622'); for (let i = 0; i < 3; i++) { const a = i * 2.1; boulder(m, Math.sin(a) * 2.9, 0.3, Math.cos(a) * 2.9, 0.9, 0.42, 0.5, '#5d6a40', '#8a8371', i * 5); } for (let i = 0; i < 8; i++) m.add(spike([(r() - 0.5) * 4, 0.05, (r() - 0.5) * 4], [(r() - 0.5) * 4, 0.1, (r() - 0.5) * 4], 0.04), '#cbbd9e'); },
  honey: (m, r) => { m.add(loft([[0, -0.3, 0, 1.1], [0, 0.5, 0, 0.8], [0.3, 3, 0, 0.7], [0.1, 6, 0.3, 0.6], [0.4, 8, 0, 0.36]], 12), rockC('#5a4836', '#8a7458')); m.add(ball(0.32, 2.7, 0.62, 0.26, 0.5, 0.2), '#1d130c'); for (let i = 0; i < 6; i++) m.add(spike([0.2 + (r() - 0.5) * 0.4, 2.4, 0.74], [0.2 + (r() - 0.5) * 0.4, 1.4 + r() * 0.5, 0.78], 0.06), '#e0a02a'); for (let i = 0; i < 420; i++) { const a = r() * TAU, y = 6.6 + r() * 3.8, d = Math.sqrt(r()) * 3.1 * (1 - Math.abs(y - 8.4) * 0.22), x = Math.sin(a) * d, z = Math.cos(a) * d; m.add(spike([x, y, z], [x + (r() - 0.5) * 0.9, y - 0.1 - r() * 0.4, z + (r() - 0.5) * 0.9], 0.17, 0, 4), mix('#50702f', '#93a24c', r()).getStyle()); } },
  crag: (m, r) => { for (let i = 0; i < 7; i++) boulder(m, Math.sin(i * 1.3) * (2.6 - i * 0.3), i * 1.5, Math.cos(i * 1.3) * (2.6 - i * 0.3), 2.8 - i * 0.24, 1.6, 2.6 - i * 0.2, '#6d655a', '#a0968a', i * 11); for (let i = 0; i < 46; i++) { const a = r() * TAU; m.add(spike([Math.sin(a) * 1.5, 10.7 + r() * 0.4, Math.cos(a) * 1.5], [Math.sin(a + 0.9) * 1.7, 10.9 + r() * 0.5, Math.cos(a + 0.9) * 1.7], 0.05), i % 2 ? '#6b543c' : '#8f7656'); } },
  star: (m, r) => { boulder(m, 0, 0.7, 0, 1.6, 1.3, 1.4, '#1f1d20', '#4d464a', 3); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; boulder(m, Math.sin(a) * 5.2, 0.05, Math.cos(a) * 5.2, 1.2, 0.5 + r() * 0.5, 1, '#5f5546', '#8a7c66', i); } },
  hide: (m, r) => { boulder(m, 0, 1.6, 0, 1.9, 2.5, 1.7, '#6f675b', '#a79d8c', 8); boulder(m, 2.2, 0.7, 0.8, 1.2, 1.1, 1.1, '#6f675b', '#a79d8c', 5); for (let i = 0; i < 80; i++) { const a = r() * TAU, y = 0.6 + r() * 2; m.add(spike([Math.sin(a) * 1.75, y, Math.cos(a) * 1.55], [Math.sin(a) * 1.95, y - 0.6, Math.cos(a) * 1.75], 0.035), mix('#5a3820', '#a06a3a', r()).getStyle()); } },
  otter: (m, r) => { for (let i = 0; i < 130; i++) { const x = (r() - 0.5) * 9, y = r() * 1.1 * (1 - Math.abs(x) / 7), z = (r() - 0.5) * 2, a = (r() - 0.5) * 1.6; m.add(spike([x - Math.cos(a) * 0.9, y, z - Math.sin(a) * 0.9], [x + Math.cos(a) * 0.9, y + (r() - 0.3) * 0.4, z + Math.sin(a) * 0.9], 0.07), mix('#5f4a35', '#a78f6c', r()).getStyle()); } },
};

export function makeWonders() {
  const root = new Group(); let i = 0; for (const [id, w] of Object.entries(WONDERS)) { const m = new Mold(); BUILD[id](m, rng(++i * 31)); root.add(at(new Group(), w.x, w.z, m)); } return root;
}
export function makeCairns() {
  return CAIRNS.map((c, i) => { const m = new Mold(), r = rng(i + 300); let y = 0; const n = 5 + (i % 3); for (let k = 0; k < n; k++) { const s = 0.42 - k * 0.045, h = 0.13 + r() * 0.05; boulder(m, (r() - 0.5) * 0.08, y + h, (r() - 0.5) * 0.08, s, h * 1.25, s * 0.9, '#8d8473', '#c7bba4', k + i * 9); y += h * 1.85; } const g = at(new Group(), c.x, c.z, m, 0.2); return g; });
}

/** Birds wheel above whatever you have not found yet. Look up, then walk. */
export class Birds {
  mesh: InstancedMesh; at: { x: number; z: number } | null = null; private k = 0; private p = new Vector3(0, -99, 0);
  constructor() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.5, 1.9, 0.35, -0.3, 0, 0, -0.35, 0, 0, 0.5, 0, 0, -0.35, -1.9, 0.35, -0.3]), 3));
    this.mesh = new InstancedMesh(g, new MeshBasicMaterial({ color: '#1d1a1c', side: DoubleSide }), 9); this.mesh.frustumCulled = false;
  }
  update(t: number, dt: number) {
    this.mesh.visible = !!this.at; if (!this.at) return; const y = ground(this.at.x, this.at.z) + 30; if (this.p.y < 0) this.p.set(this.at.x, y, this.at.z); this.k = 1 - Math.exp(-dt * 0.35); this.p.lerp(new Vector3(this.at.x, y, this.at.z), this.k);
    const m = new Matrix4(), q = new Quaternion(), e = new Euler();
    for (let i = 0; i < 9; i++) { const a = t * (0.32 + i * 0.012) + i * 1.7, r = 7 + (i % 4) * 3.2, flap = 0.6 + Math.max(0, Math.sin(t * 7 + i * 3) * Math.sin(t * 0.6 + i)) * 1.6; m.compose(new Vector3(this.p.x + Math.sin(a) * r, this.p.y + (i % 5) * 2.2 + Math.sin(t + i), this.p.z + Math.cos(a) * r), q.setFromEuler(e.set(0, a + Math.PI / 2, 0.45)), new Vector3(1, flap, 1)); this.mesh.setMatrixAt(i, m); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
