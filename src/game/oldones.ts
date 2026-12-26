import type { Kind } from '../actors/beast';
import { Mold, loft, spike } from '../actors/mold';
import { audio } from '../core/audio';
import { REG } from '../world/terrain';
import type { Trip } from './journeys';
import { prop, rock } from './threads';

/** Following an old animal: what happens between one sign and the next. Everything out here has had something to do with it. */
type XZ = { x: number; z: number };
type Beat = 'eaters' | 'bed' | 'broken' | 'scratch';
const PLAN: Record<string, Beat[]> = { charysh: ['eaters', 'broken'], teletskoye: ['scratch', 'eaters'], belukha: ['bed', 'broken'], kurai: ['eaters', 'bed'], yenisei: ['scratch', 'broken'], baikal: ['broken', 'eaters'], chara: ['bed', 'eaters'], lena: ['broken', 'scratch'], batagay: ['eaters', 'broken'], putorana: ['bed', 'scratch'] };
const EAT: Record<string, Kind> = { charysh: 'hyena', teletskoye: 'wolf', kurai: 'hyena', baikal: 'wolf', chara: 'hyena', batagay: 'wolf' };
/** What each of them does when it finds that it is being followed. */
const LOOK: Record<string, string> = {
  charysh: 'There. On three feet, between two bushes, looking back over its shoulder. It is counting them.', teletskoye: 'There. It is standing up to its knees in the shallows, with its nose in the air, and all of the water is running off it.',
  belukha: 'There. No. There was something, and it was looking, and now there is only a white slope with nothing on it.', kurai: 'There. It has lain down in the open, to be looked at. Then it gets up, as if they had been a bit disappointing.',
  yenisei: 'There. The trees move, and it is not the trees.', baikal: 'There. A long way out, one piece of the snow turns its head.', chara: 'There. On top of the dune, black, and as still as if somebody had put it there. Then the sand comes down, and it is not on top of the dune.',
  lena: 'There. Lying along the ground like something spilled. It looks at her, and only at her.', batagay: 'There. It does not hide. It has never had to learn how.', putorana: 'There. Two steps up from them, looking over the edge. A lot of small stones come down.',
};
const near = (T: Trip, p: XZ, d: number) => T.g.me.dist(p) < d;
/** Called on the way from sign `i - 1` to sign `i`. Only the ones with teeth hold them up. */
export async function between(T: Trip, i: number, from: XZ, to: XZ, o: { kind: Kind; name: string; big: number }) {
  const g = T.g, s = g.story, id = REG!.id, W = T.path(T.dry(g.me.pos), T.dry(to)), at = (k: number) => W[Math.max(0, Math.min(W.length - 1, Math.floor(W.length * k)))] ?? to, p = T.dry(at(0.55)), y = Math.atan2(to.x - from.x, to.z - from.z), side = { x: Math.cos(y), z: -Math.sin(y) }, by = (d: number) => T.dry({ x: p.x + side.x * d, z: p.z + side.z * d });
  if (i === 3) {
    // Once, and a long way off, and then it is gone. It has known about them for some time.
    const q = by(30), a = g.spawn(o.kind, 'script', q.x, q.z); a.model.root.scale.setScalar(o.big); a.floor = a.hp = 1e5; a.yaw = y; let t = 0, seen = false; const far = T.dry(to);
    s.every((dt) => { if (!g.animals.includes(a)) return true; if (!seen) { a.yaw = a.yawTo(g.me.pos); if (a.dist(g.me.pos) < 52) { seen = true; s.bark(LOOK[id]); audio.play('rumble', 0.4); } return; } t += dt; a.model.pose.headUp = t < 4.5 ? 0.5 : 0; if (t < 4.5) return; a.goalSpeed = a.stats.run * 0.75; a.goal ??= { x: far.x + side.x * 46, z: far.z + side.z * 46 }; if (t > 16 || a.dist(g.me.pos) > 88) { g.remove(a); return true; } }); return;
  }
  const b = PLAN[id]?.[i - 1]; if (!b) return;
  if (b === 'eaters') {
    const k = EAT[id] ?? 'wolf', q = by(4), dead = g.spawn(T.prey(), 'prey', q.x, q.z), L = s.pack([0, 1, 2].slice(0, k === 'wolf' ? 2 : 3).map((n) => { const e = T.dry({ x: q.x + Math.sin(n * 2.1) * 2.6, z: q.z + Math.cos(n * 2.1) * 2.6 }); return [k, 'script', e.x, e.z]; }), false); dead.perish(L[0], g); dead.taken = 1; L.forEach((a) => { a.yaw = a.yawTo(q); a.model.pose.headDown = 1; });
    s.goal(`Something has been eating here`, 'It is not the one they are looking for', q); await s.until(() => near(T, q, 24) || L.some((a) => a.hits)); s.bark(k === 'hyena' ? 'They live on what it leaves. Four, five winters, behind the same animal. They do not want that to stop.' : 'It killed this, and did not finish it. These two have got what is left, and now they have got visitors.');
    L.forEach((a) => { a.model.pose.headDown = 0; a.brain = 'predator'; a.hostile = true; a.voice(1); }); await s.fight(L, 'They do not want to share it'); s.goal(''); return;
  }
  const m = new Mold(); let say = '', r = 5; const q = by(b === 'bed' ? 2 : 5);
  if (b === 'bed') { for (let n = 0; n < 26; n++) { const a = n * 0.2417, d = 1.75 + (n % 3) * 0.16; m.add(loft([[Math.sin(a) * d, 0, Math.cos(a) * d, 0.035], [Math.sin(a + 0.5) * (d + 0.1), 0.16, Math.cos(a + 0.5) * (d + 0.1), 0.02], [Math.sin(a + 0.9) * (d + 0.05), 0.12, Math.cos(a + 0.9) * (d + 0.05), 0.006]], 5), n % 2 ? '#8a7a4c' : '#a08d5a'); } m.add(loft([[0, 0.012, 0, 1.7], [0, 0.03, 0, 1.5]], 18), '#5c4f36'); r = 4; say = `It has slept here. She puts her hand flat in the middle of it, and takes it away again, and puts his there. It is warm.`; }
  if (b === 'broken') { m.add(loft([[-0.6, 0, 0, 0.036], [-0.3, 0.9, 0.05, 0.034], [-0.1, 1.55, 0.09, 0.04]], 7), '#7d5c3c'); m.add(loft([[0.1, 0.04, 0.5, 0.026], [0.75, 0.05, 0.9, 0.024], [1.2, 0.03, 1.15, 0.022]], 7), '#7d5c3c'); m.add(spike([1.2, 0.03, 1.15], [1.42, 0.02, 1.28], 0.03), '#4b4640'); for (let n = 0; n < 7; n++) { const a = n * 0.9; rock(m, 1.5 + Math.sin(a) * 0.55, 0.16, -0.7 + Math.cos(a) * 0.9, 0.36, 0.34, 0.33, n); } r = 5.5; say = id === 'charysh' ? 'A spear, in two pieces, and a row of stones next to it. It is a good spear. He turns it over. He knows whose knots those are. He puts it back the way it was.' : 'A spear, in two pieces, and a row of stones next to it, about as long as a person. Somebody came looking for it before they did. Somebody else came afterwards, and brought the stones.'; }
  if (b === 'scratch') { m.add(loft([[0, 0, 0, 0.42], [0.05, 1.8, 0, 0.34], [0, 3.6, 0.05, 0.28], [0.12, 5.4, 0, 0.2], [0.2, 6.6, 0, 0.05]], 10), '#6a5238'); for (let n = -2; n < 3; n++) m.add(loft([[n * 0.1, 3.5, 0.3, 0.03], [n * 0.105, 2.8, 0.34, 0.05], [n * 0.09, 2.1, 0.36, 0.016]], 6), '#d9b98a'); r = 5.5; say = 'He stands against the tree, and puts his arm up as high as it goes. The marks begin a hand above that. They both look at the marks for a bit. Then they walk a little closer together.'; }
  const ob = prop(s, m, q, b === 'bed' ? 0 : b === 'scratch' ? g.me.yawTo(q) + Math.PI : y + 2.4); ob.name = 'old'; if (b === 'bed') { g.road.lay(ob, q); ob.position.y -= 0.05; } s.goal(`${o.name}: learn where it goes`, 'There is something there', q); await s.until(() => near(T, q, r) && !g.frozen); s.goal(''); s.bark(say); g.wolf && audio.play('wolf', 0.25); await s.wait(5);
}
