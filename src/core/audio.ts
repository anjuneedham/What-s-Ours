import { Ambience } from '../audio/ambience';
import { Bank } from '../audio/bank';
import { SUITES, type State } from '../audio/compose';
import { SOUND } from '../audio/creatures';
import { Director } from '../audio/director';
import { INST } from '../audio/instruments';
import { Mix } from '../audio/mix';
import { Score } from '../audio/score';
import { THEMES, pitch, type Note } from '../audio/themes';
import type { Game } from '../game/game';
import { clamp, rng } from './math';

/**
 * Everything you hear is worked out here in the browser; there are no recordings. The parts live in src/audio, and docs/music.md explains them.
 *
 *   audio.play('howl', 0.5)      a sound, 0..1
 *   audio.speak(word, pitch)     a coined word
 *   audio.cue('mother')          a theme, from the next beat, until its piece is over
 *   audio.cue('choice')          a written scene: tend, choice, stays, rescue, little, mirror, kind, hearth, vigil, craft, cold,
 *                                goes, finished, truce, watcher, without, back, truth, unsaid
 *   audio.cue('silence', 12)     no music for twelve seconds
 *   audio.watch(game)            once a frame; the score reads the rest from the game itself
 */
const MOODS = new Set<string>(['triumph', 'loss', 'silence']), KEY = 'dn-sound';
/** Which feet for which ground, how much music gives way, and how much of a sound is echo. */
const LOUD: Record<string, [number, number]> = { hurt: [0.55, 0.5], lion: [0.45, 1.6], bear: [0.5, 1.2], mammoth: [0.35, 2.2], rhino: [0.5, 1.2], moose: [0.55, 1.2], howl: [0.4, 3.4], rumble: [0.4, 3], head: [0.75, 0.25], stomp: [0.8, 0.3], wolf: [0.7, 0.7], cat: [0.6, 1], whine: [0.65, 0.9], calf: [0.65, 0.9] };
const COMMON = ['hit', 'head', 'throw', 'ground', 'hurt', 'pick', 'chop', 'pop', 'splash', 'ui'];
const sound = (k: string) => { const s = SOUND[k]; return s ? `s:${k}:${Math.floor(Math.random() * s.takes)}` : `i:${k}:0:${Math.floor(Math.random() * (INST[k]?.takes ?? 1))}`; };

class Audio {
  ctx: AudioContext | null = null; muted = false; bank!: Bank; mix!: Mix; score!: Score; air!: Ambience; readonly director = new Director();
  /** Live one-shot sounds, for the tests. */
  shots = 0; private hidden = false; private armed = false; private near = { fire: 0, water: 0 }; private ground = 'step'; private inCave = false; private lookT = 0; private asked = new Set<string>(); private r = rng((Date.now() & 0xffff) + 7); private calf = false;

  constructor() { try { this.muted = localStorage.getItem(KEY) === 'off'; } catch { /* no storage here */ } }
  /** Must be called from a tap or a key: browsers do not allow sound before one. */
  start() {
    if (this.ctx) { this.wake(); return; } if (this.muted) return; try { this.ctx = new AudioContext({ latencyHint: 'balanced' }); } catch { return; }
    const small = matchMedia('(pointer: coarse)').matches; this.bank = new Bank(small ? 14e6 : 26e6); this.mix = new Mix(this.ctx); this.mix.out.gain.value = this.muted ? 0 : 1; this.score = new Score(this.ctx, this.bank, this.mix, this.r, small ? 13 : 20); this.air = new Ambience(this.ctx, this.bank, this.mix, this.r);
    this.mix.echo(this.bank); this.bank.ask('s:gust:0'); for (const k of COMMON) this.ready(k); for (const k of ['drum', 'tom', 'wood', 'stomp']) for (let t = 0; t < INST[k].takes; t++) this.bank.ask(`i:${k}:${k === 'drum' ? 1 : k === 'tom' ? 4 : k === 'wood' ? 7 : 0}:${t}`);
    setInterval(() => this.tick(), 90); this.wake();
  }
  private ready(k: string) { if (this.asked.has(k) || !SOUND[k]) return; this.asked.add(k); for (let t = 0; t < SOUND[k].takes; t++) this.bank.ask(`s:${k}:${t}`); }
  private get wanted() { return !this.hidden && !this.muted; }
  private wake() { if (!this.ctx) return; if (this.wanted) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); } else if (this.ctx.state === 'running') void this.ctx.suspend(); }
  private tick() { if (!this.ctx || this.ctx.state !== 'running') return; this.mix.echo(this.bank); this.score.tick(this.ctx.currentTime, 0.32); }
  /** Off means off: the sound card is let go as well, which a phone battery notices. */
  setMuted(m: boolean) { this.muted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* fine */ } if (!this.ctx) { this.start(); return; } this.mix.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); if (m) setTimeout(() => this.wake(), 160); else this.wake(); }
  suspend(s: boolean) { this.hidden = s; this.wake(); }

  /** Kept from before: how near the fire and the river are. Weather and danger are read by watch. */
  ambient(_t: number, _storm: number, fire: number, water: number, _danger: number) { this.near.fire = fire; this.near.water = water; }
  watch(g: Game) {
    if (!this.armed) { this.armed = true; const f = () => this.start(); addEventListener('pointerdown', f, { passive: true }); addEventListener('keydown', f); }
    const c = this.ctx; if (!c || c.state !== 'running') return; const now = performance.now() / 1000, dt = now - this.lookT; if (dt < 0.12) return; this.lookT = now; const l = this.director.look(g, now, Math.min(dt, 0.3), this.near.fire), t = c.currentTime;
    this.score.set(l.mood); if (l.event === 'win') this.cue('triumph'); if (l.event === 'lost') this.cue('loss'); if (l.event === 'mark') this.sting('mark'); if (l.event === 'kind') { if (l.mood.state === 'scene') this.sting('kind'); else this.cue('kind'); } if (l.event === 'stays' || l.event === 'goes' || l.event === 'back') this.cue(l.event); for (const k of l.kinds) this.ready(k === 'calf' ? 'calf' : k); this.calf = l.kinds.includes('calf');
    const a = l.air; a.fire = this.near.fire; a.water = this.near.water; this.air.update(t, a, (n, v, far, pan) => this.shot(n.startsWith('i:') ? n.slice(2) : n, v, far, pan, this.mix.amb)); if (a.cave !== this.inCave) { this.inCave = a.cave; this.mix.sfxSend.gain.setTargetAtTime(a.cave ? 0.42 : 0.05, t, 0.3); }
    this.ground = a.cave ? 'rock' : a.place === 'chara' ? 'sand' : a.place === 'baikal' && g.me.pos.y < 0.4 ? 'glaze' : a.season === 'autumn' && a.trees > 0.3 ? 'leaf' : a.high > 0.6 ? 'rock' : 'step'; this.ready(this.ground); this.ready(g.snowy && !a.cave ? 'snow' : 'splash');
  }
  /** Ask for music by hand. Names: any theme in themes.ts, or 'triumph', 'loss', 'silence'. `sec` is how long it may last. */
  cue(name: string, sec = 90) { const c = this.ctx; if (!c) return; if (MOODS.has(name)) this.score.cue(name as State, [], c.currentTime, name === 'silence' ? (sec === 90 ? 20 : sec) : 30); else if (SUITES[name]) this.score.cue('scene', [], c.currentTime, sec, name); else if (THEMES[name]) this.score.cue('scene', [name], c.currentTime, sec); }
  /** The story is telling something: music leans back, and listens for what it is about. */
  line(text: string) { this.director.heard(text, performance.now() / 1000); if (this.ctx) this.mix.under(1.2 + text.length * 0.05); }

  /** One sound from the bank. Far things are duller and more echo than sound. */
  private shot(k: string, vol: number, far = 0, pan = 0, out: AudioNode = this.mix.sfx, late = 0) {
    const c = this.ctx; if (!c || c.state !== 'running' || vol < 0.015 || this.shots > 22) return; const clip = this.bank.get(sound(k)); if (!clip) { if (late < 8) setTimeout(() => this.shot(k, vol, far, pan, out, late + 1), 50); return; }
    const t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), L: AudioNode[] = [s, g, p]; s.buffer = clip.b; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = vol; p.pan.value = clamp(pan, -0.9, 0.9); let from: AudioNode = s;
    if (far > 0.12) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 * (1 - far) ** 2 + 700; s.connect(f); from = f; L.push(f); const w = c.createGain(); w.gain.value = far * 0.4; p.connect(w).connect(this.mix.room); L.push(w); }
    from.connect(g).connect(p).connect(out); this.shots++; s.onended = () => { this.shots--; L.forEach((n) => n.disconnect()); }; s.start(t);
  }
  play(name: string, vol = 1) {
    if (!this.ctx) return; if (name === 'learn' || name === 'chapter' || name === 'found' || name === 'clear') { this.sting(name); return; }
    if (name === 'step') name = this.ground; else if (name === 'snow' && this.inCave) name = 'rock'; else if (name === 'whine' && this.calf) name = 'calf'; const d = LOUD[name]; if (d && vol > 0.25) this.mix.duck(1 - (1 - d[0]) * Math.min(1, vol), d[1]);
    const beast = !!d && !['hurt', 'head', 'stomp'].includes(name); this.shot(name, Math.min(1.25, vol) * (name === 'howl' || name === 'whine' ? 0.9 : 1), beast ? clamp(0.75 - vol * 0.8) : 0, (Math.random() - 0.5) * (beast ? 0.5 : 0.16)); if (beast && !this.asked.has(name)) this.ready(name);
  }
  /** Small musical signs, always in the key of wherever you are. */
  private sting(name: string) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.score.mood) return; const m = this.score.mood, p = m.place, t = c.currentTime + 0.05, q = 0.42, say = (n: Note[], i: string, oct: number, v: number, at = 0, k = q) => { let b = 0; for (const [s, d] of n) { if (s !== null) this.score.note({ b: 0, d, i, hz: pitch(p, s, oct), v, s: 'colour' }, t + at + b * k + Math.random() * 0.02, k); b += d; } }, hit = (i: string, v: number, at: number, s = 0, oct = 0) => this.score.note({ b: 0, d: 1, i, hz: pitch(p, s, oct), v, s: 'colour' }, t + at, q);
    const th = THEMES[m.themes[0]] ?? THEMES.friend; if (name === 'clear') { hit('breath', 0.9, 0); hit('drum', 0.7, 0.02); hit('stone', 0.4, 0.05, 7, 2); return; } this.mix.duck(0.6, name === 'chapter' ? 3 : 1.6);
    if (name === 'learn') { hit('wood', 0.6, 0, 0, 2); hit('wood', 0.6, 0.2, 4, 2); say([[0, 0.6], [4, 2.4]], m.stage ? 'oo' : 'hum', m.stage ? 2 : 1, 0.62, 0.36); if (m.stage) say([[0, 2]], 'low', 1, 0.5, 0.7); }
    if (name === 'found') { say([[0, 0.5], [2, 0.5], [4, 0.5], [7, 2]], 'stone', 2, 0.52, 0, 0.34); say([[4, 1], [8, 3]], 'flute', 2, 0.42, 0.55); hit('teeth', 0.5, 0.5); }
    if (name === 'kind') say(THEMES.kind.notes, m.stage ? 'low' : 'hum', 1, 0.5, 0.3, 0.72);
    if (name === 'mark') { hit('teeth', 0.8, 0); hit('teeth', 0.55, 0.45); say(THEMES.mother.notes.slice(0, 5), 'flute', 2, 0.5, 0.7, 0.5); }
    if (name === 'chapter') { hit('drum', 0.95, 0); hit('stomp', 0.6, 0.01); hit('drum', 0.8, 0.62); say(th.notes.slice(0, Math.min(th.cut, 4)), m.stage < 2 ? 'hum' : 'kin', 1, 0.6, 1.1, 0.52); hit('teeth', 0.5, 1); }
  }
  /** Speak a coined word. `pitch` separates the two friends. */
  speak(word: string, pitch = 170, late = 0) {
    const c = this.ctx, w = word.toLowerCase().replace(/[^a-z ]/g, '').slice(0, 40); if (!c || !w || c.state !== 'running') return; const clip = this.bank.get(`w:${w}:${Math.round(pitch)}`); if (!clip) { if (late < 14) setTimeout(() => this.speak(word, pitch, late + 1), 40); return; }
    this.mix.duck(0.5, clip.b.duration); const s = c.createBufferSource(), g = c.createGain(); s.buffer = clip.b; s.playbackRate.value = 0.98 + Math.random() * 0.04; s.connect(g).connect(this.mix.voice); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start();
  }
  /** Numbers for the tests: nothing here should grow with time. */
  stats() { return this.ctx ? { state: this.ctx.state, mood: this.score.mood?.state, themes: this.score.mood?.themes, now: this.score.playing, rest: +this.score.resting.toFixed(1), notes: this.score.alive, peak: this.score.peak, played: this.score.played, missed: this.score.missed, dropped: this.score.dropped, shots: this.shots, clips: this.bank.size, mb: +(this.bank.bytes / 1e6).toFixed(1) } : null; }
}
export const audio = new Audio();
/** Next to window.game, for the bot and for curious people with a console open. */
if (typeof window !== 'undefined') (window as unknown as { sound: Audio }).sound = audio;
export const near = (d: number, r: number) => clamp(1 - d / r) ** 1.5;
