/**
 * Rewarded video.
 *
 * One placement, and it is strictly opt-in: after a defeat the player may
 * choose to watch an ad to stand again where they fell. Nothing is ever shown
 * unprompted, there are no interstitials, and declining costs nothing but the
 * usual restart.
 *
 * Like billing, the AdMob runtime is detected rather than imported, so the web
 * build ships no ad SDK and an Android build without the plugin simply reports
 * that no ad is ready.
 */

export type AdPlacement = 'revive';

export interface Ads {
  readonly label: string;
  init(): Promise<void>;
  /** True when an ad can be shown right now. */
  isReady(placement: AdPlacement): boolean;
  /** Resolves true only if the viewer earned the reward. */
  show(placement: AdPlacement): Promise<boolean>;
}

interface AdMobPlugin {
  initialize(options: Record<string, unknown>): Promise<void>;
  prepareRewardVideoAd(options: Record<string, unknown>): Promise<unknown>;
  showRewardVideoAd(): Promise<{ type?: string; amount?: number } | undefined>;
  addListener(event: string, cb: (info: unknown) => void): Promise<unknown> | unknown;
}

function admob(): AdMobPlugin | null {
  const capacitor = (globalThis as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
  const plugin = capacitor?.Plugins?.AdMob as AdMobPlugin | undefined;
  return plugin && typeof plugin.showRewardVideoAd === 'function' ? plugin : null;
}

export interface AdMobConfig {
  /** Rewarded ad unit id from the AdMob console. */
  rewardedUnitId: string;
  /** Test device ids, and whether to serve test ads. Keep true until launch. */
  testing: boolean;
}

export class AdMobAds implements Ads {
  readonly label = 'AdMob';
  private ready = false;

  constructor(private readonly config: AdMobConfig) {}

  static isAvailable(): boolean {
    return admob() !== null;
  }

  async init(): Promise<void> {
    const plugin = admob();
    if (!plugin) return;
    await plugin.initialize({ initializeForTesting: this.config.testing });
    await this.preload();
  }

  private async preload(): Promise<void> {
    const plugin = admob();
    if (!plugin) return;
    try {
      await plugin.prepareRewardVideoAd({
        adId: this.config.rewardedUnitId,
        isTesting: this.config.testing,
      });
      this.ready = true;
    } catch (error) {
      this.ready = false;
      console.warn('[ads] could not preload rewarded ad', error);
    }
  }

  isReady(): boolean {
    return this.ready;
  }

  async show(): Promise<boolean> {
    const plugin = admob();
    if (!plugin || !this.ready) return false;
    this.ready = false;
    try {
      const reward = await plugin.showRewardVideoAd();
      // Queue the next one up so the offer is available again later.
      void this.preload();
      return Boolean(reward);
    } catch (error) {
      console.warn('[ads] rewarded ad failed', error);
      void this.preload();
      return false;
    }
  }
}

/**
 * Stand-in used in the browser: a short countdown in place of the video, so the
 * flow around it can be built and tested without an ad network.
 */
export class SimulatedAds implements Ads {
  readonly label = 'Simulated (no ad network)';

  async init(): Promise<void> {
    // Nothing to set up.
  }

  isReady(): boolean {
    return true;
  }

  async show(): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return true;
  }
}

export function createAds(config: AdMobConfig): Ads {
  return AdMobAds.isAvailable() ? new AdMobAds(config) : new SimulatedAds();
}
