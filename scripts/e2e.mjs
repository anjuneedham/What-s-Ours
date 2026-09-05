#!/usr/bin/env node
/**
 * End-to-end playthrough.
 *
 * Boots the built game in a mobile-sized Chromium and plays it the way a player
 * would - accept the quest, clear the patrol, report back - asserting real game
 * state at each step (via Game.debugState) rather than eyeballing pixels.
 *
 *   npm run build
 *   npm run serve:dist &
 *   npm run test:e2e
 *
 * Set SHOT_DIR to also write a screenshot of each step.
 * Needs a browser once: npx playwright install chromium
 */

import { chromium } from 'playwright';

const OUT = process.env.SHOT_DIR ?? null;
const URL = process.env.GAME_URL ?? 'http://127.0.0.1:4173/';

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

/** Steers toward a world position, giving up after `tries` steps. */
async function walkTo(tx, ty, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const st = await state();
    if (st.scene !== 'playing') {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
      continue;
    }
    const dx = tx - st.playerX;
    const dy = ty - st.playerY;
    if (Math.hypot(dx, dy) < 24) return true;
    const keys = [];
    if (Math.abs(dx) > 14) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    if (Math.abs(dy) > 14) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp');
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(260);
    for (const k of keys) await page.keyboard.up(k);
  }
  return false;
}

async function hold(key, ms) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

/** Presses E until the dialogue box closes, with a hard cap. */
async function clearDialogue() {
  for (let i = 0; i < 40; i++) {
    if (!(await state()).dialogueOpen) return true;
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(160);
  }
  return false;
}

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.waitForTimeout(600);
await shot('01-title');
check('boots to the title screen', (await state()).scene === 'title');

await page.keyboard.press('Enter');
await page.waitForTimeout(700);
check('Begin starts the game in the village', (await state()).area === 'village' && (await state()).scene === 'playing');
await shot('02-village');

// Walk north to the elder.
await hold('ArrowUp', 2400);
await page.waitForTimeout(300);
await shot('03-near-elder');

await page.keyboard.press('KeyE');
await page.waitForTimeout(400);
check('talking to the elder opens dialogue', (await state()).dialogueOpen);
await shot('04-dialogue');

await clearDialogue();
let s = await state();
check('the conversation grants the quest', s.questStage === 'hunting', `stage=${s.questStage}`);
await shot('05-quest-accepted');

// Step away from the elder so movement is not eaten by re-opening dialogue.
await hold('ArrowLeft', 500);

// Head north into the jungle, checking as we go.
for (let i = 0; i < 12 && (await state()).area !== 'jungle'; i++) {
  await hold('ArrowUp', 900);
}
s = await state();
check('the north path leads to the jungle', s.area === 'jungle', `area=${s.area}`);
await page.waitForTimeout(500);
await shot('06-jungle');
check('the jungle is populated with invaders', s.enemiesAlive > 0, `alive=${s.enemiesAlive}`);

// Clear the patrol: this is the quest, so drive it all the way to the end.
let deaths = 0;
for (let round = 0; round < 900; round++) {
  s = await state();
  if (s.questStage !== 'hunting') break;

  if (s.scene !== 'playing') {
    // Retry from the village and walk back up.
    deaths++;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    continue;
  }
  if (s.area !== 'jungle') {
    await hold('ArrowUp', 900);
    continue;
  }
  if (round === 12) await shot('07-combat');
  if (!s.nearestEnemy) break;

  const dx = s.nearestEnemy.x - s.playerX;
  const dy = s.nearestEnemy.y - s.playerY;
  if (Math.hypot(dx, dy) > 24) {
    const keys = [];
    if (Math.abs(dx) > 10) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    if (Math.abs(dy) > 10) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp');
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(200);
    for (const k of keys) await page.keyboard.up(k);
  } else {
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
  }
}
s = await state();
check('the whole patrol can be driven off', s.questStage === 'return', `stage=${s.questStage} scouts=${s.scoutsDriven} deaths=${deaths}`);
await shot('07b-after-fight');

// Return south to the elder to close the quest. The jungle exit sits on the
// trail at roughly tile (22.5, 39).
for (let attempt = 0; attempt < 4 && (await state()).area !== 'village'; attempt++) {
  await walkTo(22.5 * 32 + 16, 39 * 32 + 16, 60);
}
check('the trail leads back to the village', (await state()).area === 'village');

// Elder Guabina stands at tile (18, 13.6).
await walkTo(18 * 32 + 16, 13.6 * 32 + 16, 60);
for (let i = 0; i < 8; i++) {
  s = await state();
  if (s.dialogueOpen || s.questStage === 'complete') break;
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
}
await clearDialogue();
s = await state();
check('reporting back completes the quest', s.questStage === 'complete', `stage=${s.questStage}`);

await page.waitForTimeout(3200);
s = await state();
check('completing the quest reaches the victory screen', s.scene === 'victory', `scene=${s.scene}`);
await shot('13-victory');
await page.keyboard.press('Enter');
await page.waitForTimeout(500);

await page.keyboard.press('KeyQ');
await page.waitForTimeout(180);
await shot('08-ability');

await page.keyboard.press('KeyI');
await page.waitForTimeout(400);
await shot('09-inventory');
await page.keyboard.press('KeyI');

// Pause, then landscape.
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
check('Escape pauses', (await state()).scene === 'paused');
await shot('10-pause');
await page.keyboard.press('Escape');

await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(700);
await shot('11-landscape');

// Save and reload to prove persistence.
const before = await state();
await page.keyboard.press('Escape');
await page.waitForTimeout(250);
await page.evaluate(() => {
  const g = window.whatsOurs;
  g.debugState;
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => document.getElementById('boot')?.classList.contains('hidden'), { timeout: 30000 });
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
const after = await state();
check(
  'progress survives a reload',
  after.questStage === before.questStage && after.scoutsDriven === before.scoutsDriven,
  `${before.questStage}/${before.scoutsDriven} -> ${after.questStage}/${after.scoutsDriven}`,
);
await shot('12-reloaded');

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
process.exit(checks.some((c) => c.startsWith('FAIL')) ? 1 : 0);
