/**
 * The running game: scene flow, level loading, objectives and rendering.
 */

import { PALETTE, TILE } from '../art/palette';
import type { GameAssets } from '../art/assets';
import type { CharacterSet } from '../art/procgen/character';
import { buildCharacter } from '../art/procgen/character';
import { AudioBus, type MusicId } from '../core/audio';
import { Input } from '../core/input';
import { Rng } from '../core/rng';
import { Viewport, clamp } from '../core/viewport';
import { Hud } from '../ui/hud';
import {
  drawLevelSelect,
  drawResults,
  drawShop,
  layoutLevelSelect,
  layoutResults,
  layoutShop,
  type LevelSelectView,
  type ResultsModel,
  type ShopView,
} from '../ui/menus';
import {
  DialogueBox,
  drawPause,
  drawSettings,
  drawTitle,
  pauseButtons,
  settingsButtons,
  titleButtons,
} from '../ui/screens';
import { hitTest, panel, text, type MenuButton } from '../ui/widgets';
import { createAds, type Ads } from '../store/ads';
import { createBilling, type Billing } from '../store/billing';
import { CATALOG, PRODUCT_IDS, findProduct } from '../store/catalog';
import { buildArea } from './arena';
import { findCosmetic, lookFor } from './cosmetics';
import { conversationFor } from './dialogue';
import { Effects } from './effects';
import { Enemy, Npc, Pickup, Player, Projectile, type Arena } from './entities';
import { ALL_LEVELS, REGIONS, objectiveText, totalEnemies, type EnemyGroup, type LevelDef } from './levels';
import { BASE_STATS, Progress, readSave, writeSave } from './progress';
import { Run } from './run';
import { World } from './world';

type Scene = 'title' | 'map' | 'playing' | 'paused' | 'settings' | 'results' | 'shop';
type Mode = 'campaign' | 'endless';

interface Hint {
  text: string;
  remaining: number;
}

/** Google's public test unit. Swap for a real one before release. */
const REWARDED_AD_UNIT = 'ca-app-pub-3940256099942544/5224354917';

const VILLAGERS = [
  { id: 'elder', look: 'elder', name: 'Elder Guabina', wander: 0 },
  { id: 'gatherer', look: 'gatherer', name: 'Yari', wander: 1.5 },
  { id: 'fisher', look: 'fisher', name: 'Bahari', wander: 1.2 },
  { id: 'child', look: 'child', name: 'Ciba', wander: 2 },
] as const;

export class Game implements Arena {
  readonly viewport: Viewport;
  readonly input: Input;
  readonly audio = new AudioBus();
  readonly effects: Effects;

  progress = new Progress();
  run: Run;
  world!: World;
  player!: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  npcs: Npc[] = [];
  pickups: Pickup[] = [];

  private billing: Billing;
  private ads: Ads;

  private scene: Scene = 'title';
  private mode: Mode = 'campaign';
  private level: LevelDef | null = null;
  private hud = new Hud();
  private dialogue = new DialogueBox();

  private menuButtons: MenuButton[] = [];
  private levelSelect: LevelSelectView | null = null;
  private shopView: ShopView | null = null;
  private results: ResultsModel | null = null;
  private regionIndex = 0;
  private scroll = 0;
  private shopNotice: string | null = null;
  private shopNoticeTimer = 0;
  private starReveal = 0;
  private busy = false;

  private cameraX = 0;
  private cameraY = 0;
  private elapsed = 0;
  private lastFrame = 0;
  private inventoryOpen = false;
  private hint: Hint | null = null;
  private hintQueue: string[] = [];
  private endTimer = 0;
  private combatTimer = 0;
  private endlessWave = 0;
  /** Guards the boss objective against a commander that never found a spawn. */
  private bossSpawned = false;
  private endlessTimer = 0;
  private ctx: CanvasRenderingContext2D;

  /** Built lazily per outfit; each set is ~100 frames of drawing. */
  private sheetCache = new Map<string, CharacterSet>();
  /** Reused draw slots, so a full scene does not allocate every frame. */
  private drawPool: Array<{ y: number; kind: number; index: number }> = [];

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

    const saved = readSave();
    if (saved) this.progress.applySave(saved);
    this.applySettings();
    this.run = new Run(null, this.progress);

    this.billing = createBilling(new Map(CATALOG.map((p) => [p.id, p.fallbackPrice])));
    this.ads = createAds({ rewardedUnitId: REWARDED_AD_UNIT, testing: true });
    void this.initStore();

    window.addEventListener('resize', () => this.viewport.resize());
    window.addEventListener('orientationchange', () => this.viewport.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.scene === 'playing') this.setScene('paused');
      // Silence everything while backgrounded rather than letting the loop run on.
      void this.audio.setSuspended(document.hidden);
    });

    // Android's hardware back button, when running inside Capacitor.
    const capacitorApp = (globalThis as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor?.Plugins
      ?.App as { addListener?: (event: string, cb: () => void) => void } | undefined;
    capacitorApp?.addListener?.('backButton', () => this.goBack());

    const unlock = () => void this.audio.unlock();
    canvas.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    // A quiet arena sits behind the menus so the screen is never empty.
    this.loadArena(ALL_LEVELS[0], true);
    this.setScene('title');
  }

  start(): void {
    this.lastFrame = performance.now();
    requestAnimationFrame(this.frame);
  }

  /**
   * One step back, wherever we are.
   *
   * Wired to Escape and to Android's hardware back button. Play's quality
   * guidelines expect back to move up a level rather than close the app, and
   * expect it never to strand the player in a screen with no way out.
   */
  goBack(): void {
    switch (this.scene) {
      case 'playing':
        this.setScene('paused');
        break;
      case 'paused':
        this.setScene('playing');
        break;
      case 'settings':
        this.setScene('paused');
        break;
      case 'shop':
      case 'results':
        this.setScene('map');
        break;
      case 'map':
        this.setScene('title');
        break;
      case 'title':
        break;
    }
  }

  private async initStore(): Promise<void> {
    try {
      await this.billing.init(PRODUCT_IDS);
      const owned = await this.billing.restore();
      this.progress.syncEntitlements(owned, (id) => findProduct(id)?.grants ?? []);
      this.save();
    } catch (error) {
      console.warn('[store] unavailable', error);
    }
    void this.ads.init();
  }

  private applySettings(): void {
    this.audio.musicVolume = this.progress.settings.music;
    this.audio.sfxVolume = this.progress.settings.sfx;
    this.audio.muted = this.progress.settings.muted;
    this.audio.applyVolumes();
  }

  private save(): void {
    writeSave(this.progress.toSave());
  }

  // --- scenes --------------------------------------------------------------

  private setScene(scene: Scene): void {
    this.scene = scene;
    this.inventoryOpen = false;
    this.scroll = 0;
    this.input.setMenuMode(scene !== 'playing');
    if (scene !== 'playing') this.input.setButtons([]);
  }

  private playerSheets(): CharacterSet {
    const id = this.progress.equipped;
    let sheets = this.sheetCache.get(id);
    if (!sheets) {
      sheets = buildCharacter(lookFor(id));
      this.sheetCache.set(id, sheets);
    }
    return sheets;
  }

  // --- level loading -------------------------------------------------------

  /**
   * Builds the arena and places everything in it.
   *
   * Spawn points come from the flood fill rather than from the level file, so a
   * generated layout can never strand an enemy behind rock and make a "defeat
   * them all" objective impossible.
   */
  private loadArena(level: LevelDef | null, backdropOnly = false): void {
    const seed = level ? level.seed : 90000 + Math.floor(this.endlessWave);
    const biome = level ? level.biome : 'camp';
    const size = level ? level.size : 'medium';
    const name = level ? level.name : 'Endless';
    const area = buildArea(level?.id ?? 'endless', name, biome, size, seed);

    this.world = new World(area, this.assets);
    this.effects.clear();
    this.projectiles = [];
    this.enemies = [];
    this.npcs = [];
    this.pickups = [];

    const startSpot = this.world.findOpenSpot(area.start.tx * TILE, area.start.ty * TILE, 8);
    this.player = new Player(startSpot.x, startSpot.y, this.run);
    this.snapCamera();
    if (backdropOnly) return;

    const rng = new Rng(seed ^ 0x9e37);
    const reachable = this.world.reachableTiles(startSpot.x, startSpot.y, 9);
    const taken: Array<{ x: number; y: number }> = [{ x: startSpot.x, y: startSpot.y }];

    const pick = (minFromPlayer: number, minApart: number): { x: number; y: number } | null => {
      for (let attempt = 0; attempt < 300; attempt++) {
        const index = reachable[rng.int(0, reachable.length - 1)];
        const spot = this.world.tileCentre(index);
        if (Math.hypot(spot.x - startSpot.x, spot.y - startSpot.y) < minFromPlayer) continue;
        if (taken.some((t) => Math.hypot(t.x - spot.x, t.y - spot.y) < minApart)) continue;
        taken.push(spot);
        return spot;
      }
      return null;
    };

    if (level) {
      for (const group of level.enemies) this.spawnGroup(group, level.tier, pick);
      for (const supply of level.pickups) {
        for (let i = 0; i < supply.count; i++) {
          const spot = pick(TILE * 3, TILE * 2);
          if (spot) this.pickups.push(new Pickup(`${level.id}:${supply.item}:${i}`, supply.item, spot.x, spot.y));
        }
      }
      this.bossSpawned = this.enemies.some((e) => e.isBoss);
      if (level.villagers) {
        for (const villager of VILLAGERS) {
          const spot = pick(TILE * 2, TILE * 2.5);
          if (spot) this.npcs.push(new Npc(villager.id, villager.name, villager.look, spot.x, spot.y, villager.wander));
        }
      }
      this.hintQueue = [...level.hints];
    } else {
      this.hintQueue = ['Survive as long as you can. Every fifth wave, the island gives something back.'];
    }
  }

  private spawnGroup(
    group: EnemyGroup,
    tier: number,
    pick: (minFromPlayer: number, minApart: number) => { x: number; y: number } | null,
  ): void {
    for (let i = 0; i < group.count; i++) {
      const spot = pick(TILE * (group.kind === 'commander' ? 9 : 7), TILE * 1.8);
      if (!spot) continue;
      this.enemies.push(new Enemy(group.kind, spot.x, spot.y, group.kind === 'commander' ? 5 : 3, tier));
    }
  }

  private startLevel(level: LevelDef | null): void {
    this.mode = level ? 'campaign' : 'endless';
    this.level = level;
    this.endlessWave = level ? 0 : 1;
    this.endlessTimer = 0;
    this.run = new Run(level, this.progress);
    this.loadArena(level);
    if (!level) this.releaseEndlessWave();
    this.endTimer = 0;
    this.hint = null;
    this.nextHint();
    this.setScene('playing');
  }

  private nextHint(): void {
    const next = this.hintQueue.shift();
    if (next) this.hint = { text: next, remaining: 6 };
  }

  // --- Arena hooks ---------------------------------------------------------

  onEnemyDefeated(enemy: Enemy): void {
    if (enemy.counted) return;
    enemy.counted = true;
    this.run.enemiesDefeated++;

    const levels = this.progress.addXp(enemy.stats.xp);
    this.effects.text(enemy.x, enemy.y - 44, `+${enemy.stats.xp} XP`, PALETTE.xp);
    if (levels > 0) {
      this.audio.play('levelup');
      this.effects.spawn('levelUp', this.player.x, this.player.y + 6, { overhead: false, duration: 0.9 });
      this.effects.text(this.player.x, this.player.y - 52, `Level ${this.progress.level}`, PALETTE.gold);
    }
  }

  // --- frame ---------------------------------------------------------------

  private frame = (now: number): void => {
    // Clamp dt so a backgrounded tab cannot teleport entities through walls.
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    this.update(dt);
    this.updateMusic(dt);
    this.render();
    this.input.endFrame();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    if (this.shopNoticeTimer > 0) {
      this.shopNoticeTimer -= dt;
      if (this.shopNoticeTimer <= 0) this.shopNotice = null;
    }

    switch (this.scene) {
      case 'title':
        this.updateMenu(titleButtons(this.viewport, this.progress.totalStars > 0), (id) => {
          if (id === 'new' || id === 'continue') this.setScene('map');
        });
        break;

      case 'map':
        this.updateLevelSelect();
        break;

      case 'shop':
        this.updateShop();
        break;

      case 'paused':
        if (this.input.wasPressed('pause')) {
          this.goBack();
          return;
        }
        this.updateMenu(pauseButtons(this.viewport), (id) => {
          if (id === 'resume') this.setScene('playing');
          if (id === 'settings') this.setScene('settings');
          if (id === 'restart') this.startLevel(this.level);
          if (id === 'title') {
            this.save();
            this.setScene('map');
          }
        });
        break;

      case 'settings':
        if (this.input.wasPressed('pause')) {
          this.goBack();
          return;
        }
        this.updateMenu(settingsButtons(this.viewport), (id) => {
          const settings = this.progress.settings;
          if (id === 'music') settings.music = stepVolume(settings.music);
          else if (id === 'sfx') settings.sfx = stepVolume(settings.sfx);
          else if (id === 'mute') settings.muted = !settings.muted;
          else if (id === 'back') this.setScene('paused');
          this.applySettings();
          this.save();
        });
        break;

      case 'results':
        this.starReveal += dt;
        this.effects.update(dt);
        if (this.input.wasPressed('pause')) {
          this.goBack();
          return;
        }
        this.updateResults();
        break;

      case 'playing':
        this.updatePlaying(dt);
        break;
    }
  }

  private updateMenu(buttons: MenuButton[], onPick: (id: string) => void): void {
    this.menuButtons = buttons;
    if (this.input.wasPressed('interact')) {
      const primary = buttons.find((b) => b.primary && !b.disabled) ?? buttons[0];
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

  private updateLevelSelect(): void {
    this.scroll += this.input.consumeScroll();
    const view = layoutLevelSelect(this.viewport, this.progress, this.regionIndex, this.scroll);
    this.scroll = -Math.max(0, Math.min(view.maxScroll, -this.scroll));
    this.levelSelect = view;
    this.menuButtons = view.buttons;

    if (this.input.wasPressed('pause')) {
      this.goBack();
      return;
    }
    const tap = this.input.consumeTap();
    if (!tap) return;
    const id = hitTest(view.buttons, tap);
    if (!id) return;
    this.audio.play('uiClick');

    if (id.startsWith('region:')) {
      this.regionIndex = Number(id.split(':')[1]);
      this.scroll = 0;
      return;
    }
    if (id.startsWith('level:')) {
      const level = ALL_LEVELS.find((l) => l.id === id.slice('level:'.length));
      if (level && this.progress.isLevelUnlocked(level.id)) this.startLevel(level);
      return;
    }
    if (id === 'shop') this.setScene('shop');
    if (id === 'endless' && this.progress.endlessUnlocked) this.startLevel(null);
    if (id === 'title') this.setScene('title');
  }

  private updateShop(): void {
    this.scroll += this.input.consumeScroll();
    const view = layoutShop(this.viewport, this.progress, this.billing.prices(), this.scroll);
    this.scroll = -Math.max(0, Math.min(view.maxScroll, -this.scroll));
    this.shopView = view;
    this.menuButtons = view.buttons;

    if (this.input.wasPressed('pause')) {
      this.goBack();
      return;
    }
    const tap = this.input.consumeTap();
    if (!tap || this.busy) return;
    const id = hitTest(view.buttons, tap);
    if (!id) return;
    this.audio.play('uiClick');

    if (id === 'back') {
      this.setScene('map');
      return;
    }
    if (id === 'restore') {
      void this.restorePurchases();
      return;
    }
    if (id.startsWith('buy:')) {
      void this.purchase(id.slice('buy:'.length));
      return;
    }
    if (id.startsWith('cosmetic:')) {
      this.handleCosmetic(id.slice('cosmetic:'.length));
    }
  }

  private handleCosmetic(cosmeticId: string): void {
    const cosmetic = findCosmetic(cosmeticId);
    if (this.progress.isCosmeticUnlocked(cosmetic)) {
      this.progress.equip(cosmetic.id);
      this.notify(`Wearing ${cosmetic.name}`);
      this.save();
      return;
    }
    if (cosmetic.unlock.kind === 'shells') {
      if (this.progress.buyCosmetic(cosmetic)) {
        this.progress.equip(cosmetic.id);
        this.notify(`${cosmetic.name} unlocked`);
        this.save();
      } else {
        this.notify(`Not enough shells — you need ${cosmetic.unlock.shells}.`);
      }
      return;
    }
    if (cosmetic.unlock.kind === 'stars') {
      this.notify(`Earn ${cosmetic.unlock.stars} stars to unlock this.`);
      return;
    }
    if (cosmetic.unlock.kind === 'entitlement') void this.purchase(cosmetic.unlock.id);
  }

  private async purchase(productId: string): Promise<void> {
    const product = findProduct(productId);
    if (!product) return;
    this.busy = true;
    this.notify('Contacting the store…', 30);
    try {
      const result = await this.billing.purchase(productId);
      if (result.status === 'owned') {
        this.progress.grant(product.grants);
        this.save();
        this.notify(`${product.title} unlocked. Thank you.`);
      } else if (result.status === 'cancelled') {
        this.notify('Purchase cancelled.');
      } else if (result.status === 'pending') {
        this.notify('Purchase pending. It will unlock once it clears.');
      } else {
        this.notify(result.message ?? 'The store is unavailable right now.');
      }
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Purchase failed.');
    } finally {
      this.busy = false;
    }
  }

  private async restorePurchases(): Promise<void> {
    this.busy = true;
    this.notify('Restoring…', 30);
    try {
      const owned = await this.billing.restore();
      this.progress.syncEntitlements(owned, (id) => findProduct(id)?.grants ?? []);
      this.save();
      this.notify(owned.length > 0 ? `Restored ${owned.length} purchase(s).` : 'No purchases found on this account.');
    } catch {
      this.notify('Could not reach the store.');
    } finally {
      this.busy = false;
    }
  }

  private notify(message: string, seconds = 4): void {
    this.shopNotice = message;
    this.shopNoticeTimer = seconds;
  }

  // --- playing -------------------------------------------------------------

  private updatePlaying(dt: number): void {
    this.progress.playtimeSeconds += dt;
    this.run.elapsed += dt;
    this.effects.update(dt);

    if (this.input.wasPressed('pause')) {
      this.setScene('paused');
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(dt);
      if (this.input.consumeTap() || this.input.wasPressed('interact')) {
        if (this.dialogue.advance() === 'end') this.dialogue.close();
      }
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
    if (nearby && (this.input.wasPressed('interact') || this.input.consumeTap())) {
      nearby.lookAt(this.player.x, this.player.y);
      this.dialogue.open(conversationFor(nearby.id, nearby.name, this.progress));
      return;
    }

    this.player.update(dt, this.input, this);
    for (const enemy of this.enemies) enemy.update(dt, this);
    for (const npc of this.npcs) npc.update(dt, this.world);
    for (const pickup of this.pickups) pickup.update(dt, this);
    for (const bolt of this.projectiles) bolt.update(dt, this);

    this.enemies = this.enemies.filter((e) => !e.expired);
    this.projectiles = this.projectiles.filter((b) => b.alive);
    this.pickups = this.pickups.filter((p) => !p.taken);

    this.releaseWaves(dt);
    this.updateCamera(dt);

    if (this.hint) {
      this.hint.remaining -= dt;
      if (this.hint.remaining <= 0) {
        this.hint = null;
        this.nextHint();
      }
    }

    if (this.player.dead) {
      this.endTimer += dt;
      if (this.endTimer > 1.6) this.finishLevel(false);
      return;
    }
    if (this.run.complete) {
      this.endTimer += dt;
      if (this.endTimer > 2.2) this.finishLevel(true);
      return;
    }
    this.endTimer = 0;
    this.checkObjective();
  }

  /** Timed reinforcements for survive levels, and the endless ladder. */
  private releaseWaves(dt: number): void {
    if (this.mode === 'endless') {
      this.endlessTimer -= dt;
      const cleared = this.enemies.every((e) => e.dead);
      if (cleared || this.endlessTimer <= 0) {
        this.endlessWave++;
        this.releaseEndlessWave();
      }
      return;
    }
    const level = this.level;
    if (!level) return;
    while (this.run.wavesReleased < level.waves.length && level.waves[this.run.wavesReleased].at <= this.run.elapsed) {
      const wave = level.waves[this.run.wavesReleased];
      this.run.wavesReleased++;
      for (const group of wave.groups) {
        this.spawnAwayFromPlayer(group, level.tier, level.seed ^ (this.run.wavesReleased * 7919));
      }
      this.effects.text(this.player.x, this.player.y - 60, 'More coming', PALETTE.danger);
      this.audio.play('enemyAttack');
    }
  }

  private releaseEndlessWave(): void {
    const wave = this.endlessWave;
    // Ramp: more bodies, then harder bodies, with a commander every fifth wave.
    const tier = 1 + Math.floor(wave / 4) * 0.5;
    const soldiers = 2 + Math.floor(wave * 0.7);
    const archers = Math.floor(wave / 3);
    this.spawnAwayFromPlayer({ kind: 'soldier', count: soldiers }, tier, wave * 104729 + 1);
    if (archers > 0) this.spawnAwayFromPlayer({ kind: 'crossbowman', count: archers }, tier, wave * 104729 + 2);
    if (wave % 5 === 0) this.spawnAwayFromPlayer({ kind: 'commander', count: 1 }, tier, wave * 104729 + 3);
    this.endlessTimer = 26;
    this.effects.text(this.player.x, this.player.y - 60, `Wave ${wave}`, PALETTE.gold);
  }

  private spawnAwayFromPlayer(group: EnemyGroup, tier: number, seed: number): void {
    const reachable = this.world.reachableTiles(this.player.x, this.player.y, 9);
    if (reachable.length === 0) return;
    const rng = new Rng(seed ^ group.count);
    for (let i = 0; i < group.count; i++) {
      for (let attempt = 0; attempt < 120; attempt++) {
        const spot = this.world.tileCentre(reachable[rng.int(0, reachable.length - 1)]);
        // Far enough not to appear on top of the player, close enough to matter.
        const d = Math.hypot(spot.x - this.player.x, spot.y - this.player.y);
        if (d < TILE * 7 || d > TILE * 18) continue;
        this.enemies.push(new Enemy(group.kind, spot.x, spot.y, 3, tier));
        break;
      }
    }
  }

  private checkObjective(): void {
    const level = this.level;
    if (!level) return;
    const objective = level.objective;
    let done = false;

    switch (objective.kind) {
      case 'clear':
        done = this.run.wavesReleased >= level.waves.length && this.enemies.every((e) => e.dead);
        break;
      case 'boss':
        done = this.bossSpawned && this.enemies.filter((e) => e.isBoss).every((e) => e.dead);
        break;
      case 'survive':
        done = this.run.elapsed >= objective.seconds;
        break;
      case 'collect':
        done = this.run.count(objective.item) >= objective.count;
        break;
    }

    if (!done) return;
    this.run.complete = true;
    this.player.celebrate();
    this.audio.play('questComplete');
    this.endTimer = 0;
  }

  private finishLevel(victory: boolean): void {
    const level = this.level;
    this.starReveal = 0;

    if (this.mode === 'endless') {
      const reached = Math.max(0, this.endlessWave - 1);
      const best = Math.max(this.progress.endlessBestWave, reached);
      const shells = reached * 8;
      this.progress.endlessBestWave = best;
      this.progress.shells += shells;
      this.save();
      this.results = {
        levelName: 'Endless',
        victory: false,
        stars: 0,
        newStars: 0,
        seconds: this.run.elapsed,
        parSeconds: 0,
        shellsEarned: shells,
        levelsGained: 0,
        canRevive: false,
        hasNext: false,
        endlessWave: reached,
        endlessBest: best,
      };
      this.setScene('results');
      return;
    }

    if (!level) return;
    const stars = victory ? this.run.stars() : 0;
    const gained = victory ? this.progress.applyResult(level, stars, this.run.elapsed) : { newStars: 0, shells: 0 };
    this.save();

    this.results = {
      levelName: level.name,
      victory,
      stars,
      newStars: gained.newStars,
      seconds: this.run.elapsed,
      parSeconds: level.parSeconds,
      shellsEarned: gained.shells,
      levelsGained: 0,
      canRevive: !victory && this.run.revives < 1 && this.ads.isReady('revive'),
      hasNext: this.nextLevel() !== null,
    };
    this.audio.play(victory ? 'questComplete' : 'defeat');
    this.setScene('results');
  }

  private nextLevel(): LevelDef | null {
    const level = this.level;
    if (!level) return null;
    const region = REGIONS.find((r) => r.id === level.region);
    if (!region) return null;
    const index = region.levels.findIndex((l) => l.id === level.id);
    const next = region.levels[index + 1];
    if (next) return next;
    const regionIndex = REGIONS.indexOf(region);
    const following = REGIONS[regionIndex + 1];
    if (following && this.progress.ownsRegion(following.id)) return following.levels[0];
    return null;
  }

  private updateResults(): void {
    const model = this.results;
    if (!model) return;
    const buttons = layoutResults(this.viewport, model);
    this.updateMenu(buttons, (id) => {
      if (id === 'retry') this.startLevel(this.level);
      if (id === 'map') this.setScene('map');
      if (id === 'next') {
        const next = this.nextLevel();
        if (next) this.startLevel(next);
        else this.setScene('map');
      }
      if (id === 'revive') void this.watchAdAndRevive();
    });
  }

  private async watchAdAndRevive(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const earned = await this.ads.show('revive');
      if (!earned) {
        this.notify('No reward this time — the ad did not finish.');
        return;
      }
      this.run.revive();
      this.player.standAgain(this.run);
      this.endTimer = 0;
      this.effects.spawn('heal', this.player.x, this.player.y - 10);
      this.setScene('playing');
    } finally {
      this.busy = false;
    }
  }

  private nearestNpc(): Npc | null {
    let best: Npc | null = null;
    let bestDist = 38;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  // --- camera and music ----------------------------------------------------

  private cameraTarget(): { x: number; y: number } {
    const viewW = this.viewport.viewWorldWidth;
    const viewH = this.viewport.viewWorldHeight;
    return {
      x: clamp(this.player.x - viewW / 2, 0, Math.max(0, this.world.widthPx - viewW)),
      y: clamp(this.player.y - viewH / 2, 0, Math.max(0, this.world.heightPx - viewH)),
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
    if (this.scene === 'title' || this.scene === 'map' || this.scene === 'shop') track = 'menu';
    else if (this.scene === 'results') track = this.results?.victory ? 'victory' : 'gameover';
    else {
      const threatened = this.enemies.some(
        (e) => !e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 220,
      );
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

    if (this.scene === 'map' || this.scene === 'shop') {
      // The live arena, blurred behind a scrim, keeps the menus in the world.
      this.renderWorld(ctx);
      ctx.save();
      ctx.fillStyle = 'rgba(13, 31, 38, 0.86)';
      ctx.fillRect(0, 0, vp.width, vp.height);
      ctx.restore();
      if (this.scene === 'map' && this.levelSelect) {
        drawLevelSelect(ctx, vp, this.levelSelect, this.progress, this.assets);
      }
      if (this.scene === 'shop' && this.shopView) {
        drawShop(ctx, vp, this.shopView, this.progress, this.assets, this.billing.label, this.shopNotice);
      }
      return;
    }

    this.renderWorld(ctx);

    const overlay = this.scene === 'results';
    if (!overlay) {
      const live = this.scene === 'playing' && !this.dialogue.active && !this.inventoryOpen;
      const nearby = live ? this.nearestNpc() : null;
      this.hud.layout(vp, this.input, nearby !== null, live ? 'full' : 'minimal');
      const boss = this.enemies.find((e) => e.isBoss && !e.dead);
      this.hud.draw(
        ctx,
        vp,
        {
          run: this.run,
          progress: this.progress,
          areaName: this.world.def.name,
          objective: this.objectiveLine(),
          abilityReady: 1 - this.player.abilityCooldown / BASE_STATS.abilityCooldown,
          interactLabel: nearby ? `Talk to ${nearby.name}` : null,
          inventoryOpen: this.inventoryOpen,
          boss: boss ? { name: 'Expedition Commander', fraction: boss.healthFraction } : null,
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
        musicVolume: this.progress.settings.music,
        sfxVolume: this.progress.settings.sfx,
        muted: this.progress.settings.muted,
      });
    }
    if (this.scene === 'results' && this.results) {
      drawResults(ctx, vp, this.menuButtons, this.results, this.starReveal);
    }
  }

  private objectiveLine(): string {
    if (this.mode === 'endless') return `Wave ${this.endlessWave}  ·  best ${this.progress.endlessBestWave}`;
    const level = this.level;
    if (!level) return '';
    switch (level.objective.kind) {
      case 'clear':
        return `Drive them out  ${this.run.enemiesDefeated}/${totalEnemies(level)}`;
      case 'collect':
        return objectiveText(level, this.run.count(level.objective.item));
      case 'survive':
        return objectiveText(level, this.run.elapsed);
      default:
        return objectiveText(level, 0);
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

    // One painter's pass over everything standing on the ground. Slots are
    // pooled because this runs every frame with a few hundred entries.
    const top = camY - 120;
    const bottom = camY + vp.viewWorldHeight + 120;
    const left = camX - 120;
    const right = camX + vp.viewWorldWidth + 120;
    let count = 0;
    const push = (y: number, kind: number, index: number) => {
      const slot = this.drawPool[count];
      if (slot) {
        slot.y = y;
        slot.kind = kind;
        slot.index = index;
      } else {
        this.drawPool.push({ y, kind, index });
      }
      count++;
    };

    const props = this.world.props;
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (prop.y < top || prop.y > bottom + 96 || prop.x < left - 96 || prop.x > right + 96) continue;
      push(prop.y, 0, i);
    }
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.y >= top && p.y <= bottom) push(p.y, 1, i);
    }
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.y >= top && n.y <= bottom) push(n.y, 2, i);
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.y < top || e.y > bottom) continue;
      // Fallen troops lie beneath anyone still standing.
      push(e.dead ? e.y - 10000 : e.y, 3, i);
    }
    push(this.player.y, 4, 0);

    const order = this.drawPool.slice(0, count);
    order.sort((a, b) => a.y - b.y);

    const sheets = this.playerSheets();
    for (const slot of order) {
      switch (slot.kind) {
        case 0: {
          const prop = props[slot.index];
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
          break;
        }
        case 1:
          this.pickups[slot.index].draw(ctx, this.assets);
          break;
        case 2:
          this.npcs[slot.index].draw(ctx, this.assets);
          break;
        case 3:
          this.enemies[slot.index].draw(ctx, this.assets);
          break;
        default:
          this.player.draw(ctx, this.assets, sheets);
      }
    }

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

  // --- testing surface -----------------------------------------------------

  /**
   * Read-only snapshot for automated testing and bug reports.
   *
   * Exposed on `window.whatsOurs` by the entry point. It reads state and
   * changes nothing, so it cannot be used to cheat — it exists so a test can
   * assert "the level completed" instead of guessing from a screenshot.
   */
  get debugState(): Record<string, unknown> {
    let nearest: { x: number; y: number; distance: number } | null = null;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const distance = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (!nearest || distance < nearest.distance) nearest = { x: enemy.x, y: enemy.y, distance };
    }
    // Nearest first, so a test can pick the closest of a given kind cheaply.
    const pickups = this.pickups
      .map((p) => ({ x: p.x, y: p.y, item: p.item as string, distance: Math.hypot(p.x - this.player.x, p.y - this.player.y) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 24);

    return {
      scene: this.scene,
      mode: this.mode,
      levelId: this.level?.id ?? null,
      objective: this.objectiveLine(),
      complete: this.run.complete,
      stars: this.results?.stars ?? 0,
      totalStars: this.progress.totalStars,
      shells: this.progress.shells,
      entitlements: [...this.progress.entitlements],
      equipped: this.progress.equipped,
      endlessWave: this.endlessWave,
      hp: this.run.hp,
      maxHp: this.run.maxHp,
      level: this.progress.level,
      dialogueOpen: this.dialogue.active,
      playerX: this.player.x,
      playerY: this.player.y,
      enemiesAlive: this.enemies.filter((e) => !e.dead).length,
      nearestEnemy: nearest,
      pickups,
      nearestPickup: pickups[0] ?? null,
      playableLevels: ALL_LEVELS.filter((l) => this.progress.isLevelUnlocked(l.id)).map((l) => l.id),
      bossAlive: this.enemies.some((e) => e.isBoss && !e.dead),
      bossPhase: this.enemies.find((e) => e.isBoss && !e.dead)?.phase ?? null,
      boss: (() => {
        const boss = this.enemies.find((e) => e.isBoss && !e.dead);
        return boss ? { x: boss.x, y: boss.y, health: boss.healthFraction } : null;
      })(),
      billing: this.billing.label,
    };
  }

  /**
   * Test hook: jump straight to a level without walking the menus.
   *
   * It deliberately still refuses a region the player has not bought. Skipping
   * the level order is a testing convenience; skipping the paywall would make
   * this hook a way to unlock paid content from a console.
   */
  debugStartLevel(levelId: string | null): boolean {
    if (levelId === null) {
      this.startLevel(null);
      return true;
    }
    const level = ALL_LEVELS.find((l) => l.id === levelId);
    if (!level || !this.progress.ownsRegion(level.region)) return false;
    this.startLevel(level);
    return true;
  }

  /** Test hook: open a menu screen directly. Grants nothing. */
  debugOpenMenu(scene: 'title' | 'map' | 'shop'): void {
    this.setScene(scene);
  }
}

/** Cycles a 0..1 volume in quarter steps, wrapping back to zero. */
function stepVolume(current: number): number {
  const next = Math.round(current * 4) / 4 + 0.25;
  return next > 1.001 ? 0 : next;
}
