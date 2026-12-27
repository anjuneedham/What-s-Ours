/** Watches everybody, every frame: nobody may appear or disappear in view, be in two places, or be nobody. Injected into the page by playtest.cjs. */
window.peopleCheck = (() => {
  const g = window.game, SEE = 140, R = { appear: [], vanish: [], jump: [], cutjump: [], twice: [], nobody: [], frames: 0, most: 0, seen: {} }; let prev = new Map(), key = '';
  const black = () => +(g.ui.q.fade.style.opacity || 0) > 0.9, vec = g.me.pos.clone();
  const inView = (h) => { const e = g.cam3.position; if (Math.hypot(h.pos.x - e.x, h.pos.z - e.z) > SEE || !h.model.root.visible) return false; vec.set(h.pos.x, h.pos.y + 1, h.pos.z).project(g.cam3); return vec.z < 1 && Math.abs(vec.x) < 1.05 && Math.abs(vec.y) < 1.1; };
  const put = (list, h, more = '') => { if (list.length < 80) list.push([key, h.pid || h.name, h.pos.x | 0, h.pos.z | 0, Math.round(h.dist(g.me.pos)), more]); };
  return { R, look() {
    const k = [g.save.west?.at ? 'w' + g.save.west.at + (g.trip ? 'e' : '') : g.save.land || 'home', g.save.day, g.save.chapter, g.save.done].join('|'), dark = black(), now = new Map(), fresh = k !== key; key = k; g.cam3.updateMatrixWorld(); R.frames++; R.most = Math.max(R.most, g.extras.length);
    for (const h of g.extras) { if (!h.pid) { if (!h.__no) { h.__no = 1; put(R.nobody, h); } continue; } if (now.has(h.pid)) { put(R.twice, h); continue; } const v = !dark && inView(h); if (v) R.seen[h.pid] = (R.seen[h.pid] ?? 0) + 1; now.set(h.pid, { h, x: h.model.root.position.x, z: h.model.root.position.z, v }); }
    // A new place behind a black screen starts the watch again. A new place in plain sight does not.
    if (!(fresh && dark) && prev.size + now.size) { for (const [id, n] of now) { const p = prev.get(id); if (!p) { if (n.v) put(R.appear, n.h); } else { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d > 1.3 && (n.v || p.v) && !dark) put(g.cam.cut || g.frozen ? R.cutjump : R.jump, n.h, d.toFixed(1)); } } for (const [id, p] of prev) if (!now.has(id) && p.v && !dark) put(R.vanish, p.h); }
    prev = now;
  }, sum() { return Object.fromEntries(['appear', 'vanish', 'jump', 'cutjump', 'twice', 'nobody'].map((q) => [q, R[q].length])); } };
})();
