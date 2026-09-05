/**
 * Player progression, inventory, quest state and persistence.
 */

import type { ItemKind } from '../art/procgen/items';
import type { AreaId } from './areas';

export type QuestStage = 'unmet' | 'hunting' | 'return' | 'complete';

export interface QuestState {
  stage: QuestStage;
  scoutsDriven: number;
  scoutsRequired: number;
}

export interface SaveData {
  version: number;
  level: number;
  xp: number;
  hp: number;
  stamina: number;
  inventory: Partial<Record<ItemKind, number>>;
  quest: QuestState;
  area: AreaId;
  x: number;
  y: number;
  playtimeSeconds: number;
  /** Ids of one-shot pickups already taken, so they stay taken across saves. */
  takenPickups: string[];
}

const SAVE_KEY = 'whats-ours:save:v1';
const SAVE_VERSION = 1;

export const BASE_STATS = {
  maxHp: 60,
  maxStamina: 100,
  attackDamage: 12,
  /** Stamina regained per second while not sprinting or attacking. */
  staminaRegen: 26,
  attackCost: 14,
  dodgeCost: 24,
  abilityCost: 42,
  abilityCooldown: 6,
} as const;

export class Progress {
  level = 1;
  xp = 0;
  hp: number = BASE_STATS.maxHp;
  stamina: number = BASE_STATS.maxStamina;
  inventory: Partial<Record<ItemKind, number>> = {};
  quest: QuestState = { stage: 'unmet', scoutsDriven: 0, scoutsRequired: 6 };
  area: AreaId = 'village';
  playtimeSeconds = 0;
  takenPickups = new Set<string>();

  /** XP needed to reach the next level from the current one. */
  get xpToNext(): number {
    return 24 + (this.level - 1) * 20;
  }

  get maxHp(): number {
    return BASE_STATS.maxHp + (this.level - 1) * 9;
  }

  get maxStamina(): number {
    return BASE_STATS.maxStamina + (this.level - 1) * 5;
  }

  get attackDamage(): number {
    return BASE_STATS.attackDamage + (this.level - 1) * 3;
  }

  /** Adds XP and returns how many levels were gained. */
  addXp(amount: number): number {
    this.xp += amount;
    let gained = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      gained++;
    }
    if (gained > 0) {
      // Levelling restores the player: it is a reward, not a bookkeeping event.
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
    }
    return gained;
  }

  count(item: ItemKind): number {
    return this.inventory[item] ?? 0;
  }

  addItem(item: ItemKind, amount = 1): void {
    this.inventory[item] = this.count(item) + amount;
  }

  heal(amount: number): number {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - before;
  }

  /** Records a defeated scout. Returns true when the objective just completed. */
  recordScout(): boolean {
    if (this.quest.stage !== 'hunting') return false;
    this.quest.scoutsDriven++;
    if (this.quest.scoutsDriven >= this.quest.scoutsRequired) {
      this.quest.stage = 'return';
      return true;
    }
    return false;
  }

  /** One-line objective for the HUD tracker. */
  objective(): string {
    switch (this.quest.stage) {
      case 'unmet':
        return 'Speak with Elder Guabina';
      case 'hunting':
        return `Drive off the scouts  ${this.quest.scoutsDriven}/${this.quest.scoutsRequired}`;
      case 'return':
        return 'Return to Elder Guabina';
      case 'complete':
        return 'The shore is ours';
    }
  }

  // --- persistence ---------------------------------------------------------

  toSave(x: number, y: number): SaveData {
    return {
      version: SAVE_VERSION,
      level: this.level,
      xp: this.xp,
      hp: this.hp,
      stamina: this.stamina,
      inventory: { ...this.inventory },
      quest: { ...this.quest },
      area: this.area,
      x,
      y,
      playtimeSeconds: this.playtimeSeconds,
      takenPickups: [...this.takenPickups],
    };
  }

  applySave(data: SaveData): void {
    this.level = data.level;
    this.xp = data.xp;
    this.inventory = { ...data.inventory };
    this.quest = { ...data.quest };
    this.area = data.area;
    this.playtimeSeconds = data.playtimeSeconds ?? 0;
    this.takenPickups = new Set(data.takenPickups ?? []);
    // Clamp after level is known, so an edited save cannot grant silly values.
    this.hp = Math.max(1, Math.min(this.maxHp, data.hp));
    this.stamina = Math.max(0, Math.min(this.maxStamina, data.stamina));
  }
}

export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // Private browsing or a full quota: the game keeps playing without saving.
    return false;
  }
}

export function readSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing to do; the caller only cares that we tried.
  }
}
