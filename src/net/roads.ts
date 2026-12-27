import type { Hunter } from '../actors/hunter';
import { STEP } from '../game/burn';
import type { Game } from '../game/game';
import type { Ail } from '../game/hurt';
import type { Opt } from '../game/road';
import { TOWNS } from '../game/towns';
import { Site, type Mem } from '../game/village';
import { ground } from '../world/terrain';
import { NAME, PIC } from '../game/talk';
import type { Link, Msg } from './link';
import { list, num, plain, r2 } from './pack';
import type { Panel } from './panel';

/**
 * What happens on the way: something met on the road, a stranger to answer with your hands, somebody hurt, grass on fire, the wind.
 * The first game decides all of it. This says it to the second one, and lets either player be the one who does something about it.
 */
const HOW: Opt['how'][] = ['use', 'go', 'creep', 'still', 'throw', 'call', 'leave', 'back', 'run', 'fight'], AIL: Ail[] = ['ankle', 'arm', 'hands'], STUFF = ['wood', 'water', 'fish', 'meat', 'root', 'hide', 'stone'] as const, NOWHERE = 9999, BESIDE = 25;
export class RoadOut {
  private now: unknown = null; private n = 0; private hurt = ''; private site = ''; private burnT = 0;
  constructor(private g: Game, private link: Link) {
    // Somebody is waiting for an answer: he sees the same hands, and can show her which one he would hold up.
    const t = g.talk, ask = t['ask'].bind(t); t['ask'] = (beat, told) => { const p = ask(beat, told); link.tell('hands', told, [...document.querySelectorAll<HTMLElement>('.hands button')].map((b) => b.dataset.a)); return p.finally(() => link.tell('hands', '', [])); };
  }
  reset() { this.now = null; this.hurt = ''; this.site = ''; const h = [...document.querySelectorAll<HTMLElement>('.hands button')]; if (h.length) this.link.tell('hands', document.querySelector('.hands p')?.textContent ?? '', h.map((b) => b.dataset.a)); }
  /** He would do this one. */
  lean(a: unknown) { document.querySelectorAll<HTMLElement>('.hands button').forEach((b) => (b.style.outline = b.dataset.a === a ? '4px solid #d8a24a' : '')); }
  /** He called, and the road was waiting for somebody to. */
  called() { const g = this.g; if (g.road.now?.opts.some((o) => o.how === 'call')) g.count('call'); }
  step(dt: number, ctl: boolean) {
    const g = this.g, R = g.road, N = R.now, n = g.neander, L = this.link, h = g.hurt.now;
    if (N !== this.now) { this.now = N; this.n++; L.tell('road', N ? this.n : 0, N?.id ?? '', N?.t ?? '', N?.sub ?? '', (N?.opts ?? []).slice(0, 6).map((o) => [o.id, o.t, HOW.indexOf(o.how), o.r ?? 0])); }
    const k = h ? [h.who === n ? 1 : 0, AIL.indexOf(h.k), +h.cared, +!!h.band] : [-1, 0, 0, 0], s = k.join(); if (s !== this.hurt) { this.hurt = s; L.tell('hurt', ...k); }
    const V = g.village, S = V.site, M = S && V.mem(S.id), q = S && M ? [S.id, r2(S.c.x), r2(S.c.z), STUFF.map((x) => M.store[x]), r2(M.bed), V['cold'] ? [r2(V['cold'].c.x), r2(V['cold'].c.z)] : []] : [''], v = JSON.stringify([g.season, q]); if (v !== this.site) { this.site = v; L.tell('site', ...q); }
    if (!ctl) return;
    // Going up to something counts whichever of them does it, as long as they are together.
    if (N && !g.frozen && n.dist(g.denny.pos) < BESIDE) for (const o of N.opts) if (['go', 'creep', 'run'].includes(o.how) && !o.done && o.at && (!o.when || o.when()) && n.dist(o.at()) < (o.r ?? 4) && !R['took']) R['took'] = o.id;
    if ((this.burnT -= dt) <= 0 && !n.down && g.burn.near(n.pos) < 1.7) { this.burnT = 1; const c = g.burn.close(n.pos)!; n.hurt(7, n.chest().clone().set(c.x, 0, c.z), 5, g); }
  }
  /** Where things are just now. */
  get place(): number[] | null { const N = this.g.road.now; return N ? [this.n, r2(N.at.x), r2(N.at.z), ...N.opts.slice(0, 6).flatMap((o) => { const p = o.at?.(); return p && (!o.when || o.when()) ? [r2(p.x), r2(p.z), p.y === undefined ? NOWHERE : r2(p.y)] : [NOWHERE, !o.at && (!o.when || o.when()) ? 1 : 0, 0]; })] : null; }
  get fire(): number[] { return this.g.burn['live'].flatMap((q) => q.k.split(',').map(Number)); }
  get birds(): number[] | null { const b = this.g.road.birds.at; return b ? [r2(b.x), r2(b.z)] : null; }
}

export class RoadIn {
  private at: number[] = []; private id = 0; private wind = [0, 0];
  constructor(private g: Game, private panel: Panel, private link: Link) {
    const R = g.road, B = g.burn, W = g.wind, burn = B.update.bind(B), blow = W.update.bind(W);
    R.update = (dt) => { R['place'](); R.birds.update(g.clockwork, dt); }; g.hurt.update = () => {}; g.life.update = () => {};
    // Nobody here decides for themselves where to go: whoever is in the first game is in this one, once, and nobody else is.
    g.people.update = () => {}; g.gap.update = () => {}; g.village.update = () => { const S = g.village.site; if (!S) return; const d = g.me.dist(S.c); S.smoke.rotation.y = W.a - Math.PI / 2; S.smoke.visible = g.sky.storm < 0.5; S.group.visible = d < 330; };
    // It burns here because it burns there: it spreads, scares and hurts nobody on its own account.
    B.update = (dt) => { const f = g.frozen; g.frozen = true; B['tick'] = 9; try { burn(dt); } finally { g.frozen = f; } };
    W.update = (dt) => { blow(dt); W.a = this.wind[0]; W.k = this.wind[1]; W['turn'](0); };
  }
  clear() { const g = this.g; g.village.clear(); g.burn.clear(); this.show(null); this.hurt(-1, 0, false, false); this.panel.hands('', [], () => {}); }
  private show(n: Game['road']['now']) { this.g.road.now = n; this.g.road['show'](); }
  private hurt(who: number, k: number, cared: boolean, band: boolean) { const H = this.g.hurt, w: Hunter = who ? this.g.neander : this.g.denny; H.now?.band?.removeFromParent(); H.now = who < 0 ? null : { who: w, k: AIL[k], t: 0, cared, told: 0, band: band ? H['wrap'](w, AIL[k]) : null }; }
  /** The same roofs, the same fire, and what is in the stores. */
  private town(m: Msg) {
    const g = this.g, V = g.village, id = plain(m[1], 20), c = { x: num(m[2], -400, 400), z: num(m[3], -400, 400) }; if (!Object.hasOwn(TOWNS, id)) { V.clear(); return; }
    if (V.site?.id !== id || Math.hypot(V.site.c.x - c.x, V.site.c.z - c.z) > 0.1 || Math.abs(V.site.group.position.y - ground(c.x, c.z)) > 0.1) { V.clear(); V.site = new Site(g, id, c); const o = list(m[6], 2); if (o.length === 2) { V['leftover']({ x: num(o[0], -400, 400), z: num(o[1], -400, 400) }, c); g.asks = g.asks.filter((a) => a.id !== 'twcold'); } }
    const n = list(m[4], 7); V.site.dress({ store: Object.fromEntries(STUFF.map((k, i) => [k, Math.floor(num(n[i], 0, 6))])), bed: num(m[5], 0, 6) } as Mem);
  }
  hear(m: Msg): boolean {
    switch (m[0]) {
      case 'site': this.town(m); return true;
      case 'road': { this.id = num(m[1], 0, 1e9); if (!this.id) { this.show(null); return true; } const p = (i: number) => { const a = this.at, q = 3 + i * 3; return a[0] === this.id && a[q] !== undefined && a[q] !== NOWHERE ? { x: a[q], z: a[q + 1], ...(a[q + 2] === NOWHERE ? {} : { y: a[q + 2] }) } : null; };
        this.show({ id: plain(m[2], 40), t: plain(m[3], 160), sub: plain(m[4], 300), at: { x: this.at[1] ?? 0, z: this.at[2] ?? 0 }, opts: list(m[5], 6).map((v, i) => { const o = list(v, 4); return { id: plain(o[0], 40), t: plain(o[1], 80), how: HOW[num(o[2], 0, HOW.length - 1)] ?? 'use', r: num(o[3], 0, 200) || undefined, when: () => !!p(i) || this.at[4 + i * 3] === 1, at: () => p(i) ?? this.g.me.pos }; }) }); return true; }
      case 'hurt': this.hurt(num(m[1], -1, 1), Math.floor(num(m[2], 0, 2)), m[3] === 1, m[4] === 1); return true;
      case 'hands': this.panel.hands(plain(m[1], 600), list(m[2], 8).map((a) => plain(a, 12)).filter((a) => Object.hasOwn(PIC, a)).map((a) => ({ id: a, pic: PIC[a as keyof typeof PIC], t: NAME[a as keyof typeof NAME] })), (a) => this.link.tell('lean', a)); return true;
    }
    return false;
  }
  apply(place: number[] | null, fire: number[], birds: number[] | null, wind: number[]) {
    const g = this.g; this.at = place ?? []; if (g.road.now && this.at[0] === this.id) g.road.now.at = { x: this.at[1], z: this.at[2] }; g.road.birds.at = birds ? { x: birds[0], z: birds[1] } : null; this.wind = wind;
    for (let i = 0; i + 1 < fire.length; i += 2) if (!g.burn['done'].has(fire[i] + ',' + fire[i + 1])) { g.burn['left'] = 1; g.burn['add']({ x: fire[i] * STEP, z: fire[i + 1] * STEP }); g.burn['done'].add(fire[i] + ',' + fire[i + 1]); }
  }
}
