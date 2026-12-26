import { clamp, rng } from './math';

/**
 * Everything you hear is synthesised: wind, fire, animals, and the invented
 * words. Voices are a buzz pushed through moving vowel formants, so whatever
 * syllables the player coins can actually be spoken by the characters.
 */
const VOWELS: Record<string, [number, number, number]> = {
  a: [760, 1200, 2500], e: [480, 1800, 2500], i: [300, 2200, 2900], o: [470, 860, 2400], u: [330, 760, 2300],
};

class Audio {
  ctx: AudioContext | null = null;
  private out!: GainNode;
  private noiseBuf!: AudioBuffer;
  private windG!: GainNode; private windF!: BiquadFilterNode;
  private fireG!: GainNode; private waterG!: GainNode; private droneG!: GainNode;
  private r = rng(7);
  private nextNote = 0; private step = 0;
  muted = false;
  tension = 0;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp).connect(c.destination);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    [this.windG, this.windF] = this.bed('bandpass', 320, 0.7, 0.05);
    [this.fireG] = this.bed('lowpass', 500, 0.5, 0);
    [this.waterG] = this.bed('bandpass', 1300, 0.5, 0);
    this.droneG = c.createGain(); this.droneG.gain.value = 0;
    for (const f of [55, 82.4, 55.4]) {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      o.connect(this.droneG); o.start();
    }
    this.droneG.connect(this.out);
    this.nextNote = c.currentTime + 2;
  }
  setMuted(m: boolean) { this.muted = m; if (this.ctx) this.out.gain.value = m ? 0 : 0.8; }
  suspend(s: boolean) { if (this.ctx) void (s ? this.ctx.suspend() : this.ctx.resume()); }

  private bed(type: BiquadFilterType, f: number, q: number, g: number): [GainNode, BiquadFilterNode] {
    const c = this.ctx!;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = c.createGain(); gn.gain.value = g;
    s.connect(fl).connect(gn).connect(this.out); s.start();
    return [gn, fl];
  }

  /** Per-frame ambience: storm strength, distance-attenuated fire and river. */
  ambient(t: number, storm: number, fire: number, water: number, danger: number) {
    const c = this.ctx; if (!c) return;
    const n = c.currentTime;
    this.windG.gain.setTargetAtTime(0.035 + storm * 0.16 + Math.sin(t * 0.31) * 0.012, n, 0.5);
    this.windF.frequency.setTargetAtTime(300 + Math.sin(t * 0.23) * 110 + storm * 260, n, 0.5);
    this.fireG.gain.setTargetAtTime(fire * 0.16, n, 0.2);
    this.waterG.gain.setTargetAtTime(water * 0.07, n, 0.4);
    this.tension = danger;
    this.droneG.gain.setTargetAtTime(danger * 0.075, n, 0.7);
    if (fire > 0.15 && Math.random() < 0.09) this.burst(0.02, 2400 + Math.random() * 2500, fire * 0.14, 'highpass');
    if (n > this.nextNote) this.music(n);
  }

  /** A sparse bone flute in calm; a hide drum when something is hunting you. */
  private music(n: number) {
    if (this.tension > 0.3) {
      this.thump(n, this.step % 4 === 0 ? 74 : 58, 0.42);
      this.nextNote = n + (this.step % 4 === 3 ? 0.18 : 0.36);
    } else {
      const scale = [293.7, 349.2, 392, 440, 523.3, 587.3];
      if (this.step % 7 < 4) this.flute(n, scale[Math.floor(this.r() * 6)], 0.9 + this.r() * 1.4);
      this.nextNote = n + (this.step % 7 === 6 ? 7 : 0.9 + this.r() * 0.9);
    }
    this.step++;
  }
  private flute(t: number, f: number, d: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
    v.frequency.value = 4.6; vg.gain.value = 3.5; v.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.16); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g).connect(this.out); o.start(t); v.start(t); o.stop(t + d); v.stop(t + d);
    this.burst(d, f * 2, 0.012, 'bandpass', t);
  }
  private thump(t: number, f: number, g0: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.34);
  }
  private burst(d: number, f: number, g0: number, type: BiquadFilterType = 'bandpass', t = this.ctx!.currentTime) {
    const c = this.ctx!, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = 1;
    g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(fl).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + d + 0.02);
  }

  private growlTone(f0: number, f1: number, d: number, g0: number, formant: number, rough = 28, type: OscillatorType = 'sawtooth') {
    const c = this.ctx!; const t = c.currentTime;
    const o = c.createOscillator(), am = c.createOscillator(), amg = c.createGain(), fl = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    am.frequency.value = rough; amg.gain.value = 0.45; am.connect(amg).connect(g2.gain); g2.gain.value = 0.55;
    fl.type = 'bandpass'; fl.frequency.value = formant; fl.Q.value = 1.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + d * 0.15); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(fl).connect(g2).connect(g).connect(this.out); o.start(t); am.start(t); o.stop(t + d); am.stop(t + d);
  }

  play(name: string, vol = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'step': this.burst(0.07, 380 + Math.random() * 200, 0.05 * vol, 'lowpass'); break;
      case 'snow': this.burst(0.12, 1600 + Math.random() * 500, 0.035 * vol); break;
      case 'splash': this.burst(0.25, 900, 0.12 * vol); break;
      case 'throw': this.burst(0.22, 1100, 0.2 * vol); break;
      case 'hit': this.thump(t, 90, 0.4 * vol); this.burst(0.09, 700, 0.3 * vol); break;
      case 'head': this.thump(t, 120, 0.6 * vol); this.burst(0.05, 2200, 0.4 * vol); this.burst(0.16, 500, 0.35 * vol, 'bandpass', t + 0.03); break;
      case 'ground': this.burst(0.08, 240, 0.35 * vol, 'lowpass'); break;
      case 'hurt': this.thump(t, 60, 0.6 * vol); break;
      case 'pick': this.burst(0.06, 1500, 0.14); this.burst(0.05, 2100, 0.1, 'bandpass', t + 0.07); break;
      case 'chop': this.burst(0.05, 1900, 0.3); this.thump(t, 170, 0.2); break;
      case 'ui': this.burst(0.03, 2600, 0.12); break;
      case 'learn': [293.7, 440, 587.3].forEach((f, i) => this.flute(t + i * 0.16, f, 1.1)); this.thump(t, 65, 0.4); break;
      case 'chapter': this.thump(t, 52, 0.8); this.thump(t + 0.45, 52, 0.7); this.flute(t + 0.7, 293.7, 2.6); break;
      case 'cat': this.growlTone(120, 70, 0.9, 0.5 * vol, 520, 34); break;
      case 'hyena': [0, 0.17, 0.32].forEach((d, i) => setTimeout(() => this.ctx && this.growlTone(420 + i * 90, 600, 0.16, 0.22 * vol, 1100, 18), d * 1000)); break;
      case 'wolf': this.growlTone(170, 110, 0.6, 0.3 * vol, 600, 40); break;
      case 'whine': this.growlTone(620, 420, 0.7, 0.14 * vol, 900, 7, 'triangle'); break;
      case 'bark': this.growlTone(330, 170, 0.16, 0.5 * vol, 800, 50); break;
      case 'moose': this.growlTone(190, 120, 1.3, 0.45 * vol, 420, 14); break;
      case 'bear': this.growlTone(95, 60, 1.2, 0.6 * vol, 380, 24); break;
      case 'lion': this.growlTone(110, 62, 1.5, 0.6 * vol, 440, 27); this.growlTone(55, 40, 1.4, 0.4 * vol, 160, 13); break;
      case 'horse': this.growlTone(620, 380, 0.8, 0.2 * vol, 1200, 16); break;
      case 'rhino': this.growlTone(130, 80, 0.9, 0.6 * vol, 300, 20); this.burst(0.5, 500, 0.3 * vol, 'lowpass'); break;
      case 'howl': this.growlTone(330, 560, 2.2, 0.16 * vol, 700, 5, 'triangle'); break;
      case 'clear': this.flute(t, 880, 0.5); this.thump(t, 45, 0.6); break;
      case 'found': [220, 293.7, 440, 587.3, 659.3].forEach((f, i) => this.flute(t + i * 0.2, f, 1.6)); break;
      case 'deer': this.growlTone(420, 260, 0.4, 0.2 * vol, 900, 20); break;
      case 'mammoth': this.growlTone(230, 520, 1.5, 0.5 * vol, 950, 46); this.growlTone(48, 38, 1.8, 0.7 * vol, 130, 11); break;
      case 'rumble': this.growlTone(42, 34, 2.2, 0.8 * vol, 110, 8); break;
      case 'stomp': this.thump(t, 38, 0.8 * vol); break;
    }
  }

  /** Speak a coined word. `pitch` separates the two friends. */
  speak(word: string, pitch = 170) {
    const c = this.ctx; if (!c) return;
    let t = c.currentTime + 0.02;
    const w = word.toLowerCase();
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * 1.06, t);
    const env = c.createGain(); env.gain.value = 0;
    const fs = [0, 1, 2].map((i) => {
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7 + i * 2;
      const g = c.createGain(); g.gain.value = [1.3, 0.7, 0.25][i];
      o.connect(f).connect(g).connect(env); return f;
    });
    env.connect(this.out); o.start(t);
    for (const ch of w) {
      const v = VOWELS[ch];
      if (v) {
        fs.forEach((f, i) => f.frequency.setTargetAtTime(v[i], t, 0.025));
        env.gain.setTargetAtTime(0.55, t, 0.02); t += 0.17; env.gain.setTargetAtTime(0.28, t - 0.03, 0.03);
      } else if ('mnlrwy'.includes(ch)) {
        fs[0].frequency.setTargetAtTime(260, t, 0.015); env.gain.setTargetAtTime(0.22, t, 0.02); t += 0.09;
      } else if (/[a-z]/.test(ch)) {
        env.gain.setTargetAtTime(0, t, 0.008);
        this.burst('shf'.includes(ch) ? 0.12 : 0.035, 'ks'.includes(ch) ? 2600 : 1300, 0.14, 'bandpass', t + 0.02);
        t += 0.075;
      }
    }
    o.frequency.linearRampToValueAtTime(pitch * 0.86, t);
    env.gain.setTargetAtTime(0, t, 0.05); o.stop(t + 0.4);
  }
}
export const audio = new Audio();
export const near = (d: number, r: number) => clamp(1 - d / r) ** 1.5;
