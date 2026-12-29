export type RewardedAdOfferId = 'free_coins' | 'extra_fuel' | 'bonus_reward';

export interface RewardedAdOffer {
  id: RewardedAdOfferId;
  title: string;
  rewardLabel: string;
  description: string;
  coins: number;
  gems: number;
  fuelRefill: boolean;
}

export interface AdManagerState {
  adsEnabled: boolean;
  platform: string;
  isBrowser: boolean;
  isCapacitorNative: boolean;
  isCapacitorAndroid: boolean;
  nativePluginAvailable: boolean;
  initialized: boolean;
  initializing: boolean;
  bannerVisible: boolean;
  bannerLoading: boolean;
  interstitialLoading: boolean;
  interstitialReady: boolean;
  rewardedLoading: boolean;
  rewardedReady: boolean;
  lastError: string | null;
  lastStatusMessage: string;
}

export interface AdActionResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string | null;
  message?: string;
  error?: string;
}

export interface RewardedAdResult {
  ok: boolean;
  granted: boolean;
  sdkConfirmed: boolean;
  rewardType: RewardedAdOfferId;
  reason?: string | null;
  message?: string;
  error?: string;
  offer?: RewardedAdOffer;
  nativeRewardItem?: unknown;
}

export declare const ADMOB_CONFIG: {
  enabled: boolean;
  testingMode: boolean;
  appId: string;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  rewardedAdUnitId: string;
  googleTestIds: {
    appId: string;
    bannerAdUnitId: string;
    interstitialAdUnitId: string;
    rewardedAdUnitId: string;
  };
  interstitialCooldownMs: number;
};

export declare const REWARDED_AD_OFFERS: Record<RewardedAdOfferId, RewardedAdOffer>;

export declare function detectAdPlatform(): {
  platform: string;
  isBrowser: boolean;
  isCapacitorNative: boolean;
  isCapacitorAndroid: boolean;
  nativePluginAvailable: boolean;
  plugin: unknown;
};

export declare const adsManager: {
  getState(): AdManagerState;
  subscribe(listener: (state: AdManagerState) => void): () => void;
  initializeAds(): Promise<AdActionResult>;
  showBanner(): Promise<AdActionResult>;
  hideBanner(): Promise<AdActionResult>;
  showInterstitial(): Promise<AdActionResult>;
  showRewardedAd(rewardType?: RewardedAdOfferId): Promise<RewardedAdResult>;
};

export default adsManager;
