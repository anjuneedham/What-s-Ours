import { clamp } from '../core/math';
import { CHAPTERS } from '../game/chapters';
import { DAYS } from '../game/days';
import type { Game } from '../game/game';
import { REG } from '../world/terrain';
import type { Air } from './ambience';
import type { Mood, State } from './compose';
import { BEAST_CUE, CHAPTER_CUES, DAY_CUES, PLACE_CUES, ROAM, SPOKEN, STEP_CUES, hear, type Cue } from './cues';
import { PLACES } from './themes';

type Sign = '' | 'win' | 'lost' | 'mark' | 'kind' | 'stays' | 'goes' | 'back';
const same = (a: string[]) => [...new Set(a)];
/** Reads the game and decides what the music should know. It never writes to the game, and new chapters, places and animals need nothing from it. */
export class Director {
  private fightT = 0; private calmT = 99; private fled = 0; private dead = 0; private said: { t: string; at: number } | null = null; private cineT = 0; private wiped = false; private signs = -1; private place = ''; private trust = -1; private spared = 0; private helped = false; private stuck = false; private split = false; private settled = false; private away = false; private gone = false; private kindAt = -99; private felled = false;
  foe = ''; state: State = 'explore'; mark = false;

  /** A line was spoken or told. Something with a piece of its own is not pushed aside at once, even if the player taps through. */
  heard(text: string, now: number) { const t = hear(text); if (t && !(this.said && SPOKEN.has(this.said.t) && !SPOKEN.has(t) && now - this.said.at < 4)) this.said = { t, at: now }; }
  /** Chapter, day or part of a place: what was written for it, or nothing. */
  cue(g: Game): Cue | null {
    const s = g.save; if (g.trip) { const k = g.trip.st, own = PLACE_CUES[g.trip.r.id] ?? [], c = k.done ? ROAM : STEP_CUES[k.step] ?? ROAM; return { scene: same([...(k.step === 5 || k.step === 8 ? own : []), ...c.scene, ...own]), walk: same([...c.walk, ...own]) }; }
    if (s.day && DAYS[s.day]) return DAY_CUES[DAYS[s.day].t] ?? null; if (s.done && s.chapter >= CHAPTERS.length - 1) return ROAM; return CHAPTER_CUES[CHAPTERS[s.chapter]?.[0] ?? ''] ?? null;
  }
  /** How far along they are, 0 to 4: alone, copying, taking turns, overlapping, together. */
  stage(g: Game) { const s = g.save; if (!g.running) return 4; if (g.trip || s.done) return 4; if (s.chapter < 1) return 0; return clamp(1 + Math.floor(s.chapter / 8) + (s.chapter >= CHAPTERS.length - 1 ? 1 : 0), 1, 4); }

  /** The written scenes, told from who is standing where, so they work in any chapter that sets the same table. */
  private scene(g: Game, beasts: Game['animals'], foes: number, fire: number): string {
    const me = g.me, wolf = g.wolf, near = (k: string) => beasts.filter((a) => a.kind === k && !a.hostile), calf = near('calf')[0], cow = near('mammoth')[0], stuck = !!calf && (calf.model.pose.lie ?? 0) > 0.05;
    if (foes) return ''; if (near('mammoth').some((a) => (a.model.pose.lie ?? 0) > 0.5 && a.dist(me.pos) < 45)) return 'finished'; if (new Set(beasts.filter((a) => a.brain === 'script' && a.dist(me.pos) < 60).map((a) => a.kind)).size > 4) return 'truce';
    // A pack that is running past is after somebody else.
    const pack = near('wolf').filter((a) => a !== wolf && a.goalSpeed < 6).length > 1; if (!pack) this.settled = false; if (wolf && pack && !this.settled && wolf.dist(me.pos) < 60) { if (wolf.brain === 'script') this.split = true; if (wolf.brain === 'script' || !this.split) return 'choice'; return ''; }
    if (beasts.some((a) => a.brain === 'hurtwolf' && a.dist(me.pos) < 40)) return 'tend'; if (calf && stuck) return 'rescue'; if (calf && cow && (this.helped || g.save.trust > 0) && calf.dist(cow.pos) < 40 && cow.dist(me.pos) < 45) return 'mirror'; if (calf && !cow && this.helped) return 'little';
    if (this.gone) return 'without'; if (g.cam.cut || g.frozen) return ''; if (fire > 0.3 && me.speed < 0.6 && (me.inCave || g.sky.night > 0.4)) return 'hearth'; return g.season === 'winter' && !me.inCave && fire < 0.15 && !g.trip ? 'cold' : '';
  }

  look(g: Game, now: number, dt: number, fire = 0): { mood: Mood; air: Air; event: Sign; kinds: string[] } {
    const me = g.me, cine = !!g.cam.cut || (g.frozen && g.running), beasts = g.animals.filter((a) => !a.dead && a.dist(me.pos) < 70), foes = beasts.filter((a) => a.hostile), close = foes.reduce((m, a) => Math.min(m, a.dist(me.pos)), 99), big = foes.reduce((m, a) => Math.max(m, a.stats.len), 0);
    const lurk = beasts.filter((a) => a.brain === 'predator' && !a.hostile), stalk = me.crouch && beasts.some((a) => (a.brain === 'prey' || a.brain === 'brute' || a.brain === 'gentle') && a.dist(me.pos) < 38); let event: Sign = ''; const hid = g.running && g.save.chapter > 5 && !g.trip && !g.neander.model.root.visible, home = this.gone && !hid && g.running; this.gone = hid; let suite = g.running ? this.scene(g, beasts, foes.length, fire) : '';
    this.cineT = cine ? this.cineT + dt : 0; const dead = g.animals.reduce((n, a) => n + (a.dead ? 1 : 0), 0), hot = g.running && !cine && !me.down && (foes.some((a) => a.charging || a.mode === 'leap') || close < (fire > 0.25 ? 6 : 24)); if (hot) { this.fightT += dt; this.calmT = 0; this.foe = foes.sort((a, b) => b.stats.len - a.stats.len || a.dist(me.pos) - b.dist(me.pos))[0]?.kind ?? this.foe; } else this.calmT += dt;
    let state: State = !g.running ? 'title' : cine && this.cineT > 0.4 ? 'scene' : (hot && this.fightT > 0.35) || (this.fightT > 1 && this.calmT < 2.6 && foes.length > 0) ? 'fight' : foes.length || lurk.length || stalk ? 'tension' : me.inCave ? 'cave' : g.sky.storm > 0.5 ? 'storm' : g.sky.night > 0.55 ? 'night' : 'explore';
    const told = ['choice', 'tend', 'rescue', 'little', 'mirror', 'finished', 'truce', 'without'].includes(suite); if (told && state !== 'fight') state = 'scene'; else if (this.said && SPOKEN.has(this.said.t) && now - this.said.at < 12 && g.running && state !== 'fight' && state !== 'tension') { state = 'scene'; suite = this.said.t; } const n = foes.length; if (state === 'fight') this.fled = 0; else if (this.fightT > 0) { this.fled += dt; if (!n) { if (this.fightT > 5 && (dead > this.dead || this.fled < 1.5) && !g.wiping && !me.down) event = 'win'; this.fightT = 0; this.dead = dead; } else if (this.fled > 8) this.fightT = 0; } else this.dead = dead;
    if (g.wiping && !this.wiped && me.down) event = 'lost'; this.wiped = g.wiping;
    // Kindness has no fanfare: a wolf that stays, a calf that is free, a friend helped up, an old animal let go, a trunk that comes back.
    const calf = beasts.find((a) => a.kind === 'calf'), stuck = !!calf && (calf.model.pose.lie ?? 0) > 0.05, spared = Object.values(g.save.lands).filter((l) => l.old === 'spared').length, down = !g.wiping && g.duo && g.mate.down && !g.frozen; if (calf && this.stuck && !stuck) { this.helped = true; event = 'kind'; } this.stuck = stuck; if ((this.trust >= 0 && g.save.trust > this.trust) || (this.trust >= 0 && spared > this.spared) || (this.felled && !down && !g.wiping && !me.down && !g.mate.down && g.running)) event = 'kind'; this.trust = g.save.trust; this.spared = spared; this.felled = down;
    // Eyes past the edge of the light are not yet a fight. This is the longest part of a winter night, and it has its own piece.
    const vigil = state === 'tension' && n > 0 && fire > 0.25; if (vigil) state = 'scene'; if (event === 'win' && (stuck || suite === 'rescue' || suite === 'tend')) event = ''; if (this.split && g.wolf && suite !== 'choice' && !n) { if (g.wolf.brain === 'pal') { event = 'stays'; this.settled = true; } else if (g.wolf.dist(me.pos) > 40) { event = 'goes'; this.away = true; } this.split = false; } if (this.away && g.wolf?.model.root.visible && g.wolf.dist(me.pos) < 12) { this.away = false; event = 'stays'; } if (!g.wolf) this.away = false; if (home) event = 'back'; if (!event && this.said?.t === 'kind' && !cine && state !== 'fight' && state !== 'tension' && !told && this.said.at > this.kindAt + 60) { this.kindAt = now; event = 'kind'; } if (n) this.split = false; const id = REG?.id ?? 'home'; if (g.trip) { const k = g.trip.st.signs; if (this.place === id && k > this.signs) event = 'mark'; this.signs = k; } this.place = id;
    const tale = vigil ? 'vigil' : suite, heat = state === 'fight' ? clamp(0.25 + n * 0.12 + big * 0.12 + (1 - me.hp / me.maxHp) * 0.45 + (close < 6 ? 0.1 : 0)) : state === 'tension' || vigil ? clamp(foes.length ? 1 - close / 75 : stalk ? 0.15 : 0.35) : 0;
    // What to sing: what was just said, then who is standing there, then what the chapter is about.
    const cue = this.cue(g), L: string[] = []; if (cine) { if (this.said && now - this.said.at < 14) L.push(this.said.t); if (!cue) for (const a of beasts) if (BEAST_CUE[a.kind] && a.dist(me.pos) < 45) L.push(BEAST_CUE[a.kind]); if (!cue && g.extras.filter((h) => h.dist(me.pos) < 40).length > 2) L.push('people'); } else if (!cue && g.wolf) L.push('wolf'); const own = cine ? cue?.scene : cue?.walk;
    if (state === 'title') L.push('friend'); if (state === 'cave') L.push('home', ...(own ?? [])); else if (state === 'night') L.push(...(own ?? ['friend']), 'home'); else L.push(...(own ?? [])); if (!L.length) L.push('friend', 'home');
    const wood = REG ? clamp((REG.spruce + REG.larch + REG.birch) * 1.3) : 0.8; return {
      event, kinds: same(beasts.map((a) => a.kind)), mood: { state, place: PLACES[id] ?? PLACES.home, stage: this.stage(g), themes: same(L), heat, foe: this.foe, suite: state === 'fight' || state === 'tension' ? '' : tale },
      air: { storm: g.sky.storm, fire: 0, water: 0, cave: me.inCave && g.running, season: g.season, hour: g.sky.hour, night: g.sky.night, trees: wood, high: clamp((me.pos.y - 22) / 60), place: id, hush: n > 0 || lurk.some((a) => a.dist(me.pos) < 45) },
    };
  }
}
