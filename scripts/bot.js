/** Plays the game through its real inputs (keys, spear button, camera). Injected into the page by scripts/play.mjs. */
window.bot = (() => {
  const g = window.game, inp = g.input, keys = inp.keys, S = { t: 0, stuck: 0, lx: 0, lz: 0, jig: 0, hold: 0, wipes: 0, log: [], lastGoal: '', deaths: 0, choice: 0 };
  window.hold = true;
  const press = (a) => { if (!inp.is(a)) inp.press(a); }, rel = (a) => inp.release(a);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const stop = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys.delete(k); rel('run'); };
  const goalText = () => (document.querySelector('.goal h3')?.textContent ?? '') + ' | ' + (document.querySelector('.goal p')?.textContent ?? '');
  const walk = (p, near, run = true) => {
    const m = g.me; if (g.trip) { const tr = g.trip, far = m.dist(p); if (far > 22) { if (!S.way || S.t > S.wayT || Math.hypot(p.x - S.goal.x, p.z - S.goal.z) > 12) { S.way = tr.path(tr.dry(m.pos), tr.dry(p)); S.wayT = S.t + 240; S.goal = { x: p.x, z: p.z }; } while (S.way.length > 1 && m.dist(S.way[0]) < 9) S.way.shift(); if (S.way.length > 1) { p = S.way[Math.min(1, S.way.length - 1)]; near = 0.1; } } } else { const inn = Math.hypot(p.x, p.z + 175) < 16 && p.z < -160, h = Math.hypot(m.pos.x, m.pos.z + 175) < 21; if (h && m.pos.z < -160 && !inn) { p = { x: 0, z: -146 }; near = 0.1; } else if (inn && m.pos.z > -147.5) { p = { x: 0, z: -149 }; near = 0.1; } } const d = m.dist(p); if (d < near) { stop(); return true; }
    let a = m.yawTo(p); if (S.jig > 0) { S.jig -= 1 / 30; a += S.jigA; } g.cam.yaw = a; g.cam.pitch = 0.12; for (const k of ['KeyA', 'KeyS', 'KeyD']) keys.delete(k); keys.add('KeyW'); run && d > near + 2 ? press('run') : rel('run');
    S.stuck += 1 / 30; if (S.stuck > 1.2) { if (Math.hypot(m.pos.x - S.lx, m.pos.z - S.lz) < 1.2) { press('jump'); rel('jump'); S.jig = 0.9; S.jigA = (Math.random() < 0.5 ? 1 : -1) * (1.1 + Math.random() * 0.8); } S.stuck = 0; S.lx = m.pos.x; S.lz = m.pos.z; } return false;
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
  /** Come at an animal with the wind in your face: go round to the side its scent blows to, then in. */
  const stalk = (q, near) => {
    const m = g.me, w = g.wind, d = m.dist(q.pos); if (d < 40 && d > near && w.matters && q.mode !== 'flee' && w.carries(m.pos, q.pos) > 0.3 && !(S.round > 900)) { S.round = (S.round ?? 0) + 1; const a = Math.atan2(m.pos.x - q.pos.x, m.pos.z - q.pos.z), b = Math.atan2(w.dir.x, w.dir.z), t = a + Math.sign(wrap(b - a)) * Math.min(0.6, Math.abs(wrap(b - a))), R = Math.max(30, d); crouch(false); return walk({ x: q.pos.x + Math.sin(t) * R, z: q.pos.z + Math.cos(t) * R }, 1); }
    if (S.round > 0) S.round--; return creep(q.pos, near); };
  const shoot = (f) => { stop(); aimAt(f.model.headPos()); S.hold += 1 / 30; if (S.hold < 0) return; if (S.hold < 1) press('attack'); else { rel('attack'); S.hold = -0.2 - Math.random() * 0.7; } }; // Never the same rhythm twice: a miss would repeat for ever.
  const hunt = (kind) => {
    const m = g.me, inv = g.save.inv; if (m.armed === 'spear' && !m.spears) { const l = g.spearOf(m); rel('attack'); S.hold = 0; if (l) walk(l, 0.6); else stop(); return true; }
    const a = g.asking; if (a?.id.startsWith('meat')) { stop(); press('use'); return true; } rel('use');
    const q = g.animals.filter((a) => a.kind === kind && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; const dead = g.animals.filter((a) => a.kind === kind && a.dead && !a.taken).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (dead && /meat|bait/i.test(goalText())) { walk(dead.pos, 1); return true; }
    if (!q) return false; const d = m.dist(q.pos); if (d > 34) { crouch(false); rel('attack'); walk(q.pos, 30); } else if (d > (q.mode === 'flee' ? 24 : 13)) { rel('attack'); S.hold = 0; stalk(q, 12); } else shoot(q); return true;
  };
  /** Things a person works out from the goal text. */
  const clever = (gt) => {
    const m = g.me;
    const tg = g.target?.(); if (tg) S.seen = { x: tg.x, z: tg.z };
    const op = g.story?.options;
    if (g.pointing && op) { g.cam.yaw = m.yawTo(op[(S.choice ?? 0) % op.length]); g.cam.pitch = 0; stop(); press('point'); return true; }
    if (/^(Hit|Throw at) the stump/.test(gt) && op) { if (g.asking?.story) { stop(); press('use'); return true; } if (!m.spears) { const l = g.spearOf(m); rel('attack'); S.hold = 0; if (l) walk(l, 0.6); else stop(); return true; } const d = m.dist(op[0]); if (d > 11) { walk(op[0], 10); return true; } if (d < 6) { walk({ x: m.pos.x * 2 - op[0].x, z: m.pos.z * 2 - op[0].z }, 0.1); return true; } stop(); const v = m.pos.clone(); v.set(op[0].x, v.y, op[0].z); v.y = g.groundAt ? g.groundAt(v.x, v.z) + 1.5 : m.pos.y + 1.5; aimAt(v); S.hold += 1 / 30; if (S.hold < 0) return true; if (S.hold < 1) press('attack'); else { rel('attack'); S.hold = -0.6; } return true; }
    if (g.pointing && /smoke|the light/.test(gt) && tg) { g.cam.yaw = m.yawTo(tg); g.cam.pitch = 0; stop(); press('point'); return true; }
    if (op) { const o = op[(S.choice ?? 0) % op.length]; if (m.dist(o) > 1.4) { rel('use'); walk(o, 1); } else { stop(); if (S.t % 60 === 0) rel('use'); else press('use'); } return true; }
    if (/^Call them/.test(gt)) { stop(); if (S.t % 40 === 0) { press('call'); rel('call'); } return true; }
    if (/^Step back/.test(gt)) { const q = S.seen ?? m.pos, dx = m.pos.x - q.x || 1, dz = m.pos.z - q.z; walk({ x: m.pos.x + dx * 4, z: m.pos.z + dz * 4 }, 0.1); return true; }
    if (/^Wait \|/.test(gt)) { stop(); return true; }
    if (/Which way is/.test(gt)) { if (tg) { g.cam.yaw = m.yawTo(tg); g.cam.pitch = 0; press('point'); } stop(); return true; }
    if (/Within seven paces/.test(gt) && tg) { const q = g.animals.filter((a) => a.brain === 'prey' && !a.dead).sort((a, b) => a.dist(tg) - b.dist(tg))[0]; if (g.animals.some((a) => a.brain === 'prey' && a.alert > 0.25 && a.dist(m.pos) < 25) && (S.wary = (S.wary ?? 0) + 1) % 900 < 600) { stop(); crouch(true); } else q ? stalk(q, 5) : creep(tg, 5); return true; }
    if (/Crouch, come from downwind/.test(gt)) return hunt('deer');
    if (/for bait/.test(gt)) return hunt(/horse/.test(gt) ? 'horse' : 'deer');
    if (/Get out of sight/.test(gt) && tg) { walk(tg, 2); return true; }
    if (/wait for it/.test(gt)) { stop(); crouch(true); return true; }
    if (/One good throw/.test(gt)) { const q = g.animals.filter((a) => a.brain === 'script' && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (q) shoot(q); return true; }
    if (/Its prints are fresh/.test(gt)) { rel('attack'); const q = g.animals.filter((a) => a.floor > 0)[0], l = m.spears < m.quiver && g.spearOf(m); if (l && m.dist(l) < 40) walk(l, 0.6); else if (q) walk(q.pos, 9); return true; }
    if (/or walk away/.test(gt)) { rel('attack'); const q = g.animals.filter((a) => a.brain === 'script' && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (S.kill && q) shoot(q); else if (q) walk({ x: m.pos.x * 2 - q.pos.x, z: m.pos.z * 2 - q.pos.z }, 0.1); return true; }
    if (!tg && /Look around here|Find where it goes|stand where you can|Look for its prints/.test(gt)) { const c = S.seen ?? m.pos; S.sp = (S.sp ?? 0) + 1 / 30; walk({ x: c.x + Math.sin(S.sp * 0.5) * (5 + (S.sp % 18)), z: c.z + Math.cos(S.sp * 0.5) * (5 + (S.sp % 18)) }, 1); return true; }
    if (tg && /^Crouch, and be nobody/.test(gt)) { crouch(false); walk(tg, 1); return true; } if (/^Crouch, and be nobody|^Lie still and watch/.test(gt)) { stop(); crouch(true); return true; }
    if (/Wait behind the stones/.test(gt)) { stop(); return true; }
    if (/blowing a horn/.test(gt)) { if (tg) return walk(tg, 3), true; stop(); if (g.callT <= 0 && S.t % 60 === 0) { press('call'); rel('call'); } return true; }
    if (g.trip) {
      if (/Bring down/.test(gt)) return hunt(/horse/.test(gt) ? 'horse' : 'deer');
      if (/without a fuss/.test(gt)) { const t = g.target?.(); if (t) { if (g.animals.some((a) => a.kind === 'rhino' && a.unease > 0.4 && a.dist(m.pos) < 26)) { stop(); crouch(true); } else creep(t, 5); } return true; }
      if (/Drive the herd/.test(gt)) { const aim = g.target?.(), q = g.animals.filter((a) => a.kind === 'horse' && a.brain === 'script' && a.dist(aim) > 17).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (q) { const d = q.dist(aim) || 1, b = { x: q.pos.x + ((q.pos.x - aim.x) / d) * 9, z: q.pos.z + ((q.pos.z - aim.z) / d) * 9 }; walk(b, 1); } return true; }
      if (/Stand back and look/.test(gt) || g.pointing) { const t = g.target?.(); if (t) { g.cam.yaw = m.yawTo(t); g.cam.pitch = 0; stop(); press('point'); return true; } }
      if (/signs|marks|prints|find|Find|goal/i.test(gt) && !g.target?.()) { const c = S.goal ?? m.pos; S.sp = (S.sp ?? 0) + 1 / 30; walk({ x: c.x + Math.sin(S.sp * 0.5) * (6 + (S.sp % 20)), z: c.z + Math.cos(S.sp * 0.5) * (6 + (S.sp % 20)) }, 1); return true; }
    }
    if (/Show him the cave/.test(gt)) { g.cam.yaw = m.yawTo({ x: 0, z: -175 }); g.cam.pitch = 0; stop(); press('point'); return true; } rel('point');
    if (/Keep the fire alive/.test(gt)) { if (g.asking?.id === 'feed' && g.hearth.fuel < 30) { stop(); press('use'); } else { rel('use'); walk({ x: 1, z: -174.6 }, 0.5); } return true; }
    if (/hear it drink/.test(gt)) { const t = g.target?.(); if (t) { const q = g.animals.filter((a) => a.brain === 'prey' && !a.dead).sort((a, b) => a.dist(t) - b.dist(t))[0]; if (g.animals.some((a) => a.alert > 0.25 && a.dist(m.pos) < 25)) { stop(); crouch(true); } else q ? stalk(q, 5) : creep(t, 5); } return true; }
    if (/Hunt two deer|need meat|four pieces/.test(gt)) return hunt('deer');
    if (/Find him in the white/.test(gt)) { if (g.warm < 45 && g.save.inv.wood >= 3 && !m.inCave) { stop(); if (g.asking?.id === 'camp') { press('use'); return true; } } rel('use'); if (g.fireNear(m.pos, 5) && !m.inCave && g.warm < 92) { stop(); return true; } if (g.callT <= 0 && S.t % 90 === 0) { press('call'); rel('call'); } const t = g.target?.(); if (t) S.last = t; walk(S.last ?? { x: 0, z: -140 }, 1); return true; }
    if (/Hide in the gully/.test(gt)) { if (g.me.dist({ x: 40, z: 118 }) > 5) { walk({ x: 40, z: 118 }, 4); return true; } stop(); crouch(true); press('call'); rel('call'); return true; }
    if (/Here they come/.test(gt)) { const q = g.animals.filter((a) => a.kind === 'horse' && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (q && m.spears && m.dist(q.pos) < 26) shoot(q); else rel('attack'); return true; }
    if (/see it breathe|Get near her|Bring her meat|Closer, this|From your hand|empty hands \||Go to her/.test(gt) && !/Nobody/.test(gt)) { const t = g.target?.(); if (!t) return false; const an = g.animals.find((a) => ['hurtwolf', 'gentle', 'brute'].includes(a.brain)), hot = an ? Math.max(an.unease, an.brain === 'brute' ? an.alert * 1.6 : 0) : 0; if (g.asking?.story) { stop(); crouch(true); press('use'); return true; } rel('use'); if (m.dist(t) > 24) { crouch(false); walk(t, 20); return true; } if (hot > 0.42) S.wait = 40; if (S.wait > 0) { S.wait--; crouch(true); stop(); return true; } creep(t, /near her/.test(gt) ? 2 : 1); return true; }
    if (/Go in slowly/.test(gt)) { walk(g.target(), 1, false); return true; }
    if (/Stay still/.test(gt)) { stop(); return true; }
    if (/Decide|Let them look/.test(gt)) { if (S.choice && g.nearest) { const q = g.animals.filter((a) => a.kind === 'wolf' && a !== g.wolf && !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos))[0]; if (q) { crouch(false); shoot(q); return true; } } stop(); crouch(true); return true; }
    return false;
  };
  /** Something met on the way: pick one answer when it starts, and then do that and nothing else. */
  const road = () => {
    const m = g.me, n = g.road?.now; if (!n) { S.opt = null; if (g.road?.card && m.pose.sit) { S.linger ??= Math.random() < 0.8; if (S.linger) { stop(); return true; } } else S.linger = undefined; return false; } if (n !== S.roadNow) { S.roadNow = n; S.roadT = 0; const L = [...n.opts.map((o) => o.id), ...(n.must ? [] : ['leave'])], want = S.choose?.(n.id, L); S.opt = want && L.includes(want) ? want : L[Math.floor(Math.random() * (L.length - (!n.must && Math.random() < 0.7 && L.length > 1 ? 1 : 0)))]; }
    const o = n.opts.find((q) => q.id === S.opt); S.roadT++; if (!o || S.roadT > (n.must ? 9000 : 2700)) return false; if (o.how === 'fight') return false; const at = o.at?.() ?? n.at, d = m.dist(at);
    if (g.asking?.road === o.id) { stop(); crouch(o.how === 'creep'); press('use'); return true; } rel('use');
    if (o.how === 'use') { crouch(false); if (o.when && !o.when()) { d > 2 ? walk(at, 1.2) : stop(); return true; } walk(at, 0.5, n.id !== 'sleeper'); return true; }
    if (o.how === 'call') { if (d > (o.r ?? 1e9)) walk(at, (o.r ?? 4) - 1); else { stop(); if (g.callT <= 0 && S.t % 40 === 0) { press('call'); rel('call'); } } return true; }
    if (o.how === 'go' || o.how === 'run') { if (o.id === 'true' && g.callT <= 0 && S.t % 120 === 0) { press('call'); rel('call'); } crouch(false); walk(at, 0.4); return true; }
    if (o.how === 'creep') { if (d > 24) { crouch(false); walk(at, 20); } else creep(at, 0.6); return true; }
    if (o.how === 'still') { if (d > (o.r ?? 26)) { crouch(false); walk(at, (o.r ?? 26) - 3); } else { stop(); crouch(true); } return true; }
    if (o.how === 'back') { g.cam.yaw = m.yawTo(at); g.cam.pitch = 0.05; stop(); crouch(false); keys.add('KeyS'); return true; }
    if (o.how === 'throw') { crouch(false); if (m.armed === 'spear' && !m.spears) { const l = g.spearOf(m); rel('attack'); S.hold = 0; if (l) walk(l, 0.6); else stop(); return true; } if (d > (o.r ?? 15)) { rel('attack'); S.hold = 0; walk(at, (o.r ?? 15) - 2); return true; } if (o.on) shoot(o.on); else { stop(); aimAt({ x: at.x, y: at.y ?? 0, z: at.z }); S.hold += 1 / 30; if (S.hold > 0) { if (S.hold < 1) press('attack'); else { rel('attack'); S.hold = -0.6; } } } return true; }
    return false;
  };
  /** Being with other people: do what they are doing, or sit down. A few times a day, and then get on. */
  const social = () => {
    const m = g.me, V = g.village, on = V?.on, S0 = V?.site; if (on && !S.wasOn && on.k !== 'lost') S.did = (S.did ?? 0) + 1; S.wasOn = !!on; if (on) {
      if (on.how === 'hunt') return false; crouch(false); const a = g.asking;
      if (on.how === 'beat') { stop(); if (on.good && a?.id === 'twgo' && S.t % 2) { press('use'); } else rel('use'); return true; }
      if (on.how === 'hop') { const d = m.dist(on.at); g.cam.yaw = m.yawTo(on.at); if (d > 0.5 || m.lift) keys.add('KeyW'); else stop(); if (d > 1 && !m.lift && S.t % 8 === 0) { press('jump'); rel('jump'); } return true; }
      if (on.how === 'go') { if (a?.id.startsWith('twgo') && m.dist(on.at) < 3.6 && (!/big leaves/.test(goalText()) || m.dist(on.at) < 0.9)) { stop(); press('use'); return true; } rel('use'); walk(on.at, 0.4, !/Walk\. Do not run|Walk at the pace|Give the food|Pick (what|up the dry)|Count them|all the way round/.test(goalText())); return true; }
      stop(); return true;
    }
    if (!S.social || !S0 || !g.save.day && !g.save.done || g.road.card || g.hunts.now || g.sky.hour < 6 || g.sky.hour > 21.5 || /meat|deer|horse|hunt|bring down/i.test(goalText())) return false; const far = !!S0.camp, ck = far ? S0.id + g.save.lands[S0.id]?.done : g.save.day; if (far && (g.road.hush || !(g.trip?.st.met || g.trip?.st.done) || m.dist(S0.c) > 90)) return false; if (S.calls !== ck) { S.calls = ck; S.did = 0; S.callT = 0; } if (S.did >= S.social || S.callT++ > 5400) return false;
    const L = g.asks.filter((q) => /^tw\d/.test(q.id) && q.when()).sort((p, q) => m.dist(p.at()) - m.dist(q.at())), q = L.find((p) => !/^Sit/.test(p.label())) ?? L[0]; if (!q || m.dist(S0.c) > 45) { walk(S0.c, 8); return true; }
    const a = g.asking; if (a?.id === q.id) { stop(); press('use'); return true; } rel('use'); walk(q.at(), 1); return true;
  };
  /** A hunt with a plan: put a friend past them, or lie still, or keep behind the smoke. */
  const planned = (gt) => {
    const m = g.me, H = g.hunts?.now; if (!H) return false; const L = H.herd.filter((a) => !a.dead).sort((a, b) => a.dist(m.pos) - b.dist(m.pos)), q = L[0]; if (!q) return false;
    if (/^Show \w+ where to wait/.test(gt)) { g.cam.yaw = m.yawTo(H.c); g.cam.pitch = 0; stop(); press('point'); return true; } rel('point');
    if (/Go and look at them first/.test(gt)) { m.dist(H.c) > 60 ? walk(H.c, 50) : creep(H.c, 1); return true; }
    const throwAt = (r) => { if (q.dist(m.pos) > r) return false; if (m.armed === 'spear' && !m.spears) return false; crouch(m.crouch && !q.goal); shoot(q); return true; };
    if (H.spot && /Drive them to him/.test(gt)) { const c = H.spot; if (throwAt(11)) return true; rel('attack'); S.hold = 0; const d = q.dist(c) || 1, b = { x: q.pos.x + ((q.pos.x - c.x) / d) * 16, z: q.pos.z + ((q.pos.z - c.z) / d) * 16 }, ok = m.dist(c) > q.dist(c) + 6; crouch(false); if (ok || q.goal) walk(q.pos, 2); else { const u = Math.atan2(m.pos.x - q.pos.x, m.pos.z - q.pos.z), v = Math.atan2(b.x - q.pos.x, b.z - q.pos.z), t = u + Math.sign(wrap(v - u)) * Math.min(0.5, Math.abs(wrap(v - u))); walk({ x: q.pos.x + Math.sin(t) * 28, z: q.pos.z + Math.cos(t) * 28 }, 1); } return true; }
    if (/^Lie still, and let them come/.test(gt)) { const t = g.target?.(); if (t) { S.lie = t; creep(t, 1); return true; } if (throwAt(15)) return true; rel('attack'); S.hold = 0; stop(); crouch(true); return true; }
    if (/Keep them between the fire/.test(gt)) { if (g.burn.near(m.pos) < 9) { const f = g.burn.close(m.pos); walk({ x: m.pos.x * 2 - f.x, z: m.pos.z * 2 - f.z }, 0.1); return true; } if (throwAt(16)) return true; rel('attack'); S.hold = 0; if (m.dist(H.c) < 34) { stop(); return true; } const w = g.wind.dir; walk({ x: H.c.x + w.z * 30, z: H.c.z - w.x * 30 }, 3); return true; }
    if (/^Bring down/.test(gt)) return hunt(H.kind); return false;
  };
  /** Laid-out things: touch what is wanted, push things over until the other side opens its hands. With S.choice 1: one thing, and then just take it. */
  const swapping = () => {
    const W = g.story?.swap; if (!W || W.over) return false; const c = W.cfg, on = W.theirs.find((p) => p.id === c.must), left = W.ours.filter((p) => !p.over), n = W.ours.length - left.length, mean = (S.choice ?? 0) % 2 === 1;
    const id = !on.over ? 'sw-t-' + c.must : W.refused && (mean || !left.length) ? 'sw-g-' + c.must : (W.refused || n < (mean ? 1 : 2)) && left.length ? 'sw-o-' + left[0].id : 'sw-done', a = g.asks.find((q) => q.id === id); if (!a) return false;
    if (g.asking?.id === id) { stop(); press('use'); } else { rel('use'); walk(a.at(), 0.12, false); } return true;
  };
  const think = () => {
    S.t++; const m = g.me, inv = g.save.inv, gt = goalText();
    if (gt !== S.lastGoal) { S.lastGoal = gt; S.goalAt = S.t; if (!/\d of/.test(gt)) S.log.push((S.t / 30).toFixed(0) + 's ' + gt); }
    if (g.wiping && !S.w) S.wipes++; S.w = g.wiping;
    if (g.ui.open === 'coin') { document.querySelector('.coin button').click(); return; }
    if (g.ui.open === 'talk') { const L = [...document.querySelectorAll('.hands button')], b = L.find((q) => q.dataset.a === S.act) ?? L[Math.floor(Math.random() * L.length)]; if (S.t % 30 === 0) b?.click(); return; }
    if (g.frozen || g.cam.cut || m.down) { stop(); rel('attack'); rel('use'); if (!S.patient) { press('skip'); rel('skip'); } return; }
    const foe = g.foeNear(m.pos, 30); if (foe && foe.stats.hp < 1e6 && !(/Keep the fire/.test(gt) && (g.hearth.fuel < 25 || foe.dist(m.pos) > 9))) { rel('use'); fight(foe); return; } if ((g.food < 40 || m.hp < m.maxHp * 0.4) && inv.cooked + inv.berries > 0) { press('eat'); rel('eat'); }
    if (g.village?.on && social()) return;
    if (road()) return;
    if (planned(gt)) return;
    if (g.hurt?.now && !g.hurt.now.cared && !g.foeNear(m.pos, 34) && S.nurse !== false && g.asks.some((q) => q.id === 'hurt') && !g.road?.card) { const q = g.asks.find((q) => q.id === 'hurt').at(); if (g.asking?.id === 'hurt') { stop(); press('use'); } else { rel('use'); walk(q, 1.4, false); } return; }
    if (S.curious && g.trip && g.wild && !/Drive|Carry|Climb|torch|Follow the prints|without a fuss|Cross|Walk it home|Keep up|Point|Stand back/.test(gt)) { const st = g.trip.st, c = [...(st.seen ? g.trip.finds.map((p, i) => [p, st.finds.includes(i)]) : []), ...g.trip.stones.map((p, i) => [p, st.stones.includes(i)])]; S.bad ??= new Set(); const left = c.filter((q) => !q[1] && !S.bad.has(q[0])); if (!left.some((q) => q[0] === S.det)) { S.det = left.filter((q) => m.dist(q[0]) < S.curious).sort((a, b) => m.dist(a[0]) - m.dist(b[0]))[0]?.[0]; S.detT = S.t; } if (S.det) { if (S.t - S.detT > 3600) { S.bad.add(S.det); S.det = null; } else { walk(S.det, 0.4); return; } } }
    if (g.body && inv.water && g.body.water < 45 && g.body.water < g.food) { press('eat'); rel('eat'); }
    if (g.body && (g.asking?.id === 'drink' || g.asking?.id === 'melt') && (g.body.water < 70 || inv.water < 2)) { stop(); S.t % 60 === 0 ? rel('use') : press('use'); return; }
    if (g.body) S.thirst = Math.min(S.thirst ?? 100, g.body.water);
    if (swapping()) return; if (clever(gt)) return; if (social()) return; if (m.crouch && !/Hide|Crouch|quiet/i.test(gt)) crouch(false); if (inp.is('attack')) rel('attack'); S.hold = 0;
    if ((g.food < 40 || m.hp < m.maxHp * 0.4) && inv.cooked + inv.berries > 0 || /^Eat/.test(gt)) { press('eat'); rel('eat'); }
    const t = g.target?.(); const a = g.asking?.road || /^tw\d/.test(g.asking?.id ?? '') ? null : g.asking;
    if (a && (a.story || /^(feed|cook|torch|n)/.test(a.id) || a.id === 'up' || (a.id === 'camp' && g.warm < 45))) { const ok = a.story ? 1 : a.id === 'up' || (a.id === 'camp' && g.warm < 45) || /torch/.test(gt) && a.id === 'torch' || (/fire/i.test(gt) && a.id === 'feed') || (/Cook/.test(gt) && a.id === 'cook') || (a.id[0] === 'n' && (!t || m.dist(t) < 3 || inv.wood < 4 || inv.berries < 6)) || (/torch|Feed|Light|fire/i.test(gt) && a.id === 'cook'); if (ok) { stop(); press('use'); S.useT = (S.useT ?? 0) + 1; if (S.useT > 110) { rel('use'); S.useT = 0; } return; } }
    rel('use'); S.useT = 0;
    if (t) walk(t, a ? 0.9 : 0.5); else stop();
  };
  const run = async (sec, until) => { for (let i = 0; i < sec * 30; i++) { think(); g.frame ? g.step((1 / 30) * 1) : 0; if (g.clear > 0) g.clear -= 0.02; for (let k = 0; k < 6; k++) await 0; if (i % 60 === 0) await new Promise((r) => setTimeout(r)); if (until?.()) return true; } return false; };
  return { S, run, think, goalText, hunt };
})();
