/**
 * Audio: synthesised by default, file-backed when files exist.
 *
 * The slice ships with no audio files, so every sound here is generated with
 * Web Audio. If `assets/audio/**` gains a real file for an id, that file is
 * loaded and played instead - same call sites, no code change.
 */

import { audioPathFor, type AssetManifest } from '../art/assets';

export type SfxId =
  | 'step'
  | 'attack'
  | 'hit'
  | 'hurt'
  | 'defeat'
  | 'dodge'
  | 'ability'
  | 'pickup'
  | 'levelup'
  | 'uiClick'
  | 'questAccept'
  | 'questComplete'
  | 'enemyAttack'
  | 'enemyHurt'
  | 'enemyDefeat';

export type MusicId = 'menu' | 'village' | 'jungle' | 'combat' | 'victory' | 'gameover';

interface Track {
  bpm: number;
  /** Semitone offsets from the root, one octave of the mode. */
  scale: number[];
  root: number;
  /** 16-step patterns. '.' rests; digits index the scale; 'x' triggers percussion. */
  melody: string;
  bass: string;
  perc: string;
  drum: string;
  wave: OscillatorType;
  gain: number;
}

const SILENT: Track = {
  bpm: 60,
  scale: [0],
  root: 0,
  melody: '................',
  bass: '................',
  perc: '................',
  drum: '................',
  wave: 'sine',
  gain: 0,
};

/**
 * Tracks lean on pentatonic modes and a light syncopated percussion feel that
 * suits the setting, without imitating any specific ceremonial music.
 */
const TRACKS: Record<MusicId, Track> = {
  menu: {
    bpm: 82,
    scale: [0, 2, 4, 7, 9],
    root: 55,
    melody: '4...2...3...1...',
    bass: '0.......3.......',
    perc: '..x...x...x...x.',
    drum: 'x.......x.......',
    wave: 'triangle',
    gain: 0.5,
  },
  village: {
    bpm: 96,
    scale: [0, 2, 4, 7, 9],
    root: 57,
    melody: '2.4.3.1.2.4.6.4.',
    bass: '0...0...3...4...',
    perc: '..x.x...x.x..x..',
    drum: 'x...x...x...x.x.',
    wave: 'triangle',
    gain: 0.55,
  },
  jungle: {
    bpm: 104,
    scale: [0, 3, 5, 7, 10],
    root: 52,
    melody: '0..2..3..2..4...',
    bass: '0.......2.......',
    perc: 'x.x.xx.x.x.xx.x.',
    drum: 'x.....x...x.....',
    wave: 'triangle',
    gain: 0.5,
  },
  combat: {
    bpm: 138,
    scale: [0, 3, 5, 6, 10],
    root: 48,
    melody: '0.0.3.0.2.0.4.3.',
    bass: '0.0.0.0.3.3.2.2.',
    perc: 'x.xxx.xxx.xxx.xx',
    drum: 'x..x..x.x..x..x.',
    wave: 'sawtooth',
    gain: 0.45,
  },
  victory: {
    bpm: 112,
    scale: [0, 2, 4, 7, 9],
    root: 60,
    melody: '0.2.4.6.4...6...',
    bass: '0...4...0...4...',
    perc: 'x.x.x.x.x.x.x.x.',
    drum: 'x...x...x...x...',
    wave: 'triangle',
    gain: 0.6,
  },
  gameover: {
    bpm: 62,
    scale: [0, 3, 5, 7, 10],
    root: 45,
    melody: '4.......2.......',
    bass: '0...............',
    perc: '................',
    drum: '........x.......',
    wave: 'sine',
    gain: 0.5,
  },
};

const midiToFreq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private buffers = new Map<string, AudioBuffer>();
  private manifest: AssetManifest = { files: {} };

  private currentMusic: MusicId | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private scheduler: number | null = null;
  private step = 0;
  private nextNoteTime = 0;
  private noise: AudioBuffer | null = null;

  masterVolume = 0.8;
  sfxVolume = 0.9;
  musicVolume = 0.5;
  muted = false;

  /** Last time each sfx played, to stop rapid repeats stacking into a buzz. */
  private lastPlayed = new Map<SfxId, number>();

  setManifest(manifest: AssetManifest): void {
    this.manifest = manifest;
  }

  /** Must be called from a user gesture; browsers block audio before one. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);
      this.musicGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoiseBuffer();
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  /** Silences and halts scheduling while the app is backgrounded. */
  async setSuspended(suspended: boolean): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (suspended && ctx.state === 'running') await ctx.suspend();
      else if (!suspended && ctx.state === 'suspended') await ctx.resume();
    } catch {
      // Some browsers reject suspend/resume during a state transition; the next
      // user gesture will put it right.
    }
  }

  applyVolumes(): void {
    if (!this.master || !this.sfxGain || !this.musicGain) return;
    this.master.gain.value = this.muted ? 0 : this.masterVolume;
    this.sfxGain.gain.value = this.sfxVolume;
    this.musicGain.gain.value = this.musicVolume * 0.34;
  }

  private makeNoiseBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // --- primitive voices ----------------------------------------------------

  private tone(
    when: number,
    opts: { freq: number; freqEnd?: number; dur: number; gain: number; type?: OscillatorType; dest?: GainNode },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, when);
    if (opts.freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), when + opts.dur);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), when + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, when + opts.dur);
    osc.connect(env);
    env.connect(opts.dest ?? this.sfxGain!);
    osc.start(when);
    osc.stop(when + opts.dur + 0.03);
  }

  private hiss(
    when: number,
    opts: { dur: number; gain: number; freq: number; freqEnd?: number; q?: number; dest?: GainNode },
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = opts.q ?? 1.1;
    filter.frequency.setValueAtTime(opts.freq, when);
    if (opts.freqEnd != null) filter.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), when + opts.dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), when + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, when + opts.dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(opts.dest ?? this.sfxGain!);
    src.start(when);
    src.stop(when + opts.dur + 0.03);
  }

  // --- sound effects -------------------------------------------------------

  play(id: SfxId): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;

    // Throttle so overlapping triggers (footsteps, multi-hits) stay clean.
    const now = ctx.currentTime;
    const last = this.lastPlayed.get(id) ?? -1;
    if (now - last < 0.045) return;
    this.lastPlayed.set(id, now);

    const file = audioPathFor('sfx', id, this.manifest);
    if (file) {
      void this.playFile(file, this.sfxGain!);
      return;
    }
    this.synthSfx(id, now);
  }

  private synthSfx(id: SfxId, t: number): void {
    switch (id) {
      case 'step':
        this.hiss(t, { dur: 0.07, gain: 0.06, freq: 720, freqEnd: 300 });
        break;
      case 'attack':
        this.hiss(t, { dur: 0.16, gain: 0.16, freq: 1900, freqEnd: 380, q: 0.8 });
        this.tone(t, { freq: 220, freqEnd: 120, dur: 0.12, gain: 0.06, type: 'triangle' });
        break;
      case 'hit':
        this.hiss(t, { dur: 0.11, gain: 0.22, freq: 1500, freqEnd: 240, q: 0.7 });
        this.tone(t, { freq: 150, freqEnd: 60, dur: 0.14, gain: 0.2, type: 'square' });
        break;
      case 'hurt':
        this.tone(t, { freq: 320, freqEnd: 120, dur: 0.22, gain: 0.2, type: 'square' });
        this.hiss(t, { dur: 0.14, gain: 0.1, freq: 900, freqEnd: 200 });
        break;
      case 'defeat':
        this.tone(t, { freq: 300, freqEnd: 70, dur: 0.75, gain: 0.22, type: 'sawtooth' });
        this.tone(t + 0.1, { freq: 200, freqEnd: 50, dur: 0.7, gain: 0.14, type: 'triangle' });
        break;
      case 'dodge':
        this.hiss(t, { dur: 0.2, gain: 0.13, freq: 300, freqEnd: 1700, q: 1.4 });
        break;
      case 'ability':
        this.hiss(t, { dur: 0.55, gain: 0.18, freq: 400, freqEnd: 2600, q: 1.6 });
        this.tone(t, { freq: 330, freqEnd: 880, dur: 0.5, gain: 0.12, type: 'triangle' });
        this.tone(t + 0.06, { freq: 494, freqEnd: 1320, dur: 0.45, gain: 0.08, type: 'sine' });
        break;
      case 'pickup':
        this.tone(t, { freq: 740, dur: 0.09, gain: 0.14, type: 'triangle' });
        this.tone(t + 0.07, { freq: 1109, dur: 0.12, gain: 0.12, type: 'triangle' });
        break;
      case 'levelup':
        [0, 4, 7, 12].forEach((semi, i) => {
          this.tone(t + i * 0.09, { freq: midiToFreq(69 + semi), dur: 0.3, gain: 0.13, type: 'triangle' });
        });
        break;
      case 'uiClick':
        this.tone(t, { freq: 620, freqEnd: 880, dur: 0.06, gain: 0.1, type: 'square' });
        break;
      case 'questAccept':
        [0, 5, 9].forEach((semi, i) => {
          this.tone(t + i * 0.1, { freq: midiToFreq(64 + semi), dur: 0.26, gain: 0.12, type: 'triangle' });
        });
        break;
      case 'questComplete':
        [0, 4, 7, 11].forEach((semi, i) => {
          this.tone(t + i * 0.11, { freq: midiToFreq(67 + semi), dur: 0.34, gain: 0.13, type: 'triangle' });
        });
        break;
      case 'enemyAttack':
        this.tone(t, { freq: 900, freqEnd: 400, dur: 0.13, gain: 0.1, type: 'sawtooth' });
        this.hiss(t, { dur: 0.1, gain: 0.08, freq: 2600, freqEnd: 900, q: 2 });
        break;
      case 'enemyHurt':
        this.tone(t, { freq: 240, freqEnd: 110, dur: 0.16, gain: 0.14, type: 'square' });
        break;
      case 'enemyDefeat':
        this.hiss(t, { dur: 0.35, gain: 0.16, freq: 1200, freqEnd: 130, q: 0.7 });
        this.tone(t, { freq: 180, freqEnd: 55, dur: 0.4, gain: 0.13, type: 'sawtooth' });
        break;
    }
  }

  private async playFile(path: string, dest: GainNode, loop = false): Promise<AudioBufferSourceNode | null> {
    const ctx = this.ctx;
    if (!ctx) return null;
    let buffer = this.buffers.get(path);
    if (!buffer) {
      try {
        const res = await fetch(`assets/${path}`);
        buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        this.buffers.set(path, buffer);
      } catch {
        console.warn(`[audio] could not decode ${path}; falling back to synthesis`);
        return null;
      }
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(dest);
    source.start();
    return source;
  }

  // --- music ---------------------------------------------------------------

  playMusic(id: MusicId): void {
    // Before the first user gesture there is no context. Return without
    // recording the track so the next call actually starts it.
    if (!this.ctx) return;
    if (this.currentMusic === id) return;
    this.stopMusic();
    this.currentMusic = id;

    const file = audioPathFor('music', id, this.manifest);
    if (file) {
      void this.playFile(file, this.musicGain!, true).then((source) => {
        // Guard against a track change while the file was decoding.
        if (source && this.currentMusic === id) this.musicSource = source;
        else source?.stop();
      });
      return;
    }

    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.scheduler = window.setInterval(() => this.pump(), 90);
  }

  stopMusic(): void {
    if (this.scheduler !== null) {
      clearInterval(this.scheduler);
      this.scheduler = null;
    }
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // Already stopped; nothing to do.
      }
      this.musicSource = null;
    }
    this.currentMusic = null;
  }

  /** Schedules any pattern steps falling inside the lookahead window. */
  private pump(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const track = this.currentMusic ? TRACKS[this.currentMusic] : SILENT;
    const stepDur = 60 / track.bpm / 4;

    while (this.nextNoteTime < ctx.currentTime + 0.24) {
      const s = this.step % 16;
      const t = this.nextNoteTime;
      const dest = this.musicGain!;
      const g = track.gain;

      const melody = track.melody[s];
      if (melody !== '.' && melody !== undefined) {
        const degree = Number(melody);
        const semi = track.scale[degree % track.scale.length] + 12 * Math.floor(degree / track.scale.length);
        this.tone(t, {
          freq: midiToFreq(track.root + 12 + semi),
          dur: stepDur * 3.2,
          gain: 0.1 * g,
          type: track.wave,
          dest,
        });
      }

      const bass = track.bass[s];
      if (bass !== '.' && bass !== undefined) {
        const degree = Number(bass);
        const semi = track.scale[degree % track.scale.length];
        this.tone(t, { freq: midiToFreq(track.root + semi), dur: stepDur * 3.6, gain: 0.16 * g, type: 'sine', dest });
      }

      if (track.perc[s] === 'x') {
        this.hiss(t, { dur: 0.06, gain: 0.05 * g, freq: 3200, freqEnd: 2200, q: 2.4, dest });
      }
      if (track.drum[s] === 'x') {
        this.tone(t, { freq: 140, freqEnd: 52, dur: 0.2, gain: 0.2 * g, type: 'sine', dest });
      }

      this.nextNoteTime += stepDur;
      this.step++;
    }
  }
}
