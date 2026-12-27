import { Burn } from './burn';
import { Gap } from './gap';
import { Hunts } from './hunts';
import { Hurt } from './hurt';
import { Body } from './body';
import { Raft } from './raft';
import { ACESFilmicToneMapping, Group, Mesh, type InstancedBufferGeometry, type Material, PCFSoftShadowMap, PerspectiveCamera, PointLight, Scene, Vector3, WebGLRenderer } from 'three';
import { Animal, type Brain } from '../actors/animal';
import type { Kind } from '../actors/beast';
import { GROW, makeSpear } from '../actors/human';
import { Hunter } from '../actors/hunter';
import { shadeWith } from '../actors/light';
import { Mold, ball, loft, spike } from '../actors/mold';
import { audio, near } from '../core/audio';
import { Input } from '../core/input';
import { TAU, clamp, damp, lerp, noise, rng, smooth } from '../core/math';
import { UI } from '../ui/ui';
import { Wall, caveSolid, makeCave } from '../world/cave';
import { Flora } from '../world/flora';
import { Fire, Fx, beacon } from '../world/fx';
import { P } from '../world/places';
import { SEASONS, U, type Season } from '../world/season';
import { N, isNew, keepLook, look, palette, tones } from '../world/look';
import { cullCliffs } from '../world/land';
import { Sky } from '../world/sky';
import { fillWater } from '../world/water';
import { G, LIMIT, REG, bed, ground, makeTerrain, makeWater, seen, setRegion, shore, slope } from '../world/terrain';
import { REGIONS } from '../world/regions';
import { Trip } from './journeys';
import { Wind } from './wind';
import { Habits } from './habits';
import { Life } from './life';
import { Road } from './road';
import { People } from './people';
import { Village } from './village';
import { Talk } from './talk';
import { NOTES, fresh, kitFor, level, load, store, yearOf, type Save, type Skill } from './state';
import { Story } from './story';
import { WORDS } from './words';
import { WEST } from './west/book';
import { Birds, CAIRNS, WONDERS, makeCairns, makeWonders } from '../world/wonders';

export interface Ask { id: string; at: () => { x: number; z: number }; r: number; label: string | (() => string); hold?: number; when?: () => boolean; run: () => void; story?: boolean; /** Belongs to something met on the road. */ road?: string }
interface Spear { mesh: Mesh; pos: Vector3; vel: Vector3; owner: Hunter; kind: 'spear' | 'stone'; state: 'fly' | 'stuck' | 'lie'; t: number; dmg: number; on: Animal | null; local: Vector3; sure: Animal | null }
interface Node { kind: 'berries' | 'wood' | 'flint' | 'willow'; x: number; z: number; mesh: Group; full: boolean; at: number }

/** Blades of grass and shadow detail at low, medium and high. */
const GRASS = [8000, 15000, 24000], SHADOW = [1024, 1536, 2048];
const V = () => new Vector3();
const T1 = V(), T2 = V(), T3 = V();

export class Game {
  scene = new Scene(); cam3 = new PerspectiveCamera(60, 1, 0.14, 2200); gl: WebGLRenderer;
  sky: Sky; flora: Flora; fx: Fx; wall = new Wall(); ui: UI; input: Input; story: Story; wind: Wind; road: Road; hurt: Hurt; burn: Burn; hunts: Hunts; gap = new Gap(this); life = new Life(this); habits = new Habits(this); talk = new Talk(this); people = new People(this); village!: Village;
  save: Save = load() ?? fresh();
  denny = new Hunter('Denny', GROW[0][0], 205); neander = new Hunter('Neander', GROW[0][1], 118);
  me = this.denny; mate = this.neander; duo = false; duel = false; auto = false;
  extras: Hunter[] = []; animals: Animal[] = []; wolf: Animal | null = null;
  fires: Fire[] = []; hearth!: Fire;
  /** Bounced light on faces in conversations. Always in the scene, so nothing has to recompile. */
  fill = new PointLight('#ffe6cc', 0, 16, 1.2);
  spears: Spear[] = []; nodes: Node[] = []; asks: Ask[] = []; asking: Ask | null = null; askT = 0;
  cam = { yaw: Math.PI, pitch: 0.12, dist: 4.4, cut: null as null | { a: Vector3; b: Vector3; la: () => Vector3; lb: () => Vector3; t: number; d: number; fov: number } };
  readonly body = new Body(this); readonly raft = new Raft(this); get time0() { return this.time; } private sprinting = false;
  food = 90; warm = 95; pain = 0; shake = 0; clock = false; frozen = false; peace = false; pointing = false; pointed = 0; low = false; season: Season = 'summer'; wild = false; running = false;
  onWipe: (() => void) | null = null; onRestart: (() => void) | null = null; checkpoint = P.caveMouth as { x: number; z: number }; wiping = false;
  target: (() => { x: number; z: number; y?: number } | null) | null = null; targetText = '';
  tally: Record<string, number> = {}; clear = 0; slow = 1; private edge = 0; private birds = new Birds(); private cairns = makeCairns();
  private shoreT = -9; private shoreD = 99; storyTorch = false; callT = 0; private pressT = -1; private lastStrike = -9; private lastBy: Animal | null = null; private beam = beacon(); private time = 0; private wildT = 40; private slowFrames = 0;
  private soil = makeTerrain(); private lake = makeWater(); private homeOnly = new Group(); trip: Trip | null = null; private homeNodes: Node[] = [];
  private aimPos = V(); private hot: '' | 'body' | 'head' = ''; hint = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    const small = matchMedia('(pointer: coarse)').matches; this.low = look.q === 0;
    this.gl = new WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' }); this.gl.toneMapping = ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.02;
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFSoftShadowMap;
    this.sky = new Sky(this.scene, SHADOW[look.q]); this.flora = new Flora(GRASS[look.q]); this.fx = new Fx(small ? 1100 : 2600);
    this.scene.add(this.sky.group, this.soil, this.lake, this.homeOnly, this.flora.group, this.fx.group, this.beam, this.fill, this.birds.mesh, this.denny.model.root, this.neander.model.root);
    this.homeOnly.add(makeCave(), this.wall.group, makeWonders(), ...this.cairns); this.hearth = this.addFire(P.hearth.x, P.hearth.z, false);
    shadeWith(this.scene, this.sky.sun); this.makeNodes(); this.ui = new UI(this);
    this.input = new Input(canvas, this.ui.el('knob'), this.ui.el('ring'));
    const b = (k: string, a: Parameters<Input['button']>[1], l = false) => this.input.button(this.ui.el(k), a, l);
    b('bsp', 'attack', true); b('bdo', 'dodge'); b('bju', 'jump'); b('bca', 'call'); b('bcr', 'crouch'); b('bsw', 'swap'); b('bea', 'eat'); b('bpo', 'point'); b('ask', 'use');
    this.story = new Story(this); this.wind = new Wind(this); this.road = new Road(this); this.hurt = new Hurt(this); this.burn = new Burn(this); this.hunts = new Hunts(this); this.village = new Village(this); this.setSeason('summer'); this.resize(); addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => audio.suspend(document.hidden));
    this.dressWall();
    this.scenery(); this.ui.title();
  }
  /** Something worth looking at behind the title. */
  scenery() { this.sky.hour = 17.5; this.hearth.fuel = 1e4; this.denny.put(-2.6, -144.4, 0.35); this.neander.put(-1.1, -144.2, 0.1); this.denny.mode = this.neander.mode = 'none'; this.cam.cut = null; }

  begin(over: boolean) { const w = WEST && !over ? this.save.west?.at : 0; if (w) { this.running = true; void this.story.west(w); return; } if (over) { this.save = fresh(); store(this.save); this.wall.group.clear(); this.homeOnly.remove(this.wall.group); this.wall = new Wall(); this.homeOnly.add(this.wall.group); } this.running = true; if (this.save.land && REGIONS[this.save.land]) void this.story.travel(this.save.land); else if (this.save.day) void this.story.day(this.save.day); else this.jump(this.save.done ? 30 : this.save.chapter); }
  dressWall() { this.wall.hand('father'); if (this.save.painted) { this.wall.hand('denny'); this.wall.hand('neander'); } for (const id of Object.keys(this.save.words)) this.wall.paint(id); }
  /** Back to the valley, to the day or chapter they left. */
  home(leave = false) { this.story.his.leave(); const s = this.save; if (WEST && s.west?.at && !leave) { void this.story.west(s.west.at); return; } if (s.day) void this.story.day(s.day); else this.jump(s.done ? 30 : s.chapter); }
  go(id: string) { this.running = true; void this.story.travel(id); }
  /** Walk a finished place again from the start; everything found stays found. */
  again(id: string) { this.story.his.leave(); const l = this.save.lands[id]; if (l) { l.step = 0; l.signs = 0; l.done = false; l.plan = 1; l.met = false; l.spot = undefined; } this.go(id); }
  jump(ch: number) { this.story.start(ch); }
  /** 0 low, 1 medium, 2 high. `soft` is for when play itself is too slow: no planting again in the middle of a fight. */
  quality(q: 0 | 1 | 2, soft = false) { look.q = q; this.low = q === 0; if (!soft) keepLook(); const m = this.sky.sun.shadow; if (m.mapSize.x !== SHADOW[q]) { m.mapSize.set(SHADOW[q], SHADOW[q]); m.map?.dispose(); m.map = null; } this.resize(); if (!soft) this.redraw(); else this.flora.grass.traverse((o) => { const g = (o as Mesh).geometry as InstancedBufferGeometry; g.instanceCount = Math.round(g.instanceCount * 0.6); }); }
  /** Each thing to pick up is a picture of its own to draw, so in the new look the far ones, too small to make out, are left out (layer 1 is not looked at). */
  private pickups(e: Vector3) { const far = isNew() ? [85, 130, 200][look.q] : 1e9; for (const n of this.nodes) { const k = Math.hypot(n.mesh.position.x - e.x, n.mesh.position.z - e.z) < far ? 0 : 1; if (n.mesh.userData.lay !== k) { n.mesh.userData.lay = k; n.mesh.traverse((o) => o.layers.set(k)); } } }
  /** The new look or the old one, for the places that have both. */
  relook(on: boolean) { if (look.on === on) return; look.on = on; keepLook(); this.redraw(); }
  /** Draw the same place again in another way. Everything stands where it stood, and what the story has put in the way stays in the way. */
  private redraw() {
    const old = this.flora, dirt = this.soil; setRegion(REG); this.scene.remove(old.group, dirt); this.soil = makeTerrain(); this.flora = new Flora(GRASS[look.q]); this.flora.keep(old); fillWater(this.lake); this.scene.add(this.soil, this.flora.group); old.dispose(); dirt.geometry.dispose(); (dirt.material as { dispose(): void }).dispose();
    this.homeOnly.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true; }); this.setSeason(this.season); for (const h of [this.denny, this.neander]) h.grow(h.look, this, true);
  }
  resize() { const w = innerWidth, h = innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, [1.1, 1.5, 2][look.q])); this.gl.setSize(w, h, false); this.cam3.aspect = w / h; this.cam3.updateProjectionMatrix(); }

  /** Go to a real place, or home (null): new ground, new trees, new things to pick up. */
  land(id: string | null) {
    if ((REG?.id ?? null) === id) return; const r = id ? REGIONS[id] : null, old = this.flora, dirt = this.soil; setRegion(r); if (!this.homeNodes.length) this.homeNodes = this.nodes; else for (const n of this.nodes) if (!this.homeNodes.includes(n)) { this.scene.remove(n.mesh); n.mesh.traverse((o) => (o as Mesh).geometry?.dispose()); }
    this.scene.remove(old.group, dirt); this.soil = makeTerrain(); this.flora = new Flora(GRASS[look.q]); this.scene.add(this.soil, this.flora.group); old.dispose(); dirt.geometry.dispose(); (dirt.material as { dispose(): void }).dispose(); fillWater(this.lake);
    this.homeOnly.visible = !r; this.hearth.group.visible = !r; this.fires = this.fires.filter((f) => f !== this.hearth); if (!r) this.fires.unshift(this.hearth); for (const n of this.homeNodes) n.mesh.visible = !r && n.full; this.nodes = r ? [] : this.homeNodes; if (r) this.landNodes(); this.sky.reach = r ? 2.7 : 1; this.trip?.leave(); this.trip = null; this.birds.at = null;
  }
  private landNodes() {
    const r = rng(REG!.id.length * 91 + Math.round(REG!.lat * 10)), S = LIMIT * 1.86; let n = 0; for (let i = 0; i < 900 && n < 130; i++) { const x = (r() - 0.5) * S, z = (r() - 0.5) * S, h = bed(x, z); if (h < 0.9 || h > REG!.line * 1.1 || slope(x, z) > 0.7) continue; const q = r(); if (REG!.season === 'winter' && q > 0.72 && q < 0.92) continue; this.put(q < 0.6 ? 'wood' : q < 0.88 ? 'berries' : q < 0.95 ? 'willow' : 'flint', x, z, r); n++; }
  }

  /* ---------- bookkeeping ---------- */
  reset(ch: number) {
    this.road.clear(); this.hurt.clear(); this.burn.clear(); this.hunts.clear(); this.village.clear();
    kitFor(ch, this.save); this.animals.slice().forEach((a) => this.remove(a)); this.extras.forEach((e) => this.scene.remove(e.model.root)); this.extras = []; this.people.clear(); this.spears.forEach((s) => this.scene.remove(s.mesh)); this.spears = []; this.asks = this.asks.filter((a) => !a.story); this.wolf = null;
    this.fires.slice().forEach((f) => f.temp && this.dropFire(f)); this.cam.cut = null; this.target = null; this.frozen = false; this.peace = false; this.pointing = false; this.duel = false; this.wild = false; this.onWipe = null; this.onRestart = null; this.storyTorch = false; this.duo = ch >= 2; this.tally = {}; this.slow = 1; this.clear = 0; this.clock = false; this.sky.stormTo = 0; this.fx.snowing = 0; this.warm = Math.max(this.warm, 80); this.food = Math.max(this.food, 60); this.body.fresh(); this.raft.clear(); this.checkpoint = P.caveMouth; this.hearth.fuel = 0; this.wiping = false;
    this.ui.cine(false); this.ui.fade(0); this.ui.say(''); this.ui.goal('');
    const yr = GROW[yearOf(ch)]; this.denny.grow(yr[0], this); this.neander.grow(yr[1], this);
    for (const h of [this.denny, this.neander]) { h.maxHp = this.vigor(ch); h.hp = h.maxHp; h.torch = 0; h.down = false; h.mode = 'follow'; h.goal = null; h.face = null; h.pose = {}; h.crouch = false; h.aiming = false; h.drawn = false; h.strike = null; }
    this.me = this.denny; this.mate = this.neander; this.gear(); this.dressWall(); this.keep();
  }
  vigor(ch = this.save.chapter) { return 90 + yearOf(ch) * 15 + this.save.cairns.length * 3 + Object.values(this.save.lands).reduce((n, l) => n + l.stones.length + (l.finds.length > 5 ? 5 : 0) + (l.old === 'spared' ? 4 : 0), 0) + (this.save.gifts.includes('twelve') ? 25 : 0); }
  has(w: string) { return this.save.wonders.includes(w) || this.save.gifts.includes(w); }
  count(k: string, n = 1) { this.tally[k] = (this.tally[k] ?? 0) + n; }
  /** A roll timed into the blow: the world slows and the next strike is sure. */
  clearEye() { this.clear = 1.5; this.edge = 4; this.ui.pop('Clear eye'); audio.play('clear'); this.count('clear'); if (!this.hint.has('clear')) { this.hint.add('clear'); this.ui.tip('You rolled through the blow. For a breath everything slows, and your <b>next hit</b> lands half as hard again.', 6); } }
  gear() {
    const s = this.save; this.denny.armed = s.dennySpear && (s.chapter > 4 || !!REG || this.tally.madeSpear) ? 'spear' : 'stone'; this.neander.armed = 'spear'; for (const h of [this.denny, this.neander]) { h.quiver = s.quiver; h.spears = h.armed === 'spear' ? h.quiver : 0; h.model.cloak.visible = s.cloak && (s.chapter >= 13 || !!REG); }
  }
  keep() { this.save.best = Math.max(this.save.best, this.save.chapter); store(this.save); }
  gain(k: Skill, n: number) { const s = this.save.skills, a = level(s[k]); s[k] += n; const b = level(s[k]); if (b > a) { audio.play('learn'); this.ui.pop({ aim: 'Spear arm', head: 'Head strike', tongue: 'First tongue', track: 'Tracking', fire: 'Fire keeping', bond: 'Bond', wind: 'Long wind' }[k] + (b > 1 ? ` ${b}` : ' learned')); } }
  note(id: string) { if (NOTES[id] && !this.save.notes.includes(id)) { this.save.notes.push(id); this.ui.pop('Added to the wall'); this.keep(); } }
  place(id: string) { if (!this.save.places.includes(id)) { this.save.places.push(id); this.keep(); } if (id === 'cave') this.note('cave'); }
  setSeason(s: Season) { this.season = s; const p = palette(s), t = tones(s); U.uSnow.value = p.snow; U.uGrassA.value.set(p.a); U.uGrassB.value.set(p.b); N.uEarth.value.set(t.earth); N.uFall.value.set(t.fall); N.uLeaves.value = t.leaves; G.uWood.value.set(isNew() ? t.spruce : '#22361f'); if (isNew()) G.uWood.value.lerp(N.uEarth.value, 0.4).multiplyScalar(0.75); this.flora.season(s); for (const n of this.nodes) n.full = !(s === 'winter' && (n.kind === 'berries' || n.kind === 'willow')); this.nodes.forEach((n) => this.dress(n)); }
  get snowy() { return U.uSnow.value > 0.6; }
  party() { return this.duo || this.duel ? [this.denny, this.neander] : [this.me]; }
  nearest(p: Vector3, up = false, not?: Hunter): Hunter { let b = this.me, d = 1e9; for (const h of this.party()) { if (h === not || (up && h.down)) continue; const e = h.dist(p) - (h === this.me ? 2 : 0); if (e < d) { d = e; b = h; } } return b; }
  foeNear(p: Vector3, r: number) { let b: Animal | null = null, d = r; for (const a of this.animals) if (a.hostile && !a.dead) { const e = a.dist(p); if (e < d) { d = e; b = a; } } return b; }
  fireNear(p: Vector3, r: number) { return this.fires.find((f) => f.lit && Math.hypot(f.x - p.x, f.z - p.z) < r) ?? null; }
  /** Predators take turns so a pack stays readable. */
  mayStrike(a: Animal) { if (this.time - this.lastStrike < 1.5 && this.lastBy !== a) return false; this.lastStrike = this.time; this.lastBy = a; return true; }
  spawn(k: Kind, b: Brain, x: number, z: number) { const a = new Animal(k, b, x, z); this.animals.push(a); this.scene.add(a.model.root); return a; }
  remove(a: Animal) { this.scene.remove(a.model.root); this.animals = this.animals.filter((q) => q !== a); if (this.wolf === a) this.wolf = null; for (const s of this.spears) if (s.on === a) { s.on = null; s.state = 'lie'; s.pos.y = ground(s.pos.x, s.pos.z) + 0.05; } }
  /** The nearest fire an animal would mind, if one is that close. */
  heat(p: { x: number; z: number }, r: number): { x: number; z: number } | null { return this.fireNear(p as Vector3, r); }
  killed(a: Animal) { this.count('kill:' + a.kind); this.carcass(a); }
  carcass(a: Animal) { if (a.stats.meat && a.kind !== 'wolf') { const id = 'meat' + Math.random(); this.asks.push({ id, at: () => a.pos, r: 2.4 + a.stats.len, label: a.killer ? `Take what is left of the ${a.stats.name.toLowerCase()}` : `Take meat from the ${a.stats.name.toLowerCase()}`, hold: 0.9, story: true, when: () => a.dead && a.taken < 1, run: () => { { const n = Math.max(1, Math.ceil(a.stats.meat * (1 - a.taken))) + (this.has('lick') ? 2 : 0); this.save.inv.meat += n; this.count('meat', n); a.taken = 1; } audio.play('pick'); this.ui.pop('Meat taken'); this.asks = this.asks.filter((q) => q.id !== id); if (this.wolf?.brain === 'pal') this.gain('bond', 1); this.keep(); } }); } }
  jolt(v: number) { this.shake = Math.min(1.2, this.shake + v); if (v > 0.5) this.pain = Math.min(0.9, this.pain + v * 0.5); }
  addFire(x: number, z: number, temp = true) { const f = new Fire(x, z, undefined, temp); this.fires.push(f); this.scene.add(f.group); return f; }
  dropFire(f: Fire) { this.scene.remove(f.group); this.fires = this.fires.filter((q) => q !== f); }

  /* ---------- things to gather ---------- */
  private makeNodes() {
    const r = rng(808), put = (k: Node['kind'], x: number, z: number) => this.put(k, x, z, r);
    for (const [x, z] of [[-38, 14], [-33, 24], [-52, 12], [-28, 10], [-44, 32], [-22, 20]]) put('berries', x, z);
    for (const [x, z] of [[-9, -143], [10, -141], [-17, -134], [19, -131], [4, -126], [-25, -124], [28, -122], [-7, -118], [14, -112], [34, -138]]) put('wood', x, z);
    for (const [x, z] of [[116, -86], [121, -91], [114, -93]]) put('flint', x, z);
    for (const [x, z] of [[-150, 60], [-160, 48], [-14, 128], [6, 134], [44, 128], [-30, 138], [24, 122]]) put('willow', x, z);
    for (let i = 0; i < 60; i++) { const x = (r() * 2 - 1) * 210, z = (r() * 2 - 1) * 200; if (ground(x, z) < 1.4 || ground(x, z) > 24 || shore(x, z) < 9 || Math.hypot(x, z + 175) < 32) continue; put(i % 2 ? 'berries' : 'wood', x, z); }
  }
  put(kind: Node['kind'], x: number, z: number, r: () => number) {
      const m = new Mold(), g = new Group();
      if (kind === 'berries') { for (let i = 0; i < 34; i++) { const a = r() * TAU, d = 0.3 + r() * 0.3, y = 0.25 + r() * 0.5; m.add(ball(Math.sin(a) * d, y, Math.cos(a) * d, 0.042, 0.042, 0.042, 7), i % 4 ? '#b3201f' : '#d8452e'); } for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() * 0.5, y = 0.1 + r() * 0.65; m.add(spike([Math.sin(a) * d, y, Math.cos(a) * d], [Math.sin(a) * (d + 0.18), y + 0.06, Math.cos(a) * (d + 0.18)], 0.055, 0.02, 4), i % 3 ? '#4d7a34' : '#6f9440'); } }
      if (kind === 'wood') for (let i = 0; i < 7; i++) m.add(loft([[-0.62 + r() * 0.2, 0.06, 0, 0.04], [0, 0.09, 0.03, 0.05], [0.62 - r() * 0.2, 0.06, 0, 0.026]], 7, 'z'), i % 2 ? '#7a6048' : '#5a4634', [0, i * 0.045, (r() - 0.5) * 0.3], [0, (r() - 0.5) * 1.3, 0]);
      if (kind === 'flint') for (let i = 0; i < 6; i++) m.add(loft([[0, 0, 0, 0.13, 0.06], [0.02, 0.13, 0, 0.1, 0.04], [0.04, 0.26, 0.01, 0.02, 0.01]], 5), i % 2 ? '#3a3f45' : '#59616a', [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], [(r() - 0.5) * 1.4, r() * 6, (r() - 0.5) * 1.4]);
      if (kind === 'willow') for (let i = 0; i < 26; i++) { const a = r() * TAU, h = 0.8 + r() * 0.6; m.add(spike([Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1], [Math.sin(a) * 0.5, h, Math.cos(a) * 0.5], 0.022, 0.1), i % 2 ? '#a9a23f' : '#7c8f3b'); }
      g.add(m.build(0.3)); g.position.set(x, ground(x, z), z); g.rotation.y = r() * 6; this.scene.add(g); this.nodes.push({ kind, x, z, mesh: g, full: true, at: 0 });
  }
  dress(n: Node) { n.mesh.visible = n.full; }
  private gatherAsk(): Ask | null {
    const m = this.me; let b: Node | null = null, d = 2.1; for (const n of this.nodes) if (n.full) { const e = m.dist(n); if (e < d) { d = e; b = n; } } if (!b) return null; const n = b;
    const text = { berries: 'Pick berries', wood: 'Gather wood', flint: 'Take flint', willow: 'Cut young willow' }[n.kind];
    return { id: 'n' + n.x, at: () => n, r: 2.1, label: text, hold: n.kind === 'berries' ? 0 : 0.35, run: () => { n.full = false; n.at = this.time; this.dress(n); const inv = this.save.inv; if (n.kind === 'berries') inv.berries += 2; this.count(n.kind); if (n.kind === 'wood') inv.wood += this.has('hearth') ? 3 : 2; if (n.kind === 'flint') inv.stone += 1; if (n.kind === 'willow') inv.willow += 1; audio.play(n.kind === 'flint' ? 'chop' : 'pick'); this.ui.pop({ berries: '+2 berries', wood: this.has('hearth') ? '+3 wood' : '+2 wood', flint: '+1 flint', willow: '+1 willow' }[n.kind]); } };
  }
  private standing(): Ask | null {
    const m = this.me, inv = this.save.inv;
    if (this.duo && this.mate.down && m.dist(this.mate.pos) < 2.2) return { id: 'up', at: () => this.mate.pos, r: 2.2, label: `Help ${this.mate.name} up`, hold: 1.2, run: () => this.mate.revive(60) };
    const f = this.fires.find((q) => m.dist(q) < 2.6);
    if (f?.lit && inv.wood > 0 && f.fuel > 40 && m.torch < 20 && (this.save.chapter >= 5 || !!REG) && inv.meat < 1 && (this.sky.night > 0.4 || this.storyTorch)) return { id: 'torch', at: () => f, r: 2.6, label: 'Light a torch (1 wood)', hold: 0.5, run: () => { inv.wood--; m.torch = 100; this.count('torch'); audio.play('chop'); if (!this.hint.has('torch')) { this.hint.add('torch'); this.ui.tip('Hunters in the dark keep their distance from a torch. It burns out.'); } } };
    if (f && !this.frozen) {
      if (f.lit && inv.meat > 0) return { id: 'cook', at: () => f, r: 2.6, label: `Cook meat (${inv.meat})`, hold: 0.8, run: () => { inv.cooked += inv.meat; inv.meat = 0; this.count('cook'); this.gain('fire', 2); audio.play('pick'); } };
      if (inv.wood > 0 && f.fuel < 150) return { id: 'feed', at: () => f, r: 2.6, label: f.lit ? 'Feed the fire (1 wood)' : 'Light the fire (1 wood)', hold: 0.6, run: () => { inv.wood--; f.fuel += 55; this.count('feed'); this.gain('fire', 1); audio.play('chop'); } };
    }
    if (inv.wood >= 3 && !f && !m.inCave && !this.frozen && (this.warm < 60 || this.sky.night > 0.5) && !this.fireNear(m.pos, 14) && m.pos.y > 0.6 && !this.foeNear(m.pos, 20)) return { id: 'camp', at: () => m.pos, r: 1, label: 'Make a fire here (3 wood)', hold: 1.1, run: () => { inv.wood -= 3; const old = this.fires.filter((q) => q.temp && q.fuel < 5e3); if (old.length > 2) this.dropFire(old[0]); const n = this.addFire(m.pos.x + Math.sin(m.yaw) * 1.5, m.pos.z + Math.cos(m.yaw) * 1.5); n.fuel = 110; this.gain('fire', 3); audio.play('chop'); } };
    return null;
  }
  eat() {
    if (this.body.sip()) return; const i = this.save.inv, m = this.me, x = this.has('honey') ? 1.35 : 1; if (this.food > 96 && m.hp > m.maxHp - 4) { this.ui.pop('Not hungry'); return; }
    if (i.cooked) { i.cooked--; this.food += 34 * x; m.hp += 34 * x; this.warm += 6; } else if (i.berries) { i.berries--; this.body.water = Math.min(100, this.body.water + 5); this.food += 9 * x; m.hp += 7 * x; } else if (i.meat) { i.meat--; this.food += 14; m.hp += 2; } else { this.ui.pop('Nothing to eat'); return; }
    this.food = Math.min(100, this.food); m.hp = Math.min(m.maxHp, m.hp); audio.play('pick'); this.count('eat');
  }

  /* ---------- spears ---------- */
  launch(h: Hunter, at: Vector3, power: number, sure: Animal | null = null) {
    const stone = h.armed !== 'spear'; if (!stone && h.spears < 1) return; if (!stone) h.spears--;
    h.throwT = 0; h.aiming = false; audio.play('throw', h === this.me ? 1 : 0.5);
    const from = T1.set(h.pos.x + Math.sin(h.yaw) * 0.45 - Math.cos(h.yaw) * 0.25, h.pos.y + 1.55, h.pos.z + Math.cos(h.yaw) * 0.45 + Math.sin(h.yaw) * 0.25).clone();
    const d = from.distanceTo(at), v = lerp(19, 29, power), t = d / v, vel = at.clone().sub(from).divideScalar(Math.max(t, 0.02)); vel.y += 4.9 * t;
    const mesh = stone ? new Mold().add(ball(0, 0, 0, 0.055, 0.045, 0.06, 7), '#6d6a64').build(0.2) : makeSpear(); this.scene.add(mesh);
    const lv = level(this.save.skills.aim); this.spears.push({ mesh, pos: from, vel, owner: h, kind: stone ? 'stone' : 'spear', state: 'fly', t: 0, dmg: (stone ? 7 : 21) * lerp(0.55, 1, power) * (1 + lv * 0.07) * (stone ? 1 : [1, 1, 1.18, 1.42, 1.65][this.save.tier]) * (this.has('star') ? 1.12 : 1) * (this.has('balance') && !stone ? 1.15 : 1) * (1 + Object.values(this.save.lands).filter((l) => l.old === 'slain').length * 0.025), on: null, local: V(), sure });
  }
  spearOf(h: Hunter) { const s = this.spears.find((q) => q.owner === h && q.kind === 'spear' && q.state === 'lie'); return s ? s.pos : null; }
  /** Distance along a segment to a sphere, or null. */
  private pierce(a: Vector3, dir: Vector3, len: number, c: Vector3, r: number) { const o = T3.subVectors(c, a), t = o.dot(dir), q = o.lengthSq() - t * t; if (q > r * r || t < -r) return null; const e = t - Math.sqrt(r * r - q); return e > len ? null : Math.max(0, e); }
  private hitTest(a: Vector3, dir: Vector3, len: number, pad = 0): { an: Animal; head: boolean; t: number } | null {
    let best: { an: Animal; head: boolean; t: number } | null = null;
    for (const an of this.animals) {
      if (an.dead || an.brain === 'pal' || an.brain === 'hurtwolf' || an.dist(a) > len + 6) continue;
      const h = this.pierce(a, dir, len, an.model.headPos(T2), an.stats.head + pad); if (h !== null && (!best || h - 0.35 < best.t)) best = { an, head: true, t: h };
      for (const c of an.bodies()) { const b = this.pierce(a, dir, len, c, an.stats.body + pad); if (b !== null && (!best || b < best.t - (best.an === an && best.head ? 0.55 : 0))) best = { an, head: false, t: b }; }
    }
    return best;
  }
  private strikeHit(an: Animal, head: boolean, dmg: number, by: Hunter) {
    const s = this.save.skills, hl = level(s.head); let d = head ? dmg * (2.3 + hl * 0.2 + (this.has('ochre') ? 0.3 : 0)) : dmg; if (an.open) d *= 1.3; if (an.stats.len > 0.7 && this.has('bones')) d *= 1.2; if (by === this.me && this.edge > 0) { d *= 1.5; this.edge = 0; } if (head) this.count('head'); this.count('hit'); if (an.stats.hp > 1e6) this.count('mammoth'); an.hurt(d, head, by, this);
    if (head) { this.ui.pop('Head', true); this.shake += 0.12; if (by === this.me) this.gain('head', 2); } else if (by === this.me && !an.dead && an.stats.hp < 1e6 && !this.hint.has('hide')) { this.hint.add('hide'); this.ui.tip('The hide turns most of it. <b>The head</b> takes far more harm.'); }
    if (by === this.me && by.armed === 'spear') this.gain('aim', 1);
  }
  private fly(dt: number) {
    for (const s of this.spears.slice()) {
      s.t += dt;
      if (s.state === 'fly') {
        const step = s.vel.length() * dt, dir = T1.copy(s.vel).normalize().clone(); const h = this.hitTest(s.pos, dir, step, s.owner === this.me ? 0.05 : 0.1);
        if (h) {
          s.pos.addScaledVector(dir, h.t + 0.1); this.strikeHit(h.an, h.head || s.sure === h.an, s.dmg, s.owner);
          if (s.kind === 'stone') { this.scene.remove(s.mesh); this.spears.splice(this.spears.indexOf(s), 1); continue; }
          s.state = 'stuck'; s.on = h.an; s.t = 0; s.local.copy(s.pos).sub(h.an.pos).applyAxisAngle(T2.set(0, 1, 0), -h.an.yaw); s.vel.copy(dir).applyAxisAngle(T2, -h.an.yaw);
        } else {
          s.pos.addScaledVector(s.vel, dt); s.vel.y -= 9.8 * dt; const y = ground(s.pos.x, s.pos.z);
          if (s.pos.y < y + 0.02 || s.t > 5) { s.state = 'lie'; s.t = 0; s.pos.y = Math.max(y, -0.4) + 0.42; audio.play('ground', near(s.pos.distanceTo(this.me.pos), 50)); this.fx.puff(T2.copy(s.pos).setY(y), this.snowy ? '#eef3f8' : '#8d7a58', 5, 1); if (s.kind === 'stone') { this.scene.remove(s.mesh); this.spears.splice(this.spears.indexOf(s), 1); continue; } }
        }
        s.mesh.quaternion.setFromUnitVectors(T2.set(0, 1, 0), T3.copy(s.vel).normalize()); s.mesh.position.copy(s.pos);
      } else if (s.state === 'stuck' && s.on) {
        s.mesh.position.copy(s.local).applyAxisAngle(T2.set(0, 1, 0), s.on.yaw).add(s.on.pos); s.mesh.quaternion.setFromUnitVectors(T2, T3.copy(s.vel).applyAxisAngle(T2.set(0, 1, 0), s.on.yaw).normalize()); T2.set(0, 1, 0); s.pos.copy(s.mesh.position);
        if (s.t > 1.8 || s.on.dead) { s.state = 'lie'; s.t = 0; s.on = null; s.pos.y = ground(s.pos.x, s.pos.z) + 0.08; s.mesh.quaternion.setFromUnitVectors(T2.set(0, 1, 0), T3.set(Math.sin(s.t + s.pos.x), 0.05, Math.cos(s.pos.x)).normalize()); s.mesh.position.copy(s.pos); }
      } else {
        for (const h of [s.owner, this.me]) if (!h.down && h.dist(s.pos) < 1.7 && s.t > 0.25) { s.t = 99; if (h === this.me) audio.play('pick'); break; }
        if (s.t > (s.owner === this.me ? 24 : 9)) { s.owner.spears = Math.min(s.owner.quiver, s.owner.spears + 1); this.scene.remove(s.mesh); this.spears.splice(this.spears.indexOf(s), 1); }
      }
    }
  }

  /* ---------- the player ---------- */
  private player(dt: number) {
    const i = this.input, m = this.me, c = this.cam; const fine = m.aiming ? 0.5 : 1, sens = 0.0024 * fine;
    c.yaw -= i.look.x * sens; c.pitch = clamp(c.pitch + i.look.y * sens * 0.85, -0.72, 1.05);
    if (this.cam.cut || this.frozen || m.down || this.ui.open) { m.aiming = false; this.pressT = -1; if (!m.goal && !this.auto) m.move(dt, m.yaw, 0, this); if (m.goal) { const d = m.dist(m.goal); if (d < (m.goal.r ?? 0.5)) { m.goal = null; if (m.face) m.yaw = m.yawTo(m.face); } else m.move(dt, m.yawTo(m.goal), Math.min(m.goal.run ? 5 : 1.9, 0.5 + d), this); } return; }
    const st = i.stick, mag = Math.hypot(st.x, st.y), heading = c.yaw + Math.atan2(-st.x, -st.y);
    if (i.hit('crouch')) m.crouch = !m.crouch;
    if (i.hit('dodge') && !m.busy) { m.crouch = false; m.startDodge(mag > 0.2 ? heading : m.yaw + Math.PI); }
    if (i.hit('jump') && m.jump()) { this.count('jump'); if (this.duo && this.mate.mode === 'follow' && !this.mate.goal && this.mate.speed > 2.4 && this.mate.dist(m.pos) < 9) this.mate.hopIn = 0.28; }
    if (i.hit('eat')) this.eat(); if (i.hit('swap')) this.swap(); if (i.hit('call')) this.call();
    if (this.pointing && i.is('point')) { m.pose.point = -c.pitch * 0.4; m.yaw = c.yaw; this.pointed += dt; } else { m.pose.point = null; this.pointed = 0; }
    // One button: a tap jabs, holding settles the arm, letting go throws.
    const can = !m.busy && !m.swim && !m.deck && m.throwT > 0.5 && m.jabT > 0.42 && !this.pointing;
    if (i.hit('attack') && can) { if (m.aiming) this.loose(); else this.pressT = 0; }
    if (this.pressT >= 0) { this.pressT += dt; if (i.let('attack') || !i.is('attack')) { if (m.aiming) this.loose(); else this.jab(); this.pressT = -1; } }
    const want = (i.is('aim') || this.pressT > 0.17) && can; const armed = m.armed !== 'spear' || m.spears > 0;
    if (want && !armed && this.pressT > 0.17 && this.pressT - dt <= 0.17) this.ui.pop('Your spear is out there');
    m.aiming = want && armed; if (m.aiming) { m.drawn = true; m.crouch &&= mag < 0.5; }
    if (m.busy) return;
    if (this.raft.on) { const hard = mag > 0.05 && (i.is('run') || (i.touch && mag > 0.93)) && !this.body.winded; if (hard) this.body.paddle(dt); this.sprinting = hard; this.raft.steer(dt, heading, m.aiming ? 0 : mag * (hard ? 4.8 : 3.4)); return; }
    const swift = (this.has('arch') ? 1.09 : 1) * (this.has('sand') ? 1.08 : 1); const run = mag > 0.05 && !m.aiming && !m.crouch && (i.is('run') || (i.touch && mag > 0.93));
    if (m.aiming) { m.yaw = c.yaw; m.aimPitch = -c.pitch + 0.05; m.move(dt, heading, mag * 1.7, this); }
    else m.move(dt, mag > 0.05 ? heading : m.yaw, mag * (m.crouch ? 1.5 : run ? this.body.sprint(dt, swift) : 2.8), this); if (!run) this.body.rest(); this.sprinting = run && m.speed > 3;
    if (run && !this.input.touch) this.food -= dt * 0.035;
    if (m.aiming) this.aim(); else this.ui.reticle(false, 0, 0, 0, '');
  }
  private get steady() { return clamp((this.me.aimT - 0.1) / 0.75); }
  private aim() {
    const m = this.me, lv = level(this.save.skills.aim), sway = (0.0095 - lv * 0.0014) * (m.speed > 0.3 ? 1.9 : 1) * lerp(2.1, 0.7, this.steady) * (this.warm < 25 ? 1.8 : 1) * this.hurt.shaky * (this.has('song') ? 0.55 : 1), t = this.time;
    const ax = noise(t * 1.1, 3) * sway, ay = noise(9, t * 1.2) * sway;
    const q = this.cam3.quaternion, dir = V().set(0, 0, -1).applyQuaternion(q), rt = V().set(1, 0, 0).applyQuaternion(q), up = V().set(0, 1, 0).applyQuaternion(q); dir.addScaledVector(rt, ax * 2).addScaledVector(up, ay * 2).normalize();
    const o = this.cam3.position, h = this.hitTest(o, dir, 75, this.input.touch ? 0.16 : 0.04); let d = 60;
    if (h) { d = h.t + (h.head ? h.an.stats.head : h.an.stats.body) * 0.5; if (h.head) { this.aimPos.copy(o).addScaledVector(dir, d); this.aimPos.lerp(h.an.model.headPos(T1), 0.45); } else this.aimPos.copy(o).addScaledVector(dir, d); this.aimPos.addScaledVector(h.an.vel, (m.dist(h.an.pos) / 27) * 0.85); }
    else { for (let s = 3; s < 60; s += 0.7) { T1.copy(o).addScaledVector(dir, s); if (T1.y < ground(T1.x, T1.z)) { d = s; break; } } this.aimPos.copy(o).addScaledVector(dir, d); }
    this.hot = h ? (h.head ? 'head' : 'body') : ''; const px = innerHeight / 2 / Math.tan((this.cam3.fov * Math.PI) / 360);
    this.ui.reticle(true, ax * 2 * px, -ay * 2 * px, 1 - this.steady, this.hot);
  }
  private loose() { const m = this.me; this.aim(); m.yaw = m.yawTo(this.aimPos); this.launch(m, this.aimPos.clone(), this.steady); this.ui.reticle(false, 0, 0, 0, ''); }
  private jab() {
    const m = this.me; if (m.jabT < 0.45) return; m.jabT = 0; m.drawn = true; audio.play('throw', 0.5); const spear = m.armed === 'spear' && m.spears > 0;
    let best: Animal | null = null, bd = spear ? 2.9 : 1.9; for (const a of this.animals) { if (a.dead || a.brain === 'pal' || a.brain === 'hurtwolf') continue; const d = a.dist(m.pos) - a.stats.len; if (d < bd) { bd = d; best = a; } }
    if (best) { m.yaw = m.yawTo(best.pos); const head = best.model.headPos().distanceTo(m.chest()) < (spear ? 2.0 : 1.2) + best.stats.head && best.open; this.strikeHit(best, head, spear ? 11 * [1, 1, 1.18, 1.42, 1.65][this.save.tier] : 5, m); }
  }
  swap() { if (!this.duo || this.mate.down || this.frozen) return; const o = this.me; this.me = this.mate; this.mate = o; o.mode = 'follow'; o.aiming = false; o.crouch = false; o.goal = null; this.me.goal = null; this.me.pose = {}; o.pose = {}; this.cam.yaw = this.me.yaw; this.ui.pop(this.me.name); audio.play('ui'); }
  /** Language made useful: name what you are looking at and your friends act on it. */
  call() {
    const w = this.save.words; if (this.callT > 0) { this.ui.pop('Wait a breath'); return; } if (!this.duo && !this.wolf) return; this.count('call');
    const q = this.cam3.quaternion, dir = V().set(0, 0, -1).applyQuaternion(q); let b: Animal | null = null, s = 0.93;
    for (const a of this.animals) { if (a.dead || a.brain === 'pal' || a.brain === 'hurtwolf' || a.brain === 'gentle' || a.dist(this.me.pos) > 46) continue; const c = a.chest().sub(this.cam3.position).normalize().dot(dir); if (c > s) { s = c; b = a; } } b ??= this.foeNear(this.me.pos, 26);
    const p = this.me.pitch, lv = level(this.save.skills.tongue);
    if (b && w.spear) { audio.speak(w.spear, p); this.ui.pop(w.spear + '!'); if (this.duo && !this.mate.down) this.mate.strike = b; if (this.wolf?.brain === 'pal') this.wolf.quarry = b; this.callT = (9 - lv * 1.1) * (this.has('horn') ? 0.6 : 1); if (b.hostile || b.brain === 'prey') this.gain('tongue', 1); }
    else if (w.friend) { audio.speak(w.friend, p); this.ui.pop(w.friend + '!'); this.mate.strike = null; if (this.wolf) this.wolf.quarry = null; if (this.duo && this.mate.dist(this.me.pos) > 14) { this.mate.goal = { x: this.me.pos.x, z: this.me.pos.z, run: true, r: 3 }; } this.callT = 1.6; }
    else { audio.speak('hoa', p); this.callT = 1.5; }
  }

  /* ---------- survival ---------- */
  private live(dt: number) {
    const m = this.me, hf = this.fireNear(m.pos, 5.2 + level(this.save.skills.fire) * 0.5);
    if (!this.frozen && !this.cam.cut) {
      this.food = Math.max(0, this.food - dt * 0.095 * (this.has('fat') ? 0.65 : 1)); this.body.live(dt, this.sprinting); this.sprinting = false; const chill = SEASONS[this.season].cold * 1.15 + this.sky.night * 0.35 + this.sky.storm * 0.95 + (m.swim ? (this.has('otter') ? 1.6 : 3) : m.pos.y < 0 && !this.has('otter') ? 0.9 : 0);
      this.warm = clamp(this.warm + dt * (hf ? 9 : m.inCave ? 0.8 - chill * 0.35 : chill < 0.2 ? 2.2 : -chill * 0.5 * (this.save.cloak ? 0.42 : 1) * (this.has('spring') ? 0.75 : 1) * (this.has('boots') ? 0.68 : 1) * (this.has('needle') ? 0.68 : 1) * (m.torch > 0 ? 0.6 : 1)), 0, 100);
      if (this.food <= 0 || this.warm <= 0 || this.body.water <= 0) m.hp = Math.max(0, m.hp - dt * (this.warm <= 0 ? 1.6 : 0.8)); if (m.hp <= 0 && !m.down) { m.down = true; m.downT = 0; }
      if (this.food > 30 && this.warm > 25 && this.body.water > 20 && !this.foeNear(m.pos, 25)) for (const h of this.party()) if (!h.down) h.hp = Math.min(h.maxHp, h.hp + dt * (this.has('tea') ? 3.8 : 1.9));
      if (this.warm < 28 && !this.hint.has('cold')) { this.hint.add('cold'); this.ui.tip('You are freezing. Get to a fire, or make one with 3 wood.'); }
      if (this.food < 25 && !this.hint.has('food')) { this.hint.add('food'); this.ui.tip('You are hungry. Eat berries or cooked meat.'); }
    }
    if (m.down && !this.wiping) {
      if (this.duo && !this.mate.down) { if (m.downT > 1.1) { const o = this.me; this.me = this.mate; this.mate = o; o.mode = 'follow'; this.me.goal = null; this.cam.yaw = this.me.yaw; this.ui.tip(`${o.name} is down. You are ${this.me.name} now. Stand close and hold ${this.input.touch ? 'the prompt' : 'E'} to help them up.`); } }
      else if (m.downT > 1.4) { this.wiping = true; if (this.onWipe) this.onWipe(); else void this.story.wipe(); }
    }
  }
  /** Outside the story, the valley fills itself. */
  private wilds(dt: number) {
    if (!this.wild) return; this.wildT -= dt; if (this.wildT > 0) return; this.wildT = 14; const m = this.me.pos;
    for (const a of this.animals.slice()) if (a.wild ? a.dist(m) > 150 && (!a.hostile || a.brain === 'predator') : REG && a.dist(m) > 220 && (a.brain === 'prey' || a.brain === 'predator')) this.remove(a); else if (a.dead && a.deadT > 90 && a.dist(m) > 40) this.remove(a);
    const count = (b: Brain) => this.animals.filter((a) => a.brain === b && !a.dead).length, spot = (lo: number, hi: number) => { for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, d = lo + Math.random() * (hi - lo), x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; const L = LIMIT * 0.8, h = bed(x, z); if (Math.abs(x) < L && Math.abs(z) < L && h > (REG?.ice ? -9 : 1.2) && h < (REG?.line ?? 26) && slope(x, z) < 0.7 && (REG ? !this.trip?.near(x, z, 60) : Math.hypot(x, z + 175) > 45)) return { x, z }; } return null; };
    this.life.populate(count, spot);
    for (const n of this.nodes) if (!n.full && (this.time - n.at > 200 || (this.time - n.at > 60 && !this.nodes.some((q) => q.full && q.kind === n.kind))) && !(this.season === 'winter' && (n.kind === 'berries' || n.kind === 'willow')) && this.me.dist(n) > (this.time - n.at > 200 && this.nodes.some((q) => q.full && q.kind === n.kind) ? 40 : 14)) { n.full = true; this.dress(n); }
  }

  /* ---------- camera ---------- */
  private camera(dt: number) {
    const c = this.cam, m = this.me, k = this.cam3; let fov = 60; this.shake = damp(this.shake, 0, 5, dt); this.pain = damp(this.pain, 0, 1.6, dt);
    if (c.cut) {
      const q = c.cut; q.t += dt; const t = smooth(0, 1, clamp(q.t / q.d)); k.position.lerpVectors(q.a, q.b, t); k.position.y = Math.max(k.position.y, seen(k.position.x, k.position.z) + 0.35); k.lookAt(T1.copy(q.la()).lerp(q.lb(), t)); fov = q.fov;
    } else if (!this.running) { const t = this.time * 0.045; k.position.set(-6.6 + Math.sin(t) * 1.2, ground(-6, -137) + 1.4, -137.2 + Math.cos(t) * 0.6); k.lookAt(3.6, ground(0, -150) + 2.4, -155); fov = 50; }
    else {
      const aim = m.aiming ? 1 : 0; c.dist = damp(c.dist, aim ? 2.15 : m.inCave ? 3.1 : m.speed > 4 ? 5 : 4.3, 7, dt); fov = aim ? 43 : 60 + m.speed * 0.7;
      const fwd = T1.set(Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)).clone(), rt = T2.set(-Math.cos(c.yaw), 0, Math.sin(c.yaw)).clone();
      const pv = V().copy(m.pos); pv.y += (m.crouch ? 1.15 : 1.5) + m.lift * 0.55; const side = aim ? 0.62 : 0.32; pv.addScaledVector(rt, side); if (caveSolid(pv)) pv.addScaledVector(rt, -side);
      let d = c.dist; const o = T3; for (let s = 0.4; s <= c.dist; s += 0.2) { o.copy(pv).addScaledVector(fwd, -s); if (caveSolid(o)) { d = Math.max(0.5, s - 0.35); break; } }
      o.copy(pv).addScaledVector(fwd, -d); const gy = seen(o.x, o.z) + 0.35; if (o.y < gy) o.y = gy; k.position.lerp(o, 1 - Math.exp(-dt * (this.auto ? 6 : 24)));
      if (k.position.distanceTo(o) > 9) k.position.copy(o); k.lookAt(o.copy(pv).addScaledVector(fwd, 12));
    }
    if (this.shake > 0.01) { const s = this.shake * 0.12, t = this.time * 31; k.position.x += noise(t, 1) * s; k.position.y += noise(2, t) * s; k.rotation.z += noise(t, 5) * s * 0.25; }
    this.fill.intensity = damp(this.fill.intensity, c.cut ? 5.5 : 0, 5, dt); this.fill.position.copy(k.position).y += 0.7;
    k.fov = c.cut || !this.running ? fov : damp(k.fov, fov, 9, dt); k.updateProjectionMatrix(); k.updateMatrixWorld();
  }
  /** Seconds of play so far. */
  get clockwork() { return this.time; }
  /** What is too far off to see well is drawn simply, or not at all. */
  private thin(e: Vector3) {
    const zoom = 60 / this.cam3.fov, near = (this.low ? 13 : 30) * zoom, reach = this.low ? 48 : 95; const away = (h: Hunter) => Math.hypot(h.pos.x - e.x, h.pos.z - e.z), all = [this.denny, this.neander, ...this.extras]; /* Round a full fire a phone draws the nearest few finely, and the rest a little sooner in the plain body. */ const cut = this.low && all.length > 7 ? Math.max((this.trip ? 3.6 : 5) * zoom, Math.min(near, all.map(away).sort((p, q) => p - q)[this.trip ? 2 : 5])) : near; for (const h of all) h.model.detail(h !== this.me && away(h) > cut);
    for (const n of this.nodes) n.mesh.visible = n.full && (n.x - e.x) ** 2 + (n.z - e.z) ** 2 < reach * reach;
  }
  screen(p: { x: number; z: number; y?: number }, up: number) { const v = T1.set(p.x, (p.y ?? ground(p.x, p.z)) + up, p.z).project(this.cam3); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, behind: v.z > 1 }; }
  private guide() {
    const t = !this.frozen && !this.cam.cut ? this.target?.() ?? null : null; this.beam.visible = !!t;
    if (t) { const d = this.me.dist(t); this.beam.position.set(t.x, ground(t.x, t.z), t.z); (this.beam.material as unknown as { uniforms: { a: { value: number } } }).uniforms.a.value = clamp((d - 2) / 8) * lerp(1, 0.75, this.sky.night); this.ui.mark('mark', d > 3 ? this.screen(t, 2.3) : null, `${Math.round(d)} paces`); } else this.ui.mark('mark', null, '');
    const s = this.me.armed === 'spear' && this.me.spears === 0 && !this.cam.cut ? this.spearOf(this.me) : null; this.ui.mark('smark', s ? this.screen({ x: s.x, y: s.y, z: s.z }, 0.7) : null, 'Your spear');
  }

  toggleBook() { if (this.ui.open === 'book') { this.ui.closeBook(); } else if (!this.ui.open && this.running) { document.exitPointerLock?.(); this.ui.book(); } }
  get paused() { return this.ui.open === 'book'; }

  /** Wonders and cairns: found by walking up to them, at any time. */
  private discover() {
    if (this.frozen || this.cam.cut || !this.running || this.story.his.on) return; const m = this.me, s = this.save; if (REG) { this.birds.at = this.trip?.discover() ?? null; return; } let near1: { x: number; z: number } | null = null, d = 210;
    for (const [id, w] of Object.entries(WONDERS)) { if (s.wonders.includes(id)) continue; const e = m.dist(w); if (e < 8.5) { s.wonders.push(id); audio.play('found'); this.ui.found(w.name, w.line, w.perk); this.gain('track', 3); this.keep(); return; } if (e < d) { d = e; near1 = w; } }
    this.birds.at = s.chapter >= 3 ? near1 : null;
    if (s.chapter >= 3) CAIRNS.forEach((c, i) => { if (!s.cairns.includes(i) && m.dist(c) < 2.6) { s.cairns.push(i); audio.play('found'); for (const h of [this.denny, this.neander]) { h.maxHp += 3; h.hp = Math.min(h.maxHp, h.hp + 30); } this.count('cairn'); this.ui.found(`Cairn ${s.cairns.length} of ${CAIRNS.length}`, c.t, 'You are both a little stronger for finding it.'); this.keep(); } });
  }

  step(dt: number) {
    this.input.poll(); if (this.input.hit('journal') || (this.input.hit('pause') && this.running)) this.toggleBook();
    if (this.paused) { this.input.active = false; this.input.flush(); return; }
    this.time += dt; U.uTime.value = this.time; U.uWind.value = 0.35 + this.sky.storm * 1.1 + Math.sin(this.time * 0.2) * 0.1; this.callT -= dt; this.wind.update(dt);
    this.input.active = this.running && !this.ui.open;
    if (this.clock) this.sky.hour = (this.sky.hour + dt * 0.028 * (this.sky.night > 0.5 ? 1.8 : 1)) % 24;
    this.clear -= dt; this.edge -= dt; if (this.running) this.player(dt);
    this.denny.update(dt, this); if (this.neander.model.root.visible) this.neander.update(dt, this); for (const e of this.extras) e.update(dt, this); this.village.update(dt); this.people.update(dt); for (const a of this.animals.slice()) a.update(dt, this); if (this.running && !this.frozen) this.life.update(dt); this.habits.update(dt);
    // Big animals shove; nobody stands inside a mammoth.
    for (const a of this.animals) if (!a.dead && a.stats.len > 0.7) for (const h of this.party()) for (const b of a.bodies()) { const dx = h.pos.x - b.x, dz = h.pos.z - b.z, d = Math.hypot(dx, dz), r = a.stats.body + 0.3; if (d < r && d > 0.01) { h.pos.x = b.x + (dx / d) * r; h.pos.z = b.z + (dz / d) * r; } }
    this.raft.update(); this.scene.updateMatrixWorld(); this.fly(dt);
    if (this.running) {
      this.asking = null;
      if (!this.frozen && !this.cam.cut && !this.me.down && !this.ui.open) {
        let d = 1e9; for (const a of this.asks) { const e = this.me.dist(a.at()); if (e < a.r && (!a.when || a.when()) && e - (a.story ? 1 : 0) < d) { d = e - (a.story ? 1 : 0); this.asking = a; } } if (!this.asking) { const st = this.standing(), ga = this.gatherAsk(); this.asking = this.raft.on ? this.raft.ask() : st?.id === 'up' ? st : ga ?? st ?? this.raft.ask() ?? this.body.ask(); }
        const a = this.asking; if (a && this.input.is('use')) { if (this.input.hit('use')) this.askT = 0.001; if (this.askT > 0) { this.askT += a.hold ? dt / a.hold : 1; if (this.askT >= 1) { this.askT = 0; a.run(); } } } else this.askT = 0;
        this.me.pose.reach = this.askT > 0 && !!a?.hold;
      } else this.me.pose.reach = false;
      this.live(dt); this.discover(); this.wilds(dt); this.road.update(dt); this.hurt.update(dt); this.burn.update(dt); this.gap.update(dt); this.story.update(dt);
    }
    const keep = 1 - level(this.save.skills.fire) * 0.1; for (const f of this.fires) { f.update(dt, this.fx, keep * (f.temp && f.lit ? this.wind.eats(f) : 1)); if (!this.me.inCave) f.light.intensity *= 0.42 + 0.58 * this.sky.night; } this.fx.mood(this.season === 'autumn', this.sky.night, this.season === 'winter' || this.me.inCave ? 0 : 1 - this.sky.storm); this.fx.update(dt); this.birds.update(this.time, dt);
    this.camera(dt); const e = this.cam3.position; U.uEye.value.copy(e); this.flora.cull(e, this.low ? 0.72 : 1, this.cam3); if (this.soil.userData.cliffs) cullCliffs(this.soil.userData.cliffs, e); this.pickups(e); this.thin(e); this.sky.update(dt, e, this.cam.cut ? this.cam.cut.la() : this.running ? this.me.pos : T1.set(0, 11, -148), this.me.inCave ? 1 : 0); this.guide();
    const fd = this.fires.reduce((m, f) => (f.lit ? Math.min(m, Math.hypot(f.x - e.x, f.z - e.z)) : m), 99), foe = this.running ? this.foeNear(this.me.pos, 45) : null;
    if (this.time - this.shoreT > 0.5) { this.shoreT = this.time; this.shoreD = shore(e.x, e.z); } audio.ambient(this.time, this.sky.storm, near(fd, 14), REG?.ice ? 0 : near(this.shoreD, 42), foe ? 1 : 0); audio.watch(this); this.ui.update(dt); this.input.flush();
  }
  frame(dt: number) { this.slow = damp(this.slow, this.clear > 0 ? 0.3 : 1, 12, dt); this.step(dt * this.slow); if (this.clear > 0) this.clear -= dt * (1 - this.slow); this.gl.render(this.scene, this.cam3); if (look.q > 0 && this.running && !this.frozen) { this.slowFrames = dt > 0.036 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1); if (this.slowFrames > 90) { this.slowFrames = 0; this.quality((look.q - 1) as 0 | 1, true); } } }
  /** Coin a word: gesture, choose a sound, both say it, and it goes on the wall. */
  async coin(id: string) {
    document.exitPointerLock?.(); this.input.clear(); const s = await this.ui.coin(id); this.save.words[id] = s; this.wall.paint(id); this.gain('tongue', 2); this.keep();
    audio.speak(s, this.denny.pitch); this.ui.pop(s); return s;
  }
  word(id: string) { return this.save.words[id] ?? WORDS[id].sounds[0]; }
}
