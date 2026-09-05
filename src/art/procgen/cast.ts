/**
 * The cast list: every character's `CharacterLook`.
 *
 * The island and the expedition are separated on purpose along three axes the
 * player can read instantly on a phone screen — warm vs cold colour, organic vs
 * hard-edged headgear, and open vs armoured torso.
 */

import { PALETTE } from '../palette';
import type { CharacterLook } from './character';

const islander = (over: Partial<CharacterLook>): CharacterLook => ({
  skin: PALETTE.skinLight,
  hair: PALETTE.hair,
  hairStyle: 'long',
  cloth: PALETTE.ochre,
  trim: PALETTE.gold,
  weapon: 'none',
  headgear: 'band',
  build: 1,
  height: 1,
  armor: false,
  bareTorso: true,
  cape: null,
  beard: null,
  facePaint: null,
  ...over,
});

const invader = (over: Partial<CharacterLook>): CharacterLook => ({
  skin: PALETTE.invaderSkin,
  hair: PALETTE.invaderHair,
  hairStyle: 'short',
  cloth: PALETTE.invaderCloth,
  trim: PALETTE.invaderTrim,
  weapon: 'sword',
  headgear: 'morion',
  build: 1.1,
  height: 1,
  armor: true,
  bareTorso: false,
  cape: null,
  beard: null,
  facePaint: null,
  ...over,
});

export const LOOKS = {
  /** The player: feathered band, face stripe and a macana. */
  player: islander({
    weapon: 'macana',
    headgear: 'feather',
    cloth: PALETTE.ochre,
    trim: PALETTE.gold,
    facePaint: PALETTE.clay,
    build: 1,
  }),

  /** Front-line melee. Broad, helmeted, plated — reads as "block me". */
  soldier: invader({
    build: 1.16,
    weapon: 'sword',
    headgear: 'morion',
  }),

  /** Ranged. Lean and unarmoured, but the crossbow gives a wide silhouette. */
  crossbowman: invader({
    build: 0.92,
    height: 0.98,
    weapon: 'crossbow',
    headgear: 'band',
    armor: false,
    cloth: PALETTE.invaderClothDeep,
    trim: PALETTE.steelDeep,
    beard: PALETTE.invaderHair,
  }),

  /** The expedition's officer: plume, cape and the broadest silhouette here. */
  commander: invader({
    build: 1.32,
    height: 1.18,
    weapon: 'sword',
    headgear: 'plume',
    cape: PALETTE.invaderTrim,
    beard: PALETTE.invaderHair,
    trim: PALETTE.gold,
  }),

  elder: islander({
    skin: PALETTE.skinDeep,
    hair: '#b9b0a4',
    headgear: 'elder',
    weapon: 'staff',
    cloth: PALETTE.cotton,
    trim: PALETTE.ochre,
    bareTorso: false,
    build: 0.94,
    height: 0.96,
    beard: '#c8c0b4',
  }),

  gatherer: islander({
    skin: PALETTE.skinMid,
    hairStyle: 'bun',
    weapon: 'basket',
    cloth: PALETTE.jungleLight,
    trim: PALETTE.cotton,
    bareTorso: false,
    build: 0.95,
    height: 0.97,
  }),

  fisher: islander({
    skin: PALETTE.skinMid,
    hairStyle: 'short',
    weapon: 'spear',
    cloth: PALETTE.waterMid,
    trim: PALETTE.foam,
    build: 1.02,
  }),

  child: islander({
    hairStyle: 'bun',
    headgear: 'none',
    weapon: 'none',
    cloth: PALETTE.leafGold,
    trim: PALETTE.clay,
    build: 0.9,
    height: 0.72,
  }),
} satisfies Record<string, CharacterLook>;

export type CastId = keyof typeof LOOKS;
