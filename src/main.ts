import { loadRelief } from './world/regions';
import { loadLook, loadPics } from './world/look';
import { loadCliffs } from './world/land';
import { loadMount } from './world/far';
import { setRegion } from './world/terrain';
import { loadLeads } from './actors/lead';
import { loadPeople } from './actors/people';
import { Game } from './game/game';
import { coop } from './net/coop';
import { keep } from './net/keep';
const canvas = document.getElementById('view') as HTMLCanvasElement;
try {
  loadLook(matchMedia('(pointer: coarse)').matches); await Promise.all([loadPeople(), loadLeads(), loadRelief(), loadPics(), loadCliffs(), loadMount()]); setRegion(null);
  const g = new Game(canvas); let last = performance.now();
  (window as unknown as { game: Game }).game = g;
  keep(g);
  if (/[?&]coop\b/.test(location.search)) coop(g);
  g.gl.setAnimationLoop((t: number) => { const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t; if (!(window as unknown as { hold?: boolean }).hold) g.frame(dt); });
} catch (e) {
  console.error(e);
  document.getElementById('ui')!.innerHTML = '<p style="position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font:20px sans-serif">This game needs WebGL 2, and this browser would not start it. Try a current Chrome, Edge, Safari or Firefox with hardware acceleration turned on.</p>';
}
