/**
 * How two games reach each other. Everything above this only needs small text packets that may be late, doubled or lost,
 * so a relay server or a phone-to-phone link can be added later without touching the rest.
 */
export interface Transport {
  send(s: string): void;
  onData: (s: string) => void;
  /** Called every step, for transports that hold packets back. */
  tick?(dt: number): void;
  close(): void;
  readonly kind: string;
}

/** Two windows of one browser on one machine. No server, nothing leaves the computer. */
export class Tabs implements Transport {
  readonly kind = 'two windows'; onData: (s: string) => void = () => {}; private ch: BroadcastChannel;
  constructor(room: string) { this.ch = new BroadcastChannel('denny-neander:' + room); this.ch.onmessage = (e) => { if (typeof e.data === 'string') this.onData(e.data); }; }
  send(s: string) { this.ch.postMessage(s); }
  close() { this.ch.close(); }
}

/** A bad connection on purpose, for testing: delay and jitter in seconds, loss from 0 to 1. */
export class Rough implements Transport {
  onData: (s: string) => void = () => {}; cut = false; sent = 0; bytes = 0; dropped = 0; private t = 0; private out: { at: number; s: string }[] = [];
  constructor(private inner: Transport, public lag = 0, public jitter = 0, public loss = 0) { inner.onData = (s) => { if (!this.cut) this.onData(s); }; }
  get kind() { return this.inner.kind; }
  send(s: string) {
    this.sent++; this.bytes += s.length; if (this.cut || Math.random() < this.loss) { this.dropped++; return; }
    if (this.lag + this.jitter <= 0) this.inner.send(s); else this.out.push({ at: this.t + this.lag + Math.random() * this.jitter, s });
  }
  tick(dt: number) { this.t += dt; this.inner.tick?.(dt); const due = this.out.filter((o) => o.at <= this.t); if (!due.length) return; this.out = this.out.filter((o) => o.at > this.t); due.sort((a, b) => a.at - b.at).forEach((o) => this.inner.send(o.s)); }
  close() { this.inner.close(); }
}

/**
 * Two devices on the same Wi-Fi, talking directly. No server of any kind: the two players carry the introduction themselves,
 * as one code each way (read it out, or paste it into whatever they already use to talk).
 */
export class Direct implements Transport {
  readonly kind = 'same Wi-Fi'; onData: (s: string) => void = () => {}; onState: (s: string) => void = () => {};
  private pc = new RTCPeerConnection({ iceServers: [] }); private dc: RTCDataChannel;
  constructor() {
    // Agreed in advance on both sides, so neither code has to describe it.
    this.dc = this.pc.createDataChannel('walk', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.dc.onmessage = (e) => { if (typeof e.data === 'string') this.onData(e.data); };
    this.dc.onopen = () => this.onState('open'); this.dc.onclose = () => this.onState('closed'); this.pc.onconnectionstatechange = () => this.onState(this.pc.connectionState);
  }
  send(s: string) { if (this.dc.readyState === 'open' && this.dc.bufferedAmount < 262144) this.dc.send(s); }
  close() { this.dc.close(); this.pc.close(); }

  /** First player: make a code to hand over. */
  async invite() { await this.pc.setLocalDescription(await this.pc.createOffer()); return this.code(); }
  /** Second player: take that code, get one to hand back. */
  async answer(code: string) { await this.pc.setRemoteDescription({ type: 'offer', sdp: unpack(code, true) }); await this.pc.setLocalDescription(await this.pc.createAnswer()); return this.code(); }
  /** First player: take the code that came back. */
  async accept(code: string) { await this.pc.setRemoteDescription({ type: 'answer', sdp: unpack(code, false) }); }
  private async code() {
    if (this.pc.iceGatheringState !== 'complete') await new Promise<void>((res) => { const f = () => { if (this.pc.iceGatheringState === 'complete') res(); }; this.pc.addEventListener('icegatheringstatechange', f); setTimeout(res, 4000); });
    return pack(this.pc.localDescription!.sdp);
  }
}

/** Only four things in a session description differ from game to game. */
function pack(sdp: string) {
  const g = (r: RegExp) => sdp.match(r)?.[1].trim() ?? '', fp = g(/a=fingerprint:sha-256 (.+)/).split(':').map((h) => String.fromCharCode(parseInt(h, 16))).join('');
  const c = [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/g)].map((m) => m[1] + ' ' + m[2]).slice(0, 4);
  return 'DN1' + btoa([g(/a=ice-ufrag:(.+)/), g(/a=ice-pwd:(.+)/), btoa(fp), ...c].join('|')).replace(/=+$/, '');
}
function unpack(code: string, offer: boolean) {
  const t = code.replace(/\s+/g, ''); if (!t.startsWith('DN1') || t.length > 1200) throw new Error('That is not one of our codes'); let p: string[]; try { p = atob(t.slice(3)).split('|'); } catch { throw new Error('Part of the code is missing'); }
  const [u, w, f, ...c] = p; if (!/^[\w+/]{4,64}$/.test(u) || !/^[\w+/]{20,128}$/.test(w ?? '') || !f || !c.length || c.some((q) => !/^[\w.:-]{3,64} \d{1,5}$/.test(q))) throw new Error('Part of the code is missing');
  const fp = [...atob(f)].map((q) => q.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
  return ['v=0', 'o=- 1 1 IN IP4 0.0.0.0', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + u, 'a=ice-pwd:' + w, 'a=fingerprint:sha-256 ' + fp, 'a=setup:' + (offer ? 'actpass' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ...c.map((q, i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i * 256} ${q} typ host generation 0`), 'a=end-of-candidates', ''].join('\r\n');
}
