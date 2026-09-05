/**
 * Player outfits.
 *
 * Cosmetics only ever change the player's `CharacterLook` — never a stat. That
 * is a deliberate line: the store sells more island to explore and different
 * ways to look, and nothing that makes a fight easier.
 *
 * Each outfit is unlocked in exactly one way: free from the start, earned with
 * stars, bought with shells the player earned, or purchased. Nothing is
 * randomised, and there are no duplicates to convert.
 */

import { PALETTE } from '../art/palette';
import type { CharacterLook } from '../art/procgen/character';
import { LOOKS } from '../art/procgen/cast';

export type UnlockRule =
  | { kind: 'default' }
  | { kind: 'stars'; stars: number }
  | { kind: 'shells'; shells: number }
  | { kind: 'entitlement'; id: string };

export interface Cosmetic {
  id: string;
  name: string;
  blurb: string;
  unlock: UnlockRule;
  /** Applied over the base player look. */
  look: Partial<CharacterLook>;
}

export const COSMETICS: Cosmetic[] = [
  {
    id: 'outfit.default',
    name: 'Island Warrior',
    blurb: 'Ochre cloth, gold band, and the macana you grew up with.',
    unlock: { kind: 'default' },
    look: {},
  },
  {
    id: 'outfit.tide',
    name: 'Tide Warden',
    blurb: 'Worn by those who watch the reef.',
    unlock: { kind: 'stars', stars: 10 },
    look: { cloth: PALETTE.waterMid, trim: PALETTE.foam, facePaint: PALETTE.waterLight },
  },
  {
    id: 'outfit.grove',
    name: 'Grove Keeper',
    blurb: 'Green on green, for moving unseen.',
    unlock: { kind: 'stars', stars: 22 },
    look: { cloth: PALETTE.jungleMid, trim: PALETTE.leafGold, facePaint: PALETTE.jungleHighlight },
  },
  {
    id: 'outfit.ember',
    name: 'Ember Dancer',
    blurb: 'The colours of the village fire.',
    unlock: { kind: 'shells', shells: 300 },
    look: { cloth: PALETTE.clayDeep, trim: PALETTE.gold, facePaint: PALETTE.gold, hair: '#3a1f14' },
  },
  {
    id: 'outfit.dusk',
    name: 'Duskrunner',
    blurb: 'For the long walk between the stones.',
    unlock: { kind: 'shells', shells: 650 },
    look: { cloth: PALETTE.spiritViolet, trim: PALETTE.spiritPale, facePaint: PALETTE.spiritPale },
  },
  {
    id: 'outfit.storm',
    name: 'Storm-Touched',
    blurb: 'They say the wind answers this one first.',
    unlock: { kind: 'entitlement', id: 'cosmetic.storm' },
    look: {
      cloth: PALETTE.spiritDeep,
      trim: PALETTE.spirit,
      facePaint: PALETTE.spirit,
      hairStyle: 'bun',
      headgear: 'feather',
    },
  },
  {
    id: 'outfit.ancestor',
    name: "Ancestor's Regalia",
    blurb: 'Kept folded for four generations, and worn once.',
    unlock: { kind: 'entitlement', id: 'cosmetic.ancestor' },
    look: {
      cloth: PALETTE.cotton,
      trim: PALETTE.gold,
      facePaint: PALETTE.ochre,
      headgear: 'elder',
      hair: PALETTE.hair,
    },
  },
];

export function findCosmetic(id: string): Cosmetic {
  return COSMETICS.find((c) => c.id === id) ?? COSMETICS[0];
}

/** The player's look with an outfit applied. */
export function lookFor(cosmeticId: string): CharacterLook {
  return { ...LOOKS.player, ...findCosmetic(cosmeticId).look };
}
