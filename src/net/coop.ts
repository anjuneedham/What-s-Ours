import { audio } from '../core/audio';
import type { Game } from '../game/game';
import { Guest } from './guest';
import { Host } from './host';
import { Link } from './link';
import { Panel } from './panel';
import { Direct, Rough, Tabs, type Transport } from './transport';

/**
 * Two players, one Denny and one Neander. An experiment, off unless the address says ?coop.
 *   ?coop                 a small box on the title screen
 *   ?coop=host or =join   straight in, two windows of one browser (add &room=name to keep pairs apart)
 *   &lag=80&jitter=40&loss=5   a bad connection on purpose: milliseconds each way, milliseconds, per cent
 */
export function coop(g: Game) {
  const q = new URLSearchParams(location.search), panel = new Panel(g), room = (q.get('room') ?? 'hill').replace(/\W/g, '').slice(0, 24) || 'hill'; const n = (k: string, m: number) => Math.min(m, Math.max(0, Number(q.get(k)) || 0));
  let link: Link | null = null, side: Host | Guest | null = null, wire: Rough | null = null;
  const start = (host: boolean, t: Transport) => {
    if (link) return; wire = new Rough(t, n('lag', 2000) / 1000, n('jitter', 2000) / 1000, n('loss', 90) / 100); link = panel.link = new Link(host, wire); panel.me = host ? g.denny : g.neander; panel.you = host ? g.neander : g.denny; panel.box().classList.add('hide');
    side = host ? new Host(g, link, panel) : new Guest(g, link, panel); panel.onSay = (id) => side!.say(id); addEventListener('pagehide', () => link!.bye()); addEventListener('pointerdown', () => audio.start(), { once: true }); addEventListener('keydown', () => audio.start(), { once: true }); beat(g); Object.assign(handle, { link, side, wire });
  };
  const handle = { panel, start, Direct, Tabs } as Record<string, unknown>; (window as unknown as { coop: unknown }).coop = handle;
  const as = q.get('coop'); if (as === 'host' || as === 'join') { start(as === 'host', new Tabs(room)); return; }

  const b = panel.box(), bt = (t: string, f: () => void, main = false) => { const e = document.createElement('button'); e.textContent = t; if (main) e.className = 'p'; e.onclick = f; return e; }, p = (t: string) => { const e = document.createElement('p'); e.textContent = t; return e; }, head = () => { const h = document.createElement('h2'); h.textContent = 'Play together (a test)'; return h; };
  const area = (v = '') => { const t = document.createElement('textarea'); t.value = v; t.readOnly = !!v; t.setAttribute('aria-label', v ? 'Your code' : 'Their code'); t.onfocus = () => t.select(); return t; }, copy = (t: HTMLTextAreaElement) => bt('Copy', () => { t.select(); void navigator.clipboard?.writeText(t.value).catch(() => {}); });
  const first = () => b.replaceChildren(head(), p('One of you is Denny, the other is Neander. The story, and the save, are Denny’s.'), p('Two windows on this computer:'), bt('I am Denny', () => start(true, new Tabs(room)), true), bt('I am Neander', () => start(false, new Tabs(room)), true), p('Two devices on the same Wi-Fi. You carry one code each way, by any means you like:'), bt('I am Denny', () => void invite()), bt('I am Neander', join), bt('Play alone', () => b.classList.add('hide')));
  const link2 = (d: Direct, say: HTMLElement, host: boolean) => (d.onState = (s) => { if (s === 'open') start(host, d); else if (s === 'failed') say.textContent = 'They could not reach each other. Both devices must be on the same Wi-Fi. Some networks keep devices apart; a phone hotspot usually works.'; });
  const fail = (say: HTMLElement) => (e: unknown) => { say.textContent = e instanceof Error && !(e instanceof DOMException) ? e.message : 'That code did not work. Start again on both.'; };
  const invite = async () => { const d = new Direct(), say = p('Making a code'); b.replaceChildren(head(), say); link2(d, say, true); try { const c = area(await d.invite()), r = area(); say.textContent = 'Give this code to Neander:'; b.append(c, copy(c), p('Then put Neander’s code here:'), r, bt('Join up', () => void d.accept(r.value).then(() => (say.textContent = 'Joining'), fail(say)), true), bt('Back', () => { d.close(); first(); })); } catch (e) { fail(say)(e); } };
  const join = () => { const say = p('Put Denny’s code here:'), c = area(), go = bt('Next', () => { const d = new Direct(); link2(d, say, false); void d.answer(c.value).then((s) => { const a = area(s); say.textContent = 'Now give this code back to Denny, and wait:'; b.replaceChildren(head(), say, a, copy(a)); }, fail(say)); }, true); b.replaceChildren(head(), say, c, go, bt('Back', first)); };
  first();
}

/** A hidden window gets no frames, which would freeze the other player's world. Keep time from a worker instead, without drawing. */
function beat(g: Game) {
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); let last = performance.now(); w.onmessage = () => { const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; if (document.hidden && !(window as unknown as { hold?: boolean }).hold) for (let d = dt; d > 0.001; d -= 0.05) g.step(Math.min(0.05, d)); }; } catch { /* no workers here: both windows must stay in view */ }
}
