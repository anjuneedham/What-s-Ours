/** Plays the game through its real inputs (keys, spear button, camera). Injected into the page by scripts/play.mjs. */
window.bot = (() => {
  const g = window.game, inp = g.input, keys = inp.keys, S = { t: 0, stuck: 0, lx: 0, lz: 0, jig: 0, hold: 0, wipes: 0, log: [], lastGoal: '', deaths: 0 };
  window.hold = true;
  const press = (a) => { if (!inp.is(a)) inp.press(a); }, rel = (a) => inp.release(a);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const stop = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys.delete(k); rel('run'); };
  const goalText = () => (document.querySelector('.goal h3')?.textContent ?? '') + ' | ' + (document.querySelector('.goal p')?.textContent ?? '');
  const walk = (p, near, run = true) => {
    const m = g.me; { const inn = Math.hypot(p.x, p.z + 175) < 16 && p.z < -160, h = Math.hypot(m.pos.x, m.pos.z + 175) < 21; if (h && m.pos.z < -160 && !inn) { p = { x: 0, z: -146 }; near = 0.1; } else if (inn && m.pos.z > -147.5) { p = { x: 0, z: -149 }; near = 0.1; } } const d = m.dist(p); if (d < near) { stop(); return true; }
    let a = m.yawTo(p); if (S.jig > 0) { S.jig -= 1 / 30; a += S.jigA; } g.cam.yaw = a; g.cam.pitch = 0.12; keys.add('KeyW'); run && d > near + 2 ? press('run') : rel('run');
    S.stuck += 1 / 30; if (S.stuck > 1.2) { if (Math.hypot(m.pos.x - S.lx, m.pos.z - S.lz) < 1.2) { S.jig = 0.9; S.jigA = (Math.random() < 0.5 ? 1 : -1) * (1.1 + Math.random() * 0.8); } S.stuck = 0; S.lx = m.pos.x; S.lz = m.pos.z; } return false;
  };
  const aimAt = (p) => { const e = g.cam3.position, dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z; g.cam.yaw += wrap(Math.atan2(dx, dz) - g.cam.yaw) * 0.5; g.cam.pitch += (Math.atan2(-dy, Math.hypot(dx, dz)) - g.cam.pitch) * 0.5; };
  const fight = (f) => {
    const m = g.me, d = m.dist(f.pos); if (m.busy) return;
    if (m.crouch) press('crouch'), rel('crouch');
    const danger = f.charging || f.mode === 'leap' || f.mode === 'crouch' || f.mode === 'wind';
    if ((f.mode === 'leap' || f.charging) && d < 6.5) { rel('attack'); S.hold = 0; stop(); g.cam.yaw = m.yawTo(f.pos); keys.add(Math.random() < 0.5 ? 'KeyA' : 'KeyD'); press('dodge'); rel('dodge'); return; }
    const lost = m.armed === 'spear' && m.spears === 0 ? g.spearOf(m) : null;
    if (m.armed === 'spear' && m.spears === 0) { rel('attack'); S.hold = 0; if (lost) return walk(lost, 0.6); if (d < 3.4) { g.cam.yaw = m.yawTo(f.pos); keys.add('KeyS'); } else stop(); return; }
    if (d > 20) { rel('attack'); S.hold = 0; return walk(f.pos, 14); }
    stop(); if (d < 4 && !danger) keys.add('KeyS'); aimAt(f.model.headPos()); S.hold += 1 / 30; if (S.hold < 0) return; if (S.hold < 0.95) press('attack'); else { rel('attack'); S.hold = -0.4; }
  };
  const think = () => {
    S.t++; const m = g.me, inv = g.save.inv, gt = goalText();
    if (gt !== S.lastGoal) { S.lastGoal = gt; S.goalAt = S.t; if (!/\d of/.test(gt)) S.log.push((S.t / 30).toFixed(0) + 's ' + gt); }
    if (g.wiping && !S.w) S.wipes++; S.w = g.wiping;
    if (g.ui.open === 'coin') { document.querySelector('.coin button').click(); return; }
    if (g.frozen || g.cam.cut || m.down) { stop(); rel('attack'); rel('use'); press('skip'); rel('skip'); return; }
    if (window.special?.(g, S, { press, rel, walk, stop, keys, fight, aimAt, gt })) return;
    const foe = g.foeNear(m.pos, 30); if (foe && foe.stats.hp < 1e6) { rel('use'); fight(foe); return; } if (inp.is('attack')) rel('attack'); S.hold = 0;
    if ((g.food < 40 || m.hp < m.maxHp * 0.4) && inv.cooked + inv.berries > 0 || /^Eat/.test(gt)) { press('eat'); rel('eat'); }
    const t = g.target?.(); const a = g.asking;
    if (a && (a.story || /^(feed|cook|torch|n)/.test(a.id) || a.id === 'up' || (a.id === 'camp' && g.warm < 45))) { const ok = a.story ? 1 : a.id === 'up' || a.id === 'camp' || /torch/.test(gt) && a.id === 'torch' || (/fire/i.test(gt) && a.id === 'feed') || (/Cook/.test(gt) && a.id === 'cook') || (a.id[0] === 'n' && (!t || m.dist(t) < 3 || inv.wood < 4 || inv.berries < 6)) || (/torch|Feed|Light|fire/i.test(gt) && a.id === 'cook'); if (ok) { stop(); press('use'); S.useT = (S.useT ?? 0) + 1; if (S.useT > 110) { rel('use'); S.useT = 0; } return; } }
    rel('use'); S.useT = 0;
    if (t) walk(t, a ? 0.9 : 0.5); else stop();
  };
  const run = async (sec, until) => { for (let i = 0; i < sec * 30; i++) { think(); g.frame ? g.step((1 / 30) * 1) : 0; if (g.clear > 0) g.clear -= 0.02; for (let k = 0; k < 6; k++) await 0; if (i % 60 === 0) await new Promise((r) => setTimeout(r)); if (until?.()) return true; } return false; };
  return { S, run, think, goalText };
})();
