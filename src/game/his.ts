import { audio } from '../core/audio';
import type { Season } from '../world/season';
import { CAMP0, Own } from '../net/own';
import { Mold, loft } from '../actors/mold';
import { P } from '../world/places';
import { camp } from './beats';
import type { Save } from './state';
import type { Story, XZ } from './story';
import { KIN } from './acts';
import { chose, prop, slab } from './threads';

interface Part { t: string; key: string; season: Season; hour: number; d: XZ; n: XZ; storm?: number; snow?: number; clock?: boolean }
/** Five days of Denny's, over again, from where he was standing. Keyed by the chapter they belong to, counted from nought. */
export const HIS: Record<number, Part> = {
  0: { t: 'Seven, counting him', key: 'family', season: 'summer', hour: 12.2, d: { x: 0, z: -170 }, n: { x: CAMP0.x - 9, z: CAMP0.z - 5 }, clock: true },
  1: { t: 'What he went back for', key: 'tooth', season: 'summer', hour: 15.2, d: { x: -34, z: 12 }, n: { x: 7, z: 45 } },
  6: { t: 'Only until it stops', key: 'snow', season: 'winter', hour: 9.4, d: { x: 0, z: -171 }, n: { x: 116, z: -92 }, storm: 0.9, snow: 0.95 },
  15: { t: 'You were told', key: 'ribs', season: 'autumn', hour: 9, d: { x: -0.5, z: -166 }, n: { x: 1.75, z: -172.4 } },
  22: { t: 'The horn', key: 'horn', season: 'summer', hour: 12.6, d: { x: P.camp.x, z: P.camp.z }, n: { x: P.camp.x + 8, z: P.camp.z + 9 } },
};
export const opened = (s: Save, i: number) => s.done || s.best > i;

/**
 * His side of a chapter, played alone. Denny does what she did, by herself.
 * It is played in a copy of the save, so nothing that happens here can touch hers; only having finished it is kept.
 */
export class His {
  /** The chapter being lived over again, or -1. */
  at = -1; readonly own: Own; private real: Save | null = null; private shown = ''; private way: XZ[] = []; private pause = 0; private answered = false; private ending = false; private calls = 0; private callT = 0;
  constructor(private s: Story) {
    const g = s.g; this.own = new Own(g, { sound: (k, v = 1) => audio.play(k, v), word: (w, p) => audio.speak(w, p), pop: (t) => g.ui.pop(t), tip: (t, sec) => g.ui.tip(t, sec), note: (t) => g.ui.pop(t), dirty: () => {} }); this.own.solo = true;
  }
  get on() { return this.at >= 0; }
  /** The save that counts, whichever side is being played. */
  get hers() { return this.real ?? this.s.g.save; }
  /** Give the real save back. Anything that starts a chapter, a day or a journey does this first. */
  leave() {
    if (!this.real) return; const g = this.s.g; this.own.end(); g.save = this.real; this.real = null; this.at = -1; this.shown = ''; delete (g as { keep?: unknown }).keep; g.onWipe = null; g.neander.crowd = false; g.neander.down = false; g.neander.lame = 1; g.neander.pose = {}; g.denny.crouch = false;
  }
  async play(i: number) {
    const s = this.s, g = s.g, part = HIS[i]; if (!part) return; const my = s.open(); g.ui.fade(1); this.real = g.save; g.save = structuredClone(g.save); g.keep = () => {}; Object.assign(g.save, { chapter: i, day: 0, land: '', done: false, kept: null }); this.at = i;
    g.land(null); g.reset(i); g.ui.fade(1); const n = g.neander, d = g.denny; g.me = n; g.mate = d; g.duo = false; g.setSeason(part.season); g.sky.hour = part.hour; g.sky.storm = g.sky.stormTo = part.storm ?? 0; g.fx.snowing = part.snow ?? 0; g.clock = !!part.clock; g.wild = false;
    d.put(part.d.x, part.d.z, 0); n.put(part.n.x, part.n.z, 0.9); n.model.root.visible = true; d.mode = n.mode = 'none'; g.checkpoint = { ...part.n }; g.hint.add('cold'); g.hint.add('food'); g.running = true; g.frozen = false; this.way = []; this.ending = false; this.calls = 0; this.pause = 0; this.shown = ''; this.stage(i);
    // If he goes down, nobody loses anything: he gets up again where he was.
    g.onWipe = () => { void (async () => { await s.fade(1, 0.8); n.revive(n.maxHp * 0.7); for (const a of g.animals) a.calm(); g.warm = Math.max(g.warm, 60); g.food = Math.max(g.food, 40); g.body.fresh(); g.wiping = false; await s.fade(0, 0.8); })(); };
    this.own.step(0.001, true); const over = this.own.begin(part.key); g.save.inv = this.own.inv; g.tally = this.own.tally; if (part.key === 'snow') g.food = 24; g.cam.yaw = n.yaw; g.cam.pitch = 0.12; s.every((dt) => this.step(dt)); s.every((dt) => this.her(dt));
    void s.fade(0, 1.6); if (i) void this.name(part.t); else this.own.titled = part.t; await over; if (s.tok !== my) return; if (!i) await s.wait(6); this.ending = true; g.asks = g.asks.filter((a) => !a.id.startsWith('own')); g.ui.say(''); g.target = null; await this.last(i); if (s.tok !== my) return;
    g.frozen = true; await s.fade(1, 1.4); if (s.tok !== my) return; const real = this.real!, had = (real.his ??= []); if (!had.includes(i)) had.push(i); this.leave(); g.keep(); g.home();
  }
  private async name(t: string) { const u = this.s.g.ui; u.card('Neander', t, true); audio.play('chapter'); await this.s.wait(3.4); u.card('Neander', t, false); }
  /** Whatever has to be standing there before he arrives. */
  private stage(i: number) {
    const s = this.s, g = s.g, d = g.denny; if (i === 0) g.hearth.fuel = 60;
    if (i === 1) { s.crowd(KIN, (k) => ({ x: 10 + k * 3.2, z: 44 + (k % 2) }), Math.PI / 2).forEach((h) => (h.goal = { x: 200, z: 56 })); if (chose(g, 'tooth') === 'give') { slab(s, { x: -8, z: 30 }); const o = prop(s, new Mold().add(loft([[0, 0.26, 0, 0.016], [0.02, 0.27, 0.05, 0.03], [0.03, 0.26, 0.12, 0.008]], 7), '#e6dcc6'), { x: -8, z: 30 }); s.every(() => { if (this.own.sheet.goal === 'Stand still' || g.neander.dist({ x: -8, z: 30 }) < 3 && /It is her tooth/.test(this.own.sheet.say)) { g.scene.remove(o); return true; } }); } d.crouch = true; this.way = [{ x: -26, z: 6 }, { x: -16, z: -2 }]; }
    for (const q of g.nodes) if (!q.full && !(g.season === 'winter' && q.kind !== 'wood' && q.kind !== 'flint')) { q.full = true; g.dress(q); }
    if (i === 6) g.hearth.fuel = 150; if (i === 15) { g.hearth.fuel = 34; g.checkpoint = { x: 0.6, z: -170 }; this.way = [{ x: 0, z: -156 }, { x: 4, z: -134 }, { x: 34, z: -96 }, { x: 60, z: -84 }]; }
    if (i === 22) { camp(s, false); const r = g.spawn('rhino', 'script', P.camp.x + 6, P.camp.z + 4); r.dead = true; r.taken = 1; r.hp = 0; r.model.pose.flop = 1; const C = P.camp; this.way = [{ x: C.x - 1, z: C.z + 1 }, { x: C.x - 7, z: C.z - 4 }, { x: C.x - 1.4, z: C.z + 4.4 }]; if (g.save.wolf) { g.wolf = g.spawn('wolf', 'pal', C.x + 2, C.z - 6); g.wolf.mode = 'sit'; } }
  }

  /* ---------- him: his own day, on the ordinary screen ---------- */
  private step(dt: number) {
    const g = this.s.g, o = this.own, S = o.sheet; if (!this.on) return true; if (g.wiping || this.ending) return; o.step(dt, true); g.asks = [...g.asks.filter((a) => !a.id.startsWith('own')), ...(g.frozen ? [] : o.asks)];
    const k = JSON.stringify(S); if (k !== this.shown && !g.frozen) { this.shown = k; g.ui.goal(S.goal, S.sub); g.ui.say(S.say); if (S.card[0]) g.ui.card(...S.card); } g.target = g.frozen ? null : o.at;
    // Sitting by a fire with nothing to do is lovely, and need not take all day.
    if (this.at === 0 && /^(Stay near the fire|Keep their fire)/.test(S.goal)) g.sky.hour = (g.sky.hour + dt * 0.11) % 24;
    if (this.at === 6) { g.warm = o.warm; this.white(dt); }
  }
  /** Denny, out in the snow, calling. She is slower when nobody answers, but she does not stop. */
  private white(dt: number) {
    const g = this.s.g, o = this.own, n = g.neander, d = g.denny; if (!o.fallen || g.frozen) return;
    if (!this.calls) { this.calls = 1; this.callT = 7; this.answered = false; d.put(n.pos.x - 62, n.pos.z - 40, 1); }
    if (g.input.hit('call')) { audio.speak(g.word('friend'), n.pitch); g.ui.pop(g.word('friend') + '!'); if (!this.answered) { this.answered = true; g.gain('tongue', 1); } o.heard('friend'); }
    if ((this.callT -= dt) <= 0) { this.callT = 8.5; this.calls++; this.answered = false; o.callHim(); } const to = d.dist(n.pos); if (to > 2.6 && this.calls > 1) d.goal = { x: n.pos.x - 1.2, z: n.pos.z - 1, r: 0.6, run: this.answered ? 3.4 : 1.5 }; if (to < 3.4) o.arrive();
  }

  /* ---------- her: doing what she did ---------- */
  private her(dt: number) {
    const g = this.s.g, d = g.denny; if (!this.on) return true; if (g.frozen) return;
    if (this.at === 0) { const h = g.sky.hour, late = h > 19.5 || h < 5.5; if (g.hearth.fuel < 22) { g.hearth.fuel += 40; } if (late) { if (d.dist(P.hearth) > 3 && !d.goal) d.goal = { x: -1.7, z: -172.2, r: 0.4 }; else if (!d.goal) { d.pose = { sit: true }; d.yaw = 1.9; } return; } d.pose = {}; if (!d.goal && (this.pause -= dt) < 0) { this.pause = 6 + Math.random() * 9; const W = [{ x: 0, z: -156 }, { x: 9, z: -134 }, { x: -12, z: -130 }, { x: 0, z: -170 }]; d.goal = { ...W[Math.floor(Math.random() * W.length)], r: 0.8 }; } return; }
    if (this.at === 22) { if (!d.goal && (this.pause -= dt) < 0) { this.pause = 9; const p = this.way.shift(); if (p) { this.way.push(p); d.crouch = false; d.goal = { ...p, r: 0.7 }; } } else if (!d.goal) d.crouch = true; return; }
    if (this.at === 1) { const n = g.neander; if (!d.goal && this.way.length && Math.cos(n.yawTo(d.pos) - g.cam.yaw) < 0.2) d.goal = { ...this.way.shift()!, r: 0.7 }; return; }
    if (this.at === 15 && !d.goal && this.way.length) d.goal = { ...this.way.shift()!, r: 1 };
  }

  /* ---------- how each of them ends: the place where the two sides meet ---------- */
  private async last(i: number) {
    const s = this.s, g = s.g, n = g.neander, d = g.denny; await s.wait(0.6);
    if (i === 0) { s.cine(); this.own.onward(); s.shot({ x: n.pos.x - 6, z: n.pos.z + 4, up: 1.7 }, { x: n.pos.x - 7, z: n.pos.z + 5, up: 1.9 }, () => ({ ...n.pos, up: 1.3 }), undefined, 14, 44); n.goal = { x: n.pos.x + 24, z: n.pos.z - 6 }; await s.line('It is a good day for walking. Seven of them. He has counted twice.'); await s.line('He has a feeling on the back of his neck, as if there was an eighth.'); return; }
    if (i === 1) {
      const keep = chose(g, 'tooth') === 'keep', t0 = s.time; d.crouch = true; g.ui.goal('Stand still', 'Somebody is coming, and is being very careful about it'); d.goal = { x: P.meet.x - 4, z: P.meet.z + 1.5, r: 0.5 }; await s.until(() => d.dist(P.meet) < 9 || s.time - t0 > 14); s.cine(); d.goal = { x: n.pos.x - 2.4, z: n.pos.z + 1, r: 0.4 }; s.face(n, d.pos); s.shot({ x: n.pos.x + 2.6, z: n.pos.z - 1.6, up: 1.5 }, { x: n.pos.x + 2.2, z: n.pos.z - 1.2, up: 1.45 }, () => ({ ...d.pos, up: 1.1 }), undefined, 9, 38); await s.line('It is a girl, with leaves in her hair. She walks like a heron.'); await s.line('Thin hands. Long feet. And then, over all of that, a brow like his sister’s.'); if (d.dist(n.pos) > 3.4) d.put(n.pos.x - 2.4, n.pos.z + 1); d.crouch = false; s.face(d, n.pos); s.two(n, d); await s.line('“Hrrm. Ooh-ka da?”', n); await s.line('It is a perfectly ordinary thing to say. She looks at him as if a tree had said it.'); if (keep) await s.line('There is a string round her neck, with teeth on it. She has put her hand over one of them. He will think about that later.'); await s.line('He had only meant to be a moment. Behind her, something moves in the grass.'); return;
    }
    if (i === 6) {
      s.cine(); const L = { x: n.pos.x, z: n.pos.z }; d.goal = null; d.put(L.x - 1.3, L.z - 0.9); d.yaw = d.yawTo(L); d.crouch = true; d.pose = { reach: true }; s.shot({ x: L.x + 2.4, z: L.z + 2, up: 1.1 }, { x: L.x + 2, z: L.z + 1.6, up: 1 }, { x: L.x - 0.6, z: L.z - 0.4, up: 0.6 }, undefined, 16, 42); await s.line('Somebody is hitting him. It is quite annoying. He had only just got warm.'); d.pose = {}; const f = g.addFire(L.x - 0.3, L.z + 1.9); f.fuel = 60; await s.line('Then there is a light, and the light has a girl in it. She is telling it off. She is telling him off as well.'); await s.line('It has begun to hurt. He is almost sure that this is good.'); d.crouch = false; n.down = false; n.pose = { sit: true }; await s.line('{friend}…', n); await s.line('There is half a fish inside his coat. He would like to say so. It is for two.'); return;
    }
    if (i === 15) {
      await s.pass('And then feet, on the stones.', () => { d.put(0.4, -160, Math.PI); d.pose = {}; this.way = []; d.goal = null; n.put(1.75, -172.4, -1.9); n.pose = { sit: true }; g.hearth.fuel = 90; g.sky.hour = 12; }); d.goal = { x: -0.1, z: -170.4, r: 0.5 }; d.face = n.pos; s.hearthShot(18); await s.line('She has bark in one hand and berries in the other, and mud up to her knees. She looks at him.'); await s.line('She looks at the fire, which is higher than she left it. She looks at her spear. She looks at her spear for some time.'); await s.line('Nobody has got up. Nobody has been anywhere near the door.'); d.goal = { x: 0.7, z: -171.4, r: 0.4 }; await s.until(() => !d.goal); d.pose = { reach: true }; await s.line('She gives him the bark, and it tastes of ditch. He makes the face, so that she can laugh. That is his part of the work.'); return;
    }
    const v = chose(g, 'smoke'); d.crouch = false; this.way = []; d.goal = null;
    if (v === 'tell') {
      audio.speak(g.word('friend'), d.pitch); g.ui.pop(g.word('friend') + '!'); await s.act('She is calling you', 'See what she has found', () => d.pos, 3.2, 0.5, 'She does not use that voice for flowers'); s.cine(); s.face(d, n.pos); s.face(n, d.pos); s.two(n, d, 3); await s.line('She has ash on her fingers. She holds them out, and he puts his own hand down where hers was.'); await s.line('It is warm, underneath.'); await s.line('There is a bed that is a little way off from the others. He knows whose job it was to make that bed. He knows how big it will be.'); await s.line('She need not have called him. She knows that. So he takes out the half of a spear point, and puts it down on the ash.'); await s.line('There. Now neither of them has anything in their coat.'); await s.line('{friend}. {cave}.', n); return;
    }
    n.goal = null; const t0 = s.time; g.ui.goal('Go over to her', 'Show her the horn'); g.target = () => d.pos; await s.until(() => n.dist(d.pos) < 3.2 || s.time - t0 > 60); s.cine(); s.face(d, n.pos); s.face(n, d.pos); s.two(n, d, 3); await s.line('He has the horn on his shoulder. She has nothing on hers. Her hands are grey to the wrist.');
    if (v === 'hide') { await s.line('He lifts his eyebrows.'); await s.line('“Na,” says Denny.', d); await s.line('That is his word. It is what you say when you have seen something, and would sooner not have.'); await s.line('The grass behind her has been thrown about, and there is no wind today. He does not ask. He is quite good at not asking. He learned it from her.'); await s.line('Inside his coat there is half a spear point. So that is two of them, not saying.'); }
    else { await s.line('She takes the thin end of the horn, without being asked, and turns him round by it, towards home.'); await s.line('He looks back once. It is only a flat place in the grass. There is half a spear point inside his coat. He will tell her at home. Or tomorrow.'); }
  }
}
