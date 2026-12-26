import './style.css';
import { clamp } from '../core/math';
import { audio } from '../core/audio';
import type { Game } from '../game/game';
import { NOTES, SKILLS, TIERS, level, progress, type Skill } from '../game/state';
import { WORDS, glyphSvg } from '../game/words';
import { P } from '../world/places';
import { ground, riverZ } from '../world/terrain';
import { CHAPTERS, OPEN } from '../game/chapters';
import { CAIRNS, WONDERS } from '../world/wonders';

const I: Record<string, string> = {
  hand: '<svg viewBox="0 0 64 64"><path d="M20 58C12 46 10 38 12 34L20 40V14M20 32V10M29 32V7M38 33V11M46 36V18C48 38 48 48 42 58"/></svg>',
  meat: '<svg viewBox="0 0 64 64"><path d="M28 36C16 24 28 8 42 10C58 14 58 32 46 38C40 42 34 42 28 36ZM28 36L14 50M14 50L8 48M14 50L16 56"/></svg>',
  wood: '<svg viewBox="0 0 64 64"><path d="M8 44L48 20M16 54L56 30M20 22L52 50"/></svg>',
  berry: '<svg viewBox="0 0 64 64"><path d="M22 34a9 9 0 1 0 .1 0M42 30a9 9 0 1 0 .1 0M22 32C24 20 32 12 44 8M42 28L42 10"/></svg>',
  flint: '<svg viewBox="0 0 64 64"><path d="M32 6L48 30L36 58L18 42Z M32 6L30 34L36 58"/></svg>',
  willow: '<svg viewBox="0 0 64 64"><path d="M32 58C30 40 34 22 32 6M32 20L20 12M32 28L46 18M32 36L18 28M32 44L46 34"/></svg>',
  roll: '<svg viewBox="0 0 64 64"><path d="M14 40A20 20 0 1 1 34 54M14 40L6 30M14 40L25 33"/></svg>',
  call: '<svg viewBox="0 0 64 64"><path d="M10 26V40L24 42L42 54V10L24 24Z M50 24C54 28 54 36 50 40"/></svg>',
  low: '<svg viewBox="0 0 64 64"><path d="M46 12a5 5 0 1 0 .1 0M40 24L24 30L16 42L30 44L24 58M40 24L46 36L54 38"/></svg>',
  swap: '<svg viewBox="0 0 64 64"><path d="M10 24H52L42 12M54 42H12L22 54"/></svg>',
  book: '<svg viewBox="0 0 64 64"><path d="M10 18H54M10 32H54M10 46H54"/></svg>',
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class UI {
  root = document.getElementById('ui')!; private q: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {}; open: '' | 'title' | 'coin' | 'book' = 'title'; private tab = 'words'; private tipT = 0;
  constructor(private g: Game) {
    this.root.innerHTML = `
    <div class="vig"></div><div class="cold" data-k="cold"></div><div class="hurt" data-k="hurt"></div>
    <div class="hud" data-k="hud">
      <div class="goal" data-k="goal"><h3></h3><p></p></div>
      <div class="mark hide" data-k="mark"></div><div class="mark sp hide" data-k="smark"></div>
      <div class="ret" data-k="ret"><i></i><i></i><i></i><i></i><u></u></div><div class="pops" data-k="pops"></div>
      <div class="pals" data-k="pals"></div>
      <div class="stat"><div class="dial big1" data-k="d0" style="--c:#c4502a">${I.hand}</div><div class="dial" data-k="d1" style="--c:#d8a24a">${I.meat}</div><div class="dial" data-k="d2" style="--c:#f08a3c">${glyphSvg('fire')}</div></div>
      <div class="pack" data-k="pack"></div>
      <div class="touch"><div class="ring" data-k="ring"><b data-k="knob"></b></div>
        <button class="tb sp" data-k="bsp" aria-label="Hold to aim the spear, let go to throw">${glyphSvg('spear')}</button><button class="tb do" data-k="bdo" aria-label="Roll">${I.roll}</button><button class="tb ca" data-k="bca" aria-label="Call">${I.call}</button><button class="tb cr" data-k="bcr" aria-label="Crouch">${I.low}</button><button class="tb sw" data-k="bsw" aria-label="Swap">${I.swap}</button><button class="tb ea" data-k="bea" aria-label="Eat">${I.meat}</button><button class="tb po hide" data-k="bpo" aria-label="Point">${I.hand}</button></div>
      <button class="cog" data-k="cog" aria-label="Open the wall">${I.book}</button>
      <div class="ask hide" data-k="ask"></div>
    </div>
    <div class="tip hide" data-k="tip"></div>
    <div class="bar t"></div><div class="bar b"></div><div class="fade" data-k="fade"></div><div class="card" data-k="card"><h2></h2><p></p></div><div class="say" data-k="say"></div>
    <div data-k="over"></div>`;
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.q[e.dataset.k!] = e));
    this.q.cog.onclick = () => g.toggleBook();
  }
  el(k: string) { return this.q[k]; }
  private html(k: string, h: string, el = this.q[k]) { if (this.last[k] !== h) { this.last[k] = h; el.innerHTML = h; } }
  private show(k: string, on: boolean) { this.q[k].classList.toggle('hide', !on); }

  goal(t: string, sub = '') { this.html('goal', t ? `<h3>${esc(t)}</h3><p>${sub}</p>` : ''); }
  tip(h: string, sec = 7) { this.html('tip', h); this.show('tip', true); this.tipT = sec; }
  pop(t: string, head = false) { const d = document.createElement('div'); d.textContent = t; if (head) d.className = 'h'; this.q.pops.append(d); setTimeout(() => d.remove(), 1250); }
  say(h: string) { this.html('say', h); }
  cine(on: boolean) { this.root.classList.toggle('cine', on); if (on) this.show('tip', false); }
  fade(v: number) { this.q.fade.style.opacity = String(v); }
  card(t: string, sub: string, on: boolean) { this.html('card', `<h2>${esc(t)}</h2><p>${esc(sub)}</p>`); this.q.card.classList.toggle('on', on); }
  /** A discovery banner that never takes control away. */
  found(name: string, line: string, perk: string) { const d = document.createElement('div'); d.className = 'found'; d.innerHTML = `<h2></h2><p></p><small></small>`; d.children[0].textContent = name; d.children[1].textContent = line; d.children[2].textContent = perk; this.root.append(d); setTimeout(() => d.remove(), 7800); }
  k(key: string) { return `<span class="key">${key}</span>`; }

  update(dt: number) {
    const g = this.g, me = g.me, s = g.save; this.root.classList.toggle('is-touch', g.input.touch); this.root.classList.toggle('titled', this.open === 'title');
    if (this.tipT > 0 && (this.tipT -= dt) <= 0) this.show('tip', false);
    const dial = (k: string, v: number) => { const t = v.toFixed(0); if (this.last[k] !== t) { this.last[k] = t; this.q[k].style.setProperty('--v', t); this.q[k].classList.toggle('low', v < 25); } };
    dial('d0', (me.hp / me.maxHp) * 100); dial('d1', g.food); dial('d2', g.warm);
    this.q.hurt.style.opacity = String(clamp(g.pain + (me.hp < 30 ? 0.35 : 0))); this.q.cold.style.opacity = String(clamp((32 - g.warm) / 32) * 0.9);
    const row = (n: string, v: number, d: boolean) => `<div><i><b style="width:${Math.round(v * 20) * 5}%"></b></i>${n}${d ? ', down' : ''}</div>`;
    this.html('pals', (g.duo ? row(g.mate.name, g.mate.hp / g.mate.maxHp, g.mate.down) : '') + (g.wolf?.brain === 'pal' ? row(esc(s.words.wolf ?? 'Wolf'), g.wolf.hp / g.wolf.stats.hp, false) : ''));
    const inv = s.inv, it = (ic: string, n: number | string) => (n ? `<span>${ic}${n}</span>` : '');
    this.html('pack', (me.armed === 'spear' ? `<span>${glyphSvg('spear')}${me.spears}</span>` : '') + it(I.wood, inv.wood) + it(I.berry, inv.berries) + it(I.meat, inv.meat ? inv.meat + ' raw' : 0) + it(I.meat, inv.cooked) + it(I.flint, inv.stone) + it(I.willow, inv.willow));
    const a = g.asking; this.show('ask', !!a); if (a) this.html('ask', `<span class="fill" style="width:${Math.round(g.askT * 100)}%"></span>${g.input.touch ? '' : this.k('E')}<span>${esc(typeof a.label === 'string' ? a.label : a.label())}${a.hold ? ' (hold)' : ''}</span>`);
    this.show('bpo', g.pointing); this.show('bsw', g.duo);
  }
  mark(k: 'mark' | 'smark', p: { x: number; y: number; behind: boolean } | null, text: string) {
    this.show(k, !!p); if (!p) return; const m = 34; let x = p.x, y = p.y; if (p.behind) { x = innerWidth - x; y = innerHeight - m * 3; } x = clamp(x, m, innerWidth - m); y = clamp(y, 100, innerHeight - m * 3);
    this.q[k].style.transform = `translate(calc(${x.toFixed(0)}px - 50%), ${y.toFixed(0)}px)`; this.html(k, text);
  }
  reticle(on: boolean, x: number, y: number, open: number, hit: '' | 'body' | 'head') {
    const r = this.q.ret; r.style.opacity = on ? '1' : '0'; if (!on) return; r.style.transform = `translate(${x}px,${y}px)`; r.className = 'ret ' + hit;
    [...r.querySelectorAll('i')].forEach((e, i) => (e.style.transform = `rotate(${i * 90}deg) translateX(${14 + open * 34}px)`));
  }

  coin(id: string): Promise<string> {
    this.open = 'coin'; const w = WORDS[id]; const o = this.q.over;
    o.innerHTML = `<div class="coin"><div class="g">${glyphSvg(id)}</div><h2>${id === 'wolf' ? 'What will you call her?' : 'What sound is this?'}</h2><p>${id === 'wolf' ? 'A name is a word that belongs to one creature.' : 'Nobody has ever said it before. Whatever you choose, they will both use it from now on.'}</p><div class="c">${w.sounds.map((s, i) => `<button data-s="${s}">${s}<kbd>${i + 1}</kbd></button>`).join('')}</div></div>`;
    return new Promise((res) => {
      const done = (s: string) => { removeEventListener('keydown', key); o.innerHTML = ''; this.open = ''; res(s); };
      const key = (e: KeyboardEvent) => { const i = '123'.indexOf(e.key); if (i >= 0 && e.key) done(w.sounds[i]); };
      addEventListener('keydown', key);
      o.querySelectorAll('button').forEach((b) => { b.onpointerenter = (e) => { if (e.pointerType === 'mouse') audio.speak(b.dataset.s!, 200); }; b.onclick = () => done(b.dataset.s!); });
    });
  }

  title() {
    this.open = 'title'; const g = this.g, s = g.save, cont = s.best > 0 || s.done; const k = this.k.bind(this);
    this.q.over.innerHTML = `<div class="title"><h1>Denny <span>&amp;</span><br>Neander</h1><p>Siberia, 400,000 years ago. Two kinds of human, one cave, and no words yet.</p><div class="menu">${cont ? `<button class="btn p" data-a="go">${s.chapter >= OPEN ? 'Play again' : 'Continue'}: ${esc(s.done ? 'the open valley' : `${Math.min(s.chapter, OPEN - 1) + 1}. ${CHAPTERS[Math.min(s.chapter, OPEN - 1)][0]}`)}</button><button class="btn" data-a="new">Start over</button>` : '<button class="btn p" data-a="go">Begin</button>'}<button class="btn" data-a="chs">Chapters</button><button class="btn" data-a="snd">Sound: ${audio.muted ? 'off' : 'on'}</button></div>
    <div class="keys">${g.input.touch ? 'Left thumb walks. Right thumb looks. Hold the spear button to aim, slide to steer it, let go to throw.' : `${k('W')} ${k('A')} ${k('S')} ${k('D')} walk &nbsp;${k('Shift')} run &nbsp;${k('Space')} roll &nbsp;${k('C')} crouch<br>Hold ${k('Left mouse')} aim, let go to throw. Click to jab.<br>${k('E')} use &nbsp;${k('F')} eat &nbsp;${k('Q')} call &nbsp;${k('Tab')} swap &nbsp;${k('J')} the wall`}</div></div>`;
    this.q.over.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      audio.start(); audio.play('ui');
      if (b.dataset.a === 'snd') { audio.setMuted(!audio.muted); b.textContent = `Sound: ${audio.muted ? 'off' : 'on'}`; return; }
      if (b.dataset.a === 'chs') { this.q.over.innerHTML = ''; this.open = ''; g.running = true; g.frozen = true; this.book('menu'); return; }
      if (b.dataset.a === 'new' && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Lose all progress?'; return; }
      this.q.over.innerHTML = ''; this.open = ''; g.begin(b.dataset.a === 'new');
    }));
  }

  book(tab = this.tab) {
    this.open = 'book'; this.tab = tab; const g = this.g, s = g.save; let body = '';
    if (tab === 'words') body = `<div class="lex">${Object.entries(WORDS).map(([id, w]) => `<div class="${s.words[id] ? '' : 'no'}">${glyphSvg(id)}<b>${esc(s.words[id] ?? '?')}</b><span>${s.words[id] ? w.gloss : 'no sound yet'}</span></div>`).join('')}</div>`;
    if (tab === 'skills') body = `<div class="sk">${(Object.keys(SKILLS) as Skill[]).map((k) => { const x = s.skills[k], l = level(x), d = SKILLS[k]; return `<div><h3><span>${d.name}</span><span>${l ? l + ' of 5' : 'not learned'}</span></h3><div class="m"><b style="width:${progress(x) * 100}%"></b></div><p>${d.does}. ${d.how}.</p></div>`; }).join('')}</div><h3 class="big sub">${TIERS[s.tier]}, ${s.quiver} carried</h3><h3 class="big sub">Wonders found: ${s.wonders.length} of ${Object.keys(WONDERS).length}</h3><div class="sk">${s.wonders.map((w) => `<div><h3>${WONDERS[w].name}</h3><p>${WONDERS[w].perk}</p></div>`).join('')}</div>`;
    if (tab === 'map') body = '<canvas class="map" width="560" height="560"></canvas>';
    if (tab === 'notes') body = s.notes.length ? `<div class="nt">${s.notes.map((n) => `<article><h3>${NOTES[n].t}</h3><p>${NOTES[n].b}</p></article>`).join('')}</div>` : '<p>What is really known about this time will collect here as you play.</p>';
    if (tab === 'menu') body = `<div class="set"><button class="btn p" data-a="x">Back to the valley</button><button class="btn" data-a="snd">Sound: ${audio.muted ? 'off' : 'on'}</button><button class="btn" data-a="low">Picture: ${g.low ? 'faster' : 'finer'}</button><h3 class="big" style="font-size:27px;margin-top:12px">Return to a chapter</h3><div class="chs">${CHAPTERS.map((c, i) => `<button data-c="${i}" ${i >= OPEN ? 'disabled' : ''}>${esc(i + 1 + '. ' + (i >= OPEN ? 'Not yet' : c[0]))}</button>`).join('')}</div></div>`;
    this.q.over.innerHTML = `<div class="book"><div class="in"><div class="tabs">${[['words', 'Words'], ['skills', 'Skills'], ['map', 'Valley'], ['notes', 'What is known'], ['menu', 'Menu']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}<button class="x" data-a="x">Close</button></div>${body}</div></div>`;
    this.q.over.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      audio.play('ui'); const d = b.dataset;
      if (d.t) this.book(d.t); else if (d.a === 'x') { g.toggleBook(); if (!g.story.tok) { g.running = false; g.frozen = false; this.title(); } } else if (d.a === 'snd') { audio.setMuted(!audio.muted); this.book('menu'); } else if (d.a === 'low') { g.quality(!g.low); this.book('menu'); } else if (d.c) { this.closeBook(); g.jump(+d.c); }
    }));
    if (tab === 'map') this.map(this.q.over.querySelector('canvas')!);
  }
  closeBook() { this.q.over.innerHTML = ''; this.open = ''; }
  private map(c: HTMLCanvasElement) {
    const x = c.getContext('2d')!, S = c.width, R = 270, im = x.createImageData(S, S), at = (v: number) => ((v + R) / (2 * R)) * S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const wx = (i / S) * 2 * R - R, wz = (j / S) * 2 * R - R, h = ground(wx, wz), e = ground(wx + 3, wz + 3) - h, line = Math.abs(((h / 5) % 1) - 0.5) > 0.44; let v = [148 - e * 13, 122 - e * 12, 88 - e * 10];
      if (h < 0.2 || Math.abs(wz - riverZ(wx)) < 5) v = [74, 92, 92]; else if (line) v = v.map((q) => q * 0.8); im.data.set([v[0], v[1], v[2], 255], (j * S + i) * 4);
    }
    x.putImageData(im, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center'; x.font = "900 21px 'Londrina Solid'";
    const names: Record<string, [string, { x: number; z: number }, string]> = { cave: ['cave', P.hearth, 'cave'], river: ['water', P.river, 'water'], flint: ['stone', P.flint, 'stone'], birches: ['tree', P.birches, 'trees'], lookout: ['people', P.lookout, 'lookout'], marsh: ['moose', P.marsh, 'moose marsh'], steppe: ['mammoth', P.mammoth, 'steppe'], tall: ['people', P.tall, 'the tall ones'] };
    for (const id of this.g.save.places) { const n = names[id]; if (!n) continue; x.save(); x.translate(at(n[1].x) - 17, at(n[1].z) - 17); x.scale(0.54, 0.54); x.strokeStyle = '#7a2410'; x.lineWidth = 6; const t = document.createElement('div'); t.innerHTML = glyphSvg(n[0]); t.querySelectorAll('path').forEach((p) => x.stroke(new Path2D(p.getAttribute('d')!))); x.restore(); x.fillStyle = '#2a1a10'; x.fillText((this.g.save.words[n[0]] && ['cave', 'river', 'flint', 'birches'].includes(id) ? this.g.save.words[n[0]] : n[2]), at(n[1].x), at(n[1].z) + 36); }
    const sv = this.g.save; for (const [id, w] of Object.entries(WONDERS)) { const got = sv.wonders.includes(id); if (!got && !sv.places.includes('lookout')) continue; x.font = got ? "400 17px 'Londrina Solid'" : "900 26px 'Londrina Solid'"; x.fillStyle = got ? '#efe4cb' : '#7a2410'; x.fillText(got ? w.name : '?', at(w.x), at(w.z) + 6); }
    for (const i of sv.cairns) { x.fillStyle = '#efe4cb'; x.beginPath(); x.arc(at(CAIRNS[i].x), at(CAIRNS[i].z), 4, 0, 7); x.fill(); }
    const m = this.g.me; x.save(); x.translate(at(m.pos.x), at(m.pos.z)); x.rotate(-m.yaw + Math.PI); x.fillStyle = '#efe4cb'; x.strokeStyle = '#2a1a10'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
}
