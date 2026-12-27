import { audio } from '../../core/audio';
import type { Season } from '../../world/season';
import { REGIONS } from '../../world/regions';
import type { Trip } from '../journeys';
import { handBack } from '../state';
import type { Story } from '../story';
import { BOOK, W, mem } from './book';
import { ch31 } from './ch31';
import { ch32 } from './ch32';
import { ch33 } from './ch33';
import { Way } from './way';

/** One chapter: where and when it begins, and what happens. `land` is a place away from home. */
export interface Page { land?: string; season: Season; hour: number; at: (w: Way | null) => { x: number; z: number; yaw: number }; wild?: boolean; run: (s: Story) => Promise<void> }
const PAGES: Page[] = [ch31, ch32, ch33];

/** The same shape as `story.start()`, for chapters from 31 on. They leave `save.chapter` where the first book ended, so everything that counts years still works. */
export async function west(s: Story, n: number) {
  const P = PAGES[n - 31], g = s.g; if (!P) { void s.start(30); return; } const my = s.open(), S = g.save;
  g.frozen = true; g.wiping = false; g.ui.fade(1); g.ui.goal(''); g.trip?.leave(); g.trip = null; handBack(S); S.land = ''; S.day = 0; S.done = true; S.chapter = 29; const w = mem(S); w.at = n;
  // Played again, it starts from what they had the first time, and nobody remembers what has not happened yet.
  const snap = w.snap[n]; if (snap) { w.have = [...snap.have]; w.seen = [...snap.seen]; for (const k of Object.keys(S.chose)) if (k.startsWith(W)) delete S.chose[k]; Object.assign(S.chose, snap.chose); const M = g.people.book.mem; for (const k of Object.keys(M)) if (k.startsWith('edge')) delete M[k]; for (const [k, v] of Object.entries(snap.mem)) M[k] = [...v]; }
  else w.snap[n] = { have: [...w.have], seen: [...w.seen], chose: Object.fromEntries(Object.entries(S.chose).filter(([k]) => k.startsWith(W))), mem: Object.fromEntries(Object.entries(g.people.book.mem).filter(([k]) => k.startsWith('edge')).map(([k, v]) => [k, [...v]])) };
  await s.wait(0.2); if (s.tok !== my) return;
  g.land(P.land ?? null); g.reset(30); g.ui.fade(1); let T: Way | null = null; if (P.land) { T = new Way(g, P.land); g.trip = T as unknown as Trip; g.wind.fresh(Math.round(REGIONS[P.land].lon)); } else g.wind.fresh(n);
  g.setSeason(P.season); g.sky.hour = P.hour; g.sky.storm = g.sky.stormTo = 0; g.fx.snowing = 0; g.wild = !!P.wild; g.clock = false; g.duo = true; g.road.hush = true; g.food = Math.max(g.food, 80); g.body.water = 100; g.warm = 100; S.inv.water = Math.max(2, S.inv.water); S.inv.cooked = Math.max(2, S.inv.cooked);
  const { x, z, yaw } = P.at(T); g.denny.put(x, z, yaw); g.neander.put(x + Math.cos(yaw) * 1.8, z - Math.sin(yaw) * 1.8, yaw); g.neander.model.root.visible = true; g.cam.yaw = yaw; g.cam.pitch = 0.1; g.checkpoint = { x, z }; if (S.wolf) g.wolf = g.spawn('wolf', 'pal', x - Math.sin(yaw) * 2, z - Math.cos(yaw) * 2); g.keep(); g.frozen = false;
  void s.fade(0, 1.8); void s.card(BOOK[n - 31][0], `Chapter ${n}. ${BOOK[n - 31][1]}`); await P.run(s); if (s.tok !== my) return;
  s.goal(''); g.ui.say(''); g.frozen = true; await s.fade(1, 1.2); w.best = Math.max(w.best, n); const more = n - 31 + 1 < PAGES.length; w.at = more ? n + 1 : 0; g.keep(); if (more) { void west(s, n + 1); return; }
  g.ui.card('More is coming', 'Your progress is kept.', true); audio.play('chapter'); await s.wait(4.5); g.ui.card('', '', false); void s.start(30);
}
