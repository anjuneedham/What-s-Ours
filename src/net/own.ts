import type { Animal } from '../actors/animal';
import type { Hunter } from '../actors/hunter';
import { KIN } from '../game/acts';
import type { Ask, Game } from '../game/game';
import type { Fire } from '../world/fx';
import type { Save } from '../game/state';
import { chose, prop } from '../game/threads';
import { Mold, ball, loft } from '../actors/mold';
import { P } from '../world/places';
import { REG, ground, riverZ } from '../world/terrain';

export type XZ = { x: number; z: number };
export interface Sheet { goal: string; sub: string; say: string; card: [string, string, boolean] }
/** What the first player's game lends this part: sounds and small notices that only the second player gets. */
export interface Out { sound: (k: string, v?: number) => void; word: (w: string, p: number) => void; pop: (t: string) => void; tip: (t: string, s?: number) => void; note: (t: string) => void; dirty: () => void }

/** Their camp, the first summer: far enough from the hill that neither can walk into the other by chance. */
export const CAMP0 = { x: -128, z: 100 };
const LAIN = { x: 82, z: -96 }, SEAT = { x: 1.75, z: -172.4 };
const none = (): Save['inv'] => ({ wood: 0, meat: 0, cooked: 0, berries: 0, stone: 0, willow: 0, water: 2 });

/**
 * Neander's own thread. While the story is with Denny alone, the second player has a day of his own: his family, the lost
 * tooth, the snow, his ribs. It runs beside the chapter in the same world, with its own bag, goals and words, and it never
 * holds the chapter up: whatever he is doing, he puts it down when the story needs him.
 * Everything said here about the people is invented for this game.
 */
export class Own {
  on = ''; /** He has fallen, and can only answer. */ fallen = false; /** Hands free to walk about. */ ctl = true;
  inv = none(); tally: Record<string, number> = {}; food = 85; water = 85; warm = 90; fade = 0; asks: Ask[] = [];
  sheet: Sheet = { goal: '', sub: '', say: '', card: ['', '', false] }; at: (() => XZ | null) | null = null; private last: XZ | null = null;
  private time = 0; private waits: { f: () => boolean; res: () => void }[] = []; private ticks: ((dt: number) => boolean | void)[] = []; private sayT = 0; private n = 0; private done = new Set<string>(); private tok = -1; private kin: Hunter[] = []; private fire: Fire | null = null; private mine: Animal[] = []; private called = 0; private cool = 0; private lame = 1;
  /** Played alone, with no second player: begun and ended by game/his.ts. */
  solo = false; titled = 'The same day, on the other side of the valley';
  constructor(private g: Game, private out: Out) {}

  /* ---------- small tools, like the story's own ---------- */
  /** A new page: anything still waiting on the old one is simply never finished. */
  private until(f: () => boolean) { return new Promise<void>((res) => this.waits.push({ f, res })); }
  private wait(s: number) { const t = this.time + s; return this.until(() => this.time >= t); }
  private every(f: (dt: number) => boolean | void) { this.ticks.push(f); }
  private goal(goal: string, sub = '', at: XZ | (() => XZ | null) | null = null) { this.sheet.goal = goal; this.sheet.sub = sub; this.at = typeof at === 'function' ? at : at ? () => at : null; this.out.dirty(); }
  say(t: string) { this.sheet.say = `<em>${t}</em>`; this.sayT = 2.4 + t.length * 0.055; this.out.dirty(); }
  private async tell(...L: string[]) { for (const t of L) { this.say(t); await this.wait(2.2 + t.length * 0.055); } }
  private async reach(p: XZ | (() => XZ), r: number, t: string, sub = '', stop = () => false) { const f = typeof p === 'function' ? p : () => p; this.goal(t, sub, f); await this.until(() => stop() || (this.g.neander.dist(f()) < r && !this.g.neander.down)); this.goal(''); }
  private async act(t: string, label: string, p: XZ | (() => XZ), r = 2.6, hold = 0.8, sub = '', stop = () => false) {
    const f = typeof p === 'function' ? p : () => p, id = 'own' + this.n++; let did = false; this.goal(t, sub, f); this.asks.push({ id, at: f, r, label, hold, story: true, run: () => { did = true; this.out.sound('pick'); } });
    await this.until(() => did || stop()); this.asks = this.asks.filter((a) => a.id !== id); this.goal(''); return did;
  }
  private node(kind: string) { return () => { let b: XZ | null = null, d = 1e9; for (const n of this.g.nodes) if (n.full && n.kind === kind) { const e = this.g.neander.dist(n); if (e < d) { d = e; b = n; } } return b; }; }
  private async more(key: string, n: number, t: string, sub: string, at: () => XZ | null, stop = () => false) { const s = this.tally[key] ?? 0, c = () => Math.min(n, (this.tally[key] ?? 0) - s); let last = -1; await this.until(() => { if (c() !== last) { last = c(); this.goal(n > 1 ? `${t} (${last} of ${n})` : t, sub, at); } return c() >= n || stop(); }); this.goal(''); }
  private spawn(k: Animal['kind'], b: Animal['brain'], x: number, z: number) { const a = this.g.spawn(k, b, x, z); this.mine.push(a); return a; }
  private gone(a: Animal) { return a.dead || !this.g.animals.includes(a); }

  /* ---------- beginning and ending ---------- */
  /** Which part he could be playing just now, if any. */
  private due(): string {
    const g = this.g, n = g.neander, c = g.save.chapter; if (this.solo || REG || g.save.day || !g.running || g.frozen || g.cam.cut || g.duel || g.wiping) return '';
    if (c === 0) return 'family'; if (c === 1 && !g.duo && n.mode === 'none') return 'tooth'; if (c === 6 && !g.duo && n.down && n.crowd) return 'snow';
    if (c === 15 && !g.duo && n.mode === 'none' && n.pose.sit) return 'ribs'; if (c === 22 && g.duo && n.mode === 'none') return 'horn'; return '';
  }
  step(dt: number, here: boolean) {
    const g = this.g, n = g.neander; if (g.story.tok !== this.tok) { if (this.on) this.end(); this.tok = g.story.tok; this.done.clear(); } if (!here) { if (this.on) { const was = this.on; this.end(); this.done.delete(was); } return; }
    if (!this.on) { const d = this.due(); if (d && !this.done.has(d)) this.begin(d); if (!this.on) return; }
    if (this.on === 'horn' && n.goal) { this.end(); return; }
    this.time += dt; if (this.sayT > 0 && (this.sayT -= dt) <= 0) { this.sheet.say = ''; this.out.dirty(); } this.called -= dt; this.cool -= dt;
    // Whatever the chapter does with everybody at once, he stays where his own day has him.
    if (this.last && n.dist(this.last) > 14) { const y = n.yaw; n.put(this.last.x, this.last.z, y); } this.last = { x: n.pos.x, z: n.pos.z };
    this.food = Math.max(18, this.food - dt * 0.09); this.water = Math.max(25, this.water - dt * 0.1); n.lame = this.lame; if (n.down && !this.fallen && n.downT > 2.6) { n.revive(60); this.say(this.on === 'family' ? 'Somebody very big picks him up by the back of his coat, and puts him down again the right way up.' : 'Not here, he tells himself. He gets up.'); }
    for (const t of this.ticks.slice()) if (t(dt) === true) this.ticks = this.ticks.filter((q) => q !== t); const due = this.waits.filter((w) => w.f()); if (due.length) { this.waits = this.waits.filter((w) => !due.includes(w)); due.forEach((w) => w.res()); }
  }
  begin(k: string): Promise<void> {
    const g = this.g, n = g.neander; this.on = k; this.done.add(k); this.inv = none(); this.tally = {}; this.food = this.water = 85; this.warm = 90; this.ctl = true; this.fallen = false; this.lame = 1; this.last = null; this.called = 0; this.asks = []; this.waits = []; this.ticks = []; this.sheet = { goal: '', sub: '', say: '', card: ['', '', false] };
    n.model.root.visible = true; n.crowd = false; n.down = false; n.pose = {}; n.goal = null; n.face = null; n.mode = 'stay'; n.armed = 'spear'; n.quiver = Math.max(1, g.save.quiver); n.spears = n.quiver; this.out.dirty();
    const day = { family: () => this.family(), tooth: () => this.tooth(), snow: () => this.snow(), ribs: () => this.ribs(), horn: () => this.horn() }[k]!(); return k === 'snow' && this.solo ? new Promise<void>((res) => (this.arrive = res)) : day;
  }
  /** Alone, his snow is over when she gets to him. */
  arrive: () => void = () => {};
  /** His people, on their way. */
  onward() { for (const h of this.kin) h.goal = { x: h.pos.x + 70, z: h.pos.z - 8 }; }
  /** The story wants him back, or his player has gone. */
  end() {
    const g = this.g, n = g.neander, k = this.on; if (!k) return; this.on = ''; this.waits = []; this.ticks = []; this.asks = []; this.fade = 0; this.last = null; n.lame = 1; n.torch = 0; n.crouch = n.aiming = false; n.hp = Math.max(n.hp, n.maxHp * 0.7); if (n.down && !this.fallen) n.down = false;
    for (const a of this.mine) if (!a.dead) g.remove(a); this.mine = []; if (this.fire) g.dropFire(this.fire); this.fire = null;
    if (k === 'family') { n.mode = 'none'; this.sendHome(); }
    if (k === 'snow') { this.lie(); } if (k === 'tooth') { n.mode = 'none'; if (n.dist(P.meet) > 2.5) n.put(P.meet.x, P.meet.z); }
    if (k === 'ribs' && !g.frozen) { n.put(SEAT.x, SEAT.z, -1.9); n.pose = { sit: true }; n.mode = 'none'; } if (k === 'horn') { n.mode = 'none'; } this.fallen = false; this.out.dirty();
  }
  private sendHome() { const g = this.g; for (const h of this.kin) if (h.pid) g.people.gone(h.pid); this.kin = []; g.neander.model.root.visible = false; }
  /** A scene is starting. Some of Denny's scenes are hers alone; others are the two of them. */
  scene() { if (this.on === 'tooth' || this.on === 'snow' || this.on === 'horn') this.end(); }
  /** They are both being sat down by the fire. */
  sat() { if (this.on === 'ribs') this.end(); }
  /** The same people, not new ones: the line Denny sees walking is the family he has been with all day. */
  line(at: (i: number) => XZ, yaw: number): Hunter[] | null {
    if (this.on !== 'family' || !this.kin.length) return null; const n = this.g.neander, L = this.kin; this.kin = []; this.end(); L.forEach((h, i) => { const p = at(i); h.put(p.x, p.z, yaw); h.pose = {}; h.face = null; h.armed = 'spear'; h.spears = 1; h.drawn = true; }); const p = at(L.length); n.put(p.x, p.z, yaw); n.mode = 'stay'; n.goal = { x: 74, z: 40 }; n.model.root.visible = true; return L;
  }

  /* ---------- chapter 1: his people ---------- */
  private hour() { return this.g.sky.hour; }
  private async family() {
    const g = this.g, n = g.neander, C = CAMP0, seats = [[-3.4, 1.2], [-2.2, -3], [3.4, -1.6], [2.6, 3], [-0.6, 4], [5, 1.8]]; let dark = false; this.every(() => { const h = this.hour(); if (h >= 18.3 || h < 5) dark = true; }); const night = () => dark, dawn = () => dark && this.hour() >= 5.4 && this.hour() < 12;
    n.put(C.x - 9, C.z - 5, 0.9); this.kin = g.story.crowd(KIN, (i) => ({ x: C.x + seats[i][0], z: C.z + seats[i][1] })); this.kin.forEach((h, i) => { h.yaw = h.yawTo(C); h.pose = i === 2 || i === 4 ? { sit: true } : {}; h.drawn = false; }); const [big, aunt, old, small, , tall] = this.kin, F = (this.fire = g.addFire(C.x, C.z)); F.fuel = 25;
    this.every(() => { if (F.fuel < 12) F.fuel = 12; }); this.sheet.card = ['Neander', this.titled, true]; this.out.dirty(); await this.wait(3.6); this.sheet.card = ['Neander', this.titled, false]; this.out.dirty();
    await this.tell('Seven of them, counting him. That is everybody there is, as far as he knows.');
    if (!night()) { await this.act('The old man is pointing at you', 'See what he wants', old.pos, 3, 0.6, 'With his stick. It is always you', night); this.say('Wood. It is always wood.'); await this.more('wood', this.solo ? 2 : 3, 'Gather wood', 'Dry branches, under the trees', this.node('wood'), night); }
    if (!night()) { await this.more('feed', 1, 'Put some on the fire', 'The old man is watching how you do it', () => C); this.say('He moves one stick, about the width of a finger. That is how you know that he is pleased.'); await this.wait(4.5); }
    if (!night()) { await this.act('Your sister has made something', 'Look at it', small.pos, 3, 0.8, 'She has been waiting for you to ask', night); if (!night()) await this.tell('A tooth, with a line cut into it, all the way round. It is the old man’s line. She did it by herself, and there is a hole in it for the string.', 'She has put it on. She is going to be looking down at it for some days.'); }
    if (!night()) { const D = [0, 1, 2].map((i) => this.spawn('deer', 'prey', C.x - 36 + i * 5, C.z - 34 - i * 4)), near = () => D.filter((a) => !this.gone(a)).sort((a, b) => a.dist(n.pos) - b.dist(n.pos))[0]?.pos ?? null; this.out.tip('Hold the spear button, wait for the mark to close, and let go. Crouch, and go slowly. <b>The head</b> takes far more harm.', 10);
      let more = 0; await this.more('kill:deer', 1, 'Meat for seven', 'Deer, up behind the camp. Go low', () => { if (!near() && ++more < 9) D.push(this.spawn('deer', 'prey', n.pos.x + 30, n.pos.z - 24)); return near(); }, night); }
    if (!night() && this.tally['kill:deer']) { this.say('It was quick. He puts his hand on its neck, and says the thing that you say.'); const lying = () => g.animals.filter((a) => a.dead && a.taken < 1).sort((a, b) => a.dist(n.pos) - b.dist(n.pos))[0]?.pos ?? null; await this.more('meat', 1, 'Take the meat', '', lying, () => night() || !lying());
      while (!night() && !this.tally.meat) { this.say('It has gone. Something else had seven to feed, and was quicker.'); const D = this.spawn('deer', 'prey', n.pos.x + 38, n.pos.z - 30); await this.more('kill:deer', 1, 'Bring down another deer', 'The last one has been eaten', () => (this.gone(D) ? null : D.pos), () => night() || this.gone(D)); if (!night()) await this.more('meat', 1, 'Take the meat', '', lying, () => night() || !lying()); }
      if (this.tally.meat) await this.more('cook', 1, 'Cook it', 'At the fire', () => C, night); }
    if (!night()) { if (this.inv.cooked) { await this.act('Who gets the best piece?', 'Give it to your sister', small.pos, 3, 0.7, 'There is a rule about it. There is also your sister', night); this.inv.cooked = Math.max(0, this.inv.cooked - 1); this.say('The rule is that the old man gets it. The old man is looking at a cloud.'); await this.wait(4.6); } }
    // He counts them every evening. It is the one thing about him that everybody knows.
    const each: [Hunter, string][] = [[big, 'One. He is the one who goes in front. He does not turn round for anybody, and he always knows who is behind him.'], [aunt, 'Two. She walks on the outside, and picks things up. She has never once come back with nothing in her hands.'], [old, 'Three. He is asleep. He says that he is never asleep.'], [this.kin[4], 'Five. She sings to the bags while she ties them. The bags stay tied.'], [tall, 'Six. He laughs before he has got to the end of it, every time.']];
    if (!night()) this.say('It is time to count them. He does it every evening.'); for (const [h, t] of each) if (!night()) { await this.act('Count them', 'Touch a shoulder', h.pos, 3, 0.5, 'All of them. It does not work if you miss one', night); this.say(t); await this.wait(3.4); } if (!night()) await this.tell('Four is his sister. He does her last. Four, and himself. Seven. Good.');
    if (!night()) { this.goal('Stay near the fire', 'There is nothing that needs doing. It does not happen often', C); await this.until(night); this.goal(''); }
    /* The night. Hers, on the hill, is happening at the same time. */
    this.kin.forEach((h, i) => { if (i !== 2) h.pose = { sit: true }; }); this.inv.wood = Math.max(3, this.inv.wood); await this.tell('The old man gives him the stick for the fire. Then he lies down, and turns his back. So it is tonight, then. It is his night.');
    let low = 0; const hearth = { was: g.hearth.fuel, t: 0 }; let seen = false; this.every((dt) => { low -= dt; if (F.fuel < 20 && low < 0) { low = 14; this.say('It is going down. Six people are asleep because he said that it would not.'); if (this.inv.wood < 1) this.inv.wood = 1; } const h = g.hearth.fuel; if (seen && h - hearth.was > 30 && this.time - hearth.t > 25) { hearth.t = this.time; this.say('The light on the hill jumps up. Somebody has given it something to eat.'); } hearth.was = h; });
    const keep = () => { if (!dawn()) this.goal('Keep their fire until morning', this.hour() > 18 ? 'The night is young' : this.hour() < 3 ? 'The middle of the night' : 'The cold part, before the light', C); }; F.fuel = 40; keep(); await this.until(() => dawn() || this.hour() > 21.2 || this.hour() < 5); await this.more('feed', 1, 'Feed the fire', 'You have wood', () => C, dawn);
    if (!dawn()) { await this.act('There is a light, on the hill', 'Look at it', { x: C.x + 9, z: C.z - 9 }, 3.4, 1, 'A long way off, where the dark mouth is', dawn); seen = true; if (!dawn()) await this.tell('One fire. He waits for the others to be lit.', 'There are no others.'); keep(); await this.until(() => dawn() || (this.hour() < 12 && this.hour() > 0.4)); }
    if (!dawn()) { const b = [this.spawn('hyena', 'predator', C.x - 22, C.z + 14), this.spawn('hyena', 'predator', C.x - 26, C.z + 8)]; b.forEach((a) => { a.hp = 30; a.hostile = true; }); this.out.sound('hyena', 0.9); this.goal('Keep them off the camp', 'Between them and the fire', () => b.find((a) => !this.gone(a))?.pos ?? null); await this.until(() => dawn() || b.every((a) => this.gone(a))); this.goal(''); if (!dawn()) { this.say('Nobody has woken up. In the morning he will tell them that nothing happened.'); await this.wait(4.5); keep(); } }
    await this.until(dawn); if (this.tally.feed) this.say('And then it is morning. They get up, one at a time, as if it was a thing that mornings did by themselves.'); this.kin.forEach((h) => (h.pose = {})); await this.wait(4.5);
    await this.act('They are going', 'Take your bag', { x: C.x + 3, z: C.z - 4 }, 3, 0.7, 'East, along the river. They are always going'); this.kin.forEach((h, i) => { h.goal = { x: -52 - i * 3, z: 36 + (i % 2) }; }); this.say('He walks at the back, where he can count them.'); await this.reach(() => ({ x: small.pos.x - 2, z: small.pos.z + 1 }), 3, 'Walk with them', 'At the back');
    await this.act('Look behind you', 'Look back at the hill', () => n.pos, 9, 0.8, 'It is only a hill'); this.say('There is a thread of smoke, still. It is very thin. She is up, then. Or he. Whoever it is.'); await this.wait(5); this.goal('Walk with them', 'Keep up', () => small.pos);
  }

  /* ---------- chapter 2: why he turned round ---------- */
  private async tooth() {
    const g = this.g, n = g.neander, w = KIN.map((id) => g.people.get(id)!).filter(Boolean), sis = w[3]; if (!sis) return; n.put(sis.pos.x - 3, sis.pos.z + 1.5, 1.5); this.goal('Walk with them', 'At the back, where you can count them', () => sis.pos); await this.wait(5);
    this.say('His sister has stopped singing. She is walking with her hand on her chest, where the tooth was.'); await this.act('Something is the matter', 'See what it is', () => sis.pos, 3.4, 0.6, 'Your sister has gone quiet'); await this.tell('The string has broken. The tooth is not on it. She is not crying. She is doing the thing that comes just before.', 'He points at the ground, and at himself. He will find it. They will hardly notice that he has gone.');
    const look: [XZ, string][] = [[{ x: 24, z: 42 }, 'Grass. He turns over every bit of it.'], [{ x: 9, z: 37 }, 'It is a beetle. It is very like a tooth, for a beetle.']]; for (const [p, t] of look) { await this.act('Look for the tooth', 'Look in the grass', p, 3, 0.9, 'Back along the way you came'); this.say(t); await this.wait(3); }
    let t0 = this.time; this.goal('Look for the tooth', 'There was a flat place, further back', { x: -4, z: 30 }); await this.until(() => !!chose(g, 'tooth') || (n.dist({ x: -4, z: 30 }) < 5 && this.time - t0 > 24)); const v = chose(g, 'tooth');
    if (v === 'give') { await this.act('There is something on that rock', 'Pick it up', { x: -8, z: 30 }, 3, 0.8, 'It is white'); await this.tell('It is her tooth. It is in the middle of a flat rock, where anybody would see it. Teeth do not climb.', 'He looks at the trees. The trees look like trees.'); }
    else { await this.act('The grass is pressed flat here', 'Look at it', { x: -8, z: 30 }, 3.4, 0.8, 'Somebody has been sitting on their heels'); await this.tell(v === 'keep' ? 'Small feet, and none of them are his sister’s. The toes point at where his people walked. The tooth is not here. The feet have been, and they have gone into the trees.' : 'Small feet. They are not his sister’s. Whoever it was sat here, and watched them all go by.', 'He says nothing. He looks at the trees for exactly as long as you would if you had not seen anybody.'); }
    await this.reach(P.meet, 3, 'Your people are a long way ahead', 'You could still catch them'); await this.act('Go after them, or', 'Stay here a bit', { ...P.meet }, 4, 1.2, 'They have not looked back yet'); await this.tell('He has never been this far behind. It is quiet. It is not a bad quiet.'); this.goal('Stand still', 'Somebody is coming, and is being very careful about it', P.meet);
  }

  /* ---------- chapter 7: the snow, from the inside ---------- */
  private lie() { const n = this.g.neander; this.fallen = true; if (n.dist(LAIN) > 1.5) n.put(LAIN.x, LAIN.z, 2); this.last = { ...LAIN }; n.down = true; n.crowd = true; n.lame = 1; n.torch = 0; n.goal = null; }
  private async snow() {
    const g = this.g, n = g.neander, d = g.denny, F = { x: 112, z: riverZ(112) - 9 }; n.put(F.x + 5, F.z - 4, 0.4); n.hp = 60; this.lame = 0.7; this.warm = 46; this.every((dt) => { this.warm = Math.max(this.fallen ? 6 : 14, this.warm - dt * 0.35); }); let down = false; const close = () => !this.fallen && d.dist(n.pos) < 44;
    this.every(() => { if (!down && (close() || d.dist(LAIN) < 48)) { down = true; this.asks = []; this.waits = []; void this.fell(); } }); this.say('Four days with nothing in them. He came out when it was only snowing.');
    await this.act('There is a dark patch in the ice', 'Break it open', F, 3, 1.6, 'Things sleep under it'); this.out.sound('chop'); this.say('Again. His hands belong to somebody else.'); await this.act('Once more', 'Reach in', F, 3, 1.4); await this.tell('A fish. It is half frozen already, and it is looking at him. He puts it inside his coat. It is for two.');
    this.goal('Go home', 'West. He thinks that it is west', { x: 58, z: -104 }); await this.until(() => n.dist({ x: 58, z: -104 }) < 5); await this.act('Rest on your spear', 'Lean on it a moment', { x: 57, z: -105 }, 4, 1.2, 'Only a moment'); await this.tell('He has walked past this tree before. He is fairly sure that it was this tree.'); await this.reach(LAIN, 4, 'That way, then', 'Or that way'); down = true; await this.fell();
  }
  private async fell() { if (this.on !== 'snow') return; this.lie(); this.goal(''); this.asks = []; await this.tell('He lies down. It is only until it stops.', 'It is warm, down here. He had not expected that.'); if (!this.called || this.called < 0) this.goal('Listen', 'If somebody calls, answer. ' + (this.solo ? 'Press ' : 'Say the word, or press ') + this.key); }
  private get key() { return this.solo ? this.g.story.k('Q', 'the call button') : '<span class="key">Q</span>, the call button'; }
  /** She called, out in the white. True if it is his to answer; if he does not, the wind carries something back anyway, a little later. */
  callHim(): boolean { if (this.on !== 'snow' || !this.fallen) return false; const g = this.g; if (this.called > 0) return true; this.called = 6; this.out.word(g.word('friend'), 205); this.say(`“${g.word('friend')}!” It is his word. Somebody is out there, saying it.`); this.goal('Answer her', 'Say it back. Press ' + this.key); this.every(() => { if (this.called <= 0) return true; if (this.called < 1.2) { this.voice(); return true; } }); return true; }
  /** His player said the word. She can only see the way for as long as his voice hangs in the air. */
  heard(id: string) { if (this.on !== 'snow' || !this.fallen || id !== 'friend' || this.cool > 0) return; this.voice(); this.say('It did not come out very loud. He does not know if it came out at all.'); }
  private voice() { this.called = 0; this.cool = 2.4; this.g.callT = 1.8; this.goal('Listen', 'She is nearer. She is, a bit'); }

  /* ---------- chapter 16: ribs ---------- */
  private async ribs() {
    const g = this.g, n = g.neander, H = P.hearth; this.lame = 0.5; this.inv.wood = 3; n.hp = n.maxHp * 0.55; n.put(SEAT.x + 0.3, SEAT.z + 0.6, -1.9); this.say('He waits until she has gone. Then he finds out what he can do.'); await this.wait(3.5);
    await this.more('feed', 1, 'See to the fire', 'You can reach it, if you do not breathe', () => H); this.say('That was nearly easy.'); await this.wait(2.5);
    const S = { x: -1.7, z: -172.2 }; prop(g.story, new Mold().add(loft([[0, 0.05, -0.9, 0.018], [0.01, 0.055, 0, 0.022], [0, 0.05, 0.9, 0.016]], 7), '#8a6a45'), S, 0.7); const say = ['Her spear, the good one. It has a crack in it that she has not seen. He has.', 'Wet hide, pulled tight. It hurts to pull. He pulls.', 'Round, and round, and under. When it dries it will be stronger than it was.']; for (let i = 0; i < 3; i++) { await this.act(`Mend her spear (${i} of 3)`, ['Look along it', 'Wind the hide round', 'Tie it off'][i], S, 2.6, 1.3, 'She will not have noticed'); this.say(say[i]); await this.wait(3.4); }
    g.gain('aim', 4); this.out.note('He has mended your spear');
    { const h = this.spawn('hyena', 'predator', 4, -138); h.hp = 26; h.hostile = true; this.out.sound('hyena', 0.8); this.say('Something has noticed that only one of them went out this morning.'); const t0 = this.time; this.goal('It is at the door', 'It knows that you cannot run. Show it that you can throw', () => (this.gone(h) ? null : h.pos)); await this.until(() => this.gone(h) || this.time - t0 > 50); if (!this.gone(h)) { h.hostile = false; h.mode = 'run'; } this.goal(''); this.say('He sits against the wall, and holds his side, and laughs, which is a mistake.'); await this.wait(4); }
    await this.reach({ x: 0, z: -155 }, 3, 'Look out for her', 'Slowly. As far as the door'); await this.tell('Yellow birches, all the way down. No her, yet. She is quick. She will be on the way back.'); await this.reach(SEAT, 1.3, 'Get back before she sees that you got up', 'You were told'); this.goal('Look as if you have not moved', 'She will know'); await this.wait(4); this.say('He counts what she has left by him. Wood, and water, and his spear. She has put it where he can reach it.');
  }

  /* ---------- chapter 23: what he does not see ---------- */
  private async horn() {
    const g = this.g, n = g.neander, r = g.animals.filter((a) => a.dead).sort((a, b) => a.dist(n.pos) - b.dist(n.pos))[0], at = r ? { x: r.pos.x + 1.5, z: r.pos.z + 1.5 } : { x: n.pos.x, z: n.pos.z }; this.say('He wants the horn.'); await this.wait(2);
    const say = ['It is not bone. It is hair, all grown together. He has never seen inside one before.', 'It goes better if you sing. So he sings.', 'Half way. He shouts to ask what she is doing over there. She is looking at the ground.', 'It gives, all at once, and he sits down.']; for (let i = 0; i < 4; i++) { if (i === 2 && this.solo && r) { await this.act('There is something in its side', 'Work it out with your thumbs', { x: r.pos.x - 1.4, z: r.pos.z + 1.2 }, 3.4, 1.6, 'Under the long hair. Hard, and not a bone'); await this.tell('Half a spear point, grown over. It has been in there for a winter, at least.', 'He knows the notch. The old man only ever showed them the one way to do it.', 'He looks across at her, and puts it inside his coat. He will say something about it. Not just now.'); }
      await this.act(`Cut the horn loose (${i} of 4)`, 'Cut', at, 4, 2, 'It is as long as he is'); this.out.sound('chop'); this.say(say[i]); await this.wait(4); }
    prop(g.story, new Mold().add(loft([[0, 0.1, -0.5, 0.17], [0, 0.16, 0, 0.12], [0, 0.34, 0.5, 0.05], [0, 0.5, 0.72, 0.01]], 10), '#4a4038').add(ball(0, 0.1, -0.52, 0.18, 0.12, 0.05), '#6d5a48'), { x: at.x + 0.8, z: at.z + 0.6 }, 0.6); this.goal('Wait for her', 'She has been over there for a while');
  }
  /** Used by the tests, and to be sure there is dry ground there. */
  static get dry() { return ground(CAMP0.x, CAMP0.z) > 1; }
}
