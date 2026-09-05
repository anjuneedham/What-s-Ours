/**
 * Campaign content.
 *
 * Levels describe *what* happens, never *where* the terrain goes — the arena
 * generator handles that from a biome, a size and a seed. Spawn positions are
 * chosen at load time from tiles the flood fill proved reachable, so a level is
 * always completable and always identical between attempts.
 */

import type { ItemKind } from '../art/procgen/items';
import type { ArenaSize, Biome } from './arena';

export type RegionId = 'coast' | 'deep-jungle' | 'fortress';
export type EnemyKind = 'soldier' | 'crossbowman' | 'commander';

export type Objective =
  | { kind: 'clear' }
  | { kind: 'survive'; seconds: number }
  | { kind: 'boss' }
  | { kind: 'collect'; item: ItemKind; count: number };

export interface EnemyGroup {
  kind: EnemyKind;
  count: number;
}

export interface Wave {
  /** Seconds into the level when this wave arrives. */
  at: number;
  groups: EnemyGroup[];
}

/** The condition for the third star. */
export type Mastery =
  | { kind: 'noDamage' }
  | { kind: 'health'; min: number }
  | { kind: 'collect'; item: ItemKind; count: number };

export interface LevelDef {
  id: string;
  region: RegionId;
  name: string;
  brief: string;
  biome: Biome;
  size: ArenaSize;
  seed: number;
  /** Scales enemy health and damage; 1 for the first region. */
  tier: number;
  objective: Objective;
  enemies: EnemyGroup[];
  waves: Wave[];
  pickups: Array<{ item: ItemKind; count: number }>;
  /** Villagers to place. Only the opening level uses them. */
  villagers: boolean;
  /** Second star: finish at or under this many seconds. */
  parSeconds: number;
  mastery: Mastery;
  /** Shells granted the first time the level is cleared. */
  reward: number;
  /** Hints shown once, in order, during the level. */
  hints: string[];
}

export interface Region {
  id: RegionId;
  name: string;
  blurb: string;
  /**
   * Entitlement needed to play this region, or null when it is free.
   * Matches a product id in the store catalogue.
   */
  entitlement: string | null;
  levels: LevelDef[];
}

const level = (def: Omit<LevelDef, 'waves' | 'pickups' | 'villagers' | 'hints'> & Partial<LevelDef>): LevelDef => ({
  waves: [],
  pickups: [],
  villagers: false,
  hints: [],
  ...def,
});

export const REGIONS: Region[] = [
  {
    id: 'coast',
    name: 'The Coast',
    blurb: 'Your village, the shallows, and the first trail inland.',
    entitlement: null,
    levels: [
      level({
        id: 'coast-1',
        region: 'coast',
        name: 'The Village Wakes',
        brief: 'Scouts have come ashore. Drive them out.',
        biome: 'village',
        size: 'small',
        seed: 1101,
        tier: 1,
        objective: { kind: 'clear' },
        enemies: [{ kind: 'soldier', count: 2 }],
        pickups: [{ item: 'fruit', count: 4 }],
        villagers: true,
        parSeconds: 80,
        mastery: { kind: 'health', min: 0.7 },
        reward: 25,
        hints: [
          'Drag the left half of the screen to move.',
          'Tap the club to swing. Dodge with the chevrons.',
        ],
      }),
      level({
        id: 'coast-2',
        region: 'coast',
        name: 'Shells and Shallows',
        brief: 'Gather what the tide left before they take it.',
        biome: 'beach',
        size: 'small',
        seed: 1202,
        tier: 1,
        objective: { kind: 'collect', item: 'shell', count: 6 },
        enemies: [
          { kind: 'soldier', count: 2 },
          { kind: 'crossbowman', count: 1 },
        ],
        pickups: [
          { item: 'shell', count: 10 },
          { item: 'fruit', count: 4 },
        ],
        parSeconds: 95,
        mastery: { kind: 'collect', item: 'shell', count: 10 },
        reward: 30,
        hints: ['Walk over shells to pick them up.'],
      }),
      level({
        id: 'coast-3',
        region: 'coast',
        name: 'The Trail North',
        brief: 'The patrol has cut a path through the trees.',
        biome: 'jungle',
        size: 'medium',
        seed: 1303,
        tier: 1,
        objective: { kind: 'clear' },
        enemies: [
          { kind: 'soldier', count: 5 },
          { kind: 'crossbowman', count: 2 },
        ],
        pickups: [
          { item: 'fruit', count: 4 },
          { item: 'herb', count: 2 },
        ],
        parSeconds: 130,
        mastery: { kind: 'health', min: 0.6 },
        reward: 35,
        hints: ['Crossbowmen keep their distance. Close on them fast.'],
      }),
      level({
        id: 'coast-4',
        region: 'coast',
        name: 'Hold the Fire',
        brief: 'They come in waves. The village fire must not go out.',
        biome: 'village',
        size: 'small',
        seed: 1404,
        tier: 1,
        objective: { kind: 'survive', seconds: 75 },
        enemies: [{ kind: 'soldier', count: 2 }],
        waves: [
          { at: 12, groups: [{ kind: 'soldier', count: 2 }] },
          { at: 26, groups: [{ kind: 'soldier', count: 2 }, { kind: 'crossbowman', count: 1 }] },
          { at: 42, groups: [{ kind: 'soldier', count: 3 }] },
          { at: 58, groups: [{ kind: 'soldier', count: 2 }, { kind: 'crossbowman', count: 2 }] },
        ],
        pickups: [{ item: 'fruit', count: 5 }],
        villagers: true,
        parSeconds: 75,
        mastery: { kind: 'health', min: 0.5 },
        reward: 40,
        hints: ['The Turning Wind throws back everything around you. Save it for a crowd.'],
      }),
      level({
        id: 'coast-5',
        region: 'coast',
        name: 'The Scout Captain',
        brief: 'Their forward camp has a commander. Break it.',
        biome: 'camp',
        size: 'medium',
        seed: 1505,
        tier: 1,
        objective: { kind: 'boss' },
        enemies: [
          { kind: 'commander', count: 1 },
          { kind: 'soldier', count: 3 },
          { kind: 'crossbowman', count: 1 },
        ],
        pickups: [{ item: 'fruit', count: 6 }],
        parSeconds: 165,
        mastery: { kind: 'health', min: 0.5 },
        reward: 60,
        hints: ['The commander winds up before he charges. Dodge through it.'],
      }),
    ],
  },

  {
    id: 'deep-jungle',
    name: 'The Deep Jungle',
    blurb: 'Standing stones, supply lines, and the mapmaker who drew them.',
    entitlement: 'pack.deep_jungle',
    levels: [
      level({
        id: 'jungle-1',
        region: 'deep-jungle',
        name: 'Green Dark',
        brief: 'Further in than anyone has gone since the ships came.',
        biome: 'jungle',
        size: 'medium',
        seed: 2101,
        tier: 2,
        objective: { kind: 'clear' },
        enemies: [
          { kind: 'soldier', count: 6 },
          { kind: 'crossbowman', count: 3 },
        ],
        pickups: [{ item: 'fruit', count: 5 }, { item: 'herb', count: 3 }],
        parSeconds: 150,
        mastery: { kind: 'health', min: 0.6 },
        reward: 45,
      }),
      level({
        id: 'jungle-2',
        region: 'deep-jungle',
        name: 'The Standing Stones',
        brief: 'They have found the glade. Hold it until they give up.',
        biome: 'sacred',
        size: 'medium',
        seed: 2202,
        tier: 2,
        objective: { kind: 'survive', seconds: 90 },
        enemies: [{ kind: 'soldier', count: 3 }],
        waves: [
          { at: 14, groups: [{ kind: 'soldier', count: 3 }] },
          { at: 30, groups: [{ kind: 'crossbowman', count: 2 }, { kind: 'soldier', count: 2 }] },
          { at: 48, groups: [{ kind: 'soldier', count: 4 }] },
          { at: 66, groups: [{ kind: 'soldier', count: 3 }, { kind: 'crossbowman', count: 2 }] },
        ],
        pickups: [{ item: 'fruit', count: 6 }],
        parSeconds: 90,
        mastery: { kind: 'health', min: 0.5 },
        reward: 50,
      }),
      level({
        id: 'jungle-3',
        region: 'deep-jungle',
        name: 'Supply Line',
        brief: 'Everything they eat comes through this clearing.',
        biome: 'camp',
        size: 'medium',
        seed: 2303,
        tier: 2,
        objective: { kind: 'clear' },
        enemies: [
          { kind: 'soldier', count: 7 },
          { kind: 'crossbowman', count: 3 },
        ],
        pickups: [{ item: 'fruit', count: 5 }],
        parSeconds: 165,
        mastery: { kind: 'health', min: 0.6 },
        reward: 55,
      }),
      level({
        id: 'jungle-4',
        region: 'deep-jungle',
        name: 'Rootwater',
        brief: 'The healers need what grows here, and there is no time.',
        biome: 'jungle',
        size: 'large',
        seed: 2404,
        tier: 2,
        objective: { kind: 'collect', item: 'herb', count: 10 },
        enemies: [
          { kind: 'soldier', count: 5 },
          { kind: 'crossbowman', count: 3 },
        ],
        pickups: [
          { item: 'herb', count: 12 },
          { item: 'fruit', count: 5 },
        ],
        parSeconds: 175,
        mastery: { kind: 'collect', item: 'herb', count: 12 },
        reward: 60,
      }),
      level({
        id: 'jungle-5',
        region: 'deep-jungle',
        name: 'The Cartographer',
        brief: 'He is drawing our island. Take the map.',
        biome: 'camp',
        size: 'large',
        seed: 2505,
        tier: 2,
        objective: { kind: 'boss' },
        enemies: [
          { kind: 'commander', count: 1 },
          { kind: 'soldier', count: 5 },
          { kind: 'crossbowman', count: 3 },
        ],
        pickups: [{ item: 'fruit', count: 6 }],
        parSeconds: 200,
        mastery: { kind: 'health', min: 0.45 },
        reward: 80,
      }),
    ],
  },

  {
    id: 'fortress',
    name: 'The Stone Fortress',
    blurb: 'Below the hill, behind the wall, and whatever waits at the top of it.',
    entitlement: 'pack.stone_fortress',
    levels: [
      level({
        id: 'fortress-1',
        region: 'fortress',
        name: 'Under the Hill',
        brief: 'They are digging. Find out how far they have got.',
        biome: 'cave',
        size: 'medium',
        seed: 3101,
        tier: 3,
        objective: { kind: 'clear' },
        enemies: [
          { kind: 'soldier', count: 7 },
          { kind: 'crossbowman', count: 3 },
        ],
        pickups: [{ item: 'fruit', count: 5 }, { item: 'crystal', count: 2 }],
        parSeconds: 170,
        mastery: { kind: 'health', min: 0.55 },
        reward: 60,
      }),
      level({
        id: 'fortress-2',
        region: 'fortress',
        name: 'Crystal Deep',
        brief: 'The spirit stone is down here. So is everyone looking for it.',
        biome: 'cave',
        size: 'large',
        seed: 3202,
        tier: 3,
        objective: { kind: 'survive', seconds: 100 },
        enemies: [{ kind: 'soldier', count: 3 }],
        waves: [
          { at: 14, groups: [{ kind: 'soldier', count: 3 }, { kind: 'crossbowman', count: 1 }] },
          { at: 32, groups: [{ kind: 'soldier', count: 4 }] },
          { at: 52, groups: [{ kind: 'soldier', count: 3 }, { kind: 'crossbowman', count: 3 }] },
          { at: 74, groups: [{ kind: 'soldier', count: 5 }, { kind: 'crossbowman', count: 2 }] },
        ],
        pickups: [{ item: 'fruit', count: 7 }],
        parSeconds: 100,
        mastery: { kind: 'health', min: 0.45 },
        reward: 70,
      }),
      level({
        id: 'fortress-3',
        region: 'fortress',
        name: 'The Outer Wall',
        brief: 'Stone they cut from our own hill, stacked against us.',
        biome: 'fortress',
        size: 'medium',
        seed: 3303,
        tier: 3,
        objective: { kind: 'clear' },
        enemies: [
          { kind: 'soldier', count: 8 },
          { kind: 'crossbowman', count: 4 },
        ],
        pickups: [{ item: 'fruit', count: 6 }],
        parSeconds: 190,
        mastery: { kind: 'health', min: 0.5 },
        reward: 75,
      }),
      level({
        id: 'fortress-4',
        region: 'fortress',
        name: 'Powder and Iron',
        brief: 'Hold the yard while the stores burn.',
        biome: 'fortress',
        size: 'large',
        seed: 3404,
        tier: 3,
        objective: { kind: 'survive', seconds: 120 },
        enemies: [{ kind: 'soldier', count: 4 }],
        waves: [
          { at: 16, groups: [{ kind: 'soldier', count: 4 }] },
          { at: 34, groups: [{ kind: 'crossbowman', count: 3 }, { kind: 'soldier', count: 3 }] },
          { at: 56, groups: [{ kind: 'soldier', count: 5 }, { kind: 'crossbowman', count: 2 }] },
          { at: 78, groups: [{ kind: 'commander', count: 1 }, { kind: 'soldier', count: 3 }] },
          { at: 100, groups: [{ kind: 'soldier', count: 4 }, { kind: 'crossbowman', count: 3 }] },
        ],
        pickups: [{ item: 'fruit', count: 8 }],
        parSeconds: 120,
        mastery: { kind: 'health', min: 0.4 },
        reward: 90,
      }),
      level({
        id: 'fortress-5',
        region: 'fortress',
        name: 'The Admiral',
        brief: 'The man who signed for all of it is standing on our stone.',
        biome: 'fortress',
        size: 'large',
        seed: 3505,
        tier: 3,
        objective: { kind: 'boss' },
        enemies: [
          { kind: 'commander', count: 1 },
          { kind: 'soldier', count: 6 },
          { kind: 'crossbowman', count: 4 },
        ],
        pickups: [{ item: 'fruit', count: 8 }],
        parSeconds: 240,
        mastery: { kind: 'health', min: 0.4 },
        reward: 150,
        hints: ['He does not tire. You have to make the openings yourself.'],
      }),
    ],
  },
];

export const ALL_LEVELS: LevelDef[] = REGIONS.flatMap((region) => region.levels);

export function findLevel(id: string): LevelDef | undefined {
  return ALL_LEVELS.find((l) => l.id === id);
}

export function regionOf(id: RegionId): Region {
  const region = REGIONS.find((r) => r.id === id);
  if (!region) throw new Error(`unknown region ${id}`);
  return region;
}

/** Total stars available across everything the player can currently reach. */
export const MAX_STARS = ALL_LEVELS.length * 3;

/** Describes an objective in one line for the HUD tracker. */
export function objectiveText(level: LevelDef, progressValue: number): string {
  switch (level.objective.kind) {
    case 'clear':
      return `Drive them out  ${progressValue}/${totalEnemies(level)}`;
    case 'boss':
      return 'Defeat the commander';
    case 'survive':
      return `Hold out  ${Math.max(0, Math.ceil(level.objective.seconds - progressValue))}s`;
    case 'collect':
      return `Gather ${level.objective.item}  ${progressValue}/${level.objective.count}`;
  }
}

export function totalEnemies(level: LevelDef): number {
  const initial = level.enemies.reduce((sum, group) => sum + group.count, 0);
  const waved = level.waves.reduce(
    (sum, wave) => sum + wave.groups.reduce((inner, group) => inner + group.count, 0),
    0,
  );
  return initial + waved;
}
