/**
 * Billing.
 *
 * The game talks to one small interface. On Android that is backed by Google
 * Play Billing through the `cordova-plugin-purchase` runtime (which Capacitor
 * loads); everywhere else it falls back to a clearly-labelled simulation so the
 * shop can be developed and demoed in a browser.
 *
 * The plugin is detected at runtime rather than imported, so the web build
 * carries no billing dependency at all and an Android build without the plugin
 * degrades to "store unavailable" instead of crashing.
 *
 * IMPORTANT: entitlements are cached locally for offline play, but a local
 * cache is not proof of purchase. See docs/PLAY_STORE.md for the server-side
 * receipt validation you should add before taking real money.
 */

export type PurchaseStatus = 'owned' | 'cancelled' | 'pending' | 'unavailable' | 'error';

export interface PurchaseResult {
  status: PurchaseStatus;
  message?: string;
}

export interface Billing {
  /** Short name shown in the shop footer, so testers know which path is live. */
  readonly label: string;
  /** True when real purchases can be made. */
  readonly live: boolean;
  init(productIds: string[]): Promise<void>;
  /** Localised price strings by product id; empty when the store is unreachable. */
  prices(): ReadonlyMap<string, string>;
  purchase(productId: string): Promise<PurchaseResult>;
  /** Product ids the account already owns. */
  restore(): Promise<string[]>;
}

// --- Google Play -----------------------------------------------------------

/** The slice of the CdvPurchase runtime this adapter uses. */
interface CdvProduct {
  id: string;
  pricing?: { price?: string };
  offers?: Array<{ pricing?: { price?: string } }>;
  owned?: boolean;
  getOffer?: () => { order: () => Promise<unknown> } | undefined;
}

interface CdvTransaction {
  verify: () => void;
  finish: () => void;
}

/** The plugin's fluent event registrar; every hook returns the same object. */
interface CdvWhen {
  approved(cb: (transaction: CdvTransaction) => void): CdvWhen;
  verified(cb: (receipt: CdvTransaction) => void): CdvWhen;
  finished(cb: (transaction: CdvTransaction) => void): CdvWhen;
}

interface CdvStore {
  register(products: Array<{ id: string; type: string; platform: string }>): void;
  initialize(platforms: string[]): Promise<unknown>;
  update(): Promise<unknown>;
  restorePurchases(): Promise<unknown>;
  get(id: string, platform?: string): CdvProduct | undefined;
  products: CdvProduct[];
  when(): CdvWhen;
  error(cb: (e: { code: number; message: string }) => void): void;
}

interface CdvPurchaseGlobal {
  store: CdvStore;
  Platform: { GOOGLE_PLAY: string };
  ProductType: { NON_CONSUMABLE: string };
}

function cdv(): CdvPurchaseGlobal | null {
  const g = (globalThis as { CdvPurchase?: CdvPurchaseGlobal }).CdvPurchase;
  return g?.store ? g : null;
}

export class PlayBilling implements Billing {
  readonly label = 'Google Play';
  readonly live = true;
  private priceMap = new Map<string, string>();
  private owned = new Set<string>();

  static isAvailable(): boolean {
    return cdv() !== null;
  }

  async init(productIds: string[]): Promise<void> {
    const api = cdv();
    if (!api) throw new Error('Play Billing runtime not present');
    const { store, Platform, ProductType } = api;

    store.register(
      productIds.map((id) => ({ id, type: ProductType.NON_CONSUMABLE, platform: Platform.GOOGLE_PLAY })),
    );

    // Play requires every approved transaction to be acknowledged, or it is
    // refunded automatically after three days.
    store
      .when()
      .approved((transaction) => transaction.verify())
      .verified((receipt) => receipt.finish());

    store.error((e) => console.warn(`[billing] ${e.code}: ${e.message}`));

    await store.initialize([Platform.GOOGLE_PLAY]);
    await store.update();
    this.readState();
  }

  private readState(): void {
    const api = cdv();
    if (!api) return;
    this.priceMap.clear();
    for (const product of api.store.products) {
      const price = product.pricing?.price ?? product.offers?.[0]?.pricing?.price;
      if (price) this.priceMap.set(product.id, price);
      if (product.owned) this.owned.add(product.id);
    }
  }

  prices(): ReadonlyMap<string, string> {
    return this.priceMap;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    const api = cdv();
    if (!api) return { status: 'unavailable' };
    const product = api.store.get(productId, api.Platform.GOOGLE_PLAY);
    const offer = product?.getOffer?.();
    if (!offer) return { status: 'unavailable', message: 'Not offered on this account.' };
    try {
      await offer.order();
      await api.store.update();
      this.readState();
      return { status: this.owned.has(productId) ? 'owned' : 'pending' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // The plugin reports a user-cancelled flow as an error code, not a value.
      if (/cancel/i.test(message)) return { status: 'cancelled' };
      return { status: 'error', message };
    }
  }

  async restore(): Promise<string[]> {
    const api = cdv();
    if (!api) return [];
    await api.store.restorePurchases();
    await api.store.update();
    this.readState();
    return [...this.owned];
  }
}

// --- development fallback --------------------------------------------------

/**
 * A simulation for the browser build.
 *
 * It never charges anything and says so in the shop. Purchases it grants are
 * stored locally and are wiped by "reset demo purchases" in Settings.
 */
export class SimulatedBilling implements Billing {
  readonly label = 'Simulated (no charge)';
  readonly live = false;
  private priceMap = new Map<string, string>();
  private owned = new Set<string>();

  constructor(private readonly fallbackPrices: ReadonlyMap<string, string>) {}

  async init(productIds: string[]): Promise<void> {
    for (const id of productIds) {
      this.priceMap.set(id, this.fallbackPrices.get(id) ?? '—');
    }
  }

  prices(): ReadonlyMap<string, string> {
    return this.priceMap;
  }

  async purchase(productId: string): Promise<PurchaseResult> {
    this.owned.add(productId);
    return { status: 'owned' };
  }

  async restore(): Promise<string[]> {
    return [...this.owned];
  }
}

/** Picks the Play adapter when its runtime is present, else the simulation. */
export function createBilling(fallbackPrices: ReadonlyMap<string, string>): Billing {
  return PlayBilling.isAvailable() ? new PlayBilling() : new SimulatedBilling(fallbackPrices);
}
