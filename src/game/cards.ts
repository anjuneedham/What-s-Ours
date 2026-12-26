import type { Animal } from '../actors/animal';
import { Mold, ball, loft, spike } from '../actors/mold';
import { audio } from '../core/audio';
import type { Game } from './game';
import { FOLK } from './folk';
import type { Road } from './road';

/**
 * Situations met on the way. None is an errand: each is something already going on, and what they do about it is up to them.
 * Being kind costs something and pays nothing, and nobody says which answer was the right one. Animals make up their own minds.
 * `outs` names every way it can go, for the test player. `owed` cards only turn up some time after something they did earlier.
 */
export interface Card { id: string; outs: string[]; most?: number; owed?: string; teeth?: boolean; when?: (g: Game, R: Road) => boolean; run: (R: Road, g: Game) => Promise<void | false> }

const winter = (g: Game) => g.season === 'winter', rnd = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const bigHere = (g: Game) => g.animals.filter((a) => a.stats.len > 0.7 && !a.dead && a.dist(g.me.pos) < 90).length;
/** Take food out of the bag, cooked first. */
const spend = (g: Game, n: number) => { const all = n; for (const k of ['cooked', 'meat', 'berries'] as const) { const d = Math.min(n, g.save.inv[k]); g.save.inv[k] -= d; n -= d; } g.ui.pop(`−${all - n} food`); audio.play('pick'); g.keep(); };
const food = (g: Game) => g.save.inv.cooked + g.save.inv.meat + g.save.inv.berries;
/** All of these people are here, and none of them is busy. */
const here = (g: Game, ...ids: string[]) => ids.every((id) => g.people.can(id));
const own = (a: Animal) => { a.wild = false; return a; };

/** A standing rock with one, two or three hands on it. */
const slab = (R: Road, p: { x: number; z: number }, n: number) => { const m = new Mold(); R.stone(m, 0, 0.9, 0, 1.15, 1.35, 0.55, 12); const hand = (x: number, y: number, k: number) => { m.add(ball(x, y, 0.56, 0.1 * k, 0.12 * k, 0.05), '#b8391a'); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.42; m.add(spike([x + Math.sin(a) * 0.08 * k, y + Math.cos(a) * 0.1 * k, 0.58], [x + Math.sin(a) * 0.23 * k, y + Math.cos(a) * 0.25 * k, 0.58], 0.026 * k), '#b8391a'); } }; hand(-0.25, 0.75, 0.7); if (n > 1) hand(0.2, 0.95, 1); if (n > 2) { hand(0.05, 1.5, 1.05); m.add(ball(-0.1, 0.4, 0.55, 0.06, 0.05, 0.05), '#b8391a'); for (let i = -1; i < 2; i++) m.add(ball(-0.1 + i * 0.07, 0.49, 0.55, 0.025, 0.03, 0.04), '#b8391a'); } return R.put(m, p, R.g.me.yawTo(p) + Math.PI); };

export const CARDS: Card[] = [
  {
    id: 'folk', outs: ['meet', 'leave'], most: 99, when: (g) => (g.me === g.denny || !g.mate.down) && !!g.talk.next(),
    async run(R, g) {
      const id = R.guest || g.talk.next(); R.guest = ''; if (!id) return false; const F = FOLK[id], P = g.people, n = Math.min(g.talk.mem().who[id]?.n ?? 0, F.visits.length - 1), who = id === 'knapper' && !P.alive(id) ? 'ketti' : id; if (!P.get(who)) return false;
      let h = P.get(who)!; if (F.sit) h = R.person(who, null as never); else { if (h.dist(g.me.pos) > 44) R.say(rnd(['There is somebody over there, on foot. Coming this way, more or less.', 'Somebody is walking, a long way off. Neander has seen them too.', 'One person, by themselves, getting bigger.'])); const H = await R.bring([who], { run: id === 'bearman' && n === 0 ? 4.6 : 2.7 }); if (!H) return false; h = H[0]; }
      h.pose.sit = !!F.sit; const o = await R.pick(...F.t[n], () => h.pos, [{ id: 'meet', t: n ? 'Go up to them' : 'Go up slowly', how: 'use', at: () => h.pos, r: 3.4, hold: 0.4 }], 0, 90);
      if (o === 'leave') { h.pose = {}; return; } if (g.me !== g.denny) g.swap(); R.stage('', '', h.pos, []); await g.talk.meet(id, h); h.pose.sit = !!F.sit; P.recall(who, 'met'); if (id === 'knapper' && (g.talk.mem().who.knapper?.n ?? 0) >= 2 && P.alive('knapper')) g.keep();
    },
  },
  {
    id: 'ravens', outs: ['cut', 'wait', 'leave'], teeth: true, when: (g) => bigHere(g) < 5,
    async run(R, g) {
      const p = R.ahead(48, 9), d = R.beast(g.trip?.prey() ?? 'deer', 'prey', p), c = own(R.beast('cat', 'script', R.off(p, 2, 0.4))); d.perish(c, g); d.taken = 1; c.yaw = c.yawTo(d.pos); R.birds.at = p; let fed = 0, still = 0;
      const off = R.every((dt) => { fed += dt; if (R.gone(c)) return true; c.model.pose.headDown = 1; c.model.pose.jaw = 0.5 + Math.sin(fed * 5) * 0.4; const e = c.dist(g.me.pos); if (fed > 6 && e < 40 && e > 11 && g.me.speed < 0.6) still += dt; });
      R.say(rnd(['Ravens, going round and round over one place, and arguing.', 'Birds up ahead. A lot of birds, all looking at the same thing.']));
      const o = await R.pick('A cat is on its kill', 'Take some from under its nose, or keep still and have what it leaves', () => d.pos, [{ id: 'cut', t: 'Cut a piece, quickly', how: 'use', at: () => d.pos, r: 3.4, hold: 1.3 }, { id: 'wait', t: '', how: 'still', done: () => still > 11 || R.gone(c) }]); off(); d.taken = 0.45;
      if (o === 'cut') { g.save.inv.meat += 2; g.ui.pop('+2 raw meat'); if (R.gone(c)) return; c.brain = 'predator'; c.wild = true; R.say('Two good pieces. Then she looks up, and the ravens stop talking.'); if (g.me.torch > 0) { c.scared(g.me.pos, 6); await R.wait(3); R.say('She will not come near the torch. She says what she thinks of it, though.'); } else await R.fight([c], 'She wants it back'); }
      else if (o === 'wait' && !R.gone(c)) { c.brain = 'predator'; c.wild = true; d.taken = 0.4; c.fed = 90; c.eating = null; c.scared(p, 5); R.say('She eats until she is tired of eating. Then she gets up, and washes, and goes. She never looked at them. She knew the whole time.'); }
      else if (!R.gone(c)) { c.brain = 'predator'; c.wild = true; c.quarryFood(d); }
    },
  },
  {
    id: 'embers', outs: ['wood', 'take', 'leave'], most: 2, when: (g) => g.save.inv.wood > 0,
    async run(R, g) {
      const p = R.ahead(46, 7), m = new Mold(); for (let i = 0; i < 10; i++) { const a = i * 0.63; R.stone(m, Math.sin(a) * 0.95, 0.1, Math.cos(a) * 0.95, 0.27, 0.22, 0.27, i); } for (const s of [-1, 1]) m.add(loft([[s * 1.5, 0, 1.2, 0.05], [s * 1.4, 1.5, 1.2, 0.035]], 6), '#4a3626'); m.add(loft([[-1.5, 1.45, 1.2, 0.03], [0, 1.38, 1.2, 0.03], [1.5, 1.45, 1.2, 0.03]], 6, 'z'), '#5a4634'); for (let i = 0; i < 5; i++) m.add(loft([[-0.9 + i * 0.45, 1.4, 1.2, 0.05, 0.02], [-0.9 + i * 0.45, 0.95, 1.2, 0.09, 0.03]], 6), '#7a2f22'); const o3 = R.put(m, p), f = g.addFire(p.x, p.z); f.fuel = 14;
      const o = await R.pick('A fire, and nobody', 'Meat is drying next to it. Whoever it is has not gone far', p, [{ id: 'wood', t: 'Put wood on for them', how: 'use', at: () => p, r: 2.2, hold: 0.9, when: () => g.save.inv.wood > 0 }, { id: 'take', t: 'Take the meat', how: 'use', at: () => ({ x: p.x + Math.sin(o3.rotation.y) * 3, z: p.z + Math.cos(o3.rotation.y) * 3 }), r: 1.9, hold: 0.7 }]);
      if (o === 'wood') { g.save.inv.wood--; f.fuel = 130; R.owe('host'); audio.play('chop'); R.say('It would have been out in a little while. She lays one stick across the stones.'); }
      if (o === 'take') { R.gain({ cooked: 3 }); R.owe('robbed'); R.say(rnd(['Five strips. They take three.', 'Neander holds the meat and looks at the fire and holds the meat. Then it goes in the bag.'])); }
    },
  },
  {
    id: 'host', outs: ['sit', 'leave'], owed: 'host', when: (g) => here(g, 'oru') && !!g.village.site && g.village.near(g.me.pos.x, g.me.pos.z, 80) && !g.village.near(g.me.pos.x, g.me.pos.z, 14),
    async run(R, g) {
      const p = g.village.site!.c, h = R.person('oru', p); await R.until(() => { h.goal = h.dist(p) > 2.6 ? { x: p.x, z: p.z, r: 2.4 } : null; return !h.goal; }); h.pose = { sit: true, reach: true };
      const o = await R.pick('Somebody is holding up a stick', 'It is the stick from across the stones', p, [{ id: 'sit', t: 'Sit with her', how: 'use', at: () => p, r: 3.2, hold: 0.5 }]); R.paid('host');
      if (o === 'leave') { R.say('She puts the stick on the fire, and waves with the other hand.'); return; }
      h.pose = { sit: true }; h.face = g.me.pos; g.people.recall('oru', 'fed her fire'); R.say('She puts the stick on the fire. Then for a while nobody does anything.'); await R.wait(6); R.say('She stacks a fire in a way they have not seen: three thick ones, touching at the tips. When it burns down you push them in a little. She pushes them in a little.'); await R.wait(9); R.say('She has a cough. She puts her hand over it as if it was a bird that might get out.');
    },
  },
  {
    id: 'robbed', outs: ['give', 'leave'], owed: 'robbed', when: (g) => food(g) >= 3 && here(g, 'bem'),
    async run(R, g) {
      R.say('A man is coming, straight at them, with his spear up. He does not look as if he is lost.'); const H = await R.bring(['bem'], { run: 3 }); if (!H) return false; const h = H[0], p = { x: h.pos.x, z: h.pos.z }; h.armed = 'spear'; h.spears = 1; h.drawn = true; const track = R.every(() => { h.face = g.me.pos; });
      const o = await R.pick('A man is standing in the way', 'He points at their bag. He holds up three fingers', p, [{ id: 'give', t: 'Give him three pieces of food', how: 'use', at: () => h.pos, r: 3.2, hold: 0.8, when: () => food(g) >= 3 }], 0, 80); track(); R.paid('robbed');
      if (o === 'give') { spend(g, 3); R.say('He counts them. Then he looks at Neander’s feet for some time, and shows him, on his own, how he ties a skin so the wet stays out.'); await R.wait(7); h.drawn = false; g.people.recall('bem', 'paid back'); } else R.say('He does not follow them. He stands there until they are out of sight.'); h.drawn = false; h.armed = 'none';
    },
  },
  {
    id: 'lame', outs: ['kill', 'drive', 'leave'], teeth: true, when: (g) => bigHere(g) < 5,
    async run(R, g) {
      const p = R.ahead(50, -10), q = own(R.beast('horse', 'script', p)), W = [0, 1].map((i) => own(R.beast('wolf', 'script', R.off(p, 13, 1.2 + i * 1.4)))); let t = 0, ran = 0;
      const lead = R.every((dt) => { t += dt; if (!q.goal || q.dist(q.goal) < 2) q.goal = R.off(q.pos, 14, Math.sin(t) * 0.8); q.goalSpeed = 1.1; for (const [i, w] of W.entries()) { if (R.gone(w)) continue; const d = g.party().map((h) => h.dist(w.pos)).sort((a, b) => a - b)[0]; if (d < 11 && !w.fear) { w.fear = { ...R.off(w.pos, 40, (i - 0.5) * 1.6) }; ran++; w.voice(0.6); } const a = Math.sin(t * 0.35 + i * 3) * 1.4 + i * 3; w.goalSpeed = w.fear ? 7 : 2.4; w.goal = w.fear ?? { x: q.pos.x + Math.sin(a) * 12, z: q.pos.z + Math.cos(a) * 12 }; } });
      R.say('A horse, walking on three legs. Behind it, not hurrying, two wolves, also walking.');
      const o = await R.pick('The wolves are waiting for it to be tired', 'You could end it, or drive them off, or go on', () => q.pos, [{ id: 'kill', t: '', how: 'throw', on: q, r: 24, at: () => q.pos, done: () => q.dead }, { id: 'drive', t: '', how: 'run', at: () => W.find((w) => !w.fear)?.pos ?? q.pos, done: () => ran >= 2 }], 60); lead();
      if (o === 'kill') { for (const w of W) if (!R.gone(w)) { w.brain = 'predator'; w.wild = true; w.fear = null; w.wait = 20; } R.say('The wolves sit down, a little way off, to see how much will be left.'); return; }
      q.goal = R.off(q.pos, 60, 0); if (o === 'drive') { q.goal = null; R.say('The wolves lie down in the grass on the next rise. They have seen people get tired too.'); await R.wait(6); R.say('The horse stands there with its bad foot up. It eats.'); } else R.say('From the rise they look back once. All three are still walking.');
    },
  },
  {
    id: 'foal', outs: ['pull', 'kill', 'leave'], most: 1, when: (g) => bigHere(g) < 5 && !winter(g),
    async run(R, g) {
      const p = R.ahead(46, 8), m = new Mold(); m.add(loft([[0, -0.02, 0, 3.1], [0, 0.05, 0, 2.7]], 22), '#3a2a1c'); for (let i = 0; i < 26; i++) { const a = i * 0.8; m.add(spike([Math.sin(a) * 3, 0, Math.cos(a) * 3], [Math.sin(a) * 3.2, 0.7 + (i % 3) * 0.3, Math.cos(a) * 3.2], 0.03, 0.1), '#7c8f3b'); } R.lay(R.put(m, p), p); const f = own(R.beast('horse', 'script', p, 0.55)), mum = own(R.beast('horse', 'script', R.off(p, 8, 0.6))); let t = 0, fuss = 0, pulled = false;
      const circle = R.every((dt) => { t += dt; const loud = g.me.dist(f.pos) < 18 && (g.me.speed > 1.9 || !g.me.crouch); fuss = Math.max(0, Math.min(1, fuss + dt * (loud ? 0.45 : -0.2))); const a = t * 0.5, r = 7 + fuss * 12; mum.goal = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; mum.goalSpeed = 2.6 + fuss * 5; if (Math.random() < dt * (0.15 + fuss * 0.5)) mum.voice(0.7); f.model.root.position.y = f.pos.y - 0.32; f.model.pose.headUp = 0.5 + Math.sin(t * 3) * 0.4; });
      R.say('A foal, in the mud up to its belly. Its mother is going round and round it, saying one thing over and over.'); g.asks.push({ id: 'rdpull', at: () => f.pos, r: 2.8, label: 'Take hold and pull', hold: 1.6, story: true, road: 'pull', when: () => fuss < 0.75 && !f.dead, run: () => { pulled = true; } });
      const o = await R.pick('A foal is stuck', 'Its mother will not let anybody stamp up to it. Low and slow', p, [{ id: 'pull', t: '', how: 'creep', at: () => f.pos, r: 2.6, done: () => pulled }, { id: 'kill', t: '', how: 'throw', on: f, at: () => f.pos, done: () => f.dead || mum.dead }], 60); circle(); f.model.root.position.y = f.pos.y;
      if (o === 'pull') { f.goal = R.off(p, 46, 0); f.goalSpeed = 5; mum.goal = R.off(p, 50, 0.1); mum.goalSpeed = 5.4; audio.play('splash'); R.owe('foal'); g.warm = Math.max(30, g.warm - 25); R.say('It comes out all at once, with a noise like a cork that nobody has invented yet. They are both sitting in the mud, and wet through. The foal is already running.'); }
      else if (o === 'kill') { mum.goal = R.off(p, 60, 0); mum.goalSpeed = 7; R.say('The mother runs to the top of the rise. She is still there when they stop looking.'); } else R.say('They can hear her for a long time.');
    },
  },
  {
    id: 'herdfriend', outs: ['walk', 'leave'], owed: 'foal', most: 1, when: (g) => bigHere(g) < 3,
    async run(R, g) {
      const p = R.ahead(48, 6), H = [0, 1, 2, 3, 4].map((i) => own(R.beast('horse', 'script', R.off(p, i ? 5 + i * 1.5 : 0, i * 1.7), i === 0 ? 0.6 : 1))); let t = 0, rude = 0;
      const graze = R.every((dt) => { t += dt; if (g.me.dist(p) < 20 && g.me.speed > 3.4) rude += dt; for (const [i, h] of H.entries()) h.model.pose.headDown = Math.sin(t * 0.4 + i) > -0.2 && g.me.dist(h.pos) > 12 ? 1 : 0; });
      R.say('Horses. One of them is small, and has old mud on it.');
      const o = await R.pick('They have not run', 'They are watching how you walk', p, [{ id: 'walk', t: '', how: 'creep', at: () => p, r: 6 }]); graze(); R.paid('foal'); const come = Math.random() < 0.7 && rude < 1.2;
      if (o === 'walk') { if (come) { H[0].goal = { x: g.me.pos.x + 1.4, z: g.me.pos.z + 1.2 }; H[0].goalSpeed = 2; R.say('The small one comes over. Nobody called it. It puts its nose on Denny’s hood and breathes in, all the way, as if it was reading.'); await R.wait(8); R.say('Then it goes back to its mother and tells her nothing.'); } else { for (const h of H) { h.goal = R.off(h.pos, 40, 0); h.goalSpeed = 4; } R.say('The small one looks for a long time. Then it goes with the others. It does not have to come over.'); await R.wait(4); } }
      for (const h of H) { h.brain = 'prey'; h.wild = true; }
    },
  },
  {
    id: 'fog', outs: ['true', 'false', 'leave'], most: 2, teeth: true, when: (g) => g.sky.storm < 0.3 && !g.mate.torch,
    async run(R, g) {
      const n = g.mate; R.undo = () => { g.sky.stormTo = 0; n.mode = 'follow'; }; g.sky.stormTo = 0.92; R.say('Fog. It comes up from the ground, like something remembering. In ten steps there is nothing left but their own feet.'); await R.wait(5); const a = R.ahead(30, 16), b = R.ahead(30, -16), flip = Math.random() < 0.5, his = flip ? a : b, not = flip ? b : a, c0 = g.tally.call ?? 0; n.mode = 'stay'; n.goal = null; n.put(his.x, his.z); g.wolf?.put(his.x + 1.5, his.z); let heard = 0;
      const off = R.every(() => { if ((g.tally.call ?? 0) > c0 + heard) { heard++; audio.speak(g.save.words.friend ?? 'hoa', n.pitch); R.say(`{friend}! It comes from the ${Math.sin(g.me.yawTo(his) - g.cam.yaw) < 0 ? 'right' : 'left'}, and it is a bit cross.`, n); } });
      const o = await R.pick(`${n.name} is not next to ${g.me.name}`, `Two voices in the fog. ${g.input.touch ? 'Use the call button' : 'Press Q'} and listen for the one that answers`, g.me.pos, [{ id: 'true', t: 'A voice', how: 'go', at: () => his, r: 5 }, { id: 'false', t: 'A voice', how: 'go', at: () => not, r: 5 }], 60, 120); off(); R.undo();
      if (o === 'false') { R.say('It is not a voice. It is somebody who has learned that people come when you laugh.'); await R.fight([0, 1].map((i) => R.beast('hyena', 'predator', R.off(not, 9, i * 1.5 - 0.7))), 'That was not a friend'); n.goal = { x: g.me.pos.x, z: g.me.pos.z, run: true, r: 3 }; R.say('{friend}!', n); }
      else { if (o === 'leave') { const q = R.off(g.me.pos, 6, 2); n.put(q.x, q.z); } R.say(o === 'true' ? `${n.name} is standing exactly where they stopped. That is the rule.` : `${n.name} walks out of the white, arms out in front, straight into her.`); }
    },
  },
  {
    id: 'carry', outs: ['turn', 'food', 'leave'], most: 2, when: (g) => here(g, 'haro', 'ubb') && g.sky.storm < 0.4,
    async run(R, g) {
      const P = g.people, b0 = P.get('haro')!, a0 = P.get('ubb')!; if (!P.riding(b0)) { if (b0.dist(g.me.pos) < 146 || a0.dist(g.me.pos) < 146) return false; P.ride(b0, a0); } R.say('Two heads, one above the other, a long way off. It takes a while to see what it is.');
      const H = await R.bring(['ubb', 'haro'], { run: 2.2, long: 95 }); if (!H) return false; const [a, b] = H; P.off(b); const p = { x: b.pos.x, z: b.pos.z }; b.pose.sit = true; b.face = null; const to = R.ahead(84, 6);
      R.say('One of them has been carrying the other. You can see how long for, in how he puts him down.');
      const o = await R.pick('An old man who cannot walk', 'The young one is worn out. They are going your way, for a bit', p, [{ id: 'turn', t: 'Take a turn carrying him', how: 'use', at: () => b.pos, r: 2.6, hold: 1.2 }, { id: 'food', t: 'Leave them something to eat', how: 'use', at: () => ({ x: p.x - 2.6, z: p.z - 1.6 }), r: 2, hold: 0.6, when: () => food(g) >= 2 }]);
      if (o === 'food') { spend(g, 2); R.say('The old man chews his for the young one first, and then his own. He has the only good teeth.'); }
      if (o === 'turn') {
        b.pose.sit = false; g.me.pose.carry = true; const who = g.me; R.undo = () => { who.pose.carry = false; b.pose = {}; }; g.food = Math.max(15, g.food - 14); let far = 0, i = 0; const L = ['He weighs less than a deer. She keeps thinking about that.', 'He is humming, right next to her ear. It has no end that she can hear.', 'He points at things with his chin. A hill. A bird. He seems to know them.'];
        const off = R.every((dt) => { const m = g.me; b.put(m.pos.x - Math.sin(m.yaw) * 0.34, m.pos.z - Math.cos(m.yaw) * 0.34, m.yaw); b.model.root.position.y = m.pos.y + 0.42; a.goal = m.dist(a.pos) > 3 ? { x: m.pos.x + 1.6, z: m.pos.z + 1, r: 1.4 } : null; far += m.speed * dt; if (far > 12 + i * 14 && i < 3) R.say(L[i++]); });
        await R.pick('Carry him as far as the next rise', 'Put him down whenever you have to', to, [{ id: 'there', t: 'Set him down here', how: 'go', at: () => to, r: 5 }], 200, 80); off(); R.undo(); R.undo = null; b.pose.sit = true; b.put(g.me.pos.x + 1.2, g.me.pos.z, g.me.yaw); a.goal = { x: b.pos.x + 1, z: b.pos.z, r: 0.7 }; R.say('He pats the top of her arm, twice, the way you would pat a horse. Then the young one gets under him again.'); g.people.recall('haro', 'carried'); await R.wait(4);
      }
      if (o === 'food') g.people.recall('ubb', 'fed'); b.pose.sit = false; P.ride(b, a);
    },
  },
  {
    id: 'shelter', outs: ['in', 'on'], most: 2, when: (g) => g.sky.storm < 0.2 && g.sky.night < 0.5 && here(g, 'sall'),
    async run(R, g) {
      const p = R.ahead(40, 8), m = new Mold(); for (let i = 0; i < 7; i++) { const a = -1.35 + i * 0.45; R.stone(m, Math.sin(a) * 3.4, 1, Math.cos(a) * 3.4, 1.15, 1.7, 0.9, i * 5); } R.stone(m, 0, 2.7, 2.2, 3.3, 0.55, 2.4, 41); const o1 = R.put(m, p, g.wind.a + Math.PI); void o1; R.undo = () => { g.sky.stormTo = 0; g.fx.snowing = 0; }; g.sky.stormTo = 0.95; g.fx.snowing = winter(g) ? 0.9 : 0; let cold = 0; const chill = R.every((dt) => { if (g.me.dist(p) > 4 && !g.fireNear(g.me.pos, 6)) { cold += dt; g.warm = Math.max(12, g.warm - dt * 0.7); } });
      R.say('It comes over the hill all at once, sideways. Somebody is running, with her arms over her head.'); const H = await R.bring(['sall'], { to: { x: p.x + 0.9, z: p.z + 0.4 }, run: 6, long: 45 }); if (!H) { R.undo(); R.undo = null; chill(); return false; } const h = H[0]; h.pose.sit = true;
      const o = await R.pick('There is a dry place under those rocks', 'Somebody is in it already. She moves over', p, [{ id: 'in', t: 'Get in', how: 'go', at: () => p, r: 2.6 }], 0, 70);
      if (o === 'in') { h.face = g.me.pos; const talk = ['Three people, one wolf, and a space the size of a bear. Everybody’s knees are in everybody.', 'She has a small bone with holes scratched in it. She counts the holes with her thumb, and looks up, and counts them again.', 'She smells of smoke and fish. They probably smell of wolf.', 'It is easing. Nobody gets up yet.']; for (const t of talk) { R.say(t); await R.wait(7); if (g.me.dist(p) > 6) break; } R.undo(); R.undo = null; R.say(g.me.dist(p) > 6 ? 'Behind them she is waving. Or she is shaking her sleeve out.' : 'Outside everything is dripping. She goes one way and they go the other, and nobody has said a word.'); g.people.recall('sall', 'sheltered'); h.pose.sit = false; h.face = null; }
      else { await R.wait(8); R.undo?.(); R.undo = null; R.say('They walk through the middle of it with their hoods held shut. It goes away as if it had only been looking for somebody.'); } chill();
    },
  },
  {
    id: 'spearhead', outs: ['finish', 'leave'], most: 1, when: (g) => bigHere(g) < 5 && here(g, 'dovo'),
    async run(R, g) {
      const p = R.ahead(46, -8), d = own(R.beast('deer', 'script', p)), m = new Mold(); m.add(loft([[0, 0, 0, 0.02], [0.3, 1.1, 0.1, 0.02]], 6), '#8a6a48'); const st = R.put(m, p); const follow = R.every(() => { st.position.set(d.pos.x, d.pos.y + (d.dead ? 0.35 : 0.9), d.pos.z); d.model.pose.headDown = 0.6; });
      R.say('A deer, standing by itself, with somebody else’s spear in it.');
      const o = await R.pick('It will not live', 'Whoever threw that is still coming, or has stopped', () => d.pos, [{ id: 'finish', t: '', how: 'throw', on: d, at: () => d.pos, done: () => d.dead }]); if (o === 'leave') { follow(); R.say('It watches them go by. It does not have any running left.'); return; }
      const H = await R.bring(['dovo'], { to: { x: d.pos.x + 2, z: d.pos.z + 1 }, run: 6.4, long: 60 }); if (!H) { follow(); R.say('Nobody comes. It is a good spear. They leave it standing up, where somebody could see it.'); return; } const h = H[0]; h.face = g.me.pos; R.say('A boy, who has been running since the morning. He looks at the deer, and at their two spears, and at how many of them there are.'); const n0 = d.taken;
      const q = await R.pick('He thinks it is yours now', '', () => d.pos, [{ id: 'his', t: 'Step back from it', how: 'go', at: () => R.off(d.pos, 7, 3.1), r: 2.5 }, { id: 'half', t: '', how: 'still', done: () => d.taken > n0 }], 40, 60); follow();
      if (q === 'half') R.say('He waits until they have what they want. Then he gets his spear back, and starts on the rest, quickly, as if they might change their minds.'); else { d.taken = 1; g.people.recall('dovo', 'gave him the deer'); R.say('He sits down next to it, with one hand on its neck. He is not old enough for this either.'); }
    },
  },
  {
    id: 'cub', outs: ['back', 'near', 'leave'], most: 1, teeth: true, when: (g) => bigHere(g) < 5,
    async run(R, g) {
      const p = R.ahead(44, 7), c = own(R.beast('lion', 'script', p, 0.42)); let t = 0; const cry = R.every((dt) => { t += dt; c.model.pose.jaw = Math.sin(t * 2) > 0.6 ? 0.9 : 0; if (Math.random() < dt * 0.35) c.voice(0.35); if (c.dist(g.me.pos) < 9) c.goal = null; });
      R.say('Something small is shouting, on its own, in the middle of the open.'); let seen = 0; const watch = R.every((dt) => { const d = c.dist(g.me.pos); if (d < 34 && d > 17) seen += dt; });
      const o = await R.pick('A lion cub, and no lion', 'Its mother can hear it too', () => c.pos, [{ id: 'near', t: '', how: 'go', at: () => c.pos, r: 4 }, { id: 'back', t: '', how: 'still', r: 28, done: () => seen > 13 }]); watch(); const mum = own(R.beast('lion', 'script', R.off(p, 46, 0.7))); mum.voice(1); mum.goal = p; mum.goalSpeed = 6;
      if (o === 'near') {
        R.say('It comes straight to Neander and stands on his foot.'); await R.wait(2.5); let away = 0; const w = R.every((dt) => { mum.goal = { x: c.pos.x, z: c.pos.z }; if (g.me.dist(c.pos) > 13) away += dt; });
        const q = await R.pick('Here she is', 'Go backward, slowly, and keep looking at her', () => c.pos, [{ id: 'off', t: '', how: 'back', at: () => c.pos, done: () => away > 1 }, { id: 'stay', t: '', how: 'still', done: () => mum.dist(c.pos) < 5 && g.me.dist(c.pos) < 10 }], 60, 40); w(); if (q === 'stay' || g.me.speed > 4) { cry(); await R.fight([mum], 'She does not know what you wanted'); return; } R.say('She could reach them in two breaths. She picks up the cub instead, by the whole of its neck, and it hangs there looking pleased.');
      } else R.say('She comes out of the grass at a run, and slows down, and walks the last bit as if she had not been worried.');
      cry(); await R.wait(3); for (const [i, x] of [mum, c].entries()) { x.goal = R.off(p, 70, i * 0.05); x.goalSpeed = 2.6; } await R.wait(6);
    },
  },
  {
    id: 'stubborn', outs: ['sit', 'leave'], most: 1, when: (g) => { const v = g.village, h = g.people.get('haro'); return here(g, 'haro') && !!v.site && !g.people.riding(h!) && h!.dist(v.site.rock) < 2 && h!.dist(g.me.pos) < 75; },
    async run(R, g) {
      const h = R.person('haro', null as never), p = { x: h.pos.x, z: h.pos.z }; h.pose.sit = true;
      const o = await R.pick('A man is sitting on a rock', 'He does not turn round', p, [{ id: 'sit', t: 'Sit down too', how: 'use', at: () => ({ x: p.x + 1.7, z: p.z + 0.6 }), r: 1.8, hold: 0.4 }]);
      if (o === 'sit') { const L = ['He looks at the valley. So they look at the valley.', 'A cloud goes from one side of it to the other. It takes about as long as you would think.', 'He makes a small noise and points. Far off, where the light is, something is moving. It could be anything. It is a long way away and it is alive.', 'Then he goes back to looking.']; g.me.pose = { sit: true }; g.mate.pose = { sit: true }; R.undo = () => { g.denny.pose = {}; g.neander.pose = {}; }; for (const t of L) { R.say(t); const t0 = g.clockwork; await R.until(() => g.clockwork - t0 > 7.5 || g.me.speed > 0.6); if (g.me.speed > 0.6) break; } g.people.recall('haro', 'looked with him'); }
      else R.say(rnd(['He was there before they came, and he is there after they have gone.', 'Neander looks back three times. He has not moved.']));
    },
  },
  {
    id: 'groom', outs: ['sit', 'leave'], most: 1, when: (g) => g.sky.night < 0.4 && !winter(g),
    async run(R, g) {
      const p = R.ahead(26, 4), n = g.mate; R.say(`${n.name} is scratching. ${n.name} has been scratching since yesterday.`); const m = new Mold(); R.stone(m, 0, 0.18, 0, 0.7, 0.32, 0.6, 9); R.put(m, p);
      const o = await R.pick('A flat stone in the sun', 'Good light, for looking through somebody’s hair', p, [{ id: 'sit', t: 'Sit down and look', how: 'use', at: () => p, r: 2.4, hold: 0.5 }]); if (o === 'leave') { R.say('They walk on, and now she is scratching too.'); return; }
      n.mode = 'stay'; R.undo = () => { g.denny.pose = {}; g.neander.pose = {}; n.mode = 'follow'; }; const y = g.me.yaw; n.put(g.me.pos.x + Math.sin(y) * 0.8, g.me.pos.z + Math.cos(y) * 0.8, y); n.pose = { sit: true }; g.me.pose = { sit: true, reach: true }; for (const t of ['One. It cracks between two nails.', 'Four. Five. His hair is like the inside of a nest. There is a piece of leaf in it from another valley.', 'He goes quite heavy. After a while she sees that he is asleep, sitting up.', 'She does the other side anyway.']) { R.say(t); const t0 = g.clockwork; await R.until(() => g.clockwork - t0 > 6.5 || g.me.speed > 0.6); if (g.me.speed > 0.6) break; }
    },
  },
  {
    id: 'hand', outs: ['mark', 'leave'], most: 1,
    async run(R) {
      const p = R.ahead(44, 5); slab(R, p, 1); const o = await R.pick('A small red hand on a rock', 'It is lower down than yours would be', p, [{ id: 'mark', t: 'Put yours next to it', how: 'use', at: () => p, r: 2.8, hold: 1.4 }]); if (o === 'mark') { slab(R, p, 2); R.owe('hand'); R.say('Whoever it was had to reach up. Denny has to bend down.'); } else R.say('Whoever it was, they were about six.');
    },
  },
  {
    id: 'handback', outs: ['look', 'leave'], owed: 'hand', most: 1,
    async run(R) {
      const p = R.ahead(44, 5); slab(R, p, 3); const o = await R.pick('That rock has hands on it', '', p, [{ id: 'look', t: 'Look closer', how: 'use', at: () => p, r: 2.8, hold: 0.7 }]); R.paid('hand'); if (o === 'look') { R.say('The small hand. Next to it a big one, too high up, with the thumb on the wrong side. Somebody has been trying to do Denny’s.'); await R.wait(7); R.say('And lower down than all of them, a paw. They must have had to hold him still.'); }
    },
  },
  {
    id: 'stare', outs: ['back', 'throw', 'leave'], most: 2, teeth: true, when: (g) => bigHere(g) < 5,
    async run(R, g) {
      const c = own(R.beast('cat', 'script', R.ahead(34, 3))); c.yaw = c.yawTo(g.me.pos); let bold = 0, stare = 0; const from = { x: 0, z: 0 }; Object.assign(from, { x: g.me.pos.x, z: g.me.pos.z });
      const off = R.every((dt) => { if (R.gone(c)) return true; const d = c.dist(g.me.pos), look = Math.cos(g.me.yawTo(c.pos) - g.cam.yaw) > 0.82; c.model.pose.crouch = 0.8; c.goal = { x: g.me.pos.x, z: g.me.pos.z }; c.goalSpeed = d < 9 || look ? 0 : 2.4; if (look && d > 5) stare += dt; else bold += dt; if (d < 7) bold += dt * 2; });
      R.say(`${g.mate.name} stops first. Then the birds. There is a cat in the grass, looking at them, all of it, right down to the tail.`);
      const o = await R.pick('It has not decided yet', 'Do not run and do not turn round. Go backward', () => c.pos, [{ id: 'back', t: '', how: 'back', at: () => c.pos, done: () => stare > 7 && c.dist(g.me.pos) > 24 }, { id: 'throw', t: '', how: 'throw', on: c, at: () => c.pos, r: 26, done: () => c.dead || c.hp < c.stats.hp }, { id: 'pounce', t: '', how: 'leave', done: () => bold > 5 }], 70, 60); off();
      if (R.gone(c)) return; if (o === 'back' || (o === 'leave' && bold < 5)) { c.fear = { ...c.pos }; c.goal = R.off(c.pos, 50, 0); c.goalSpeed = 3; R.say('Then it is only grass. It was never not going to be grass.'); await R.wait(3); } else await R.fight([c], o === 'throw' ? 'That decided it' : 'It has decided');
    },
  },
  {
    id: 'ruka', outs: ['wait', 'call', 'leave'], most: 1, when: (g) => g.wolf?.brain === 'pal' && bigHere(g) < 5,
    async run(R, g) {
      const w = g.wolf!, p = R.ahead(40, 14), o2 = own(R.beast('wolf', 'script', p)); w.brain = 'script'; w.goal = { x: p.x + 2, z: p.z + 1 }; w.goalSpeed = 4; const back = () => { if (g.animals.includes(w) && w.brain === 'script') { w.brain = 'pal'; w.goal = null; } }; R.undo = back; const c0 = g.tally.call ?? 0; let t = 0; o2.voice(0.5);
      R.say('{wolf} stops. There is another wolf, by itself, on the slope. She goes to see.'); const play = R.every((dt) => { t += dt; if (t > 6) { const a = t * 1.1; w.goal = { x: p.x + Math.sin(a) * 6, z: p.z + Math.cos(a) * 6 }; w.goalSpeed = 5; o2.goal = { x: p.x + Math.sin(a - 1) * 6, z: p.z + Math.cos(a - 1) * 6 }; o2.goalSpeed = 5; } });
      const o = await R.pick('She has met somebody', `Wait for her, or ${g.input.touch ? 'call' : 'call with Q'}, or go on`, p, [{ id: 'call', t: '', how: 'call', done: () => (g.tally.call ?? 0) > c0 }, { id: 'wait', t: '', how: 'still', done: () => t > 26 }], 60, 60); play(); const stays = o === 'call' ? Math.random() < 0.4 : Math.random() < 0.3;
      if (stays) { w.goal = R.off(p, 60, 0.2); o2.goal = R.off(p, 60, 0.25); R.say(o === 'call' ? 'She turns her head. She heard. Then the two of them go over the hill.' : 'They go over the hill together, not fast.'); await R.wait(14); R.say('It is odd how much quieter two is than three.'); await R.wait(16); w.put(R.off(g.me.pos, 24, 2.5).x, R.off(g.me.pos, 24, 2.5).z); back(); R.undo = null; R.say('And then she is just there again, walking where she walks, with a burr in her ear. Nobody asks.'); }
      else { o2.goal = R.off(p, 70, 0); o2.goalSpeed = 3; back(); R.undo = null; R.say(o === 'call' ? 'She comes. Halfway, she stops, and looks round, and then she comes the rest.' : 'The other one goes. She stands and watches it, and then she comes and leans on the back of Denny’s knees.'); }
    },
  },
  {
    id: 'tornear', outs: ['give', 'stone', 'leave'], most: 1, teeth: true, when: (g) => food(g) >= 3 && g.save.chapter >= 7,
    async run(R, g) {
      // The one from the first night. She is not here to fight: there are too many of them for that, and one of her.
      const m = g.me, h = own(R.beast('hyena', 'script', R.dry({ x: m.pos.x - Math.sin(g.cam.yaw) * 34, z: m.pos.z - Math.cos(g.cam.yaw) * 34 }), 1.25)); let hit = false, down: { x: number; z: number } | null = null, ate = 0; h.floor = 14; const h0 = h.hits;
      const walk = R.every(() => { if (R.gone(h)) return true; if (h.hits > h0) hit = true; const d = h.dist(m.pos); if (hit) { h.goal = R.off(h.pos, 40, 0); h.goalSpeed = 5; return; } if (down) { if (h.dist(down) > 1.6) { h.goal = m.dist(down) > 13 ? down : null; h.goalSpeed = 1.6; } else { h.goal = null; ate++; h.model.pose.headDown = 1; } return; } h.goal = d > 22 ? { x: m.pos.x, z: m.pos.z } : d < 13 ? R.off(h.pos, 10, 0) : null; h.goalSpeed = Math.max(1.5, Math.min(6, m.speed + 0.3)); });
      R.say('There is somebody walking behind them. When they stop, she stops. One ear is in two pieces.'); await R.wait(5);
      const o = await R.pick('Torn Ear is following them', 'She is on her own, and she is very thin', () => h.pos, [{ id: 'give', t: 'Put some food down', how: 'use', at: () => ({ x: m.pos.x + Math.sin(m.yaw) * 1.2, z: m.pos.z + Math.cos(m.yaw) * 1.2 }), r: 2.6, hold: 1, when: () => food(g) >= 3 }, { id: 'stone', t: '', how: 'throw', on: h, r: 26, at: () => h.pos, done: () => hit }], 60, 60);
      if (o === 'give') { down = { x: m.pos.x + Math.sin(m.yaw) * 1.2, z: m.pos.z + Math.cos(m.yaw) * 1.2 }; spend(g, 3); const b = new Mold().add(ball(0, 0.08, 0, 0.2, 0.09, 0.14), '#8a3426'); R.put(b, down); R.say('Three pieces, on the grass. Neander looks at them, and at her, and does not say it.'); await R.until(() => ate > 60 || R.gone(h) || m.dist(down!) > 80); if (R.gone(h)) { walk(); return; } h.model.pose.headDown = 0; R.say('She does not eat it. She picks it all up, and goes back the way she came. It was not for her, then.'); }
      else if (o === 'stone') R.say('It hits her on the shoulder. She gives them a look, the kind you give weather, and turns round.'); else R.say('After a while there is nobody behind them. That is not the same as nobody being there.');
      walk(); if (!R.gone(h)) { h.model.pose.headDown = 0; h.goal = R.off(h.pos, 70, 0.2); h.goalSpeed = 2.6; let t = 0; await R.until(() => (t += 1 / 30) > 14 || h.dist(m.pos) > 62); g.remove(h); }
    },
  },
  {
    id: 'sleeper', outs: ['wood', 'wake', 'leave'], most: 1, teeth: true, when: (g) => { const h = g.people.get('isi'), d = h?.dist(g.me.pos) ?? 1e9; return g.save.inv.wood >= 2 && here(g, 'isi') && d < 75 && d > 24 && !!h!.pose.sit; },
    async run(R, g) {
      // She never finds out. That is the whole of it.
      const h = R.person('isi', null as never), p = { x: h.pos.x + Math.sin(h.yaw) * 1.9, z: h.pos.z + Math.cos(h.yaw) * 1.9 }, f = g.addFire(p.x, p.z); f.fuel = 26; h.pose = { sit: true }; const eyes = [0, 1].map((i) => own(R.beast('wolf', 'script', R.dry({ x: p.x + Math.sin(2 + i * 1.3) * 17, z: p.z + Math.cos(2 + i * 1.3) * 17 })))); eyes.forEach((w) => { w.yaw = w.yawTo(p); w.model.pose.lie = 1; }); let up = false; const watch = R.every(() => { f.fuel = Math.max(f.fuel, f.fuel > 60 ? 0 : 16); if (g.me.dist(h.pos) < 7 && g.me.speed > 3.4) up = true; });
      const o = await R.pick('A girl is asleep, sitting up', 'Her fire has nearly gone out. Two wolves are lying in the grass, waiting for it. Do not run', p, [{ id: 'wood', t: 'Put two sticks on, quietly', how: 'use', at: () => p, r: 2.3, hold: 1.6, when: () => g.save.inv.wood >= 2 && !up }, { id: 'wake', t: 'Wake her', how: 'use', at: () => h.pos, r: 1.7, hold: 0.6, when: () => !up }, { id: 'wake', t: '', how: 'use', at: () => ({ x: 0, z: 1e5 }), r: 0, done: () => up }]); watch();
      if (o === 'wood') { g.save.inv.wood -= 2; g.ui.pop('−2 wood'); g.keep(); audio.play('chop', 0.3); f.fuel = 260; R.say('One, and then the other, so that they do not crack. The light goes out over the grass, and four green eyes get up, and go and be somewhere else.'); eyes.forEach((w, i) => { w.model.pose.lie = 0; w.goal = R.off(w.pos, 60, i - 0.5); w.goalSpeed = 2.4; }); await R.wait(8); R.say('She has not moved. She has her thumb inside her fist. They go away on the sides of their feet.'); g.people.recall('isi', 'fed her fire'); }
      if (o === 'wake') { h.pose = {}; h.face = g.me.pos; h.drawn = true; h.spears = 1; f.fuel = 120; R.say('She is on her feet with a spear in her hand before her eyes are open. Then she sees the wolves, and then she sees the fire, and she works it out in that order.'); eyes.forEach((w, i) => { w.model.pose.lie = 0; w.goal = R.off(w.pos, 60, i - 0.5); w.goalSpeed = 5; }); await R.wait(8); h.drawn = false; R.say('She is not at all pleased. She feeds the fire with her back to them. Then she holds one hand out behind her, open, for a moment.'); }
      if (o === 'leave') R.say('From the next rise the fire is one red dot. Then it is behind the hill, and nobody knows.'); if (o !== 'leave') await R.wait(4);
    },
  },
  {
    id: 'song', outs: ['answer', 'leave'], most: 2, when: (g) => g.sky.hour > 18.5 && here(g, 'bem', 'sall', 'tikk') && !!g.village.site && g.village.near(g.me.pos.x, g.me.pos.z, 95) && !g.village.near(g.me.pos.x, g.me.pos.z, 30),
    async run(R, g) {
      const p = g.village.site!.c, L = ['bem', 'sall', 'tikk'].map((id, i) => { const h = R.person(id, p), q = { x: p.x + Math.sin(i * 2.1) * 2.2, z: p.z + Math.cos(i * 2.1) * 2.2 }; void R.until(() => { h.goal = h.dist(q) > 0.8 ? { ...q, r: 0.6 } : null; return !h.goal; }).then(() => { h.face = p; h.pose.sit = i !== 2; }).catch(() => {}); return h; }), c0 = g.tally.call ?? 0; let n = 0, t = 3; const hum = R.every((dt) => { t -= dt; if (t < 0) { t = 5.5; for (const [i, q] of L.entries()) audio.speak(['hoo', 'ha', 'hee'][i], q.pitch); } n = (g.tally.call ?? 0) - c0; });
      R.say('Somebody is singing, across there. Three people, and one of them is small, and is always a bit behind.');
      const o = await R.pick('They stop, and wait, and start again', 'There is a gap in it, as if it was meant for somebody', () => (g.me.dist(p) < 60 ? p : g.me.pos), [{ id: 'answer', t: '', how: 'call', at: () => p, r: 80, done: () => n > 0 }], 90, 45); hum();
      if (o === 'answer') { L.forEach((q) => { q.pose = {}; q.face = g.me.pos; }); R.say('Neander puts his own noise into the gap. It is much too low. Over there everybody stands up.'); await R.wait(6); audio.speak('hee', L[2].pitch); R.say('And then they sing it again, and leave the gap a bit bigger.'); await R.wait(8); R.say('It goes on like that for as long as they can hear it. It is the people at the bend. They sing it the same way every night, and from now on there is a gap in it.'); g.people.recall('sall', 'sang'); }
      else R.say('The song goes round again, with the hole still in it.');
    },
  },
  {
    id: 'front', outs: ['carry', 'leave'], most: 1, when: (g, R) => { const a = R.ahead(44); return !winter(g) && g.sky.storm < 0.35 && g.burn.can(a) && g.burn.can(R.off(a, 10, 1.5)); },
    async run(R, g) {
      const w = g.wind, p = R.ahead(42), side = { x: w.dir.z, z: -w.dir.x }, at = (k: number, b = 0) => ({ x: p.x + side.x * k - w.dir.x * b, z: p.z + side.z * k - w.dir.z * b }), c = own(R.beast('deer', 'script', R.dry(at(0)), 0.5)), doe = own(R.beast('deer', 'script', R.dry(at(12, -34)))); c.model.pose.lie = 1; let lit = false; R.say('The whole of the wind smells of burning. Things are coming the other way, big ones and small ones, and none of them so much as look at each other.');
      for (let i = -4; i < 5; i++) if (g.burn.light(at(i * 3.2, 26), 90)) lit = true; if (!lit) { g.remove(c); g.remove(doe); R.say('And then it finds the wet ground, and stops, as if somebody had told it to.'); return; } let up = false; const h = g.me, bag = R.every(() => { doe.goal = null; if (R.gone(c)) return true; if (up) { c.goal = null; c.pos.set(h.pos.x + Math.sin(h.yaw) * 0.5, h.pos.y, h.pos.z + Math.cos(h.yaw) * 0.5); c.hop = 0.8; c.yaw = h.yaw + 1.57; } });
      const o = await R.pick('A small one is lying in the grass', 'Its mother told it to stay there. The fire is coming', p, [{ id: 'carry', t: 'Pick it up and go', how: 'use', at: () => c.pos, r: 2.6, hold: 0.7 }], 50, 60);
      if (o === 'carry') { up = true; audio.play('pick'); R.say('It weighs nothing. All of it is heart.'); const to = R.dry(at(12, -30)); await R.pick('Get it out of the way', 'Go with the wind, and then to one side', () => to, [{ id: 'there', t: 'Here', how: 'go', at: () => to, r: 6 }], 1e4, 80); up = false; c.model.pose.lie = 0; c.pos.y = 0; R.say('She puts it down. It stands there with its legs in four different places.'); await R.wait(5); if (!R.gone(doe)) { c.goal = { x: doe.pos.x, z: doe.pos.z }; c.goalSpeed = 3; } R.say('There is one waiting, over there, with its ears up. It smells the small one all over, and does not like what it smells, and takes it anyway.'); await R.wait(7); }
      else R.say('When the smoke has gone by, the grass moves, and something small gets up on its own. It had been told to stay there.'); bag(); if (o !== 'carry' && !R.gone(c)) { c.model.pose.lie = 0; c.goal = { x: doe.pos.x, z: doe.pos.z }; c.goalSpeed = 7; await R.wait(2); }
      for (const q of [c, doe]) if (!R.gone(q)) { q.goal = R.off(q.pos, 60, 0); q.goalSpeed = 4; } await R.wait(6); for (const q of [c, doe]) if (!R.gone(q)) g.remove(q);
    },
  },
];

/** What each place tends to have in it. A card not listed never turns up there. The ones with people from the bend in them only happen where those people live. */
export const DECK: Record<string, Record<string, number>> = {
  home: { folk: 10, ravens: 2, embers: 2, lame: 2, foal: 2, fog: 1, shelter: 1, carry: 2, groom: 3, stubborn: 2, spearhead: 2, hand: 2, stare: 1, ruka: 3, tornear: 4, sleeper: 2, song: 3, front: 2 },
  charysh: { folk: 6, foal: 4, lame: 3, ravens: 2, groom: 1, embers: 1, front: 3, sleeper: 2 },
  teletskoye: { folk: 10, embers: 3, fog: 3, hand: 2, groom: 1, ravens: 1, sleeper: 3 },
  belukha: { folk: 8, stare: 3, ruka: 4, fog: 1, sleeper: 2 },
  kurai: { folk: 6, cub: 4, lame: 3, ravens: 2, foal: 2, groom: 2, front: 4, sleeper: 2 },
  yenisei: { folk: 8, fog: 4, hand: 3, stare: 3, embers: 2, ravens: 2, sleeper: 2 },
  baikal: { folk: 6, fog: 3, ruka: 4, embers: 1, sleeper: 3 },
  chara: { folk: 8, ravens: 2, lame: 2, hand: 2, sleeper: 3 },
  lena: { folk: 10, groom: 3, embers: 3, foal: 3, front: 3, sleeper: 2 },
  batagay: { folk: 6, cub: 3, ravens: 3, lame: 2, stare: 2, embers: 1, hand: 2, front: 2, sleeper: 3 },
  putorana: { folk: 8, ruka: 3, lame: 2, fog: 2, ravens: 2, sleeper: 2 },
};
