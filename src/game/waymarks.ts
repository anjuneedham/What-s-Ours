import type { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { Mold, loft } from '../actors/mold';
import { ground } from '../world/terrain';
import type { Trip } from './journeys';
import { fingers, marked, pick, prop, rock } from './threads';
import type { XZ } from './road';

/** The beats of the long road that something later leans on: what they chose at three stops, what comes of it at the Lena, and three things to do on the way. */
const chosen = (T: Trip, id: string) => T.g.save.chose[id] ?? '', side = (at: XZ, a: number, d: number): XZ => ({ x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d });
/** Say several things one after another without stopping anybody. */
async function says(T: Trip, L: string[]) { const s = T.g.story; for (const t of L) { s.bark(t); await s.wait(2.6 + t.length * 0.055); } }

/* ---------- Charysh: the game ---------- */
/** The small girl knows a game. She was taught it by somebody who came through. */
export async function girlGame(T: Trip) {
  const g = T.g, s = g.story, c = T.camp, kid: Hunter = T.kin()[3] ?? T.people()[3]; kid.pose.sit = false; kid.face = g.denny.pos;
  await s.reach(() => kid.pos, 3.4, 'The small girl is waiting for something', 'She has red on two of her fingers'); await T.tell(['She puts her hand over Denny’s eyes. She does it very firmly. When she takes it away she has gone about four steps, and she is cross, and does it again.', 'Oh. Count. You are meant to count.'], kid.pos, true);
  const a0 = Math.atan2(g.me.pos.x - c.x, g.me.pos.z - c.z), spots = [0, 1, 2].map((i) => T.dry(side(c, a0 + 0.7 + i * 0.85, 27 + i * 7))), den = T.dry(side(c, a0 + 0.7 + 2.7, 36)); kid.face = null; kid.goal = null; kid.model.root.visible = false; kid.put(den.x, den.z);
  g.frozen = true; await s.fade(1, 0.5); await s.wait(1); await s.fade(0, 0.5); g.frozen = false; const seq = [...spots, den]; const said = ['Two red fingers, as low as her own knee. And they lean. They lean that way.', 'This one has been done in a great hurry, and there is a nose print next to it.', 'And this one goes round to the back of the stone, because she is five, and she is a genius.'];
  for (let i = 0; i < 3; i++) { const q = seq[i], n = seq[i + 1], y = Math.atan2(n.x - q.x, n.z - q.z); marked(s, q, Math.atan2(g.me.pos.x - q.x, g.me.pos.z - q.z), true); let t = 0; const u = s.every((dt) => { t += dt; }); s.goal('I went this way. Come on', i ? 'Go the way the fingers lean' : 'Look for two red fingers, low down', () => (t > 14 || g.me.dist(q) < 8 ? q : g.me.dist(seq[i - 1] ?? c) < 12 && t > 5 ? side(g.me.pos, Math.atan2(q.x - g.me.pos.x, q.z - g.me.pos.z), 9) : null)); await s.until(() => g.me.dist(q) < 3.6); u(); audio.play('found'); s.prints(q, side(q, y, 9), 14, 0.8); s.bark(said[i]); await s.wait(2.5); }
  kid.model.root.visible = true; kid.crouch = true; await s.reach(den, 4, 'I went this way. Come on', 'Somebody is breathing, very loudly, quite near'); kid.crouch = false; audio.speak('kaa!', 330); await T.tell(['She touches her two fingers to Denny’s two fingers, both at once, hard. That is how you finish it. You have to touch both at once, or it does not count.', 'Nobody could have made that up. There is one person in the world who plays it like that.', 'She taught it to a girl she did not know, on the way past, because the girl was about the right height.'], den, true);
  const nook = T.dry(side(c, a0 - 0.9, 34)); prop(s, rock(new Mold(), 0, 0.7, 0, 1.6, 1.1, 1, 6), nook, 0); s.bark('Now you, the small girl shows her. She has already covered her own eyes. She can see through her hands. Everybody can tell.'); kid.goal = { ...c, run: true, r: 2 }; const hide = side(nook, Math.atan2(nook.x - c.x, nook.z - c.z), 2.6); await s.reach(hide, 3, 'Your turn. Go and hide', 'Behind the big stone, before she has finished counting'); let still = 0; s.goal('Crouch, and be nobody', 'She is coming. She is singing about it', () => (g.me.dist(hide) > 9 ? hide : null)); kid.goal = null; const w = s.every((dt) => { if (g.me.crouch && g.me.speed < 0.4) still += dt; if (still > 2) kid.goal = { x: g.me.pos.x, z: g.me.pos.z, run: still > 7, r: 1.4 }; if (g.me.dist(hide) > 14) still = 0; }); await s.until(() => (kid.dist(g.me.pos) < 2.6 && still > 2) || still > 24); w(); kid.goal = null; s.goal(''); audio.speak('kaa!', 330);
  await says(T, ['She was found straight away. She had left the wolf sitting in front of the stone.']); kid.goal = { ...c, r: 2.4 }; void s.wait(14).then(() => { kid.goal = null; kid.pose.sit = true; kid.face = c; });
}

/* ---------- Belukha: the chair ---------- */
export async function chair(T: Trip) {
  const g = T.g, s = g.story, L = T.last, a = Math.atan2(g.me.pos.x - L.x, g.me.pos.z - L.z); g.save.inv.wood = Math.max(g.save.inv.wood, 3); s.bark('She could not see if there was smoke. So nobody who sat here ever made any that could be seen from down there, either.');
  const v = await pick(s, 'chair', 'The stone chair', 'It looks down at the hill with the open mouth', [{ v: 'light', label: 'Light a fire in it', at: side(L, a + 0.7, 5) }, { v: 'sit', label: 'Sit in it, and look', at: side(L, a - 0.7, 5) }]);
  if (v === 'light') { g.save.inv.wood = Math.max(0, g.save.inv.wood - 3); const f = g.addFire(L.x, L.z); f.fuel = 200; g.sky.hour = Math.max(g.sky.hour, 18.6); audio.play('chapter'); await T.tell(['It takes a long time to catch, and then the wind gets into it, and it stands up as tall as Neander.', 'There is nobody at home to see it. The cave is empty. They are both here.', 'It is for somebody four summers ago, then. That is all right. It is lit now.'], L); } else { g.denny.put(L.x + Math.sin(a) * 0.9, L.z + Math.cos(a) * 0.9, a + Math.PI); g.denny.pose = { sit: true }; await T.tell(['It is a good chair. It was made by somebody with a sore leg, who meant to be here for some time.', 'She looks until the hill starts to swim. That is how long it takes. Now she knows that.'], L); }
}

/* ---------- Kurai, Yenisei, Baikal: what to do about it ---------- */
export async function oldman(T: Trip) {
  const g = T.g, s = g.story, m = T.kin()[0] ?? T.people()[0], c = T.camp, a = Math.atan2(g.me.pos.x - c.x, g.me.pos.z - c.z), p = T.dry(side(c, a + 0.5, 12)); await g.people.go(m, p, 2.6); m.face = null; m.pose.sit = true; await s.wait(1);
  const v = await pick(s, 'oldman', 'The old man has gone to sit by himself', 'He has left room on the log. He may not know that he has', [{ v: 'sit', label: 'Sit down', at: side(p, a + 1.5, 1.7) }, { v: 'pass', label: 'Go past him', at: T.dry(side(p, a + 0.2, 11)) }]);
  if (v === 'sit') { g.denny.pose = { sit: true }; await T.tell(['She sits. Not near.', 'He does not look up. After a time he takes his stick, and moves it round to his other side, so that it is not between them.', 'Neither of them does anything else. It gets dark at about the usual speed.'], p); } else await says(T, ['She goes past. She can hear him not saying anything. He is good at it. He has had practice.', 'Neander looks back, once. Then he hurries, to be next to her.']);
  g.denny.pose = {};
}
export async function wall(T: Trip) {
  const g = T.g, s = g.story, p = T.dry(T.last), a = Math.atan2(g.me.pos.x - p.x, g.me.pos.z - p.z), r = T.dry(side(p, a, 9)); const m = new Mold(); rock(m, 0, 1.1, 0, 1.9, 1.6, 0.8, 8, '#8a5a48', '#b98a70'); fingers(m, 0.7, 0.9, 0.78, 0.6); const o = prop(s, m, r, a); await s.reach(r, 6, 'The small hand', 'There is a bare place next to it');
  const v = await pick(s, 'wall', 'There is room for one more thing', 'The paint is still wet in the hollow', [{ v: 'hand', label: 'Blow red round your own hand', at: side(r, a + 0.55, 3) }, { v: 'fingers', label: 'Leave him two fingers', at: side(r, a - 0.55, 3) }]);
  const n = new Mold(); if (v === 'hand') { for (let i = 0; i < 5; i++) n.add(finger(i), '#c23a1a'); } else fingers(n, 0, 1.15, 0, 1.3); const q = side(r, a, 0.86); const h = n.build(0); h.position.set(q.x - Math.cos(a) * 0.35, ground(r.x, r.z) + (v === 'hand' ? 1.1 : 0), q.z + Math.sin(a) * 0.35); h.rotation.y = a; g.scene.add(h); s.marks.push(h); void o; audio.play('found');
  await T.tell(v === 'hand' ? ['Her hand, next to his. It is not so very much bigger. It was, a minute ago, when she was only thinking about it.', 'He may never come back past here. That is not really what it is for.'] : ['Two fingers, dragged down. I went this way. Come on.', 'It is the wrong way round, Neander points out. He is in front. She does know that. She has done it anyway.'], r, true);
}
/** Four fingers and a thumb. */
function finger(i: number) { const a = i === 4 ? 1.25 : -0.36 + i * 0.24, l = i === 4 ? 0.2 : 0.3; return loft([[0, 0, 0, 0.09, 0.02], [Math.sin(a) * l * 0.6, Math.cos(a) * l * 0.6, 0.01, 0.04, 0.02], [Math.sin(a) * l, Math.cos(a) * l, 0, 0.026, 0.012]], 7); }
export async function grave(T: Trip) {
  const g = T.g, s = g.story, L = T.last, a = Math.atan2(g.me.pos.x - L.x, g.me.pos.z - L.z); await s.wait(1); const v = await pick(s, 'gift', 'Everybody has left something', 'She has two things that are not part of the eleven', [{ v: 'knot', label: 'The child’s tooth, with the bad knot', at: side(L, a + 0.6, 4) }, { v: 'stone', label: 'The shiny stone Neander gave her', at: side(L, a - 0.6, 4) }]);
  await says(T, v === 'knot' ? ['It has been in her hand since the pillars. The string has gone soft. She puts it down next to the painted stone, so that the two of them can talk.'] : ['It is round, and it shines, and it was the first thing that anybody gave her, afterwards. She puts it down where the sun will get at it.', 'Neander does not say anything. He has seen which one it was.']);
}

/* ---------- Chara: the horn ---------- */
/** One long note, over the sand. Call, and it answers; that is the only way to know where it is. */
export async function horn(T: Trip) {
  const g = T.g, s = g.story, c = T.camp; g.sky.stormTo = 1; s.bark('The tops come off all the dunes at once. She can see Neander. She can see most of Neander.'); await s.wait(5); blow(0.5); s.bark('There. Very low. That is not the wind. The wind does not stop to breathe.'); await s.wait(4); let near: XZ | null = null, show = 0, n = 0, was = g.tally.call ?? 0;
  const w = s.every((dt) => { if (g.frozen) return; show -= dt; const now = g.tally.call ?? 0; if (now > was) { was = now; const d = g.me.dist(c), at = { x: g.me.pos.x, z: g.me.pos.z }; void s.wait(1.2).then(() => { blow(Math.max(0.35, 1 - d / 260)); g.ui.pop(d > 150 ? 'Far off' : d > 70 ? 'Nearer' : 'Close'); const y = Math.atan2(c.x - at.x, c.z - at.z) + (n++ % 2 ? 0.16 : -0.16); near = d < 34 ? c : side(at, y, 48); show = 14; }); } });
  s.goal('Somebody is blowing a horn', `Call, and they will answer. ${g.input.touch ? 'The call button' : 'Press Q'}`, () => (show > 0 ? near : null)); await s.until(() => g.me.dist(c) < 26); w(); g.sky.stormTo = 0.15; s.goal('');
}
const blow = (v: number) => { audio.speak('oooo', 70); audio.play('rumble', v * 0.5); };
/** And before they go, somebody ought to answer it. */
export async function hornBack(T: Trip) {
  const g = T.g, s = g.story, h = T.kin()[0]; if (!h) return; h.pose.sit = false; h.face = g.denny.pos; await s.act('He is holding out the horn', 'Blow it', () => h.pos, 3, 1.6, 'The other two are still out there somewhere. They might be listening'); audio.speak('pfff', 240); await s.wait(1); s.bark('It makes a noise like a wet boot. The girl falls over, she is so pleased.'); await s.wait(4.5); await s.act('Again', 'Blow it', () => h.pos, 3, 1.8, 'From lower down. He shows her where, with his fist'); blow(1); g.jolt(0.25); await s.wait(2); await says(T, ['This time it goes out over the sand, and it goes on going.', 'Nothing answers. It is a long way to the river, and the wind is wrong.', 'Neander puts his hand up. Wait. He has his mouth open, to hear better. No. Yes? No.']); g.save.chose.horn = 'blown'; g.keep(); h.pose.sit = true;
}

/* ---------- Lena: what comes of it ---------- */
export async function returns(T: Trip) {
  const s = T.g.story, o = chosen(T, 'oldman'), w = chosen(T, 'wall'), v = chosen(T, 'gift'), c = chosen(T, 'chair');
  if (T.g.save.chose.horn) await s.line('Her brother does a horn. He does it with his whole face. They heard one, he says, on the far side of the river, and it was the worst one they had ever heard.');
  if (o === 'sit') for (const t of ['Her mother does somebody leaning on a stick. She raises her eyebrows. Did you see him?', 'I sat with him, Denny shows her. A bit away.', 'Her mother looks into the fire. He carried you across two rivers, she shows, when you were as long as my arm. She had not been going to say so.']) await s.line(t);
  if (o === 'pass') for (const t of ['Her mother does somebody leaning on a stick. She raises her eyebrows. Did you see him?', 'I walked past him, Denny shows her.', 'Her mother laughs, once. It is not a nice one. Then she stops. I did that for a whole winter, she shows. It was very tiring.']) await s.line(t);
  if (w === 'hand') await s.line('Denny tells him that there are two hands on that rock now. He wants to know how big. He puts his up against hers. He goes away to think about when he will be nine.');
  if (w === 'fingers') await s.line('Denny tells him that she left him two fingers, by his hand. He holds up two of his own. That means come on, he explains to her. He explains it quite slowly.');
  if (v === 'knot') await s.line('He asks about his tooth. She has it, Denny shows him: the old one, by the ice. He thinks about it. It was a good knot, he says. It has probably held.');
  if (v === 'stone') for (const t of ['She tells her mother what she left there. The stone. The first one. She does not look round.', 'Neander has gone to look at the river. He is gone for some time. In the morning there is a stone by her head. It is not as shiny. He has clearly looked at a great many.']) await s.line(t);
  if (c === 'light') await s.line('And her mother asks, was there wood, at the chair? She never had enough wood. There was, Denny shows her. It went up as high as him.');
}
