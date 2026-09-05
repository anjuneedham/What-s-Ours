/**
 * State that lives for one attempt at a level.
 *
 * Kept separate from `Progress` so that restarting a level is a matter of
 * throwing this away, and so nothing volatile can accidentally get persisted.
 */

import type { ItemKind } from '../art/procgen/items';
import type { LevelDef } from './levels';
import type { Progress } from './progress';

export class Run {
  readonly maxHp: number;
  readonly maxStamina: number;
  readonly attackDamage: number;

  hp: number;
  stamina: number;

  elapsed = 0;
  enemiesDefeated = 0;
  /** Lowest fraction of health reached, for the mastery star. */
  lowestHealth = 1;
  collected: Partial<Record<ItemKind, number>> = {};
  /** How many times a rewarded ad revived this attempt. */
  revives = 0;
  /** Waves already released, for survive levels. */
  wavesReleased = 0;
  /** Set when the objective is met. */
  complete = false;

  constructor(
    readonly level: LevelDef | null,
    progress: Progress,
  ) {
    this.maxHp = progress.maxHp;
    this.maxStamina = progress.maxStamina;
    this.attackDamage = progress.attackDamage;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
  }

  count(item: ItemKind): number {
    return this.collected[item] ?? 0;
  }

  add(item: ItemKind, amount = 1): void {
    this.collected[item] = this.count(item) + amount;
  }

  damage(amount: number): void {
    this.hp = Math.max(0, this.hp - amount);
    this.lowestHealth = Math.min(this.lowestHealth, this.hp / this.maxHp);
  }

  heal(amount: number): number {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - before;
  }

  /** Revives at half health, used by the opt-in rewarded ad. */
  revive(): void {
    this.revives++;
    this.hp = Math.max(1, Math.round(this.maxHp * 0.5));
    this.stamina = this.maxStamina;
  }

  /**
   * Stars earned, 0-3: cleared, cleared under par, and the level's own mastery
   * condition. A revived attempt still counts — it just rarely earns the third
   * star, because the health floor has already been breached.
   */
  stars(): number {
    const level = this.level;
    if (!level || !this.complete) return 0;
    let stars = 1;
    if (this.elapsed <= level.parSeconds) stars++;
    if (this.meetsMastery()) stars++;
    return stars;
  }

  private meetsMastery(): boolean {
    const level = this.level;
    if (!level) return false;
    switch (level.mastery.kind) {
      case 'noDamage':
        return this.lowestHealth >= 1;
      case 'health':
        return this.lowestHealth >= level.mastery.min;
      case 'collect':
        return this.count(level.mastery.item) >= level.mastery.count;
    }
  }
}
