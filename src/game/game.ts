/**
 * The running game: scene flow, area loading, the frame loop and rendering.
 */

import { PALETTE, TILE } from '../art/palette';
import type { GameAssets } from '../art/assets';
import { AudioBus, type MusicId } from '../core/audio';
import { Input } from '../core/input';
import { Viewport, clamp } from '../core/viewport';
import { Hud } from '../ui/hud';
import {
  DialogueBox,
  drawEnd,
  drawPause,
  drawSettings,
  drawTitle,
  endButtons,
  pauseButtons,
  settingsButtons,
  titleButtons,
} from '../ui/screens';
import { hitTest, panel, text, type MenuButton } from '../ui/widgets';
import { AREAS, type AreaId } from './areas';
import { conversationFor } from './dialogue';
import { Effects } from './effects';
import { Enemy, Npc, Pickup, Player, Projectile, type Arena } from './entities';
import { BASE_STATS, Progress, clearSave, readSave, writeSave } from './progress';
import { World } from './world';

type Scene = 'title' | 'playing' | 'paused' | 'settings' | 'victory' | 'defeat';

interface Hint {
  id: string;
  text: string;
  remaining: number;
}

interface Transition {
  to: AreaId;
  /** 0 -> 1 fading out, then 1 -> 0 fading in. */
  progress: number;
  phase: 'out' | 'in';
}

const AUTOSAVE_INTERVAL = 15;
const INTERACT_RANGE = 38;

export class Game implements Arena {
  readonly viewport: Viewport;
  readonly input: Input;
  readonly audio = new AudioBus();
  readonly effects: Effects;

  progress = new Progress();
  world!: World;
  player!: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  npcs: Npc[] = [];
  pickups: Pickup[] = [];

  private scene: Scene = 'title';
  private hud = new Hud();
  private dialogue = new DialogueBox();
  private menuButtons: MenuButton[] = [];
  private cameraX = 0;
  private cameraY = 0;
  private elapsed = 0;
  private lastFrame = 0;
  private autosaveTimer = AUTOSAVE_INTERVAL;
  private inventoryOpen = false;
  private hint: Hint | null = null;
  private shownHints = new Set<string>();
  private transition: Transition | null = null;
  private endTimer = 0;
  private combatTimer = 0;
  private ctx: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly assets: GameAssets,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
    this.viewport = new Viewport(canvas);
    this.input = new Input(canvas);
    this.effects = new Effects(assets);
    this.audio.setManifest(assets.manifest);

    window.addEventListener('resize', () => this.viewport.resize());
    window.addEventListener('orientationchange', () => this.viewport.resize());
    document.addEventListener('visibilitychange', () => {
      // Pause rather than let the world run on unseen.
      if (document.hidden && this.scene === 'playing') this.setScene('paused');
    });

    // Audio can only start from a gesture, so arm it on the first interaction.
    const unlock = () => {
      void this.audio.unlock();
    };
    canvas.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    this.loadArea('village');
    this.setScene('title');
  }

  start(): void {
    this.lastFrame = performance.now();
    requestAnimationFrame(this.frame);
  }

  /**
   * Read-only snapshot for automated testing and bug reports.
   *
   * Exposed on `window.whatsOurs` by the entry point. It reads state and
   * changes nothing, so it cannot be used to cheat - it exists so a test can
   * assert "the quest advanced" instead of guessing from a screenshot.
   */
  get debugState(): {
    scene: Scene;
    area: AreaId;
    questStage: string;
    scoutsDriven: number;
    dialogueOpen: boolean;
    level: number;
    hp: number;
    playerX: number;
    playerY: number;
    enemiesAlive: number;
    nearestEnemy: { x: number; y: number; distance: number } | null;
  } {
    let nearest: { x: number; y: number; distance: number } | null = null;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const distance = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (!nearest || distance < nearest.distance) nearest = { x: enemy.x, y: enemy.y, distance };
    }
    return {
      scene: this.scene,
      area: this.world.def.id,
      questStage: this.progress.quest.stage,
      scoutsDriven: this.progress.quest.scoutsDriven,
      dialogueOpen: this.dialogue.active,
      level: this.progress.level,
      hp: this.progress.hp,
      playerX: this.player.x,
      playerY: this.player.y,
      enemiesAlive: this.enemies.filter((enemy) => !enemy.dead).length,
      nearestEnemy: nearest,
    };
  }

  // --- scene flow ----------------------------------------------------------

  private setScene(scene: Scene): void {
    this.scene = scene;
    this.inventoryOpen = false;
    if (scene !== 'playing') this.input.setButtons([]);
    if (scene === 'victory' || scene === 'defeat') this.endTimer = 0;
  }

  private newGame(): void {
    clearSave();
    this.progress = new Progress();
    this.effects.clear();
    this.loadArea('village');
    this.setScene('playing');
    this.pushHint('move', 'Drag the left half of the screen to move.', 6);
  }

  private continueGame(): void {
    const save = readSave();
    if (!save) {
      this.newGame();
      return;
    }
    this.progress = new Progress();
    this.progress.applySave(save);
    this.effects.clear();
    this.loadArea(save.area);
    const spot = this.world.findOpenSpot(save.x, save.y, this.player.radius);
    this.player.x = spot.x;
    this.player.y = spot.y;
    this.setScene('playing');
  }

  private save(): void {
    this.progress.area = this.world.def.id;
    writeSave(this.progress.toSave(this.player.x, this.player.y));
  }

  // --- area loading --------------------------------------------------------

  private loadArea(id: AreaId, from?: AreaId): void {
    const def = AREAS[id];
    this.world = new World(def, this.assets);
    this.progress.area = id;

    const entry = (from && def.entry[from]) || def.entry.default;
    const player = new Player(entry.tx * TILE + TILE / 2, entry.ty * TILE + TILE / 2, this.progress);
    const spot = this.world.findOpenSpot(player.x, player.y, player.radius);
    player.x = spot.x;
    player.y = spot.y;
    this.player = player;

    this.enemies = def.enemies.map((spawn) => {
      const enemy = new Enemy(spawn.kind, spawn.tx * TILE + TILE / 2, spawn.ty * TILE + TILE / 2, spawn.leash);
      const open = this.world.findOpenSpot(enemy.x, enemy.y, enemy.radius);
      enemy.x = open.x;
      enemy.y = open.y;
      return enemy;
    });

    this.npcs = def.npcs.map((spawn) => {
      const npc = new Npc(spawn.id, spawn.name, spawn.look, spawn.tx * TILE + TILE / 2, spawn.ty * TILE + TILE / 2, spawn.wander);
      const open = this.world.findOpenSpot(npc.x, npc.y, npc.radius);
      npc.x = open.x;
      npc.y = open.y;
      return npc;
    });

    this.pickups = def.pickups
      .map((spawn, i) => new Pickup(`${id}:${i}`, spawn.item, spawn.tx * TILE + TILE / 2, spawn.ty * TILE + TILE / 2))
      .filter((pickup) => !this.progress.takenPickups.has(pickup.id));

    this.projectiles = [];
    this.snapCamera();
  }

  private beginTransition(to: AreaId): void {
    if (this.transition) return;
    this.transition = { to, progress: 0, phase: 'out' };
  }

  // --- Arena hooks ---------------------------------------------------------

  onEnemyDefeated(enemy: Enemy): void {
    if (enemy.counted) return;
    enemy.counted = true;

    const levels = this.progress.addXp(enemy.stats.xp);
    this.effects.text(enemy.x, enemy.y - 44, `+${enemy.stats.xp} XP`, PALETTE.xp);
    if (levels > 0) {
      this.audio.play('levelup');
      this.effects.spawn('levelUp', this.player.x, this.player.y + 6, { overhead: false, duration: 0.9 });
      this.effects.text(this.player.x, this.player.y - 52, `Level ${this.progress.level}`, PALETTE.gold);
    }

    if (this.progress.recordScout()) {
      this.audio.play('questComplete');
      this.pushHint('return', 'The scouts are broken. Return to Elder Guabina.', 7);
    }

    // Save on every defeat, not just on objective completion: losing hard-won
    // progress to a closed tab is the worst thing a save system can do.
    this.save();
  }

  // --- frame ---------------------------------------------------------------

  private frame = (now: number): void => {
    // Clamp dt so a backgrounded tab cannot teleport entities through walls.
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    this.update(dt);
    // Music follows the scene every frame, so it also starts on the first
    // frame after the audio context is unlocked.
    this.updateMusic(dt);
    this.render();
    this.input.endFrame();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    switch (this.scene) {
      case 'title':
        this.updateMenu(titleButtons(this.viewport, readSave() !== null), (id) => {
          if (id === 'new') this.newGame();
          if (id === 'continue') this.continueGame();
        });
        break;
      case 'paused':
        if (this.input.wasPressed('pause')) this.setScene('playing');
        this.updateMenu(pauseButtons(this.viewport), (id) => {
          if (id === 'resume') this.setScene('playing');
          if (id === 'settings') this.setScene('settings');
          if (id === 'title') {
            this.save();
            this.setScene('title');
          }
        });
        break;
      case 'settings':
        this.updateMenu(settingsButtons(this.viewport), (id) => {
          if (id === 'music') {
            this.audio.musicVolume = stepVolume(this.audio.musicVolume);
          } else if (id === 'sfx') {
            this.audio.sfxVolume = stepVolume(this.audio.sfxVolume);
          } else if (id === 'mute') {
            this.audio.muted = !this.audio.muted;
          } else if (id === 'back') {
            this.setScene('paused');
          }
          this.audio.applyVolumes();
        });
        break;
      case 'victory':
      case 'defeat': {
        this.endTimer += dt;
        this.effects.update(dt);
        const victory = this.scene === 'victory';
        this.updateMenu(endButtons(this.viewport, victory), (id) => {
          if (id === 'title') this.setScene('title');
          if (id === 'continue') {
            this.player.resume();
            this.setScene('playing');
          }
          if (id === 'retry') this.respawn();
        });
        break;
      }
      case 'playing':
        this.updatePlaying(dt);
        break;
    }
  }

  private updateMenu(buttons: MenuButton[], onPick: (id: string) => void): void {
    this.menuButtons = buttons;

    // Enter activates the primary action, so every screen is reachable from a
    // keyboard as well as a thumb.
    if (this.input.wasPressed('interact')) {
      const primary = buttons.find((button) => button.primary && !button.disabled) ?? buttons[0];
      if (primary) {
        this.audio.play('uiClick');
        onPick(primary.id);
        return;
      }
    }

    const tap = this.input.consumeTap();
    if (!tap) return;
    const id = hitTest(buttons, tap);
    if (!id) return;
    this.audio.play('uiClick');
    onPick(id);
  }

  private updatePlaying(dt: number): void {
    this.progress.playtimeSeconds += dt;
    this.effects.update(dt);

    if (this.transition) {
      this.updateTransition(dt);
      return;
    }

    if (this.input.wasPressed('pause')) {
      this.setScene('paused');
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(dt);
      if (this.input.consumeTap() || this.input.wasPressed('interact')) {
        if (this.dialogue.advance() === 'end') this.finishConversation();
      }
      // The world holds still during a conversation, but keep NPCs breathing.
      for (const npc of this.npcs) npc.update(0, this.world);
      return;
    }

    if (this.input.wasPressed('inventory')) {
      this.inventoryOpen = !this.inventoryOpen;
      this.audio.play('uiClick');
    }
    if (this.inventoryOpen) {
      if (this.input.consumeTap()) this.inventoryOpen = false;
      return;
    }

    const nearby = this.nearestNpc();
    if (nearby && this.input.wasPressed('interact')) {
      nearby.lookAt(this.player.x, this.player.y);
      this.dialogue.open(conversationFor(nearby.id, nearby.name, this.progress));
      this.audio.play('uiClick');
      return;
    }
    // A tap on an empty part of the screen also talks, so the button is optional.
    if (nearby && this.input.consumeTap()) {
      nearby.lookAt(this.player.x, this.player.y);
      this.dialogue.open(conversationFor(nearby.id, nearby.name, this.progress));
      return;
    }

    this.player.update(dt, this.input, this);
    for (const enemy of this.enemies) enemy.update(dt, this);
    for (const npc of this.npcs) npc.update(dt, this.world);
    for (const pickup of this.pickups) pickup.update(dt, this);
    for (const bolt of this.projectiles) bolt.update(dt, this);

    this.enemies = this.enemies.filter((enemy) => !enemy.expired);
    this.projectiles = this.projectiles.filter((bolt) => bolt.alive);
    this.pickups = this.pickups.filter((pickup) => !pickup.taken);

    this.checkExits();
    this.updateHints();
    this.updateCamera(dt);

    if (this.hint) {
      this.hint.remaining -= dt;
      if (this.hint.remaining <= 0) this.hint = null;
    }

    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = AUTOSAVE_INTERVAL;
      this.save();
    }

    // endTimer measures how long an ending pose has been held, so it must only
    // be cleared while the player is neither defeated nor celebrating.
    if (this.player.dead) {
      this.endTimer += dt;
      if (this.endTimer > 1.8) this.setScene('defeat');
      return;
    }
    if (this.player.locked) {
      this.endTimer += dt;
      if (this.endTimer > 2.6) this.setScene('victory');
      return;
    }
    this.endTimer = 0;
  }

  private finishConversation(): void {
    const conversation = this.dialogue.close();
    if (!conversation) return;

    if (conversation.effect === 'acceptQuest' && this.progress.quest.stage === 'unmet') {
      this.progress.quest.stage = 'hunting';
      this.audio.play('questAccept');
      this.pushHint('north', 'Take the north path out of the village.', 7);
      this.save();
    }
    if (conversation.effect === 'completeQuest' && this.progress.quest.stage === 'return') {
      this.progress.quest.stage = 'complete';
      this.audio.play('questComplete');
      this.player.celebrate();
      this.endTimer = 0;
      this.save();
    }
  }

  private nearestNpc(): Npc | null {
    let best: Npc | null = null;
    let bestDist = INTERACT_RANGE;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  private checkExits(): void {
    if (this.player.locked || this.player.dead) return;
    const tx = this.player.x / TILE;
    const ty = this.player.y / TILE;
    for (const exit of this.world.def.exits) {
      if (tx >= exit.x0 && tx <= exit.x1 && ty >= exit.y0 && ty <= exit.y1) {
        this.beginTransition(exit.to);
        return;
      }
    }
  }

  private updateTransition(dt: number): void {
    const transition = this.transition;
    if (!transition) return;
    const speed = 2.6;
    if (transition.phase === 'out') {
      transition.progress += speed * dt;
      if (transition.progress >= 1) {
        transition.progress = 1;
        transition.phase = 'in';
        const from = this.world.def.id;
        this.loadArea(transition.to, from);
        this.save();
      }
    } else {
      transition.progress -= speed * dt;
      if (transition.progress <= 0) {
        this.transition = null;
        if (this.world.def.id === 'jungle') {
          this.pushHint('combat', 'Tap the club to swing. The wind button knocks them back.', 7);
        }
      }
    }
  }

  private updateHints(): void {
    if (this.progress.quest.stage === 'unmet' && !this.shownHints.has('elder')) {
      const elder = this.npcs.find((npc) => npc.id === 'elder');
      if (elder && Math.hypot(elder.x - this.player.x, elder.y - this.player.y) < 110) {
        this.pushHint('elder', 'Get close and tap Talk to speak with the elder.', 6);
      }
    }
    if (this.progress.stamina < 18 && !this.shownHints.has('stamina')) {
      this.pushHint('stamina', 'Swings and dodges cost stamina. It recovers when you stop swinging.', 6);
    }
  }

  private pushHint(id: string, message: string, seconds: number): void {
    if (this.shownHints.has(id)) return;
    this.shownHints.add(id);
    this.hint = { id, text: message, remaining: seconds };
  }

  private respawn(): void {
    this.progress.hp = this.progress.maxHp;
    this.progress.stamina = this.progress.maxStamina;
    this.effects.clear();
    this.loadArea('village');
    this.setScene('playing');
    this.save();
  }

  // --- camera and music ----------------------------------------------------

  private cameraTarget(): { x: number; y: number } {
    const viewW = this.viewport.viewWorldWidth;
    const viewH = this.viewport.viewWorldHeight;
    const maxX = Math.max(0, this.world.widthPx - viewW);
    const maxY = Math.max(0, this.world.heightPx - viewH);
    return {
      x: clamp(this.player.x - viewW / 2, 0, maxX),
      y: clamp(this.player.y - viewH / 2, 0, maxY),
    };
  }

  private snapCamera(): void {
    const target = this.cameraTarget();
    this.cameraX = target.x;
    this.cameraY = target.y;
  }

  private updateCamera(dt: number): void {
    const target = this.cameraTarget();
    // Critically damped follow: quick, but never snaps on a single fast step.
    const k = 1 - Math.exp(-11 * dt);
    this.cameraX += (target.x - this.cameraX) * k;
    this.cameraY += (target.y - this.cameraY) * k;
  }

  private updateMusic(dt: number): void {
    let track: MusicId;
    if (this.scene === 'title') track = 'menu';
    else if (this.scene === 'victory') track = 'victory';
    else if (this.scene === 'defeat') track = 'gameover';
    else {
      const threatened = this.enemies.some(
        (enemy) => !enemy.dead && Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) < 210,
      );
      // Hold combat music briefly after the last threat so it does not flicker.
      this.combatTimer = threatened ? 2.5 : Math.max(0, this.combatTimer - dt);
      track = this.combatTimer > 0 ? 'combat' : this.world.def.music;
    }
    this.audio.playMusic(track);
  }

  // --- rendering -----------------------------------------------------------

  private render(): void {
    const ctx = this.ctx;
    const vp = this.viewport;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.outline;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

    if (this.scene === 'title') {
      drawTitle(ctx, vp, this.menuButtons, this.elapsed);
      return;
    }

    this.renderWorld(ctx);

    const showEndOverlay = this.scene === 'victory' || this.scene === 'defeat';
    if (!showEndOverlay) {
      const live = this.scene === 'playing' && !this.dialogue.active && !this.inventoryOpen;
      const nearby = live ? this.nearestNpc() : null;
      this.hud.layout(vp, this.input, nearby !== null, live ? 'full' : 'minimal');
      this.hud.draw(
        ctx,
        vp,
        {
          progress: this.progress,
          areaName: this.world.def.name,
          abilityReady: 1 - this.player.abilityCooldown / BASE_STATS.abilityCooldown,
          interactLabel: nearby ? `Talk to ${nearby.name}` : null,
          inventoryOpen: this.inventoryOpen,
        },
        this.input,
        this.assets,
      );
      this.dialogue.draw(ctx, vp);
      this.drawHint(ctx);
    }

    if (this.scene === 'paused') drawPause(ctx, vp, this.menuButtons);
    if (this.scene === 'settings') {
      drawSettings(ctx, vp, this.menuButtons, {
        musicVolume: this.audio.musicVolume,
        sfxVolume: this.audio.sfxVolume,
        muted: this.audio.muted,
      });
    }
    if (showEndOverlay) {
      drawEnd(
        ctx,
        vp,
        this.menuButtons,
        {
          victory: this.scene === 'victory',
          level: this.progress.level,
          scoutsDriven: this.progress.quest.scoutsDriven,
          playtimeSeconds: this.progress.playtimeSeconds,
        },
        this.elapsed,
      );
    }

    if (this.transition) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, this.transition.progress));
      ctx.fillStyle = PALETTE.outline;
      ctx.fillRect(0, 0, vp.width, vp.height);
      ctx.restore();
    }
  }

  private renderWorld(ctx: CanvasRenderingContext2D): void {
    const vp = this.viewport;
    const shake = this.effects.shakeOffset;
    const camX = this.cameraX + shake.x;
    const camY = this.cameraY + shake.y;

    ctx.save();
    ctx.scale(vp.zoom, vp.zoom);
    ctx.translate(-camX, -camY);

    this.world.drawGround(ctx, camX, camY, vp.viewWorldWidth, vp.viewWorldHeight);
    this.effects.draw(ctx, false);

    // One painter's-algorithm pass over everything that stands on the ground.
    const cullTop = camY - 96;
    const cullBottom = camY + vp.viewWorldHeight + 96;
    const cullLeft = camX - 96;
    const cullRight = camX + vp.viewWorldWidth + 96;

    interface Drawable {
      y: number;
      draw(): void;
    }
    const drawables: Drawable[] = [];

    for (const prop of this.world.props) {
      if (prop.y < cullTop || prop.y > cullBottom + 64 || prop.x < cullLeft - 64 || prop.x > cullRight + 64) continue;
      drawables.push({
        y: prop.y,
        draw: () => {
          // A contact shadow stops trees and huts from looking pasted on.
          if (prop.collide) {
            ctx.save();
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = PALETTE.outline;
            ctx.beginPath();
            ctx.ellipse(prop.x, prop.y, prop.collide.rx * 1.05, prop.collide.ry * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.drawImage(prop.canvas, prop.x - prop.canvas.width / 2, prop.y - prop.canvas.height);
        },
      });
    }
    for (const pickup of this.pickups) {
      if (pickup.y < cullTop || pickup.y > cullBottom) continue;
      drawables.push({ y: pickup.y, draw: () => pickup.draw(ctx, this.assets) });
    }
    for (const npc of this.npcs) {
      if (npc.y < cullTop || npc.y > cullBottom) continue;
      drawables.push({ y: npc.y, draw: () => npc.draw(ctx, this.assets) });
    }
    for (const enemy of this.enemies) {
      if (enemy.y < cullTop || enemy.y > cullBottom) continue;
      // Fallen troops lie beneath anyone still standing.
      drawables.push({ y: enemy.dead ? enemy.y - 1000 : enemy.y, draw: () => enemy.draw(ctx, this.assets) });
    }
    drawables.push({ y: this.player.y, draw: () => this.player.draw(ctx, this.assets) });

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();

    for (const bolt of this.projectiles) bolt.draw(ctx, this.assets);
    this.effects.draw(ctx, true);
    this.effects.drawText(ctx, vp.uiScale / vp.zoom);

    ctx.restore();
  }

  private drawHint(ctx: CanvasRenderingContext2D): void {
    if (!this.hint) return;
    const vp = this.viewport;
    const s = vp.uiScale;
    const w = Math.min(330 * s, vp.width - 28 * s);
    const h = 44 * s;
    const rect = { x: (vp.width - w) / 2, y: vp.height * 0.16, w, h };

    ctx.save();
    // Fade the last half-second so hints leave quietly.
    ctx.globalAlpha = Math.min(1, this.hint.remaining / 0.6);
    panel(ctx, rect, s, 0.9);
    text(ctx, this.hint.text, rect.x + rect.w / 2, rect.y + rect.h / 2, 12 * s, {
      align: 'center',
      baseline: 'middle',
      color: PALETTE.uiText,
      outline: false,
      maxWidth: rect.w - 20 * s,
    });
    ctx.restore();
  }
}

/** Cycles a 0..1 volume in quarter steps, wrapping back to zero. */
function stepVolume(current: number): number {
  const next = Math.round(current * 4) / 4 + 0.25;
  return next > 1.001 ? 0 : next;
}
