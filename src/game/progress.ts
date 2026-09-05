/**
 * Persistent player state: campaign records, meta-progression, what has been
 * unlocked or bought, and settings.
 *
 * Health and stamina are deliberately *not* here — every level starts you whole.
 * Carrying damage between levels punishes the player twice for one mistake and
 * makes star-chasing miserable.
 */

import { COSMETICS, findCosmetic, type Cosmetic } from './cosmetics';
import { ALL_LEVELS, REGIONS, type LevelDef, type RegionId } from './levels';

export interface LevelRecord {
  stars: number;
  /** Best completion time in seconds, or 0 if never cleared. */
  bestSeconds: number;
}

export interface Settings {
  music: number;
  sfx: number;
  muted: boolean;
}

export interface SaveData {
  version: number;
  levels: Record<string, LevelRecord>;
  shells: number;
  /** Product entitlements, cached from the store for offline play. */
  entitlements: string[];
  /** Cosmetics bought with shells. */
  purchasedCosmetics: string[];
  equipped: string;
  endlessBestWave: number;
  level: number;
  xp: number;
  playtimeSeconds: number;
  seenHints: string[];
  settings: Settings;
}

const SAVE_KEY = 'whats-ours:save:v2';
const SAVE_VERSION = 2;

export const BASE_STATS = {
  maxHp: 70,
  maxStamina: 100,
  attackDamage: 13,
  /** Stamina regained per second while not mid-swing. */
  staminaRegen: 28,
  attackCost: 13,
  dodgeCost: 22,
  abilityCost: 40,
  abilityCooldown: 5.5,
  /** Meta-progression stops here so later regions stay a real fight. */
  maxLevel: 10,
} as const;

export class Progress {
  levels: Record<string, LevelRecord> = {};
  shells = 0;
  entitlements = new Set<string>();
  purchasedCosmetics = new Set<string>();
  equipped = 'outfit.default';
  endlessBestWave = 0;
  level = 1;
  xp = 0;
  playtimeSeconds = 0;
  seenHints = new Set<string>();
  settings: Settings = { music: 0.5, sfx: 0.9, muted: false };

  // --- meta-progression ----------------------------------------------------

  get xpToNext(): number {
    return 30 + (this.level - 1) * 26;
  }

  get maxHp(): number {
    return BASE_STATS.maxHp + (this.level - 1) * 8;
  }

  get maxStamina(): number {
    return BASE_STATS.maxStamina + (this.level - 1) * 4;
  }

  get attackDamage(): number {
    return BASE_STATS.attackDamage + (this.level - 1) * 2.5;
  }

  /** Adds XP and returns how many levels were gained. */
  addXp(amount: number): number {
    if (this.level >= BASE_STATS.maxLevel) return 0;
    this.xp += amount;
    let gained = 0;
    while (this.level < BASE_STATS.maxLevel && this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      gained++;
    }
    if (this.level >= BASE_STATS.maxLevel) this.xp = 0;
    return gained;
  }

  // --- campaign ------------------------------------------------------------

  record(levelId: string): LevelRecord {
    return this.levels[levelId] ?? { stars: 0, bestSeconds: 0 };
  }

  get totalStars(): number {
    return Object.values(this.levels).reduce((sum, r) => sum + r.stars, 0);
  }

  ownsRegion(id: RegionId): boolean {
    const region = REGIONS.find((r) => r.id === id);
    if (!region) return false;
    return region.entitlement === null || this.entitlements.has(region.entitlement);
  }

  /**
   * A level is playable once its region is owned and the previous level in that
   * region is cleared. Progression never depends on stars, so a player who
   * finds a level hard is never hard-stopped by a mastery requirement.
   */
  isLevelUnlocked(levelId: string): boolean {
    const level = ALL_LEVELS.find((l) => l.id === levelId);
    if (!level) return false;
    if (!this.ownsRegion(level.region)) return false;
    const region = REGIONS.find((r) => r.id === level.region);
    if (!region) return false;
    const index = region.levels.findIndex((l) => l.id === levelId);
    if (index <= 0) return true;
    return this.record(region.levels[index - 1].id).stars > 0;
  }

  /** Endless mode opens once the free region is finished. */
  get endlessUnlocked(): boolean {
    const coast = REGIONS[0];
    return coast.levels.every((l) => this.record(l.id).stars > 0);
  }

  /**
   * Files a level result. Returns what was newly gained, so the results screen
   * can show it. Stars and best time only ever improve.
   */
  applyResult(level: LevelDef, stars: number, seconds: number): { newStars: number; shells: number } {
    const previous = this.record(level.id);
    const firstClear = previous.stars === 0 && stars > 0;
    const newStars = Math.max(0, stars - previous.stars);

    this.levels[level.id] = {
      stars: Math.max(previous.stars, stars),
      bestSeconds:
        previous.bestSeconds === 0 ? seconds : stars > 0 ? Math.min(previous.bestSeconds, seconds) : previous.bestSeconds,
    };

    // Shells come from the level's own reward on first clear, plus a smaller
    // amount for each star newly earned on any attempt.
    const shells = (firstClear ? level.reward : 0) + newStars * 12;
    this.shells += shells;
    return { newStars, shells };
  }

  // --- cosmetics -----------------------------------------------------------

  isCosmeticUnlocked(cosmetic: Cosmetic): boolean {
    switch (cosmetic.unlock.kind) {
      case 'default':
        return true;
      case 'stars':
        return this.totalStars >= cosmetic.unlock.stars;
      case 'shells':
        return this.purchasedCosmetics.has(cosmetic.id);
      case 'entitlement':
        return this.entitlements.has(cosmetic.unlock.id);
    }
  }

  /** Spends shells on a cosmetic. Returns false if it is not affordable. */
  buyCosmetic(cosmetic: Cosmetic): boolean {
    if (cosmetic.unlock.kind !== 'shells') return false;
    if (this.purchasedCosmetics.has(cosmetic.id)) return false;
    if (this.shells < cosmetic.unlock.shells) return false;
    this.shells -= cosmetic.unlock.shells;
    this.purchasedCosmetics.add(cosmetic.id);
    return true;
  }

  equip(cosmeticId: string): void {
    const cosmetic = findCosmetic(cosmeticId);
    if (this.isCosmeticUnlocked(cosmetic)) this.equipped = cosmetic.id;
  }

  /** Cosmetics that just became available, for a "new outfit" nudge. */
  unlockedCosmetics(): Cosmetic[] {
    return COSMETICS.filter((c) => this.isCosmeticUnlocked(c));
  }

  // --- entitlements --------------------------------------------------------

  grant(ids: readonly string[]): void {
    for (const id of ids) this.entitlements.add(id);
  }

  /** Replaces the cached entitlements with what the store reports. */
  syncEntitlements(ownedProductIds: readonly string[], grantsOf: (productId: string) => readonly string[]): void {
    for (const productId of ownedProductIds) this.grant(grantsOf(productId));
  }

  // --- persistence ---------------------------------------------------------

  toSave(): SaveData {
    return {
      version: SAVE_VERSION,
      levels: { ...this.levels },
      shells: this.shells,
      entitlements: [...this.entitlements],
      purchasedCosmetics: [...this.purchasedCosmetics],
      equipped: this.equipped,
      endlessBestWave: this.endlessBestWave,
      level: this.level,
      xp: this.xp,
      playtimeSeconds: this.playtimeSeconds,
      seenHints: [...this.seenHints],
      settings: { ...this.settings },
    };
  }

  applySave(data: SaveData): void {
    this.levels = { ...data.levels };
    this.shells = Math.max(0, data.shells ?? 0);
    this.entitlements = new Set(data.entitlements ?? []);
    this.purchasedCosmetics = new Set(data.purchasedCosmetics ?? []);
    this.endlessBestWave = data.endlessBestWave ?? 0;
    this.level = Math.max(1, Math.min(BASE_STATS.maxLevel, data.level ?? 1));
    this.xp = Math.max(0, data.xp ?? 0);
    this.playtimeSeconds = data.playtimeSeconds ?? 0;
    this.seenHints = new Set(data.seenHints ?? []);
    this.settings = { ...this.settings, ...(data.settings ?? {}) };
    // Equip last: it validates against the unlocks restored above.
    this.equip(data.equipped ?? 'outfit.default');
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
