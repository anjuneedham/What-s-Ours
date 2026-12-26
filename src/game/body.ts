import { audio } from '../core/audio';
import { clamp, lerp } from '../core/math';
import { REG, bed } from '../world/terrain';
import type { Ask } from './game';
import type { Game } from './game';
import { level } from './state';

/** Water skins they can carry. */
export const SKINS = 3;
/** Wet enough to drink: where they stand, or one step on. */
export function byWater(x: number, z: number, yaw: number) { return bed(x, z) < -0.08 || bed(x + Math.sin(yaw) * 1.7, z + Math.cos(yaw) * 1.7) < -0.08; }

/** Thirst and breath. A day is about thirteen minutes long, and a body wants water once in it and food not much later. */
export class Body {
  water = 90; breath = 100; winded = false; private pace = 0; private hour = -1; private hunt = 0; private toldW = false; private toldS = false; private toldB = false;
  constructor(private g: Game) {}
  /** A new chapter or place: nobody starts one dying of thirst, and the clock may jump without costing them anything. */
  fresh() { this.water = Math.max(this.water, 60); this.breath = 100; this.winded = false; this.hour = -1; this.pace = 0; }
  private get wind() { return level(this.g.save.skills.wind); }
  /** Something to run after, or away from. */
  get chase() { const g = this.g, p = g.me.pos; return g.animals.some((a) => !a.dead && a !== g.wolf && (a.hostile || (a.speed > 4 && a.brain === 'prey')) && a.dist(p) < 34); }
  /** How fast they go flat out just now. Out of breath, they can always still jog. */
  sprint(dt: number, swift: number) {
    const hot = this.chase, lv = this.wind;
    if (this.winded) { this.pace = 0; return 5.6 * swift; }
    this.pace = clamp(this.pace + dt * 1.1); this.breath -= dt * (100 / (12 + lv * 2.4)) * (hot ? 0.6 : 1) * this.pace;
    if (hot) { this.hunt += dt; if (this.hunt > 1.5) { this.hunt = 0; this.g.gain('wind', 1); } }
    if (this.breath <= 0) { this.breath = 0; this.winded = true; if (!this.toldB) { this.toldB = true; this.g.ui.tip('Out of breath. Walk or stand still and it comes back faster. <b>Sprinting in a hunt or a fight</b> teaches you to run for longer.', 8); } }
    return lerp(6.4, hot ? 7.3 + lv * 0.12 : 8.2, this.pace) * swift;
  }
  rest() { this.pace = 0; }
  /** Pushing a raft hard is work too. */
  paddle(dt: number) { this.breath -= (dt * 100) / (22 + this.wind * 4); if (this.breath <= 0) { this.breath = 0; this.winded = true; } }
  /** Every frame the player is free to act. */
  live(dt: number, sprinting: boolean) {
    const g = this.g, h = g.sky.hour;
    // A night slept through is a night without eating or drinking.
    if (this.hour >= 0) { const gone = (h - this.hour + 24) % 24; if (gone > 2 && gone < 23) { this.water = Math.max(Math.min(this.water, 30), this.water - gone * 2.6); g.food = Math.max(Math.min(g.food, 30), g.food - gone * 2); } } this.hour = h;
    this.water = Math.max(0, this.water - dt * (sprinting ? 0.17 : 0.115));
    if (g.me.swim) {
      this.breath -= (dt * 100) / (34 + this.wind * 6) * (g.me.speed > 0.4 ? 1 : 0.45);
      if (!this.toldS) { this.toldS = true; g.note('swim'); g.ui.tip('You are swimming. It is cold, it takes your breath, and you cannot use a spear. Look for the near bank. Eight pieces of wood would make a raft.', 8); }
      if (this.breath <= 0) { this.breath = 0; this.winded = true; g.me.hp = Math.max(0, g.me.hp - dt * 5); }
    } else if (!sprinting || this.winded) { const dry = this.water < 15 || g.food < 10 ? 0.45 : 1, s = g.me.speed; this.breath = Math.min(100, this.breath + dt * (s > 4 ? 5 : s > 0.5 ? 11 : 20) * (1 + this.wind * 0.08) * dry); if (this.breath > 35) this.winded = false; }
    if (this.water < 28 && !this.toldW) { this.toldW = true; g.ui.tip(g.save.inv.water ? `You are thirsty. ${g.input.touch ? 'The food button' : 'F'} drinks from a water skin when you need water more than food.` : g.snowy ? 'You are thirsty. Melt snow at a fire, or drink from open water.' : 'You are thirsty. Go to a river or a lake to drink, and fill your water skins.', 8); }
  }
  drink(n: number) { this.water = Math.min(100, this.water + n); this.breath = Math.min(100, this.breath + 30); audio.play('splash', 0.4); this.g.count('drink'); }
  /** The food button gives them whichever they need more. */
  sip() { const g = this.g, i = g.save.inv, eats = i.cooked + i.berries + i.meat > 0; if (!i.water || this.water > 88 || (eats && (this.water > g.food || g.me.hp < g.me.maxHp * 0.5))) return false; i.water--; this.drink(45); g.ui.pop(i.water ? `Water (${i.water} left)` : 'The last of the water'); return true; }
  private fill(name: string) { const g = this.g; this.drink(100); g.save.inv.water = SKINS; g.ui.pop(name); g.note('skin'); g.keep(); }
  /** At the edge of water, or beside a fire when the water has all gone hard. */
  ask(): Ask | null {
    const g = this.g, m = g.me, i = g.save.inv; if (this.water > 90 && i.water >= SKINS) return null;
    if (byWater(m.pos.x, m.pos.z, m.yaw)) { const ice = !!REG?.ice; return { id: 'drink', at: () => m.pos, r: 1, label: ice ? 'Break the ice, drink, fill the water skins' : 'Drink, and fill the water skins', hold: ice ? 1.6 : 0.9, run: () => this.fill('Water skins full') }; }
    const f = g.fires.find((q) => q.lit && m.dist(q) < 2.6); if (f && g.snowy && (this.water < 75 || i.water < SKINS - 1)) return { id: 'melt', at: () => f, r: 2.6, label: 'Melt snow to drink', hold: 1.2, run: () => this.fill('Snow water. It tastes of smoke') };
    return null;
  }
}
