/** Pictures and cost of the real game's land. node scripts/look/land.cjs OUT looks places seasons [w h]
 *  looks: old,new  places: any of the views below  seasons: autumn,winter... or - for the place's own. Q=0|1|2 detail, HOUR=9.5, PEOPLE=1 leaves people and animals in. */
const { chromium } = require(process.env.PW || 'playwright'), [, , out, looks = 'new', places = 'home', seasons = '-', w = 1280, h = 720] = process.argv, E = process.env;
/** place: [land, eye x, z, height over ground, look x, z, height over ground there, field of view] */
const VIEWS = {
  home: [null, 116, -204, 1.9, 96, -262, 14, 60], valley: [null, 62, 84, 3.2, -10, -150, 8, 60], meadow: [null, -46, 26, 1.8, -90, -60, 6, 60], birch: [null, -100, -2, 1.8, -118, -40, 3, 60], cave: [null, 6, -128, 2, 0, -172, 5, 60], west: [null, -190, 34, 2.2, -262, 26, 10, 60], town: [null, -150, -92, 2.6, -176, -114, 2, 60], start: [null, -46, 30, 1.9, 0, -60, 5, 60],
  charysh: ['charysh'], teletskoye: ['teletskoye'],
};
(async () => {
  const b = await chromium.launch({ ...(E.CHROMIUM ? { executablePath: E.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage(); p.setDefaultTimeout(0);
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('CON', (m.text().match(/ERROR.*/g) || [m.text().slice(0, 700)]).slice(0, 6).join('\n')); });
  await p.addInitScript((q) => { window.hold = true; if (q != null) localStorage.setItem('dn-look', JSON.stringify({ q: +q, on: true })); }, E.Q ?? null); await p.goto(E.URL || 'http://localhost:5190/'); await p.waitForFunction('window.game', null, { timeout: 60000 }); await p.addStyleTag({ content: '#ui{display:none!important}' });
  for (const l of looks.split(',')) for (const n of places.split(',')) for (const s of seasons.split(',')) {
    const [name, spot] = n.split('@'), r = await p.evaluate(async ([l, V, spot, s, hour, people]) => {
      const g = game, [T, R, S] = await Promise.all(['terrain', 'regions', 'season'].map((m) => import(`/src/world/${m}.ts`))); if (g.relook) g.relook(l === 'new'); g.land(V[0]); g.setSeason(s === '-' ? (V[0] ? R.REGIONS[V[0]].season : 'autumn') : s); g.sky.hour = hour; g.sky.stormTo = g.sky.storm = 0; g.running = false; const gr = T.ground;
      let v = V.slice(1); if (spot) { const q = spot.split('_').map(Number); v = [q[0], q[1], q[2] ?? 2, q[3], q[4], q[5] ?? 6, q[6] ?? 60]; } else if (!v.length) v = [0, 40, 3, 0, -60, 6, 60];
      const c = g.cam3; c.fov = v[6]; c.position.set(v[0], gr(v[0], v[1]) + v[2], v[1]); c.updateProjectionMatrix(); c.lookAt(v[3], gr(v[3], v[4]) + v[5], v[4]); c.updateMatrixWorld(); g.denny.model.root.visible = g.neander.model.root.visible = !!people; S.U.uEye.value.copy(c.position); S.U.uTime.value = 20; g.hearth.group.visible = !V[0];
      g.flora.cull(c.position, g.low ? 0.72 : 1, c); g.sky.update(1e-3, c.position, c.position.clone().add(c.getWorldDirection(c.position.clone()).multiplyScalar(22)), 0); g.gl.render(g.scene, c); g.gl.info.autoReset = false; g.gl.info.reset(); g.gl.render(g.scene, c); const o = [g.gl.info.render.calls, g.gl.info.render.triangles]; g.gl.info.autoReset = true; return o;
    }, [l, VIEWS[name], spot, s, +(E.HOUR || 9.5), E.PEOPLE]); const f = `${out}/${l}_${name}${spot ? '_' + spot.slice(0, 9) : ''}_${s}${E.TAG || ''}.png`; await p.screenshot({ path: f }); console.log(l, n, s, r.join(' '));
  } await b.close();
})();
