/**
 * Entry point: generate or load the assets, then hand off to the game.
 */

import { loadAssets } from './art/assets';
import { Game } from './game/game';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game canvas');

  const splash = document.getElementById('boot');
  const status = splash?.querySelector('p') ?? null;

  const assets = await loadAssets((_fraction, label) => {
    if (status) status.textContent = `${label}…`;
  });

  const game = new Game(canvas, assets);
  // Read-only handle for automated tests and bug reports; see Game.debugState.
  (window as unknown as { whatsOurs: Game }).whatsOurs = game;
  splash?.classList.add('hidden');
  game.start();
}

boot().catch((error: unknown) => {
  console.error(error);
  const splash = document.getElementById('boot');
  if (splash) {
    splash.classList.remove('hidden');
    splash.innerHTML = '';
    const heading = document.createElement('h1');
    heading.textContent = 'Could not start';
    const detail = document.createElement('p');
    detail.textContent = error instanceof Error ? error.message : String(error);
    splash.append(heading, detail);
  }
});
