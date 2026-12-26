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
  const crouch = (on) => { if (g.me.crouch !== on) { press('crouch'); rel('crouch'); } };
  const creep = (p, near) => { crouch(true); return walk(p, near, false); };
  const shoot = (f) => { stop(); aimAt(f.model.headPos()); S.hold += 1 / 30; if (S.hold < 0) return; if (S.hold < 1) press('attack'); else { rel('attack'); S.hold = -0.5; } };
  const hunt = (kind) => {
    const m = g.me, inv = g.save.inv; if (m.armed === 'spear' && !m.spears) { const l = g.spearOf(m); rel('attack'); S.hold = 0; if (l) walk(l, 0.6); else stop(); return true; }
    const a = g.asking; if (a?.id.startsWith('meat')) { stop(); press('use'); return true; } rel('use');
    const q = g.animals.filter((a) => a.kind === kind && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; const dead = g.animals.filter((a) => a.kind === kind && a.dead && !a.taken).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (dead && /meat/i.test(goalText())) { walk(dead.pos, 1); return true; }
    if (!q) return false; const d = m.dist(q.pos); if (d > 34) { crouch(false); rel('attack'); walk(q.pos, 30); } else if (d > (q.mode === 'flee' ? 24 : 13)) { rel('attack'); S.hold = 0; creep(q.pos, 12); } else shoot(q); return true;
  };
  /** Things a person works out from the goal text. */
  const clever = (gt) => {
    const m = g.me;
    if (/Show him the cave/.test(gt)) { g.cam.yaw = m.yawTo({ x: 0, z: -175 }); g.cam.pitch = 0; stop(); press('point'); return true; } rel('point');
    if (/Keep the fire alive/.test(gt)) { if (g.asking?.id === 'feed' && g.hearth.fuel < 30) { stop(); press('use'); } else { rel('use'); walk({ x: 1, z: -174.6 }, 0.5); } return true; }
    if (/hear it drink/.test(gt)) { const t = g.target?.(); if (t) { if (g.animals.some((a) => a.alert > 0.25 && a.dist(m.pos) < 25)) { stop(); crouch(true); } else creep(t, 5); } return true; }
    if (/Hunt two deer|need meat|four pieces/.test(gt)) return hunt('deer');
    if (/Find him in the white/.test(gt)) { if (g.warm < 45 && g.save.inv.wood >= 3 && !m.inCave) { stop(); if (g.asking?.id === 'camp') { press('use'); return true; } } rel('use'); if (g.fireNear(m.pos, 5) && !m.inCave && g.warm < 92) { stop(); return true; } if (g.callT <= 0 && S.t % 90 === 0) { press('call'); rel('call'); } const t = g.target?.(); if (t) S.last = t; walk(S.last ?? { x: 0, z: -140 }, 1); return true; }
    if (/Hide in the gully/.test(gt)) { if (g.me.dist({ x: 40, z: 118 }) > 5) { walk({ x: 40, z: 118 }, 4); return true; } stop(); crouch(true); press('call'); rel('call'); return true; }
    if (/Here they come/.test(gt)) { const q = g.animals.filter((a) => a.kind === 'horse' && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (q && m.spears && m.dist(q.pos) < 26) shoot(q); else rel('attack'); return true; }
    if (/see it breathe|Get near her|Bring her meat|Closer, this|From your hand|empty hands \||Go to her/.test(gt) && !/Nobody/.test(gt)) { const t = g.target?.(); if (!t) return false; const an = g.animals.find((a) => ['hurtwolf', 'gentle', 'brute'].includes(a.brain)), hot = an ? Math.max(an.unease, an.brain === 'brute' ? an.alert * 1.6 : 0) : 0; if (g.asking?.story) { stop(); crouch(true); press('use'); return true; } rel('use'); if (m.dist(t) > 24) { crouch(false); walk(t, 20); return true; } if (hot > 0.42) S.wait = 40; if (S.wait > 0) { S.wait--; crouch(true); stop(); return true; } creep(t, /near her/.test(gt) ? 2 : 1); return true; }
    if (/Go in slowly/.test(gt)) { walk(g.target(), 1, false); return true; }
    if (/Stay still/.test(gt)) { stop(); return true; }
    if (/Decide|Let them look/.test(gt)) { stop(); crouch(true); return true; }
    return false;
  };
  const think = () => {
    S.t++; const m = g.me, inv = g.save.inv, gt = goalText();
    if (gt !== S.lastGoal) { S.lastGoal = gt; S.goalAt = S.t; if (!/\d of/.test(gt)) S.log.push((S.t / 30).toFixed(0) + 's ' + gt); }
    if (g.wiping && !S.w) S.wipes++; S.w = g.wiping;
    if (g.ui.open === 'coin') { document.querySelector('.coin button').click(); return; }
    if (g.frozen || g.cam.cut || m.down) { stop(); rel('attack'); rel('use'); press('skip'); rel('skip'); return; }
    const foe = g.foeNear(m.pos, 30); if (foe && foe.stats.hp < 1e6 && !(/Keep the fire/.test(gt) && (g.hearth.fuel < 25 || foe.dist(m.pos) > 9))) { rel('use'); fight(foe); return; } if ((g.food < 40 || m.hp < m.maxHp * 0.4) && inv.cooked + inv.berries > 0) { press('eat'); rel('eat'); }
    if (clever(gt)) return; if (m.crouch && !/Hide|Crouch|quiet/i.test(gt)) crouch(false); if (inp.is('attack')) rel('attack'); S.hold = 0;
    if ((g.food < 40 || m.hp < m.maxHp * 0.4) && inv.cooked + inv.berries > 0 || /^Eat/.test(gt)) { press('eat'); rel('eat'); }
    const t = g.target?.(); const a = g.asking;
    if (a && (a.story || /^(feed|cook|torch|n)/.test(a.id) || a.id === 'up' || (a.id === 'camp' && g.warm < 45))) { const ok = a.story ? 1 : a.id === 'up' || (a.id === 'camp' && g.warm < 45) || /torch/.test(gt) && a.id === 'torch' || (/fire/i.test(gt) && a.id === 'feed') || (/Cook/.test(gt) && a.id === 'cook') || (a.id[0] === 'n' && (!t || m.dist(t) < 3 || inv.wood < 4 || inv.berries < 6)) || (/torch|Feed|Light|fire/i.test(gt) && a.id === 'cook'); if (ok) { stop(); press('use'); S.useT = (S.useT ?? 0) + 1; if (S.useT > 110) { rel('use'); S.useT = 0; } return; } }
    rel('use'); S.useT = 0;
    if (t) walk(t, a ? 0.9 : 0.5); else stop();
  };
  const run = async (sec, until) => { for (let i = 0; i < sec * 30; i++) { think(); g.frame ? g.step((1 / 30) * 1) : 0; if (g.clear > 0) g.clear -= 0.02; for (let k = 0; k < 6; k++) await 0; if (i % 60 === 0) await new Promise((r) => setTimeout(r)); if (until?.()) return true; } return false; };
  return { S, run, think, goalText };
})();
