/**
 * What the store sells.
 *
 * Two rules shape this list, and both are worth keeping:
 *
 * 1. Nothing sold here affects difficulty. Packs add island to explore;
 *    cosmetics change how you look. There is no stat, no boost, no revive
 *    bundle, and no way to pay past a fight.
 * 2. Everything is a one-time purchase with a stated price. No premium
 *    currency, no randomised rewards, no timers, and nothing that expires.
 *
 * Those choices also keep the listing simple under Google Play's policies:
 * no loot-box odds disclosure, and no "contains randomised digital items"
 * declaration.
 */

export type ProductKind = 'pack' | 'bundle' | 'cosmetic' | 'tip';

export interface Product {
  /** Also the product ID to create in the Play Console. */
  id: string;
  kind: ProductKind;
  title: string;
  blurb: string;
  /** Shown when the real store price cannot be read (web build, offline). */
  fallbackPrice: string;
  /** Entitlement ids this purchase grants. */
  grants: string[];
}

export const CATALOG: Product[] = [
  {
    id: 'pack.deep_jungle',
    kind: 'pack',
    title: 'The Deep Jungle',
    blurb: 'Five levels inland: the standing stones, the supply line, and the mapmaker.',
    fallbackPrice: '$3.99',
    grants: ['pack.deep_jungle'],
  },
  {
    id: 'pack.stone_fortress',
    kind: 'pack',
    title: 'The Stone Fortress',
    blurb: 'Five levels below and behind the wall, ending with the Admiral himself.',
    fallbackPrice: '$3.99',
    grants: ['pack.stone_fortress'],
  },
  {
    id: 'bundle.whole_island',
    kind: 'bundle',
    title: 'The Whole Island',
    blurb: 'Both expansions together, and the Storm-Touched outfit.',
    fallbackPrice: '$6.99',
    grants: ['pack.deep_jungle', 'pack.stone_fortress', 'cosmetic.storm'],
  },
  {
    id: 'cosmetic.storm',
    kind: 'cosmetic',
    title: 'Storm-Touched',
    blurb: 'An outfit in the colours of the Turning Wind.',
    fallbackPrice: '$1.99',
    grants: ['cosmetic.storm'],
  },
  {
    id: 'cosmetic.ancestor',
    kind: 'cosmetic',
    title: "Ancestor's Regalia",
    blurb: 'Ceremonial cloth and a feathered headdress.',
    fallbackPrice: '$2.99',
    grants: ['cosmetic.ancestor'],
  },
  {
    id: 'tip.supporter',
    kind: 'tip',
    title: 'Buy us a round',
    blurb: 'Support development. Grants nothing but our thanks and a supporter mark.',
    fallbackPrice: '$4.99',
    grants: ['supporter'],
  },
];

export function findProduct(id: string): Product | undefined {
  return CATALOG.find((p) => p.id === id);
}

/** Every product id, for the billing layer to query prices for. */
export const PRODUCT_IDS: string[] = CATALOG.map((p) => p.id);
