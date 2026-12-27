import { Vector3 } from 'three';
import type { Animal } from '../actors/animal';
import type { Hunter } from '../actors/hunter';
import { audio } from '../core/audio';
import { clamp } from '../core/math';
import type { Game } from '../game/game';
import { WORDS, glyphSvg } from '../game/words';
import { ground } from '../world/terrain';
import type { Link, Msg } from './link';
import type { Mark } from './council';
import { SAY, num, r2 } from './pack';

type XZ = { x: number; z: number };
const CSS = `.co{position:absolute;inset:0;pointer-events:none;font:400 17px 'Alegreya Sans',sans-serif;color:#efe4cb;z-index:4}.co>*{position:absolute}.co .hide{display:none}
.co .st{left:50%;bottom:calc(14px + var(--b,0px));transform:translateX(-50%);background:#17110dc9;border-radius:12px;padding:5px 14px;text-align:center;max-width:80vw}.co .st:empty{display:none}
.co .wd{right:calc(16px + var(--r,0px));top:50%;transform:translateY(-50%);display:grid;gap:7px;pointer-events:auto}.co .wd button{display:flex;align-items:center;gap:8px;background:#17110dc4;border-radius:12px;padding:4px 11px 4px 7px;min-height:40px;font:400 19px 'Londrina Solid',sans-serif;color:#efe4cb;border:0}.co .wd svg{width:27px;height:27px;stroke:#d8a24a;stroke-width:5;fill:none;stroke-linecap:round;stroke-linejoin:round}.co .wd kbd{opacity:.55;font-size:14px}
.co .bub,.co .png,.co .pal,.co .v0,.co .v1{left:0;top:0;white-space:nowrap}.co .v0,.co .v1{background:#17110dc9;border-radius:12px;padding:4px 13px 6px;text-align:center;font-size:18px}.co .v0 b,.co .v1 b{display:block;font-weight:400;font-size:15px;color:#ffcf7a}.co .bub{font:400 27px 'Londrina Solid',sans-serif;background:#efe4cb;color:#2a1a10;border-radius:16px;padding:3px 15px 6px}.co .png{color:#ffcf7a;text-shadow:0 1px 5px #000;text-align:center}.co .png svg{width:40px;height:40px;stroke:#ffb347;stroke-width:6;fill:none;stroke-linecap:round;display:block;margin:auto}.co .pal{text-shadow:0 1px 5px #000,0 0 2px #000}
.co .cn{left:50%;top:50%;transform:translate(-50%,-50%);background:#17110df0;border-radius:18px;padding:20px 28px;text-align:center;pointer-events:auto}.co .cn svg{width:84px;height:84px;stroke:#c4502a;stroke-width:5;fill:none;stroke-linecap:round;stroke-linejoin:round}.co .cn button,.co .set0 button{font:400 24px 'Londrina Solid',sans-serif;color:#efe4cb;background:#3a2a1e;border:0;border-radius:20px;padding:8px 20px 10px;margin:5px;min-height:46px}
.co .cn p{max-width:560px;margin:4px auto}.co .cn button.h{font-size:18px;padding:8px 12px}.co .cn button.h svg{display:block;width:44px;height:44px;margin:auto}.co .set0{right:16px;top:16px;width:min(380px,90vw);max-height:92vh;overflow:auto;background:#17110df0;border-radius:16px;padding:16px 20px;pointer-events:auto}.co .set0 h2{font:400 30px 'Londrina Solid',sans-serif;margin:0 0 6px}.co .set0 p{margin:7px 0}.co .set0 textarea{width:100%;height:74px;background:#2a1d14;color:#efe4cb;border:1px solid #6a5136;border-radius:8px;font:13px monospace;padding:6px}.co .set0 button.p{background:#a63d1c}.co button:focus-visible{outline:3px solid #d8a24a}`;

/** What the two players see of each other: where the other one is, what they said, and how the connection is doing. */
export class Panel {
  /** Following along: before they meet. Led: the story has hold of Neander. Halt: the first player has the wall open. */
  /** Answers in front of them both. Apart: he is having a day of his own. */ marks: Mark[] = []; apart = false; watch = false; led = false; halt = false; link: Link | null = null; me!: Hunter; you!: Hunter; onSay: (id: string) => void = () => {};
  readonly root = document.createElement('div'); private el: Record<string, HTMLElement> = {}; private noteT = 0; private noted = ''; private coolT = 0; private bubT = 0; private who: Hunter | null = null; private pingT = 0; private ping: { p: XZ; a: Animal | null } | null = null; private last: Record<string, string> = {};
  constructor(private g: Game) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); this.root.className = 'co'; for (const k of ['pal', 'png', 'v0', 'v1', 'bub', 'wd', 'cn', 'st', 'set0']) { const e = (this.el[k] = document.createElement('div')); e.className = k + (k === 'st' ? '' : ' hide'); this.root.append(e); } this.el.st.setAttribute('role', 'status');
    document.body.append(this.root); addEventListener('keydown', (e) => { if (e.repeat || this.el.wd.classList.contains('hide')) return; const i = +e.key - 1, w = this.words()[i]; if (e.code.startsWith('Digit') && w) this.onSay(w); });
  }
  box() { this.show('set0', true); return this.el.set0; }
  private show(k: string, on: boolean) { this.el[k].classList.toggle('hide', !on); }
  private html(k: string, h: string) { if (this.last[k] !== h) { this.last[k] = h; this.el[k].innerHTML = h; return true; } return false; }
  note(t: string) { this.noted = t; this.noteT = 4; }
  private words() { return SAY.filter((w) => this.g.save.words[w]); }
  /** The second player sees the word being chosen and can lean toward one of the sounds. */
  coin(id: string, lean: (i: number) => void) { this.show('cn', !!id); if (!id) return; const w = WORDS[id]; this.html('cn', `${glyphSvg(id)}<p>${id === 'wolf' ? 'Denny is choosing her name.' : 'Denny is choosing a sound for this.'}<br>Which would you say?</p>${w.sounds.map((s) => `<button>${s}</button>`).join('')}`); this.el.cn.querySelectorAll('button').forEach((b, i) => (b.onclick = () => { lean(i); audio.speak(w.sounds[i], 118); this.el.cn.querySelectorAll('button').forEach((q) => (q.style.background = q === b ? '#a63d1c' : '')); })); }

  /** A stranger is waiting, and only Denny's hands will answer. This player shows which answer they would give. */
  hands(told: string, L: { id: string; pic: string; t: string }[], lean: (id: string) => void) { this.show('cn', !!L.length); this.last.cn = ''; if (!L.length) return; const p = document.createElement('p'), q = document.createElement('p'); p.textContent = told; q.textContent = 'Denny will answer with her hands. What would you do?'; const B = L.map((a) => { const b = document.createElement('button'), t = document.createElement('span'); b.innerHTML = a.pic; t.textContent = a.t; b.append(t); b.dataset.a = a.id; b.className = 'h'; b.onclick = () => { lean(a.id); B.forEach((x) => (x.style.background = x === b ? '#a63d1c' : '')); }; return b; }); this.el.cn.replaceChildren(p, q, ...B); }

  /** Say one of their own words, about whatever is being looked at. There is no other way to talk, on purpose. */
  say(me: Hunter, id: string | undefined, idOf: (a: Animal) => number): { id: string; on: Animal | null; msg: Msg } | null {
    const g = this.g; if (this.coolT > 0) return null; const e = g.cam3.position, dir = new Vector3(0, 0, -1).applyQuaternion(g.cam3.quaternion); let on: Animal | null = null, s = 0.95;
    for (const a of g.animals) { if (a.dead || a.brain === 'pal' || a.dist(me.pos) > 60) continue; const c = a.chest().sub(e).normalize().dot(dir); if (c > s) { s = c; on = a; } }
    id ??= on && g.save.words.spear ? 'spear' : 'friend'; if (!g.save.words[id]) return null; let at: XZ | null = null; if (id === 'look' || id === 'spear') { const p = new Vector3(); for (let d = 4; d < 90; d += 1.5) { p.copy(e).addScaledVector(dir, d); if (p.y < ground(p.x, p.z)) break; } at = on ? on.pos : p; } else on = null;
    this.coolT = 0.9; this.voice(me, id, at, on); return { id, on, msg: ['say', SAY.indexOf(id as (typeof SAY)[number]), at ? r2(at.x) : 0, at ? r2(at.z) : 0, on ? idOf(on) : 0, at ? 1 : 0] };
  }
  /** The other player said something. Only the number of a word crosses the wire. */
  heard(who: Hunter, m: Msg, find: (id: unknown) => Animal | null | undefined) { const id = SAY[Math.floor(num(m[1], 0, SAY.length - 1))]; if (!this.g.save.words[id]) return ''; this.voice(who, id, m[5] === 1 ? { x: num(m[2]), z: num(m[3]) } : null, find(m[4]) ?? null); return id; }
  private voice(who: Hunter, id: string, at: XZ | null, a: Animal | null) { const w = this.g.save.words[id]; const p = audio.speak as (w: string, p?: number) => void; p.call(audio, w, who.pitch); who.model.talk = 0.6; this.who = who; this.bubT = 2.6; this.el.bub.textContent = w + '!'; if (at) this.mark(id, at, a); }

  /** Hang a sign in the air for a while. */
  mark(id: string, at: XZ, a: Animal | null = null) { this.ping = { p: { x: at.x, z: at.z }, a }; this.pingT = 7; this.el.png.innerHTML = glyphSvg(id); }
  private pin(k: string, p: { x: number; z: number; y?: number }, up: number, edge: boolean) { const s = this.g.screen(p, up); if (s.behind && !edge) { this.show(k, false); return; } this.show(k, true); let x = s.x, y = s.y; if (s.behind) { x = innerWidth - x; y = innerHeight - 110; } this.el[k].style.transform = `translate(calc(${clamp(x, 60, innerWidth - 60).toFixed(0)}px - 50%),${clamp(y, 90, innerHeight - 110).toFixed(0)}px)`; }
  update(dt: number) {
    const g = this.g, L = this.link, on = !!L?.on; this.noteT -= dt; this.coolT -= dt; this.bubT -= dt; this.pingT -= dt; const free = on && g.running && !g.ui.open && !g.cam.cut; const far = on && g.duo ? this.me.dist(this.you.pos) : 0, slow = L ? Math.round(L.rtt * 1000) : 0, name = this.you?.name ?? '';
    const t = !L ? '' : !on ? (L.host ? `Waiting for Neander to join${this.noteT > 0 ? `. ${this.noted}` : ''}` : L.reason === 'busy' ? 'Somebody else is already walking with Denny' : L.reason === 'version' ? 'The two games are different versions. Update both.' : 'Looking for Denny') : L.state === 'quiet' ? `${name} is hard to hear` : this.noteT > 0 ? this.noted : !g.running ? (L.host ? 'Neander is here. Start when you like.' : 'Denny has not set out yet') : this.halt ? 'Denny has stopped to look at the wall' : this.watch ? 'You are walking with Denny. Neander comes into it soon.' : this.led ? 'Neander is busy for a moment' : far > 60 ? `${name} is far away. Go back to each other.` : slow > 260 ? 'The connection is slow' : '';
    if (this.last.st !== t) { this.last.st = t; this.el.st.textContent = t; }
    const ws = free && !g.frozen && !this.watch && (g.duo || this.apart) ? this.words() : []; this.show('wd', ws.length > 0); if (ws.length && this.html('wd', ws.map((w, i) => `<button data-w="${w}" aria-label="${WORDS[w].gloss}">${glyphSvg(w)}${g.save.words[w]}${g.input.touch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join(''))) this.el.wd.querySelectorAll('button').forEach((b) => { b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); this.onSay(b.dataset.w!); }; b.onclick = (e) => { if (!e.detail) this.onSay(b.dataset.w!); }; });
    for (const i of [0, 1]) { const m = this.marks[i], k = 'v' + i; if (!m || !free || (!m.label && !m.who)) { this.show(k, false); continue; } if (this.html(k, '')) this.last[k] = ''; const t = ['', 'Denny', 'Neander', 'Both'][m.who], s = m.label + '|' + t; if (this.last[k + 't'] !== s) { this.last[k + 't'] = s; const e = document.createElement('span'), b = document.createElement('b'); e.textContent = m.label; b.textContent = t ? (m.who === 3 ? 'Both of you' : `${t} wants this`) : ''; this.el[k].replaceChildren(e, b); } this.pin(k, { x: m.x, z: m.z }, 1.5, false); }
    if (free && far > 14) { this.pin('pal', { x: this.you.pos.x, y: this.you.pos.y, z: this.you.pos.z }, 2.1, true); const s = `${name}, ${Math.round(far)}`; if (this.last.pal !== s) this.el.pal.textContent = this.last.pal = s; } else this.show('pal', false);
    if (this.bubT > 0 && this.who && free) this.pin('bub', { x: this.who.pos.x, y: this.who.pos.y, z: this.who.pos.z }, 2.4, true); else this.show('bub', false);
    if (this.pingT > 0 && this.ping && free && !this.ping.a?.dead) { const p = this.ping.a?.pos ?? this.ping.p; this.pin('png', { x: p.x, z: p.z }, (this.ping.a?.height ?? 0.6) + 1.2, true); } else this.show('png', false);
  }
}
