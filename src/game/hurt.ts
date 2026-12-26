import type { Object3D } from 'three';
import type { Hunter } from '../actors/hunter';
import { Mold, loft } from '../actors/mold';
import { audio } from '../core/audio';
import { REG, bed } from '../world/terrain';
import type { Game } from './game';
import { hid } from './threads';

/** Getting hurt, and being looked after. One of them at a time, never during a fight, gone in a few minutes whatever you do. */
export type Ail = 'ankle' | 'arm' | 'hands';
export interface Hurts { n: Record<string, number>; at?: number; off?: boolean }
type Who = 'd' | 'n';
/** `cry` as it is noticed, `care` when somebody sees to it (one set for each time it happens), `way` while it mends, `well` at the end. */
const TALE: Record<Ail, Record<Who, { cry: string; care: string[][]; way: string[]; well: string }>> = {
  ankle: {
    d: { cry: 'Her foot goes over, and she sits down without having meant to. She tells him it is nothing. It is not a good time for it to be something.',
      care: [['He takes her foot in both his hands, as if it was something that he had found.', 'He turns it, this way, and that way. Here? No. Here? She hits him on the shoulder. Here, then.', 'He winds a strip of his own sleeve round it, tight, and then less tight, and looks at her face the whole time instead of at the foot.'], ['The same foot. He gives it a look, the way you would look at somebody who has let you down twice.', 'He has kept the strip from the last time. She did not know that.', 'He holds out his arm like a branch, and waits. He would wait all day.']],
      way: ['He is walking as slowly as she is, and looking at the sky, as if this was the speed that he liked.', 'There is a bad bit. He has got her elbow before she has seen it.', 'She has been leaning on him for some time. Neither of them has brought it up.'], well: 'She has forgotten which foot it was. She stops, and has to think.' },
    n: { cry: 'He is walking strangely. When he sees her looking he walks normally, and all the colour goes out of his face.',
      care: [['Sit, she tells him. She has to tell him four times. It is like getting a mammoth to sit.', 'It has gone the colour of a plum. She winds the hide round, under the heel and over, the way her mother did it. She had not known that she knew how.', 'He puts his hand on the top of her head. He leaves it there while she ties the knot.'], ['He sits down before she has said anything. So he has learned that, then.', 'She finds a stick, about the right length, and he looks at it, and he looks at her. An old man’s stick. He takes it.', 'He does an old man. He does it very well. He hurts himself doing it.']],
      way: ['She takes some of his load. He lets her, and then he goes round behind her and takes some of it back.', 'He has stopped to look at a flower. He is not looking at the flower. She looks at it as well, until he is ready.', 'He is telling her that it is better. He tells her with his whole face, and with the other foot.'], well: 'He throws the stick for the wolf. The wolf looks at where it went, and then at him.' },
  },
  arm: {
    d: { cry: 'There is a hot line down her arm, and it is only now, when everything has gone quiet, that it begins to say so.',
      care: [['He washes it with water from his own mouth, because it is warm. She had not expected that to be kinder. It is.', 'Grey moss, pressed flat, and a strip of hide round it. His fingers are as thick as her wrist, and she can hardly feel them.', 'He sings to it, very low. It is not to her. It is to the arm.'], ['He has moss ready. He has been carrying moss. He has been carrying it since the last time.', 'He puts a bit of bark in her hand. Chew. It is the worst thing that she has ever had in her mouth, and in a while she notices that she is not holding her arm any more.', 'He shows her his own arm, and an old white line on it. Somebody did this for him. He shows her somebody small. His sister.']],
      way: ['He has gone to that side of her, and stays there. Anything that wants the arm will have to come through him.', 'He looks at it whenever he thinks that she is not looking. She is always looking.', 'She cannot do up her own hood. He does it. He does it up over her nose.'], well: 'It only itches now. He slaps her hand away from it. It is meant to itch.' },
    n: { cry: 'There is red all the way down his sleeve, and he is standing in front of it, as if she could not see him.',
      care: [['It is long, and it is not deep. She lets out all the breath that she had been keeping.', 'She holds the edges together, and counts. You have to do it for a long time. He looks at a tree, and breathes in through his nose.', 'When she lets go it stays. They both look at it staying.'], ['He holds it out to her, and shuts his eyes. He is afraid of about three things in the world, and one of them is this.', 'She tells him about a fox, while she does it. It is mostly not true. He opens one eye to see how it ends.', 'She ties it, and then bites off the end. There. He looks at the knot, and is very proud of it.']],
      way: ['He is carrying everything on the other side now, and he walks like a tree that the wind has been at.', 'She throws first, now, when there is something to throw at. He has not said that he minds.', 'He has started pointing at things with the bad arm, to show her. He stops doing that.'], well: 'He has taken the hide off, and is showing the mark to the wolf.' },
  },
  hands: {
    d: { cry: 'She tries to hold the spear, and watches her hand not do it. The fingers have gone white, up to the second joint. They belong to somebody else.',
      care: [['He sits her down, and pulls his own big mittens off, and puts them on her, on top of hers. They come up to her elbows.', 'Then he slaps them, both sides, like somebody getting dust out of a hide. It is not gentle. It is not meant to be.', 'It hurts when they come back. He knows. He yells just before it does, so that she can yell as well.'], ['He has the mittens off already.', 'Swing them, he shows her. Round and round, like a person falling off something. They both do it. It looks terrible. It works.', 'That one, he says, about her smallest finger. It is always the last one. They wait for it.']],
      way: ['She looks like a seal, with those on. He has told her so. He has done the seal.', 'Move them, he shows her. Open, shut. They walk along opening and shutting their hands.', 'He walks in front, where the wind is. He is very wide. It is like walking behind a hill.'], well: 'She can feel the seam in her glove. She had never thought that she would be glad of that seam.' },
    n: { cry: 'He has dropped his spear, and has picked it up, and has dropped it. He looks at his hand as if it had been rude to him.',
      care: [['She gets out the last of the meat, still warm from the fire, and puts a piece into each of his hands. Hold that. Do not eat it.', 'She rubs the backs of them with a bit of fur until her arms ache. He watches her do it as if they were not his.', 'When they are pink again he looks at her, and at the meat. Now? Now, she says.'], ['Meat, he says, and holds out his hands for it, very seriously. He has learned how this goes.', 'She rubs, and he counts them as they come back. One. Two. There is a long wait for three.', 'Five. He eats the meat. He has found out what is good about being cold.']],
      way: ['He is walking with a hand in each armpit, like a cross person. He is not cross.', 'She has given him the food skin to hold, because it is still a bit warm. He holds it like a baby.', 'He keeps his fists shut, and opens them to look, like somebody who has caught something.'], well: 'He picks up a very small stone, and puts it down, and picks it up. All right.' },
  },
};
const KIND: Ail[] = ['ankle', 'arm', 'hands'];
export class Hurt {
  now: { who: Hunter; k: Ail; t: number; cared: boolean; told: number; band: Object3D | null } | null = null; private rest = 120; private low = { d: 1, n: 1 }; private fell = { d: false, n: false }; private calm = 0; private fought = false; private cold = 0; private busy = false; private ask0 = false; /** For testing. */ force: { k: Ail; who: Who } | null = null;
  constructor(private g: Game) {}
  get mem(): Hurts { return (this.g.save.hurt ??= { n: {} }); }
  clear() { this.heal(); this.rest = Math.max(this.rest, 60); this.fought = false; this.low = { d: 1, n: 1 }; this.fell = { d: false, n: false }; this.busy = false; }
  private heal() { const n = this.now; if (!n) return; n.who.lame = 1; n.band?.removeFromParent(); this.g.asks = this.g.asks.filter((a) => a.id !== 'hurt'); this.now = null; this.ask0 = false; }
  /** How much an arm or cold fingers spoil an aim. Never while something is actually coming at you. */
  get shaky() { const n = this.now; return n && n.who === this.g.me && n.k !== 'ankle' && !this.g.foeNear(this.g.me.pos, 30) ? (n.cared ? 1.15 : 1.4) : 1; }
  private get free() { const g = this.g; return !g.frozen && !g.cam.cut && !g.ui.open && !g.wiping && !g.onRestart && !g.pointing && !g.me.down && !g.mate.down && !g.road.card && !g.road.hush && !g.me.inCave && !g.storyTorch && !g.me.swim && !g.me.deck && !g.mate.swim && [g.me, g.mate].every((h) => h.pos.y > 0.2 && bed(h.pos.x + Math.sin(h.yaw) * 1.6, h.pos.z + Math.cos(h.yaw) * 1.6) > 0.15); }
  update(dt: number) {
    const g = this.g; this.rest -= dt; if (this.now) return this.mend(dt); if (this.mem.off || !g.duo || (!REG && g.save.chapter < 5) || !g.wild) { this.fought = false; return; }
    const foe = g.foeNear(g.me.pos, 45); if (foe) { this.fought = true; this.calm = 0; for (const [k, h] of [['d', g.denny], ['n', g.neander]] as const) { this.low[k] = Math.min(this.low[k], h.hp / h.maxHp); if (h.down) this.fell[k] = true; } } else if (this.fought) this.calm += dt;
    this.cold = g.warm < 26 && g.snowy ? this.cold + dt : 0; if (this.force) { const f = this.force; this.force = null; this.begin(f.who === 'd' ? g.denny : g.neander, f.k); return; }
    if (this.fought && this.calm > 5 && this.free) { const w: Who = this.low.d - (this.fell.d ? 1 : 0) <= this.low.n - (this.fell.n ? 1 : 0) ? 'd' : 'n', bad = this.fell[w] || this.low[w] < 0.5; this.fought = false; this.low = { d: 1, n: 1 }; this.fell = { d: false, n: false }; if (bad && this.rest <= 0) this.begin(w === 'd' ? g.denny : g.neander, Math.random() < 0.5 ? 'ankle' : 'arm'); }
    else if (this.cold > 9 && this.rest <= 0 && this.free) this.begin(Math.random() < 0.5 ? g.denny : g.neander, 'hands');
  }
  private begin(who: Hunter, k: Ail) {
    const g = this.g; this.rest = 720; this.now = { who, k, t: 0, cared: false, told: 0, band: null }; who.lame = k === 'ankle' ? 0.72 : 1; g.story.bark(TALE[k][who === g.denny ? 'd' : 'n'].cry); audio.play('hurt', 0.4);
  }
  private mend(dt: number) {
    const g = this.g, n = this.now!, s = g.story, T = TALE[n.k][n.who === g.denny ? 'd' : 'n'], other = n.who === g.denny ? g.neander : g.denny; if (g.frozen || g.wiping || this.busy) return; n.t += dt;
    // Nobody limps with a lion in front of them.
    const foe = !!g.foeNear(g.me.pos, 34); n.who.lame = n.k === 'ankle' && !foe ? (n.cared ? 0.88 : 0.72) : 1;
    if (!n.cared) {
      if (!this.ask0 && n.t > 5 && this.free && !foe) { this.ask0 = true; g.asks.push({ id: 'hurt', at: () => (g.me === n.who ? other.pos : n.who.pos), r: 3.6, label: g.me === n.who ? `Let ${other.name} see to it` : 'See to it', hold: 0.6, when: () => this.free && !g.foeNear(g.me.pos, 40), run: () => void this.care() }); }
      // Walk on, if you would rather. It gets better on its own, only nobody has touched it.
      if (n.t > 150) { s.bark(n.who === g.denny ? 'It has stopped by itself. He has been looking at it all this time. He does not say so.' : 'It has stopped by itself, he shows her. See? She had seen. She had been counting his steps.'); this.heal(); }
      return;
    }
    const at = [75, 150, 215]; if (n.told < T.way.length && n.t > at[n.told] && s.quiet && this.free && !foe) { s.bark(T.way[n.told++]); if (n.told === 1) n.who.hp = Math.min(n.who.maxHp, n.who.hp + 10); }
    if (n.t > 280 && s.quiet && this.free && !foe) { s.bark(T.well); this.heal(); }
  }
  private async care() {
    const g = this.g, n = this.now; if (!n || this.busy) return; this.busy = true; g.asks = g.asks.filter((a) => a.id !== 'hurt'); const s = g.story, tok = s.tok, back = s.keepGoal(), w = n.who, o = w === g.denny ? g.neander : g.denny, T = TALE[n.k][w === g.denny ? 'd' : 'n'], m = this.mem, key = (w === g.denny ? 'd' : 'n') + n.k, c = m.n[key] ?? 0, L = T.care[Math.min(c, T.care.length - 1)]; m.n[key] = c + 1; m.at = g.road.mem.n; g.keep(); s.cine();
    const a = w.yaw, stand = n.k === 'hands'; w.face = o.pos; o.put(w.pos.x + Math.sin(a) * 1.2, w.pos.z + Math.cos(a) * 1.2, a + Math.PI); w.pose = { sit: true, reach: stand }; o.pose = { sit: true, reach: true }; o.face = w.pos; if (g.wolf && bed(w.pos.x - Math.cos(a) * 1.9, w.pos.z + Math.sin(a) * 1.9) > 0.2) { g.wolf.put(w.pos.x - Math.cos(a) * 1.9, w.pos.z + Math.sin(a) * 1.9, a + 1); g.wolf.mode = 'sit'; }
    const p = w.pos, spot = (k: number) => ({ x: p.x + Math.sin(a + 1.35 * k) * 3.4, z: p.z + Math.cos(a + 1.35 * k) * 3.4 }), bad = (k: number) => { const q = spot(k); return g.extras.filter((h) => h.dist(q) < 2.6).length * 3 + hid(g, q, p) + Math.max(0, 0.3 - bed(q.x, q.z)); }, sg = bad(-1) < bad(1) ? -1 : 1, side = (q: number, d: number, up: number) => ({ x: p.x + Math.sin(a + q * sg) * d + Math.sin(a) * 0.4, z: p.z + Math.cos(a + q * sg) * d + Math.cos(a) * 0.4, up }); s.shot(side(1.35, 3.5, 1.2), side(1.15, 2.8, 1.05), { x: p.x + Math.sin(a) * 0.6, z: p.z + Math.cos(a) * 0.6, up: 0.72 }, undefined, 16, 42);
    for (const [i, t] of L.entries()) { await s.line(t); if (tok !== s.tok) return; if (i === 1 && !stand) { n.band = this.wrap(w, n.k); audio.play('pick'); } }
    g.wolf && (g.wolf.mode = 'idle'); s.play(); back(); n.cared = true; n.t = 0; for (const h of g.party()) h.hp = Math.min(h.maxHp, Math.max(h.hp, h.maxHp * 0.6) + 10); if (stand) g.warm = Math.min(100, g.warm + 25); g.note('tended'); this.busy = false; this.ask0 = false;
  }
  /** A strip of hide, wound round. */
  private wrap(w: Hunter, k: Ail) { const m = new Mold(), leg = k === 'ankle', len = leg ? 0.34 : 0.2, r = leg ? 0.075 : 0.055; for (let i = 0; i < 5; i++) { const y = -len + i * 0.032; m.add(loft([[0, y - 0.018, 0, r - 0.004], [0.002, y, 0, r + 0.006], [0, y + 0.018, 0, r - 0.004]], 10), i % 2 ? '#b99a72' : '#8f6f4c'); } const o = m.build(0.25); w.model.j[leg ? 'shinR' : 'foreL'].add(o); return o; }
  static readonly kinds = KIND;
}
