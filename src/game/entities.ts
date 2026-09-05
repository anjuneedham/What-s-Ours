/**
 * Actors: the player, expedition troops, their bolts, pickups and villagers.
 *
 * Combat is deliberately simple and readable on a phone: a directional arc for
 * melee, clear wind-ups on enemy attacks, and generous i-frames on the dodge.
 */

import { drawFrame } from '../art/draw';
import { PALETTE, TILE } from '../art/palette';
import type { GameAssets } from '../art/assets';
import type { CastId } from '../art/procgen/cast';
import type { AnimName, CharacterSet, Dir } from '../art/procgen/character';
import { ANIM_FRAMES } from '../art/procgen/character';
import type { ItemKind } from '../art/procgen/items';
import type { AudioBus } from '../core/audio';
import type { Input } from '../core/input';
import type { EnemyKind } from './levels';
import type { Effects } from './effects';
import { BASE_STATS, type Progress } from './progress';
import type { Run } from './run';
import type { World } from './world';

export type Facing = 'down' | 'up' | 'left' | 'right';

const FACING_VEC: Record<Facing, { x: number; y: number }> = {
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** Seconds per frame, per animation. */
const ANIM_SPEED: Record<AnimName, number> = {
  idle: 0.16,
  walk: 0.085,
  attack: 0.07,
  hurt: 0.06,
  death: 0.12,
  victory: 0.14,
};

const LOOPING: ReadonlySet<AnimName> = new Set<AnimName>(['idle', 'walk']);

/** Everything an actor needs from the running game, without importing it. */
export interface Arena {
  world: World;
  effects: Effects;
  audio: AudioBus;
  /** Volatile state for this attempt: health, stamina, what has been gathered. */
  run: Run;
  /** Persistent state: meta level and XP. */
  progress: Progress;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  onEnemyDefeated(enemy: Enemy): void;
}

function facingFrom(dx: number, dy: number, fallback: Facing): Facing {
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

function inArc(
  fromX: number,
  fromY: number,
  facing: Facing,
  targetX: number,
  targetY: number,
  range: number,
  halfAngle: number,
): boolean {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  if (d < 2) return true;
  const v = FACING_VEC[facing];
  return (dx / d) * v.x + (dy / d) * v.y >= Math.cos(halfAngle);
}

// --- shared actor ----------------------------------------------------------

abstract class Actor {
  x: number;
  y: number;
  radius = 8;
  hp = 1;
  maxHp = 1;
  facing: Facing = 'down';
  anim: AnimName = 'idle';
  animTime = 0;
  /** Knockback velocity, decayed each frame. */
  vx = 0;
  vy = 0;
  hurtFlash = 0;
  dead = false;
  /** Time spent in the death animation, for the fade-out. */
  deadTime = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  protected setAnim(anim: AnimName): void {
    if (this.anim === anim) return;
    this.anim = anim;
    this.animTime = 0;
  }

  /** True once a one-shot animation has played its last frame. */
  protected animFinished(): boolean {
    return !LOOPING.has(this.anim) && this.animTime >= ANIM_SPEED[this.anim] * ANIM_FRAMES[this.anim];
  }

  protected frameIndex(): number {
    const count = ANIM_FRAMES[this.anim];
    const raw = Math.floor(this.animTime / ANIM_SPEED[this.anim]);
    return LOOPING.has(this.anim) ? raw % count : Math.min(count - 1, raw);
  }

  protected applyKnockback(world: World, dt: number): void {
    if (this.vx === 0 && this.vy === 0) return;
    world.moveWithCollision(this, this.vx * dt, this.vy * dt);
    const decay = Math.exp(-9 * dt);
    this.vx *= decay;
    this.vy *= decay;
    if (Math.hypot(this.vx, this.vy) < 4) {
      this.vx = 0;
      this.vy = 0;
    }
  }

  knockBack(fromX: number, fromY: number, force: number): void {
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    this.vx += (dx / d) * force;
    this.vy += (dy / d) * force;
  }

  protected drawSprite(ctx: CanvasRenderingContext2D, set: CharacterSet, alpha = 1): void {
    const dir: Dir = this.facing === 'up' ? 'up' : this.facing === 'down' ? 'down' : 'side';
    const frames = set[this.anim][dir];
    const flip = this.facing === 'left';
    const index = this.frameIndex();

    // Contact shadow, drawn here rather than baked into the sprite so it can
    // react to the ground and stay consistent across every character.
    ctx.save();
    ctx.globalAlpha = 0.28 * alpha;
    ctx.fillStyle = PALETTE.outline;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 1, this.radius * 0.95, this.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = alpha;
    drawFrame(ctx, frames, index, this.x, this.y + 2, 1, flip);
    if (this.hurtFlash > 0) {
      // Additive re-draw is a cheap, allocation-free hit flash.
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, this.hurtFlash) * 0.85 * alpha;
      drawFrame(ctx, frames, index, this.x, this.y + 2, 1, flip);
    }
    ctx.restore();
  }
}

// --- player ----------------------------------------------------------------

const PLAYER_SPEED = 96;
const DODGE_SPEED = 250;
const DODGE_TIME = 0.3;
const ATTACK_TIME = ANIM_SPEED.attack * ANIM_FRAMES.attack;
const ATTACK_HIT_START = 0.13;
const ATTACK_HIT_END = 0.26;
const ATTACK_RANGE = 32;
const ATTACK_ARC = Math.PI * 0.42;
const ABILITY_RADIUS = 92;

export class Player extends Actor {
  attackTimer = 0;
  attackCooldown = 0;
  private hitApplied = false;
  dodgeTimer = 0;
  invulnTimer = 0;
  abilityCooldown = 0;
  /** Set when the player dies or the quest is won; suspends control. */
  locked = false;
  private stepTimer = 0;
  private dodgeDirX = 0;
  private dodgeDirY = 0;

  constructor(x: number, y: number, run: Run) {
    super(x, y);
    this.radius = 8;
    this.maxHp = run.maxHp;
    this.hp = run.hp;
  }

  get busy(): boolean {
    return this.attackTimer > 0 || this.dodgeTimer > 0;
  }

  update(dt: number, input: Input, arena: Arena): void {
    const { world, run } = arena;
    this.maxHp = run.maxHp;
    this.hp = run.hp;

    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 5);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    this.animTime += dt;

    if (this.dead) {
      this.deadTime += dt;
      this.setAnim('death');
      return;
    }

    if (this.locked) {
      this.setAnim('victory');
      this.applyKnockback(world, dt);
      return;
    }

    // Stamina recovers except while mid-attack.
    if (this.attackTimer <= 0) {
      run.stamina = Math.min(run.maxStamina, run.stamina + BASE_STATS.staminaRegen * dt);
    }

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      world.moveWithCollision(this, this.dodgeDirX * DODGE_SPEED * dt, this.dodgeDirY * DODGE_SPEED * dt);
      if (this.dodgeTimer <= 0) this.setAnim('idle');
      return;
    }

    if (this.attackTimer > 0) {
      const before = this.attackTimer;
      this.attackTimer -= dt;
      const elapsed = ATTACK_TIME - before;
      if (!this.hitApplied && elapsed >= ATTACK_HIT_START && elapsed <= ATTACK_HIT_END) {
        this.hitApplied = true;
        this.strike(arena);
      }
      if (this.attackTimer <= 0) this.setAnim('idle');
      this.applyKnockback(world, dt);
      return;
    }

    // --- free movement ---
    let dx = input.moveX;
    let dy = input.moveY;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }

    if (input.wasPressed('attack') && this.attackCooldown <= 0 && run.stamina >= BASE_STATS.attackCost) {
      run.stamina -= BASE_STATS.attackCost;
      this.attackTimer = ATTACK_TIME;
      this.attackCooldown = ATTACK_TIME + 0.1;
      this.hitApplied = false;
      this.facing = facingFrom(dx, dy, this.facing);
      this.setAnim('attack');
      arena.audio.play('attack');
      const v = FACING_VEC[this.facing];
      arena.effects.spawn('slash', this.x + v.x * 16, this.y + v.y * 12 - 8, {
        rotation: Math.atan2(v.y, v.x),
        scale: 0.75,
      });
      return;
    }

    if (input.wasPressed('dodge') && run.stamina >= BASE_STATS.dodgeCost) {
      run.stamina -= BASE_STATS.dodgeCost;
      const v = FACING_VEC[this.facing];
      this.dodgeDirX = len > 0.1 ? dx : v.x;
      this.dodgeDirY = len > 0.1 ? dy : v.y;
      this.dodgeTimer = DODGE_TIME;
      this.invulnTimer = 0.26;
      this.setAnim('walk');
      arena.audio.play('dodge');
      arena.effects.spawn('dust', this.x, this.y, { overhead: false });
      return;
    }

    if (input.wasPressed('ability') && this.abilityCooldown <= 0 && run.stamina >= BASE_STATS.abilityCost) {
      run.stamina -= BASE_STATS.abilityCost;
      this.abilityCooldown = BASE_STATS.abilityCooldown;
      this.castTurningWind(arena);
      return;
    }

    if (len > 0.05) {
      this.facing = facingFrom(dx, dy, this.facing);
      world.moveWithCollision(this, dx * PLAYER_SPEED * dt, dy * PLAYER_SPEED * dt);
      this.setAnim('walk');
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.32;
        arena.audio.play('step');
      }
    } else {
      this.setAnim('idle');
    }

    this.applyKnockback(world, dt);
  }

  private strike(arena: Arena): void {
    let connected = false;
    for (const enemy of arena.enemies) {
      if (enemy.dead) continue;
      if (!inArc(this.x, this.y, this.facing, enemy.x, enemy.y, ATTACK_RANGE + enemy.radius, ATTACK_ARC)) continue;
      enemy.takeDamage(arena.run.attackDamage, this.x, this.y, 180, arena);
      connected = true;
    }
    if (connected) {
      arena.audio.play('hit');
      arena.effects.shake(3);
    }
  }

  /** The Turning Wind: a burst of storm air that throws everything nearby back. */
  private castTurningWind(arena: Arena): void {
    arena.audio.play('ability');
    // The generated ring tops out at ~62px, so scale it to the real radius.
    arena.effects.spawn('wind', this.x, this.y - 6, { scale: ABILITY_RADIUS / 62, duration: 0.5 });
    arena.effects.shake(5);
    const damage = Math.round(arena.run.attackDamage * 1.35);
    for (const enemy of arena.enemies) {
      if (enemy.dead) continue;
      if (Math.hypot(enemy.x - this.x, enemy.y - this.y) > ABILITY_RADIUS) continue;
      enemy.takeDamage(damage, this.x, this.y, 340, arena);
    }
    // The gust also sweeps bolts out of the air.
    for (const bolt of arena.projectiles) bolt.alive = bolt.alive && Math.hypot(bolt.x - this.x, bolt.y - this.y) > ABILITY_RADIUS;
  }

  takeDamage(amount: number, fromX: number, fromY: number, arena: Arena): void {
    if (this.dead || this.invulnTimer > 0 || this.locked) return;
    arena.run.damage(amount);
    this.hp = arena.run.hp;
    this.hurtFlash = 1;
    this.invulnTimer = 0.55;
    this.knockBack(fromX, fromY, 130);
    arena.effects.text(this.x, this.y - 26, `-${amount}`, PALETTE.danger);
    arena.effects.shake(4);

    if (this.hp <= 0) {
      this.dead = true;
      this.deadTime = 0;
      this.setAnim('death');
      arena.audio.play('defeat');
    } else {
      this.setAnim('hurt');
      arena.audio.play('hurt');
    }
  }

  celebrate(): void {
    this.locked = true;
    this.setAnim('victory');
  }

  /** Brings the player back on their feet after an opt-in revive. */
  standAgain(run: Run): void {
    this.dead = false;
    this.deadTime = 0;
    this.hp = run.hp;
    this.invulnTimer = 1.6;
    this.vx = 0;
    this.vy = 0;
    this.setAnim('idle');
  }

  /** Hands control back after the victory pose, so the player can keep exploring. */
  resume(): void {
    this.locked = false;
    this.setAnim('idle');
  }

  draw(ctx: CanvasRenderingContext2D, assets: GameAssets, sheets: CharacterSet): void {
    const fade = this.dead ? Math.max(0, 1 - Math.max(0, this.deadTime - 0.7) / 0.8) : 1;
    // Blink through invulnerability so the state is legible.
    const blink = !this.dead && this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.45 : 1;
    void assets;
    this.drawSprite(ctx, sheets, fade * blink);
  }
}

// --- enemies ---------------------------------------------------------------

interface ChargeSpec {
  /** Seconds between charge attempts. */
  cooldown: number;
  /** Telegraph before the dash. This is the player's window to get clear. */
  windup: number;
  speed: number;
  duration: number;
  damage: number;
  /** Vulnerable period after the dash ends. */
  recover: number;
}

interface EnemyStats {
  cast: CastId;
  hp: number;
  speed: number;
  damage: number;
  /** Distance at which the enemy commits to an attack. */
  reach: number;
  aggro: number;
  attackCooldown: number;
  /** Time from the start of the attack animation to the damage frame. */
  windup: number;
  xp: number;
  ranged: boolean;
  /** Ranged units try to hold this distance. */
  preferred: number;
  radius: number;
  /** Bosses get a health bar and a telegraphed dash. */
  boss?: boolean;
  charge?: ChargeSpec;
}

const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  soldier: {
    cast: 'soldier',
    hp: 34,
    speed: 64,
    damage: 8,
    reach: 26,
    aggro: 168,
    attackCooldown: 1.15,
    windup: 0.2,
    xp: 12,
    ranged: false,
    preferred: 0,
    radius: 9,
  },
  crossbowman: {
    cast: 'crossbowman',
    hp: 24,
    speed: 54,
    damage: 11,
    reach: 190,
    aggro: 240,
    attackCooldown: 2.1,
    windup: 0.3,
    xp: 15,
    ranged: true,
    preferred: 128,
    radius: 8,
  },
  commander: {
    cast: 'commander',
    hp: 150,
    speed: 58,
    damage: 15,
    reach: 32,
    aggro: 420,
    attackCooldown: 1.5,
    windup: 0.26,
    xp: 90,
    ranged: false,
    preferred: 0,
    radius: 12,
    boss: true,
    // The whole fight hangs on this: a long, obvious wind-up, a fast dash, and
    // a recovery long enough to punish. Read it and you win; panic and you do not.
    charge: { cooldown: 5, windup: 0.75, speed: 340, duration: 0.62, damage: 22, recover: 1.25 },
  },
};

type EnemyState = 'guard' | 'chase' | 'attack' | 'stagger' | 'down' | 'windup' | 'charge' | 'recover';

export class Enemy extends Actor {
  readonly kind: EnemyKind;
  readonly stats: EnemyStats;
  state: EnemyState = 'guard';
  private homeX: number;
  private homeY: number;
  private leash: number;
  private cooldown = 0;
  private attackTime = 0;
  private struck = false;
  private wanderTimer = 0;
  private wanderX = 0;
  private wanderY = 0;
  /** True once the defeat has been counted, so it counts exactly once. */
  counted = false;

  private chargeCooldown = 3;
  private phaseTimer = 0;
  private chargeX = 0;
  private chargeY = 0;
  private chargeHit = false;

  constructor(kind: EnemyKind, x: number, y: number, leashTiles: number, tier = 1) {
    super(x, y);
    this.kind = kind;
    this.stats = ENEMY_STATS[kind];
    // Later regions field the same troops, hardened. Scaling health and damage
    // keeps their behaviour - and so the player's learned counters - intact.
    const scale = 1 + (tier - 1) * 0.35;
    this.hp = Math.round(this.stats.hp * scale);
    this.maxHp = this.hp;
    this.damageScale = scale;
    this.radius = this.stats.radius;
    this.homeX = x;
    this.homeY = y;
    this.leash = leashTiles * TILE;
  }

  private readonly damageScale: number;

  get isBoss(): boolean {
    return this.stats.boss === true;
  }

  /** Current behaviour, exposed for the HUD tell and for automated testing. */
  get phase(): string {
    return this.state;
  }

  /** 0-1 health, for the boss bar. */
  get healthFraction(): number {
    return this.maxHp > 0 ? this.hp / this.maxHp : 0;
  }

  update(dt: number, arena: Arena): void {
    this.animTime += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 5);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.chargeCooldown = Math.max(0, this.chargeCooldown - dt);

    if (this.dead) {
      this.deadTime += dt;
      this.applyKnockback(arena.world, dt);
      return;
    }

    const player = arena.player;
    const toPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    const playerAlive = !player.dead && !player.locked;

    switch (this.state) {
      case 'stagger': {
        if (this.animFinished()) this.state = playerAlive && toPlayer < this.stats.aggro ? 'chase' : 'guard';
        break;
      }
      case 'attack': {
        this.attackTime += dt;
        if (!this.struck && this.attackTime >= this.stats.windup) {
          this.struck = true;
          this.releaseAttack(arena);
        }
        if (this.animFinished()) {
          this.state = 'chase';
          this.setAnim('idle');
        }
        break;
      }
      case 'guard': {
        this.patrol(dt, arena);
        if (playerAlive && toPlayer < this.stats.aggro) this.state = 'chase';
        break;
      }
      case 'windup': {
        this.phaseTimer -= dt;
        this.setAnim('idle');
        if (this.phaseTimer <= 0) {
          const dx = player.x - this.x;
          const dy = player.y - this.y;
          const d = Math.hypot(dx, dy) || 1;
          this.chargeX = dx / d;
          this.chargeY = dy / d;
          this.chargeHit = false;
          this.phaseTimer = this.stats.charge?.duration ?? 0.5;
          this.state = 'charge';
          arena.audio.play('enemyAttack');
        }
        break;
      }
      case 'charge': {
        const charge = this.stats.charge;
        this.phaseTimer -= dt;
        this.setAnim('walk');
        if (charge) {
          const before = { x: this.x, y: this.y };
          arena.world.moveWithCollision(this, this.chargeX * charge.speed * dt, this.chargeY * charge.speed * dt);
          arena.effects.spawn('dust', this.x, this.y, { overhead: false, scale: 0.8 });

          if (!this.chargeHit && toPlayer < this.radius + player.radius + 8) {
            this.chargeHit = true;
            player.takeDamage(Math.round(charge.damage * this.damageScale), this.x, this.y, arena);
            arena.effects.shake(7);
          }
          // Slamming into scenery ends the dash early, and leaves him open.
          const moved = Math.hypot(this.x - before.x, this.y - before.y);
          if (moved < 0.5) this.phaseTimer = 0;
        }
        if (this.phaseTimer <= 0) {
          this.phaseTimer = charge?.recover ?? 1;
          this.state = 'recover';
        }
        break;
      }
      case 'recover': {
        this.phaseTimer -= dt;
        this.setAnim('idle');
        if (this.phaseTimer <= 0) this.state = 'chase';
        break;
      }
      case 'chase': {
        if (!playerAlive || toPlayer > this.stats.aggro * 1.5) {
          this.state = 'guard';
          break;
        }
        const charge = this.stats.charge;
        if (charge && this.chargeCooldown <= 0 && toPlayer > 52 && toPlayer < this.stats.aggro) {
          this.chargeCooldown = charge.cooldown;
          this.phaseTimer = charge.windup;
          this.state = 'windup';
          this.facing = facingFrom(player.x - this.x, player.y - this.y, this.facing);
          // The tell: a ring of dust and a shout before he commits.
          arena.effects.spawn('dust', this.x, this.y, { overhead: false, scale: 1.4, duration: charge.windup });
          arena.effects.text(this.x, this.y - 52, 'CHARGE', PALETTE.danger);
          break;
        }
        this.pursue(dt, arena, toPlayer);
        const canStrike = this.stats.ranged
          ? toPlayer <= this.stats.reach && toPlayer > 46
          : toPlayer <= this.stats.reach;
        if (canStrike && this.cooldown <= 0) {
          this.state = 'attack';
          this.attackTime = 0;
          this.struck = false;
          this.cooldown = this.stats.attackCooldown;
          this.facing = facingFrom(player.x - this.x, player.y - this.y, this.facing);
          this.setAnim('attack');
        }
        break;
      }
      case 'down':
        break;
    }

    this.applyKnockback(arena.world, dt);
  }

  private patrol(dt: number, arena: Arena): void {
    this.wanderTimer -= dt;
    if (this.wanderTimer <= 0) {
      // Idle drift around the post, with pauses so it does not look mechanical.
      this.wanderTimer = 1.2 + Math.random() * 1.8;
      if (Math.random() < 0.45) {
        this.wanderX = 0;
        this.wanderY = 0;
      } else {
        const a = Math.random() * Math.PI * 2;
        this.wanderX = Math.cos(a);
        this.wanderY = Math.sin(a);
      }
    }

    // Turn back if the drift has taken it off its post.
    if (Math.hypot(this.x - this.homeX, this.y - this.homeY) > this.leash) {
      const dx = this.homeX - this.x;
      const dy = this.homeY - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.wanderX = dx / d;
      this.wanderY = dy / d;
    }

    if (this.wanderX === 0 && this.wanderY === 0) {
      this.setAnim('idle');
      return;
    }
    const speed = this.stats.speed * 0.45;
    arena.world.moveWithCollision(this, this.wanderX * speed * dt, this.wanderY * speed * dt);
    this.facing = facingFrom(this.wanderX, this.wanderY, this.facing);
    this.setAnim('walk');
  }

  private pursue(dt: number, arena: Arena, distance: number): void {
    const player = arena.player;
    let dx = player.x - this.x;
    let dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;

    // Ranged troops back off to keep their preferred firing distance.
    let move = 1;
    if (this.stats.ranged) {
      if (distance < this.stats.preferred * 0.75) move = -1;
      else if (distance < this.stats.preferred * 1.15) move = 0;
    } else if (distance <= this.stats.reach * 0.85) {
      move = 0;
    }

    this.facing = facingFrom(dx, dy, this.facing);
    if (move === 0) {
      this.setAnim('idle');
      return;
    }
    arena.world.moveWithCollision(this, dx * move * this.stats.speed * dt, dy * move * this.stats.speed * dt);
    this.setAnim('walk');
  }

  private releaseAttack(arena: Arena): void {
    const player = arena.player;
    arena.audio.play('enemyAttack');

    const damage = Math.round(this.stats.damage * this.damageScale);
    if (this.stats.ranged) {
      const dx = player.x - this.x;
      const dy = player.y - this.y - 8;
      const d = Math.hypot(dx, dy) || 1;
      arena.projectiles.push(new Projectile(this.x, this.y - 10, (dx / d) * 210, (dy / d) * 210, damage));
      return;
    }
    if (inArc(this.x, this.y, this.facing, player.x, player.y, this.stats.reach + player.radius + 6, Math.PI * 0.5)) {
      player.takeDamage(damage, this.x, this.y, arena);
    }
  }

  takeDamage(amount: number, fromX: number, fromY: number, force: number, arena: Arena): void {
    if (this.dead) return;
    // Hitting a commander during his recovery is the reward for dodging.
    const punished = this.state === 'recover' ? Math.round(amount * 1.5) : amount;
    this.hp -= punished;
    this.hurtFlash = 1;
    this.knockBack(fromX, fromY, force);
    arena.effects.spawn('hit', this.x, this.y - 12);
    arena.effects.text(
      this.x,
      this.y - 30,
      `${punished}`,
      punished > amount ? PALETTE.danger : PALETTE.gold,
    );

    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.deadTime = 0;
      this.state = 'down';
      this.setAnim('death');
      arena.audio.play('enemyDefeat');
      arena.onEnemyDefeated(this);
      return;
    }
    arena.audio.play('enemyHurt');
    // A boss mid-dash is not interrupted by a club to the ribs.
    if (this.state === 'charge' || this.state === 'windup') return;
    this.state = 'stagger';
    this.setAnim('hurt');
  }

  /** True once the corpse has faded and can be dropped from the update list. */
  get expired(): boolean {
    return this.dead && this.deadTime > 2.2;
  }

  draw(ctx: CanvasRenderingContext2D, assets: GameAssets): void {
    const fade = this.dead ? Math.max(0, 1 - Math.max(0, this.deadTime - 1.1) / 1.1) : 1;
    this.drawSprite(ctx, assets.chars[this.stats.cast], fade);
    // Bosses get a proper bar at the top of the screen instead of a pip.
    if (!this.dead && !this.isBoss && this.hp < this.maxHp) this.drawHealthPip(ctx);
  }

  private drawHealthPip(ctx: CanvasRenderingContext2D): void {
    const w = 22;
    const x = this.x - w / 2;
    const y = this.y - 44;
    ctx.fillStyle = PALETTE.outline;
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = PALETTE.healthDark;
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = PALETTE.health;
    ctx.fillRect(x, y, w * (this.hp / this.maxHp), 3);
  }
}

// --- projectiles -----------------------------------------------------------

export class Projectile {
  alive = true;
  private age = 0;

  constructor(
    public x: number,
    public y: number,
    private vx: number,
    private vy: number,
    private readonly damage: number,
  ) {}

  update(dt: number, arena: Arena): void {
    this.age += dt;
    if (this.age > 2.6) {
      this.alive = false;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (arena.world.isBlocked(this.x, this.y, 2)) {
      this.alive = false;
      arena.effects.spawn('hit', this.x, this.y, { scale: 0.6 });
      return;
    }
    const player = arena.player;
    if (!player.dead && Math.hypot(player.x - this.x, player.y - this.y + 10) < player.radius + 5) {
      this.alive = false;
      arena.effects.spawn('hit', this.x, this.y);
      player.takeDamage(this.damage, this.x, this.y, arena);
    }
  }

  draw(ctx: CanvasRenderingContext2D, assets: GameAssets): void {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.atan2(this.vy, this.vx));
    drawFrame(ctx, assets.vfx.bolt, 0, 0, 4, 1, false);
    ctx.restore();
  }
}

// --- pickups ---------------------------------------------------------------

const HEAL_AMOUNT: Partial<Record<ItemKind, number>> = { fruit: 22, fish: 18 };

export class Pickup {
  taken = false;
  private bob = Math.random() * Math.PI * 2;

  constructor(
    readonly id: string,
    readonly item: ItemKind,
    public x: number,
    public y: number,
  ) {}

  update(dt: number, arena: Arena): void {
    if (this.taken) return;
    this.bob += dt * 3;
    const player = arena.player;
    if (player.dead) return;
    if (Math.hypot(player.x - this.x, player.y - this.y) > player.radius + 12) return;

    this.taken = true;
    arena.run.add(this.item);
    arena.audio.play('pickup');
    arena.effects.spawn('sparkle', this.x, this.y - 10);

    const heal = HEAL_AMOUNT[this.item];
    if (heal) {
      const healed = arena.run.heal(heal);
      if (healed > 0) {
        arena.effects.spawn('heal', player.x, player.y - 10);
        arena.effects.text(player.x, player.y - 34, `+${healed}`, PALETTE.stamina);
      }
    } else {
      arena.effects.text(this.x, this.y - 18, `+1 ${this.item}`, PALETTE.uiText);
    }
  }

  draw(ctx: CanvasRenderingContext2D, assets: GameAssets): void {
    if (this.taken) return;
    const icon = assets.items[this.item];
    const lift = Math.sin(this.bob) * 2.5;

    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = PALETTE.outline;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(icon, this.x - icon.width / 2, this.y - icon.height - 2 + lift);
  }
}

// --- villagers -------------------------------------------------------------

export class Npc extends Actor {
  private timer = 0;
  private dirX = 0;
  private dirY = 0;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly cast: CastId,
    x: number,
    y: number,
    private readonly wanderTiles: number,
  ) {
    super(x, y);
    this.radius = 8;
    this.homeX = x;
    this.homeY = y;
  }

  update(dt: number, world: World): void {
    this.animTime += dt;
    if (this.wanderTiles <= 0) {
      this.setAnim('idle');
      return;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 1.6 + Math.random() * 2.4;
      if (Math.random() < 0.5) {
        this.dirX = 0;
        this.dirY = 0;
      } else {
        const a = Math.random() * Math.PI * 2;
        this.dirX = Math.cos(a);
        this.dirY = Math.sin(a);
      }
    }
    if (Math.hypot(this.x - this.homeX, this.y - this.homeY) > this.wanderTiles * TILE) {
      const dx = this.homeX - this.x;
      const dy = this.homeY - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.dirX = dx / d;
      this.dirY = dy / d;
    }
    if (this.dirX === 0 && this.dirY === 0) {
      this.setAnim('idle');
      return;
    }
    world.moveWithCollision(this, this.dirX * 30 * dt, this.dirY * 30 * dt);
    this.facing = facingFrom(this.dirX, this.dirY, this.facing);
    this.setAnim('walk');
  }

  /** Turns to face a point, used when the player starts a conversation. */
  lookAt(x: number, y: number): void {
    this.facing = facingFrom(x - this.x, y - this.y, this.facing);
    this.setAnim('idle');
    this.timer = 3;
    this.dirX = 0;
    this.dirY = 0;
  }

  draw(ctx: CanvasRenderingContext2D, assets: GameAssets): void {
    this.drawSprite(ctx, assets.chars[this.cast]);
  }
}
