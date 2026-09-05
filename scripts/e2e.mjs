#!/usr/bin/env node
/**
 * End-to-end playthrough.
 *
 * Boots the built game in a mobile-sized Chromium and plays it the way a player
 * would, asserting real game state at each step (via Game.debugState) rather
 * than eyeballing pixels.
 *
 *   npm run build
 *   npm run serve:dist &
 *   npm run test:e2e
 *
 * Set SHOT_DIR to also write a screenshot of each step.
 * Needs a browser once: npx playwright install chromium
 */

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.SHOT_DIR ?? null;
const DIST = resolve(import.meta.dirname, '..', 'dist');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/**
 * The suite serves the build itself rather than assuming a server is already
 * running - one less thing to remember, and one less way for a run to fail for
 * a reason that has nothing to do with the game.
 */
async function serveDist() {
  const server = createServer((req, res) => {
    const url = (req.url ?? '/').split('?')[0];
    const rel = normalize(decodeURIComponent(url === '/' ? '/index.html' : url));
    const file = join(DIST, rel);
    if (!file.startsWith(DIST)) {
      res.statusCode = 403;
      return res.end('Forbidden');
    }
    stat(file)
      .then((info) => {
        if (!info.isFile()) throw new Error('not a file');
        res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      })
      .catch(() => {
        res.statusCode = 404;
        res.end('Not found');
      });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  return { server, origin: `http://127.0.0.1:${port}/` };
}

const own = process.env.GAME_URL ? null : await serveDist();
const URL = process.env.GAME_URL ?? own.origin;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();

const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));

const state = () => page.evaluate(() => window.whatsOurs.debugState);
const shot = (name) => (OUT ? page.screenshot({ path: `${OUT}/${name}.png` }) : Promise.resolve());
const checks = [];
const check = (label, pass, detail = '') => {
  checks.push(`${pass ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`);
  return pass;
};

async function hold(keys, ms) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
}

/**
 * Dodges in a direction. The direction must be held *before* the dodge key,
 * because a dodge with no input rolls the way the player is already facing —
 * which, mid-charge, is straight into it.
 */
async function dodge(keys) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(40);
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(260);
  for (const k of keys) await page.keyboard.up(k);
}

/** Steers toward a world point for one short step. */
async function stepToward(from, to, ms = 200) {
  const keys = [];
  if (Math.abs(to.x - from.playerX) > 12) keys.push(to.x > from.playerX ? 'ArrowRight' : 'ArrowLeft');
  if (Math.abs(to.y - from.playerY) > 12) keys.push(to.y > from.playerY ? 'ArrowDown' : 'ArrowUp');
  if (keys.length === 0) return;
  await hold(keys, ms);
}

/**
 * Plays the current level until `done(state)` is true, the attempt ends, or the
 * round budget runs out. Chases pickups when the objective wants them, and
 * fights whatever is closest otherwise.
 */
async function play(done, rounds, { gather = null } = {}) {
  const chasePickups = gather !== null;
  const HEALS = ['fruit', 'fish'];
  const nearestOf = (s, items) => (s.pickups ?? []).find((p) => items.includes(p.item)) ?? null;

  for (let i = 0; i < rounds; i++) {
    const s = await state();
    if (done(s)) return s;
    if (s.scene !== 'playing') return s;

    // Read the commander's telegraph and roll out of the lane, which is the
    // counterplay the fight is designed around.
    if (s.bossPhase === 'windup' && s.boss) {
      const dx = s.playerX - s.boss.x;
      const dy = s.playerY - s.boss.y;
      // Perpendicular to the charge line.
      const keys = Math.abs(dx) > Math.abs(dy)
        ? [dy > 0 ? 'ArrowDown' : 'ArrowUp']
        : [dx > 0 ? 'ArrowRight' : 'ArrowLeft'];
      await dodge(keys);
      continue;
    }

    // Gathering, but not while something is swinging at us.
    const threatened = s.nearestEnemy && Math.hypot(s.nearestEnemy.x - s.playerX, s.nearestEnemy.y - s.playerY) < 44;
    const quarry = gather ? nearestOf(s, [gather]) : null;
    const target = quarry && !threatened ? quarry : s.nearestEnemy;
    if (!target) {
      await hold(['ArrowUp'], 200);
      continue;
    }
    // Back off and dodge when hurt, so the difficulty signal reflects a player
    // who is at least trying rather than one standing still swinging.
    // Hurt: break off and go eat something, the way a player would. Only food
    // heals, so heading for the nearest shell would be pointless.
    const food = nearestOf(s, HEALS);
    if (s.hp < s.maxHp * 0.45 && food) {
      await stepToward(s, food, 240);
      continue;
    }
    if (!chasePickups && s.hp < s.maxHp * 0.3 && i % 4 === 0) {
      const away = s.nearestEnemy && s.nearestEnemy.y > s.playerY ? 'ArrowUp' : 'ArrowDown';
      await dodge([away]);
      continue;
    }
    const distance = Math.hypot(target.x - s.playerX, target.y - s.playerY);
    const gathering = chasePickups && target === quarry;
    if (distance > 26 || gathering) {
      await stepToward(s, target, gathering ? 240 : 200);
    } else {
      if (s.enemiesAlive >= 3 && i % 9 === 0) await page.keyboard.press('KeyQ');
      await page.keyboard.press('Space');
      await page.waitForTimeout(280);
    }
  }
  return state();
}

const startLevel = (id) => page.evaluate((levelId) => window.whatsOurs.debugStartLevel(levelId), id);

// --- boot ------------------------------------------------------------------

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.waitForTimeout(500);
await shot('01-title');
check('boots to the title screen', (await state()).scene === 'title');

await page.keyboard.press('Enter');
await page.waitForTimeout(600);
check('the title opens the level map', (await state()).scene === 'map');
await shot('02-map');

// --- a clear level ---------------------------------------------------------

await startLevel('coast-1');
await page.waitForTimeout(600);
let s = await state();
check('the first level starts', s.scene === 'playing' && s.levelId === 'coast-1', `objective=${s.objective}`);
await shot('03-level-1');

s = await play((st) => st.complete || st.scene === 'results', 140);
check('a clear objective can be completed', s.complete || s.scene === 'results', `objective=${s.objective}`);
await page.waitForTimeout(2800);
s = await state();
check('completing a level shows results with stars', s.scene === 'results' && s.stars > 0, `stars=${s.stars}`);
await shot('04-results');
check('stars are banked', s.totalStars > 0, `total=${s.totalStars}`);
check('clearing a level pays shells', s.shells > 0, `shells=${s.shells}`);

// --- progression + persistence --------------------------------------------

await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const beforeReload = await state();
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.waitForTimeout(500);
s = await state();
check(
  'stars and shells survive a reload',
  s.totalStars === beforeReload.totalStars && s.shells === beforeReload.shells,
  `${beforeReload.totalStars}★/${beforeReload.shells} -> ${s.totalStars}★/${s.shells}`,
);

const unlocked = await page.evaluate(() => window.whatsOurs.debugState && true);
check('the game is still running after reload', unlocked === true);

// --- a collect level -------------------------------------------------------

await startLevel('coast-2');
await page.waitForTimeout(600);
s = await play((st) => st.complete || st.scene === 'results', 320, { gather: 'shell' });
check('a gather objective can be completed', s.complete === true, `objective=${s.objective}`);
await page.waitForTimeout(2600);
await shot('05-collect-results');

// --- a boss level ----------------------------------------------------------

await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await startLevel('coast-5');
await page.waitForTimeout(700);
s = await state();
check('the boss level fields a commander', s.bossAlive === true, `alive=${s.enemiesAlive}`);
await shot('06-boss');

s = await play((st) => st.complete || st.scene === 'results', 600);
if (s.scene === 'results' && !s.complete) {
  // A death is a legitimate outcome; retry once from the results screen.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  s = await play((st) => st.complete || st.scene === 'results', 600);
}
check('the commander can be defeated', s.complete === true, `complete=${s.complete} objective=${s.objective}`);
await page.waitForTimeout(2600);
await shot('07-boss-results');

// --- endless ---------------------------------------------------------------

await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await startLevel(null);
await page.waitForTimeout(700);
s = await state();
check('endless mode starts and spawns a wave', s.mode === 'endless' && s.enemiesAlive > 0, `wave=${s.endlessWave}`);
await play((st) => st.endlessWave >= 2 || st.scene !== 'playing', 120);
s = await state();
check('endless advances through waves', s.endlessWave >= 2 || s.scene === 'results', `wave=${s.endlessWave}`);
await shot('08-endless');

// --- shop ------------------------------------------------------------------

await page.evaluate(() => window.whatsOurs.debugOpenMenu('map'));
await page.waitForTimeout(400);
s = await state();
const lockedBefore = !s.entitlements.includes('pack.deep_jungle');
check('the second region starts locked', lockedBefore, `entitlements=${s.entitlements.join(',') || 'none'}`);

// Open the shop from the map footer: proves the real button works.
const shopTap = await page.evaluate(() => {
  const h = window.innerHeight, w = window.innerWidth;
  const scale = Math.min(Math.max(Math.min(w, h) / 380, 0.78), 1.9);
  const left = 14 * scale;
  const width = w - 28 * scale;
  const footerW = (width - 8 * scale * 2) / 3;
  return { x: left + footerW / 2, y: h - 12 * scale - 26 * scale };
});
await page.touchscreen.tap(shopTap.x, shopTap.y);
await page.waitForTimeout(500);
check('the shop opens from the map', (await state()).scene === 'shop');
await shot('09-shop');

const buyTap = await page.evaluate(() => {
  const h = window.innerHeight, w = window.innerWidth;
  const scale = Math.min(Math.max(Math.min(w, h) / 380, 0.78), 1.9);
  // First product row: list top + heading, then half a row down.
  const y = 58 * scale + 26 * scale + 38 * scale;
  return { x: w - 14 * scale - 54 * scale, y };
});
await page.touchscreen.tap(buyTap.x, buyTap.y);
await page.waitForTimeout(900);
s = await state();
check(
  'a purchase grants its entitlement',
  s.entitlements.includes('pack.deep_jungle'),
  `entitlements=${s.entitlements.join(',') || 'none'}`,
);
await shot('10-purchased');

await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.waitForTimeout(600);
s = await state();
check('entitlements survive a reload', s.entitlements.includes('pack.deep_jungle'));

check('the purchased region unlocks its first level', s.playableLevels.includes('jungle-1'), s.playableLevels.join(','));
await startLevel('jungle-1');
await page.waitForTimeout(500);
check('the expansion level runs', (await state()).levelId === 'jungle-1');
await shot('11-expansion-level');

// --- landscape -------------------------------------------------------------

await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(600);
await shot('12-landscape');

const fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      const tick = () => {
        frames++;
        if (performance.now() - start < 2000) requestAnimationFrame(tick);
        else resolve(Math.round((frames * 1000) / (performance.now() - start)));
      };
      requestAnimationFrame(tick);
    }),
);

console.log(checks.join('\n'));
console.log('fps:', fps);
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no console errors or warnings');
await browser.close();
own?.server.close();
process.exit(checks.some((c) => c.startsWith('FAIL')) ? 1 : 0);
