import { SR, type Out } from './dsp';
import { INST } from './instruments';
import { ZONE, make, noteHz } from './make';
import MakeWorker from './worker?worker&inline';

export interface Clip { b: AudioBuffer; loop: [number, number] | null; used: number; hz: number }
/** Sounds are worked out once, off the main thread, the first time something is about to need them, and dropped again when space runs short. */
export class Bank {
  private clips = new Map<string, Clip>(); private asked = new Set<string>(); private worker: Worker | null = null; private wait: (() => void)[] = []; private slow: string[] = []; bytes = 0; made = 0;
  constructor(public limit = 26e6) {
    try { this.worker = new MakeWorker(); this.worker.onmessage = (e: MessageEvent<Out & { key: string }>) => this.take(e.data.key, e.data); this.worker.onerror = () => { this.worker = null; this.slow.push(...this.asked); this.crawl(); }; } catch { this.worker = null; }
  }
  private take(key: string, o: Out) {
    if (!this.asked.delete(key)) return; const b = new AudioBuffer({ length: o.d.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(o.d as Float32Array<ArrayBuffer>, 0); const p = key.split(':');
    this.clips.set(key, { b, loop: o.b ? [o.a!, o.b] : null, used: performance.now(), hz: p[0] === 'i' ? noteHz(p[1], +p[2]) : 0 }); this.bytes += o.d.length * 4; this.made++; if (this.bytes > this.limit) this.trim(); if (!this.asked.size) { this.wait.forEach((f) => f()); this.wait = []; }
  }
  /** No worker here (some web views): make one sound at a time between frames instead. */
  private crawl() { const k = this.slow.shift(); if (!k) return; setTimeout(() => { this.take(k, make(k)); this.crawl(); }, 30); }
  private trim() { const now = performance.now(); for (const [k, c] of [...this.clips].sort((a, b) => a[1].used - b[1].used)) { if (this.bytes < this.limit * 0.8) return; if (now - c.used < 20000 || k.startsWith('room')) continue; this.clips.delete(k); this.bytes -= c.b.length * 4; } }
  ask(key: string) { if (this.clips.has(key) || this.asked.has(key)) return; this.asked.add(key); if (this.worker) this.worker.postMessage(key); else { this.slow.push(key); if (this.slow.length === 1) this.crawl(); } }
  /** The sound if it is ready; otherwise it is asked for and will be there next time. */
  get(key: string): Clip | null { const c = this.clips.get(key); if (c) { c.used = performance.now(); return c; } this.ask(key); return null; }
  has(key: string) { return this.clips.has(key); }
  idle() { return this.asked.size ? new Promise<void>((r) => this.wait.push(r)) : Promise.resolve(); }
  get size() { return this.clips.size; }
  get busy() { return this.asked.size; }
}
/** The rendered note nearest to a wanted pitch. */
export const noteKey = (inst: string, hz: number, take: number) => { const I = INST[inst]; return I.range ? `i:${inst}:${Math.round((12 * Math.log2(hz / 55)) / ZONE)}:${take % I.takes}` : `i:${inst}:0:${take % I.takes}`; };
