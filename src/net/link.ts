import type { Transport } from './transport';

/** Raise this whenever the two sides would no longer understand each other. */
export const PROTOCOL = 3;
export type Msg = [string, ...unknown[]];
interface Packet { v: number; h: 0 | 1; s: string; r: string; p?: string; hi?: 1; no?: 'busy' | 'version' | 'who' | 'bye'; k: number; a: number; t: number; e?: [number, number]; x?: [number, Msg][]; f?: unknown }

const id = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return a[0].toString(36) + a[1].toString(36); };
/** A random name for this window, so a reload is recognised as the same player. Never leaves the two games; forgotten when the window closes. */
const self = (role: string) => { const k = 'dn-coop-' + role; try { const o = sessionStorage.getItem(k) ?? id(); sessionStorage.setItem(k, o); return o; } catch { return id(); } };

/**
 * One conversation over a poor connection. `fast` data is the newest picture of things and is never sent twice;
 * messages from `tell` always arrive, once, in order: they ride along on every packet until the other side says it has them.
 * Runs on game steps rather than the wall clock, so tests can run at any speed.
 */
export class Link {
  state: 'looking' | 'on' | 'quiet' = 'looking'; rtt = 0.05; clock = 0; reason = ''; stats = { in: 0, out: 0, bytesIn: 0, bytesOut: 0, joins: 0, bad: 0 };
  onFast: (f: unknown) => void = () => {}; onTell: (m: Msg) => void = () => {}; onJoin: () => void = () => {}; onLost: () => void = () => {};
  private me = ''; private you = ''; private who = ''; private mine: string; private n = 0; private newest = -1; private heard = 0; private hiT = 0; private echo: [number, number] | null = null;
  private outN = 1; private out: { n: number; m: Msg; at: number; size: number }[] = []; private inN = 1; private hold = new Map<number, Msg>();
  constructor(readonly host: boolean, private t: Transport) { this.mine = self(host ? 'host' : 'guest'); t.onData = (s) => this.data(s); }
  get on() { return this.state !== 'looking'; }
  /** Seconds since anything arrived. */
  get silence() { return this.clock - this.heard; }
  tell(...m: Msg) { if (this.on) this.out.push({ n: this.outN++, m, at: -9, size: JSON.stringify(m).length }); }
  private raw(p: Partial<Packet>) { const s = JSON.stringify({ v: PROTOCOL, h: this.host ? 1 : 0, s: this.me, r: this.you, k: this.n++, a: this.inN - 1, t: Math.round(this.clock * 1000), ...p }); this.stats.out++; this.stats.bytesOut += s.length; this.t.send(s); }
  private fresh(you: string) { this.you = you; this.me = id(); this.n = 0; this.newest = -1; this.outN = this.inN = 1; this.out = []; this.hold.clear(); this.echo = null; this.heard = this.clock; }
  /** Send the newest picture, plus anything not yet confirmed. */
  fast(f: unknown) {
    if (!this.on) return; const x: [number, Msg][] = []; let room = 24000, wait = Math.max(0.12, this.rtt * 1.6);
    for (const o of this.out) { if (o.size > 300 && this.clock - o.at < wait) continue; if (o.size > room && x.length) break; o.at = this.clock; room -= o.size; x.push([o.n, o.m]); }
    this.raw({ x: x.length ? x : undefined, f, e: this.echo ? [this.echo[0], Math.round((this.clock - this.echo[1]) * 1000)] : undefined });
  }
  tick(dt: number) {
    this.clock += dt; this.t.tick?.(dt);
    if (!this.host && !this.on && (this.hiT -= dt) <= 0) { this.hiT = 0.5; if (!this.me) this.me = id(); this.raw({ hi: 1, r: '', p: this.mine }); }
    if (this.on) { if (this.silence > 3) this.lose(); else this.state = this.silence > 0.7 ? 'quiet' : 'on'; }
  }
  private lose() { this.state = 'looking'; this.me = this.you = ''; this.out = []; this.hiT = 0; this.onLost(); }
  bye() { if (this.on) { this.raw({ no: 'bye' }); this.lose(); } }
  close() { this.bye(); this.t.close(); }

  private data(s: string) {
    if (s.length > 200000) { this.stats.bad++; return; } let p: Packet; try { p = JSON.parse(s) as Packet; } catch { this.stats.bad++; return; }
    if (!p || typeof p !== 'object' || typeof p.s !== 'string' || typeof p.r !== 'string' || !Number.isFinite(p.k) || !Number.isFinite(p.a) || !Number.isFinite(p.t) || !!p.h === this.host) { if (!p || !!p.h !== this.host) this.stats.bad++; return; }
    this.stats.in++; this.stats.bytesIn += s.length;
    if (this.host && p.hi) {
      if (p.v !== PROTOCOL) { this.raw({ no: 'version', r: p.s }); return; }
      if (this.on && p.s === this.you) return; // the welcome is on its way
      if (this.on && p.p !== this.who && this.silence < 1.5) { this.raw({ no: 'busy', r: p.s }); return; }
      if (this.on) this.lose(); this.fresh(p.s); this.who = String(p.p); this.state = 'on'; this.stats.joins++; this.onJoin(); this.fast(null); return;
    }
    if (p.r !== (this.host ? this.me : this.me) || !this.me) { if (this.host && !p.hi && !p.no) this.raw({ no: 'who', s: '', r: p.s }); return; }
    if (p.no) { this.reason = p.no; if (p.no === 'bye' && this.on && p.s === this.you) this.lose(); else if (p.no === 'who' && !this.host && this.on) this.lose(); return; }
    if (!this.host && !this.on) { if (p.v !== PROTOCOL) { this.reason = 'version'; return; } const my = this.me; this.fresh(p.s); this.me = my; this.state = 'on'; this.reason = ''; this.stats.joins++; this.onJoin(); }
    if (p.s !== this.you) return; this.heard = this.clock; this.state = 'on';
    this.out = this.out.filter((o) => o.n > p.a);
    if (Array.isArray(p.x)) for (const e of p.x) if (Array.isArray(e) && Number.isInteger(e[0]) && Array.isArray(e[1]) && typeof e[1][0] === 'string' && e[0] >= this.inN && e[0] < this.inN + 4000) this.hold.set(e[0], e[1]);
    for (let m; (m = this.hold.get(this.inN)); ) { this.hold.delete(this.inN++); this.guard(() => this.onTell(m as Msg)); }
    if (p.k <= this.newest) return; this.newest = p.k; this.echo = [p.t, this.clock];
    if (Array.isArray(p.e) && Number.isFinite(p.e[0]) && Number.isFinite(p.e[1])) { const r = this.clock - (p.e[0] + p.e[1]) / 1000; if (r >= 0 && r < 5) this.rtt += (r - this.rtt) * 0.1; }
    if (p.f != null) this.guard(() => this.onFast(p.f));
  }
  /** Whatever the other side sends, this game keeps running. */
  private guard(f: () => void) { try { f(); } catch (e) { this.stats.bad++; if (this.stats.bad < 4) console.warn('co-op: ignored a message', e); } }
}
