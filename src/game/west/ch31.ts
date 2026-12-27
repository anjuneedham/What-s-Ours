import type { Mesh } from 'three';
import { Mold } from '../../actors/mold';
import { audio } from '../../core/audio';
import { rng } from '../../core/math';
import { gapAt } from '../../world/gap';
import { P } from '../../world/places';
import { ground } from '../../world/terrain';
import { on, way } from '../gap';
import type { Story } from '../story';
import { chose, marked, pick, prop, rock } from '../threads';
import { mem } from './book';
import { GOODS, drift, extras, good, listen, near, rounds, take, talk, type Stop } from './kit';
import type { Page } from './run';
import { cutSlab } from './way';

type XZ = { x: number; z: number };
const HEAP = { x: P.ford.x - 6, z: P.ford.z + 7 }, BEND = { x: -172, z: -110 }, KIN = { x: P.camp.x + 7, z: P.camp.z - 9 }, SHE = { x: P.wolf.x, z: P.wolf.z };

/** 31. They walk into the gap in the hills and wait for what always happens, and it does not. */
export const ch31: Page = {
  season: 'autumn', hour: 9.2, at: () => ({ x: -206, z: 36, yaw: -Math.PI / 2 - 0.15 }),
  async run(s) {
    await gap(s); await pack(s); await goodbyes(s); await fire(s); await out(s);
  },
};

/* ---------- the gap ---------- */
async function gap(s: Story) {
  const g = s.g, d = g.denny, n = g.neander, found = !!g.save.lands.lena?.done; way.end = 62; await s.wait(2.6);
  s.bark('There is a gap in the hills behind the river. They have walked into it more often than she can count, and she can count quite high.'); await s.wait(6.6);
  s.bark('And every time, somewhere in there, she has thought of something she had to do at home.'); await s.wait(5.6);
  await listen(s, on(16), 'Walk into the gap', 'See how far you get this time', [['leaf', 0.4, 'Wind, in dry grass. Water, somewhere under the stones.'], ['', 0, 'This is about where it starts. It never was a loud voice. It sounds just like her.']]);
  extras(s, [{ at: { x: on(27).x, z: on(27).z + 9 }, label: 'Look at the scratches', run: () => s.bark('A row of scratches on the rock, at the height of a small girl. One for each time. She had forgotten that she did that.') }, { at: { x: on(45).x + 7, z: on(45).z + 5 }, label: 'Look under the ledge', run: () => s.bark('Someone has slept here, sitting up. The heel marks are his. He never told her he had come on his own.') }]);
  await listen(s, on(37), 'Go on a bit', 'It usually says something by now', [['wings', 0.5, 'A bird goes over. You can hear every feather it has got.'], ['', 0, 'Neander has put his head on one side. He is waiting too. She had thought that it was only her.']]);
  await listen(s, on(56), 'The place where they turn round', 'There is even a bit of a path, from all the turning', [['', 0, 'Nothing.'], ['', 0, 'A very small stone rolls down, and stops.']]);
  s.cine(); const p = on(58); d.put(p.x + 1, p.z - 0.7, -2.6); n.put(p.x - 0.6, p.z + 0.9, 0.6); s.face(d, n.pos); s.face(n, d.pos); s.shot({ x: p.x + 4.4, z: p.z + 2.6, up: 1.5 }, { x: p.x + 3.4, z: p.z + 3, up: 1.45 }, { ...p, up: 1.05 }, undefined, 34, 42);
  await s.line('They stand there, the way you stand at a door after you have knocked.'); d.pose = { sit: true }; n.pose = { sit: true }; await s.line('Then they sit down. It would be rude not to give it a chance.'); await s.wait(1.6);
  await s.line('It does not come.'); d.model.mood = 'afraid'; await s.line('So she says it herself, out loud, to see what it sounds like.'); await s.line('“If I go, who is here when she comes back?”', d);
  await s.line(found ? 'It sounds like a small girl in a cave. Her mother has a fire of her own, on a big river, and people to shout at. She knows where that is. She has known for some time.' : 'It sounds like a small girl in a cave, keeping very quiet, and doing as she was told.'); d.model.mood = 'sad'; await s.line('It was never anybody else. It was only her, being careful.'); d.model.mood = null;
  n.pose = { sit: true, point: 0 }; await s.line('Neander touches her on the top of the head. Then he touches himself on the top of the head.'); await s.line('“One. Two.”', n); n.pose = { sit: true }; await s.line('That was what his said. An old man, counting people in the dark, and stopping too soon. He has just finished it for him.'); await s.line('They listen for a bit longer, in case. A beetle goes by. It has somewhere to be.'); s.play();
  way.end = 74; await s.reach(on(68), 3, 'Take one step further', 'Nobody has said not to'); audio.play('learn', 0.6); s.bark('Nothing happens. It is surprisingly hard to do, when nothing happens.'); await s.wait(5);
  s.bark('Up ahead there is light on the rocks that does not come from this side.'); await s.wait(4.6); await s.point(on(100), 'Show him the light', true); await s.line('{far}.', n); s.bark('He says it as if it was something to eat.'); await s.wait(3.6);
  g.note('gap31');
}

/* ---------- five things ---------- */
async function pack(s: Story) {
  const g = s.g, w = mem(g.save), D = g.denny, tooth = chose(g, 'tooth') === 'keep', line = g.people.knows('oru', 'fed her fire') || g.people.knows('oru', 'sat') || !!g.save.towns?.t.bend?.did?.length;
  await s.pass('They go home. Nobody told them to. They go because you do not leave on a long walk with a wet coat and one spear.', () => { D.put(1, -141, Math.PI); g.neander.put(3, -140.4, Math.PI); g.wolf?.put(-1.5, -140, 2); g.hearth.fuel = 80; g.sky.hour = 12; g.checkpoint = { x: 1, z: -141 }; }); s.play();
  const all: [string, string][] = [['tar', 'The black glue. It took them a whole winter and most of a tree to get it right.'], ['ochre', 'Red earth. You can always say who you are, if you have got some of that.'], ['flint', 'The good blade. Neander made it, and then he looked at it for a day.'], ['fat', 'Fat, in a gut. It is light, and it is supper, and it is good for hands.'], ['fur', 'The soft fur. It used to be a very bad-tempered animal.'], ['horn', 'A piece of the One Horn. It is not for anything. It is only from then.'], ['meat', 'Dried meat. Nobody has ever been sorry that they brought it.'], ['shiny', 'A round shiny stone. He found it in the river, and he has never said what he thinks it is.'], ...(tooth ? [['tooth', 'The carved tooth, from the grass where his people slept. She has had it on her own string all this time.'] as [string, string]] : []), ...(line ? [['line', 'Oru’s line, made out of the back of a deer. It has never broken. She would like you to know that.'] as [string, string]] : [])];
  w.have = []; const at = (i: number): XZ => ({ x: Math.sin((i / (all.length - 1) - 0.5) * 2.6) * 5.2, z: -149 + Math.cos((i / (all.length - 1) - 0.5) * 2.6) * 5.6 }), M: Mesh[] = all.map(([id], i) => prop2(s, good(id), at(i)));
  s.bark('Everything they own, on the ground in front of the cave. There is not much of it. There is still too much.'); let n = 0; const left = new Set(all.map((_, i) => i)); const go = () => s.goal(`Take five things (${n} of 5)`, 'What you can carry, and still run. The rest stays here', () => [...left].map(at).sort((a, b) => g.me.dist(a) - g.me.dist(b))[0] ?? null); go();
  await new Promise<void>((res) => all.forEach(([id, t], i) => g.asks.push({ id: 'pk' + i, at: () => at(i), r: 1.9, label: `Take ${GOODS[id].n}`, hold: 0.6, story: true, when: () => left.has(i), run: () => { left.delete(i); M[i].visible = false; take(s, id, true); audio.play('pick'); s.bark(t); if (++n < 5) go(); else { g.asks = g.asks.filter((a) => !a.id.startsWith('pk')); s.goal(''); res(); } } })));
  await s.wait(5); s.bark('Neander puts one thing back, and then he gets it out again when he thinks that she has turned round.'); await s.wait(5);
}
const prop2 = (s: Story, o: Mesh, p: XZ) => { o.position.set(p.x, ground(p.x, p.z), p.z); o.rotation.y = p.x * 2; s.g.scene.add(o); s.marks.push(o); return o; };

/* ---------- who they say it to ---------- */
async function goodbyes(s: Story) {
  const g = s.g, G = g.people, d = g.denny, n = g.neander; drift(s, 16.4, 420); const mum = !!g.save.lands.lena?.done, m = new Mold(); rock(m, 0, 0.5, 0, 0.95, 1, 0.66, 31); const heap = prop(s, m, HEAP, 0.5); g.flora.block(HEAP.x, HEAP.z, 0.9); const st = new Mold(); cutSlab(st, 9, -1, 1, 0.9); prop(s, st, KIN, 0.4); g.flora.block(KIN.x, KIN.z, 0.8);
  const bend = ['oru', 'bem', 'sall', 'tikk', 'haro'].find((id) => G.alive(id))!, who = () => G.get(bend), B = g.save.towns?.t.bend, sat = Object.values(B?.sat ?? {}).reduce((a, b) => a + b, 0) + (B?.did?.length ?? 0);
  // She waits for them, whatever else is being done at the bend.
  let told = false; s.every(() => { if (told) return true; const h = who(); if (h && !G.held(bend) && !h.down) { G.hold(bend); h.goal = null; } });
  const L: Stop[] = [
    { at: { x: -4.4, z: -177.6 }, label: 'Say goodbye to the wall', r: 3.2, run: async () => {
      s.cine(); s.shot({ x: -0.6, z: -172.6, up: 1.4 }, { x: -1.4, z: -173.4, up: 1.4 }, { x: -5, z: -179, up: 1.4 }, undefined, 22, 46); d.put(-3.6, -176.6, d.yawTo({ x: -5.4, z: -179.4 })); d.pose = { reach: true }; await s.line('All of it is up there. The bear, and the river, and the one that was going to be a horse.'); await s.line('She puts her hand on her first hand. The one on the wall is so much smaller that it goes right underneath and disappears.');
      n.put(-1.4, -176, n.yawTo(d.pos)); await s.line('Neander counts the animals. He gives the last one a pat.'); await s.line('A wall is quite a hard thing to leave. You cannot even turn it round so that it is not looking.'); s.play(); } },
    { at: HEAP, label: 'Leave two red fingers', r: 3, hold: 1.4, run: async () => {
      g.scene.remove(heap); const o = marked(s, HEAP, 0.5); o.visible = true; audio.play('found', 0.6); s.cine(); d.put(HEAP.x + 1.5, HEAP.z + 1.8, d.yawTo(HEAP)); s.face(d, HEAP); d.crouch = true; s.shot({ x: HEAP.x + 3.4, z: HEAP.z + 3.4, up: 1.4 }, { x: HEAP.x + 2.4, z: HEAP.z + 3.2, up: 1.3 }, { ...HEAP, up: 0.6 }, undefined, 20, 42);
      await s.line('Two fingers, red, on the stone by the crossing. That is how her mother did it, all the way down the river.'); await s.line('She turns her hand over and makes them lean a little, to the west.');
      await s.line(mum ? 'Somebody on the Lena taught her that, before she could talk. Somebody who might send a person to look, one day, and who will be very rude about the angle.' : chose(g, 'chair') || g.save.lands.charysh?.done ? 'She followed marks like these for a long way, and there is still road at the other end of them. Now there is one that points to her.' : 'If anybody comes up the river looking for a small girl, they will want to know that she got big.'); d.crouch = false; s.play(); } },
    { at: () => who()?.pos ?? BEND, label: 'Tell them that you are going', r: 3.2, run: async () => {
      told = true; const h = who(); if (!h) { s.bark('Nobody is at home. The fire is banked. She leaves some of the meat where the boy will find it, and counts it for him first.'); await s.wait(6); return; } G.hold(bend); h.goal = null; h.pose = {}; const nm = G.knows(bend, 'sat') || sat ? h.name : 'The one by the fire';
      await talk(s, h, [`${nm} looks at the spear, and at the bundle, and at how the straps have been tied twice.`, sat > 6 ? 'There is no need to explain it. Two fingers, walking. A hand that goes a long way off. All the heads come round.' : 'Denny makes two fingers walk, and go on walking, off the end of her arm.', bend === 'oru' ? 'Oru had a brother who went along the river like that. She looks for a long time at the fingers.' : `${nm} makes the fingers come back again. It is a question.`, [chose(g, 'home') === 'hill' ? '{again}.' : '{far}.', d], sat > 6 ? 'Then everybody has to touch everybody. It takes ages. The boy counts them, and gets a different number every time, and minds.' : 'They nod. They have not known each other all that well. It turns out that this does not make it any easier.']); G.free(bend); G.recall(bend, 'told them'); } },
    { at: KIN, label: 'Look at the old man’s stone', r: 3.2, hold: 1, run: async () => {
      s.cine(); n.put(KIN.x + 1.75, KIN.z + 0.7, n.yawTo(KIN)); d.put(KIN.x - 1.5, KIN.z + 1.7, d.yawTo(KIN)); s.face(n, KIN); s.face(d, KIN); s.shot({ x: KIN.x + 2.9, z: KIN.z + 4.8, up: 1.6 }, { x: KIN.x + 1.8, z: KIN.z + 4, up: 1.4 }, { x: KIN.x, z: KIN.z, up: 0.9 }, undefined, 36, 40); await s.line('This is where his people had their fire. The rings have grown over. But the old man always leaves something that will not.');
      await s.line('A long cut. And at one end of it, three short ones.'); n.pose = { point: 0 }; await s.line('Neander puts his finger on the end with nothing. That is behind you. He runs it along to the end with the short ones.'); await s.line('That is where we are going.'); n.pose = { reach: true };
      await s.line(chose(g, 'smoke') === 'hide' ? 'She once kicked earth over the ash of his people’s fire, so that he should not see it. She has told him since. He looks at the stone, and at her, and moves up to make room.' : chose(g, 'beds') === 'river' ? 'The first winter, she pointed down the river when he asked where the others were. It was not the right way, quite. This is.' : 'He asked her once where the others were, and all that she could show him was one warm bed. It had been written down here the whole time.');
      await s.line('It points west. It points straight at the gap.'); await s.line('{kin}.', n); s.play(); g.note('oldline'); } },
  ];
  if (g.save.wolf) L.push({ at: SHE, label: chose(g, 'wolf') === 'call' ? 'Let her go and look' : 'Wait for her', r: 4, run: async () => {
    const w = g.wolf; s.cine(); d.put(SHE.x + 2, SHE.z + 1, -1); n.put(SHE.x + 3.2, SHE.z + 2.2, -1); if (w) { w.put(SHE.x - 1.4, SHE.z - 1.4, -2); w.mode = 'sit'; } s.shot({ x: SHE.x + 5, z: SHE.z + 4, up: 1.7 }, { x: SHE.x + 4, z: SHE.z + 3.6, up: 1.5 }, { x: SHE.x - 1, z: SHE.z - 1, up: 0.6 }, undefined, 26, 42); audio.play('howl', 0.7);
    await s.line('This is the place where they found {wolf}, in the snow, with her leg the wrong way.'); await s.line(chose(g, 'wolves') === 'look' ? 'She howls. A good way off, on the hill, five voices answer. She listens to all of it, right to the end.' : chose(g, 'wolves') === 'fight' ? 'She howls. She waits. Nobody up there has answered her for a long time, and they all three know why.' : 'She howls, and puts her head on one side.');
    await s.line(chose(g, 'wolf') === 'free' ? 'She was asked once before, and nobody called her, and she came back on her own. It would be silly to ask again. They ask again.' : 'Last time, Denny called her back. This time she keeps her hands in her lap and does not say a word.'); if (w) w.mode = 'idle'; await s.line('{wolf} gets up. She walks round them, once, close enough to lean. Then she goes on ahead, as if it had been her idea.'); if (w) { w.goal = { x: SHE.x + 6, z: SHE.z - 6 }; } s.play(); } });
  s.bark('There are some people to tell. There are some things to tell, too, that are not people.'); await rounds(s, 'Say goodbye', 'The wall, the crossing, the old camp in the east, the bend in the river', L); g.sky.hour = Math.max(g.sky.hour, 17); await s.wait(1);
}

/* ---------- the last evening ---------- */
async function fire(s: Story) {
  const g = s.g, d = g.denny; await s.pass('And then it is evening, and there is only the fire left.', () => { d.put(2.4, -166.4, Math.PI); g.neander.put(4, -165.6, Math.PI); g.wolf?.put(3, -164, 3); g.hearth.fuel = 90; g.sky.hour = 20.2; g.checkpoint = { x: 2.4, z: -166.4 }; }); s.play();
  s.bark('It has not been out since the first winter. That was her job. Nobody had to tell her.'); await s.wait(5.4);
  const v = await pick(s, 'w_fire', 'What about the fire?', 'You cannot take it with you. Not all of it', [{ v: 'bend', label: 'Take a live coal to the people of the bend', at: { x: 5.2, z: -168.6 } }, { v: 'bank', label: 'Bank it deep, and leave wood by it', at: { x: 0, z: -169 } }, { v: 'out', label: 'Put it out yourself', at: { x: -5, z: -169.4 } }]);
  s.cine(); d.put(1.1, -171.2, d.yawTo(P.hearth)); d.crouch = true; s.hearthShot(26);
  if (v === 'bend') { await s.line('She takes one coal out of the middle, in a shell of clay, with moss round it. It breathes when she blows on it.'); g.people.recall('oru', 'her fire'); g.people.recall('bem', 'her fire'); await s.line('Bem comes for it himself, in the dark. He carries it home in both hands, and does not look where he is going once.'); await s.line('Now there is some of her fire at the bend. If it is still burning, it is still hers. She likes that better than she thought she would.'); }
  else if (v === 'bank') { await s.line('She puts ash over it, as thick as a hand, and the big wood on top, end to end. It might last two days. It might last three.'); await s.line('Then she stacks wood by the wall. Dry, small, the way you would want it if you came in from the snow and your fingers did not work.'); await s.line('It is not for anybody. It is only so that it is there.'); }
  else { g.hearth.fuel = 6; await s.line('She does it with her own hands, with earth, from the outside in. It takes much longer than you would think.'); audio.play('leaf', 0.5); await s.line('Then it is dark, and there is a smell. Neander says nothing at all, and he goes on saying it until she stops.'); await s.line('It was hers. It would have gone out without her, some night, with nobody there. She did not want it to be on its own.'); }
  d.crouch = false; await s.line('Nobody sleeps much. In the end they both lie there with their eyes shut, being tactful.');
}

/* ---------- the way out ---------- */
async function out(s: Story) {
  const g = s.g, d = g.denny, n = g.neander, S = [on(70), on(82), on(94)]; way.end = 107;
  const m = new Mold(); S.forEach((p, i) => { const a = i % 2 ? 1 : -1; rock(m, p.x + a * 3.1, 1 + ground(p.x, p.z), p.z + 1.2, 1.7, 2, 1.5, i * 3); rock(m, p.x + a * 1.2, 3.5 + ground(p.x, p.z), p.z + 0.6, 3.1, 0.75, 2.3, i * 3 + 1); }); const lid = m.build(0.1); s.g.scene.add(lid); s.marks.push(lid);
  await s.pass('In the morning there is ice on the puddles, and it is time.', () => { const p = on(44), y = -1; d.put(p.x, p.z, y); n.put(p.x + 1.6, p.z + 1.2, y); g.wolf?.put(p.x + 3, p.z + 2, y); g.cam.yaw = d.yawTo(on(62)); g.sky.hour = 7.4; g.hearth.fuel = Math.max(0, g.hearth.fuel); g.checkpoint = { x: p.x, z: p.z }; }); s.play();
  s.bark('Past the place where they turn. It has frozen in the night, and the sun has just got to the top of the rocks.'); await s.wait(6); audio.play('rumble', 0.7); g.jolt(0.25); s.bark('And up there, something lets go.'); await s.wait(2.2);
  const { over, stop } = falling(s, S);
  for (let i = 0; i < 3; i++) { await s.reach(S[i], 2.3, i ? 'Run to the next rock' : 'Run. Get under the big rock', i ? 'Between the falls. Do not stop to look' : 'The ice is letting go of the stones'); g.checkpoint = { x: S[i].x, z: S[i].z }; if (i < 2) { s.bark(['Under. They fit, if nobody breathes out.', 'Neander has got grit in his hair, and is laughing. He always does. It is not because it is funny.'][i]); s.goal('Wait', 'Listen to it. It comes in lots, with a gap in between', undefined); await s.until(() => over()); await s.wait(0.5); } }
  await s.reach(on(104), 3, 'Up, and out', 'The light is getting bigger'); stop(); g.clear = 0; await s.wait(0.5);
  s.cine(); const q = on(105); d.put(q.x, q.z, 0.9); n.put(q.x + 1.5, q.z - 0.9, 0.9); if (g.wolf) { g.wolf.put(q.x - 1.4, q.z + 0.9, 0.9); g.wolf.mode = 'sit'; } s.shot({ x: q.x - 2.6, z: q.z - 5, up: 2.2 }, { x: -276, z: 18, up: 17 }, { x: q.x + 2, z: q.z + 12, up: 1.4 }, { x: -120, z: 10, up: 3 }, 15, 48);
  await s.line('You cannot see the hill from here. There is a rock in the way. What you can see is a bit of river, and the place where the grass goes yellow first.'); await s.line(chose(g, 'w_fire') === 'out' ? 'There is no smoke. She keeps looking over the rock, at the place where it would be.' : chose(g, 'w_fire') === 'bend' ? 'There is a thin straight bit of smoke, down at the bend, and she knows whose that is.' : 'And there is still a bit of smoke, over the top of the rock.');
  await s.line('She waits for the voice one last time. She would almost have liked it to come.'); await s.line('“One. Two,” says Neander. And then he looks at the wolf, and he thinks about it.', n); await s.line(g.save.wolf ? '“Three.”' : '“Two,” he says again. It is a good number. You can do a lot with it.', n);
  s.shot({ x: q.x + 3.4, z: q.z + 3, up: 1.6 }, { x: q.x + 4, z: q.z + 3.6, up: 1.8 }, { x: q.x, z: q.z, up: 1.3 }, undefined, 10, 44); s.face(d, { x: q.x - 9, z: q.z - 20 }); s.face(n, { x: q.x - 9, z: q.z - 20 }); await s.line('Then they turn round. It is just turning round. They have done it here a hundred times.'); await s.line('Only the other way.'); await s.card('Out', 'Nobody has said when they will be back');
}
/** Stones off the wall, in lots of about four seconds, with a gap between. It hurts, and it never kills. */
function falling(s: Story, safe: XZ[]) {
  const g = s.g, r = rng(88), M: { o: Mesh; x: number; z: number; y: number; v: number; hit: boolean }[] = []; for (let i = 0; i < 9; i++) { const m = new Mold(); rock(m, 0, 0, 0, 0.45 + r() * 0.3, 0.4 + r() * 0.2, 0.42 + r() * 0.2, i); const o = m.build(0.1); o.visible = false; g.scene.add(o); s.marks.push(o); M.push({ o, x: 0, z: 0, y: -1, v: 0, hit: false }); }
  let t = 0, live = true, next = 0; const quiet = () => t % 9 > 4.4; const v = g.me.pos.clone();
  s.every((dt) => {
    if (!live) { M.forEach((q) => (q.o.visible = false)); return true; } if (g.frozen) return; const was = quiet(); t += dt; if (was && !quiet()) { audio.play('rumble', 0.8); g.jolt(0.3); }
    if (!quiet() && (next -= dt) < 0) { next = 0.32; const q = M.find((k) => k.y < 0); if (q) { const l = gapAt(g.me.pos.x, g.me.pos.z).s + 3 + r() * 9 - 3, c = on(l); q.x = c.x + (r() - 0.5) * 11; q.z = c.z + (r() - 0.5) * 11; if (!safe.some((p) => near(p, q) < 3.6)) { q.y = 15 + r() * 5; q.v = 0; q.hit = false; q.o.visible = true; } } }
    for (const q of M) { if (q.y < 0) continue; q.v += 16 * dt; q.y -= q.v * dt; const y = ground(q.x, q.z); q.o.position.set(q.x, y + Math.max(0.2, q.y), q.z); q.o.rotation.x += dt * 3; if (q.y < 1.8 && !q.hit) { q.hit = true; for (const h of [g.me, g.mate]) if (near(h.pos, q) < 1.3 && !safe.some((p) => near(p, h.pos) < 2.6) && h.hp > 40) { h.hurt(16, v.set(q.x, y, q.z), 3, g); g.jolt(0.4); } } if (q.y <= 0) { q.y = -1; audio.play('stomp', Math.max(0.1, 0.6 - near(g.me.pos, q) * 0.03)); } }
  });
  return { over: () => t % 9 > 5 && t % 9 < 6.5, stop: () => { live = false; } };
}
