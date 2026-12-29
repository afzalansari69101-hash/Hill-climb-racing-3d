/**
 * PROJECT PAHAD – Modular AdMob Preparation Manager (Capacitor Android Ready)
 *
 * IMPORTANT:
 * - Native AdMob functionality is intentionally DISABLED (`ADMOB_CONFIG.enabled = false`)
 *   until Capacitor Android & `@capacitor-community/admob` integration is completed.
 * - Inside the browser preview, native ads are gracefully disabled and never rendered.
 * - Rewarded ad callbacks NEVER grant coins, extra fuel, or bonus rewards unless the
 *   native Capacitor AdMob SDK explicitly confirms that the user completed the ad.
 *
 * ---------------------------------------------------------------------------
 * FUTURE CAPACITOR ANDROID INTEGRATION CHECKLIST:
 * 1. Install packages in your native workspace:
 *      npm install @capacitor/core @capacitor/android @capacitor-community/admob
 *      npx cap add android
 * 2. Add your AdMob App ID inside `android/app/src/main/AndroidManifest.xml`:
 *      <meta-data
 *        android:name="com.google.android.gms.ads.APPLICATION_ID"
 *        android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"/>
 * 3. Replace placeholder IDs in `ADMOB_CONFIG` below (use Google test IDs first,
 *    then production Ad Unit IDs from your AdMob console).
 * 4. Import `{ AdMob, BannerAdSize, BannerAdPosition, RewardAdPluginEvents }` from
 *    `@capacitor-community/admob` (or access `window.Capacitor.Plugins.AdMob`) at the
 *    marked integration points below and set `ADMOB_CONFIG.enabled = true`.
 * ---------------------------------------------------------------------------
 */

export const ADMOB_CONFIG = {
  // Master switch: keep false until native Capacitor + @capacitor-community/admob is wired on Android.
  enabled: false,

  // Keep true while testing in Android Studio / internal testing tracks.
  testingMode: true,

  // Replace with your real AdMob App ID (also mirror in android/app/src/main/AndroidManifest.xml).
  appId: 'ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY',

  // Replace with your real AdMob Ad Unit IDs from Google AdMob Console.
  bannerAdUnitId: 'ca-app-pub-XXXXXXXXXXXXXXXX/BBBBBBBBBB',
  interstitialAdUnitId: 'ca-app-pub-XXXXXXXXXXXXXXXX/IIIIIIIIII',
  rewardedAdUnitId: 'ca-app-pub-XXXXXXXXXXXXXXXX/RRRRRRRRRR',

  // Official Google Mobile Ads Android test IDs for reference during Android verification.
  googleTestIds: {
    appId: 'ca-app-pub-3940256099942544~3347511713',
    bannerAdUnitId: 'ca-app-pub-3940256099942544/6300978111',
    interstitialAdUnitId: 'ca-app-pub-3940256099942544/1033173712',
    rewardedAdUnitId: 'ca-app-pub-3940256099942544/5224354917',
  },

  // Minimum interval between interstitial displays between runs (never during driving).
  interstitialCooldownMs: 90_000,
};

export const REWARDED_AD_OFFERS = {
  free_coins: {
    id: 'free_coins',
    title: 'Free Coins',
    rewardLabel: '+500 Coins',
    description: 'Watch a native rewarded video to receive 500 Coins in your garage.',
    coins: 500,
    gems: 0,
    fuelRefill: false,
  },
  extra_fuel: {
    id: 'extra_fuel',
    title: 'Extra Fuel',
    rewardLabel: 'Full Fuel Refill',
    description: 'Refuel your vehicle after running out of fuel (or gain +200 Fuel Bonus Coins in menu).',
    coins: 200,
    gems: 0,
    fuelRefill: true,
  },
  bonus_reward: {
    id: 'bonus_reward',
    title: 'Bonus Reward',
    rewardLabel: '+350 Coins & +15 Gems',
    description: 'Claim a Mountain Supply bundle of Coins and Gems after full ad completion.',
    coins: 350,
    gems: 15,
    fuelRefill: false,
  },
};

/**
 * Detects whether the game is running in a standard Web Browser or inside
 * a native Capacitor Android runtime.
 */
export function detectAdPlatform() {
  if (typeof window === 'undefined') {
    return {
      platform: 'ssr',
      isBrowser: false,
      isCapacitorNative: false,
      isCapacitorAndroid: false,
      nativePluginAvailable: false,
      plugin: null,
    };
  }

  const cap = window.Capacitor ?? null;
  const rawPlatform = typeof cap?.getPlatform === 'function' ? cap.getPlatform() : 'web';
  const isCapacitorNative =
    typeof cap?.isNativePlatform === 'function' ? Boolean(cap.isNativePlatform()) : false;
  const isCapacitorAndroid = isCapacitorNative && rawPlatform === 'android';
  const plugin = cap?.Plugins?.AdMob ?? null;

  return {
    platform: isCapacitorNative ? rawPlatform : 'web',
    isBrowser: !isCapacitorNative || rawPlatform === 'web',
    isCapacitorNative,
    isCapacitorAndroid,
    nativePluginAvailable: Boolean(plugin),
    plugin,
  };
}

class AdsManager {
  constructor(config = ADMOB_CONFIG) {
    this.config = config;
    this.listeners = new Set();
    this.lastInterstitialAt = 0;

    const env = detectAdPlatform();
    this.state = {
      adsEnabled: Boolean(config.enabled),
      platform: env.platform,
      isBrowser: env.isBrowser,
      isCapacitorNative: env.isCapacitorNative,
      isCapacitorAndroid: env.isCapacitorAndroid,
      nativePluginAvailable: env.nativePluginAvailable,
      initialized: false,
      initializing: false,
      bannerVisible: false,
      bannerLoading: false,
      interstitialLoading: false,
      interstitialReady: false,
      rewardedLoading: false,
      rewardedReady: false,
      lastError: null,
      lastStatusMessage: env.isCapacitorAndroid
        ? 'Capacitor Android detected — AdMob integration disabled until configured.'
        : 'Browser mode — native AdMob ads are disabled.',
    };
  }

  getState() {
    return { ...this.state };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  _setState(patch) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      try {
        listener(this.getState());
      } catch (err) {
        console.error('[AdsManager] Listener error:', err);
      }
    }
  }

  _refreshEnvironment() {
    const env = detectAdPlatform();
    this._setState({
      adsEnabled: Boolean(this.config.enabled),
      platform: env.platform,
      isBrowser: env.isBrowser,
      isCapacitorNative: env.isCapacitorNative,
      isCapacitorAndroid: env.isCapacitorAndroid,
      nativePluginAvailable: env.nativePluginAvailable,
    });
    return env;
  }

  _resolveUnitId(key) {
    if (this.config.testingMode && this.config.googleTestIds?.[key]) {
      return this.config.googleTestIds[key];
    }
    return this.config[key];
  }

  _guardNativeExecution(actionLabel) {
    const env = this._refreshEnvironment();

    if (!this.config.enabled) {
      const msg = `${actionLabel}: AdMob is currently disabled until Capacitor Android integration is completed.`;
      this._setState({ lastError: null, lastStatusMessage: msg });
      return { allowed: false, reason: 'ads_disabled', message: msg, env };
    }

    if (!env.isCapacitorAndroid) {
      const msg = `${actionLabel}: Native AdMob is disabled in browser mode.`;
      this._setState({ lastError: null, lastStatusMessage: msg });
      return { allowed: false, reason: 'browser_unsupported', message: msg, env };
    }

    if (!env.plugin) {
      const msg = `${actionLabel}: Capacitor AdMob plugin is not installed or registered.`;
      this._setState({ lastError: msg, lastStatusMessage: msg });
      return { allowed: false, reason: 'plugin_missing', message: msg, env };
    }

    return { allowed: true, reason: null, message: '', env };
  }

  /**
   * Initializes the native AdMob SDK when running inside Capacitor Android with ads enabled.
   * Gracefully skips in browser preview or while disabled.
   */
  async initializeAds() {
    if (this.state.initializing) {
      return { ok: false, reason: 'already_initializing' };
    }

    const guard = this._guardNativeExecution('initializeAds');
    if (!guard.allowed) {
      return { ok: false, reason: guard.reason, message: guard.message };
    }

    this._setState({
      initializing: true,
      lastError: null,
      lastStatusMessage: 'Initializing AdMob SDK...',
    });

    try {
      const adMob = guard.env.plugin;
      // CAPACITOR ADMOB INTEGRATION POINT:
      // Connect `@capacitor-community/admob` initialization here:
      // await adMob.initialize({
      //   requestTrackingAuthorization: false,
      //   initializeForTesting: Boolean(this.config.testingMode),
      // });
      if (typeof adMob.initialize !== 'function') {
        throw new Error('AdMob.initialize() method is unavailable on native plugin.');
      }

      await adMob.initialize({
        initializeForTesting: Boolean(this.config.testingMode),
      });

      this._setState({
        initialized: true,
        initializing: false,
        lastError: null,
        lastStatusMessage: 'AdMob SDK initialized.',
      });
      return { ok: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this._setState({
        initialized: false,
        initializing: false,
        lastError: errorMessage,
        lastStatusMessage: `AdMob initialization failed: ${errorMessage}`,
      });
      return { ok: false, reason: 'init_failed', error: errorMessage };
    }
  }

  /**
   * Shows a bottom banner ad strictly outside active driving (menus / lobby).
   */
  async showBanner() {
    const guard = this._guardNativeExecution('showBanner');
    if (!guard.allowed) {
      return { ok: false, reason: guard.reason, message: guard.message };
    }

    if (!this.state.initialized) {
      const initRes = await this.initializeAds();
      if (!initRes.ok) return initRes;
    }

    this._setState({ bannerLoading: true, lastError: null });
    try {
      const adMob = guard.env.plugin;
      const adId = this._resolveUnitId('bannerAdUnitId');

      // CAPACITOR ADMOB INTEGRATION POINT:
      // Connect `@capacitor-community/admob` banner display here:
      // await adMob.showBanner({
      //   adId,
      //   adSize: BannerAdSize.ADAPTIVE_BANNER,
      //   position: BannerAdPosition.BOTTOM_CENTER,
      //   margin: 0,
      //   isTesting: Boolean(this.config.testingMode),
      // });
      if (typeof adMob.showBanner !== 'function') {
        throw new Error('AdMob.showBanner() method is unavailable on native plugin.');
      }

      await adMob.showBanner({
        adId,
        position: 'BOTTOM_CENTER',
        margin: 0,
        isTesting: Boolean(this.config.testingMode),
      });

      this._setState({
        bannerLoading: false,
        bannerVisible: true,
        lastStatusMessage: 'Banner ad visible.',
      });
      return { ok: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this._setState({
        bannerLoading: false,
        bannerVisible: false,
        lastError: errorMessage,
        lastStatusMessage: `Banner failed to load: ${errorMessage}`,
      });
      return { ok: false, reason: 'banner_failed', error: errorMessage };
    }
  }

  /**
   * Hides / removes any active banner ad (always called before active gameplay starts).
   */
  async hideBanner() {
    if (!this.state.bannerVisible) {
      return { ok: true, skipped: true };
    }

    const guard = this._guardNativeExecution('hideBanner');
    if (!guard.allowed) {
      this._setState({ bannerVisible: false, bannerLoading: false });
      return { ok: false, reason: guard.reason, message: guard.message };
    }

    try {
      const adMob = guard.env.plugin;
      // CAPACITOR ADMOB INTEGRATION POINT:
      // await adMob.hideBanner();
      if (typeof adMob.hideBanner === 'function') {
        await adMob.hideBanner();
      }
      this._setState({
        bannerVisible: false,
        bannerLoading: false,
        lastStatusMessage: 'Banner ad hidden.',
      });
      return { ok: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this._setState({
        bannerLoading: false,
        lastError: errorMessage,
      });
      return { ok: false, reason: 'hide_banner_failed', error: errorMessage };
    }
  }

  /**
   * Shows an interstitial ad strictly between runs (never interrupts active gameplay).
   */
  async showInterstitial() {
    const guard = this._guardNativeExecution('showInterstitial');
    if (!guard.allowed) {
      return { ok: false, reason: guard.reason, message: guard.message };
    }

    const now = Date.now();
    if (now - this.lastInterstitialAt < this.config.interstitialCooldownMs) {
      return { ok: false, reason: 'cooldown_active' };
    }

    if (!this.state.initialized) {
      const initRes = await this.initializeAds();
      if (!initRes.ok) return initRes;
    }

    this._setState({
      interstitialLoading: true,
      lastError: null,
      lastStatusMessage: 'Loading interstitial ad...',
    });

    try {
      const adMob = guard.env.plugin;
      const adId = this._resolveUnitId('interstitialAdUnitId');

      // CAPACITOR ADMOB INTEGRATION POINT:
      // await adMob.prepareInterstitial({ adId, isTesting: Boolean(this.config.testingMode) });
      // await adMob.showInterstitial();
      if (
        typeof adMob.prepareInterstitial !== 'function' ||
        typeof adMob.showInterstitial !== 'function'
      ) {
        throw new Error('AdMob interstitial methods are unavailable on native plugin.');
      }

      await adMob.prepareInterstitial({
        adId,
        isTesting: Boolean(this.config.testingMode),
      });
      await adMob.showInterstitial();

      this.lastInterstitialAt = Date.now();
      this._setState({
        interstitialLoading: false,
        interstitialReady: false,
        lastStatusMessage: 'Interstitial ad closed.',
      });
      return { ok: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this._setState({
        interstitialLoading: false,
        interstitialReady: false,
        lastError: errorMessage,
        lastStatusMessage: `Interstitial unavailable: ${errorMessage}`,
      });
      return { ok: false, reason: 'interstitial_failed', error: errorMessage };
    }
  }

  /**
   * Loads and shows a Rewarded Video Ad for an explicit offer (`free_coins`, `extra_fuel`, `bonus_reward`).
   *
   * SECURITY / FAIRNESS RULE:
   * - `granted` MUST remain `false` unless the native Capacitor AdMob SDK explicitly
   *   confirms the user earned the reward via the native Rewarded event / return payload.
   */
  async showRewardedAd(rewardType = 'free_coins') {
    const offer = REWARDED_AD_OFFERS[rewardType] ?? REWARDED_AD_OFFERS.free_coins;

    if (this.state.rewardedLoading) {
      return {
        ok: false,
        granted: false,
        sdkConfirmed: false,
        rewardType: offer.id,
        reason: 'already_loading',
        message: 'A rewarded ad request is already in progress.',
      };
    }

    const guard = this._guardNativeExecution('showRewardedAd');
    if (!guard.allowed) {
      return {
        ok: false,
        granted: false,
        sdkConfirmed: false,
        rewardType: offer.id,
        reason: guard.reason,
        message: guard.message,
      };
    }

    if (!this.state.initialized) {
      const initRes = await this.initializeAds();
      if (!initRes.ok) {
        return {
          ok: false,
          granted: false,
          sdkConfirmed: false,
          rewardType: offer.id,
          reason: initRes.reason,
          message: initRes.error || 'AdMob initialization failed.',
        };
      }
    }

    this._setState({
      rewardedLoading: true,
      lastError: null,
      lastStatusMessage: `Loading rewarded ad for ${offer.title}...`,
    });

    let listenerHandle = null;
    try {
      const adMob = guard.env.plugin;
      const adId = this._resolveUnitId('rewardedAdUnitId');

      if (
        typeof adMob.prepareRewardVideoAd !== 'function' ||
        typeof adMob.showRewardVideoAd !== 'function'
      ) {
        throw new Error('AdMob rewarded video methods are unavailable on native plugin.');
      }

      // CAPACITOR ADMOB INTEGRATION POINT:
      // Listen for the native Google Mobile Ads `onRewardedVideoAdReward` / `RewardAdPluginEvents.Rewarded`
      // confirmation event. Rewards are ONLY granted if the native SDK confirms completion.
      let sdkRewardConfirmed = false;
      let nativeRewardItem = null;

      if (typeof adMob.addListener === 'function') {
        listenerHandle = await adMob.addListener('onRewardedVideoAdReward', (rewardItem) => {
          sdkRewardConfirmed = true;
          nativeRewardItem = rewardItem ?? null;
        });
      }

      await adMob.prepareRewardVideoAd({
        adId,
        isTesting: Boolean(this.config.testingMode),
      });

      const showResult = await adMob.showRewardVideoAd();
      if (showResult && typeof showResult.amount === 'number' && showResult.amount > 0) {
        sdkRewardConfirmed = true;
        nativeRewardItem = showResult;
      }

      if (!sdkRewardConfirmed) {
        this._setState({
          rewardedLoading: false,
          rewardedReady: false,
          lastStatusMessage: 'Ad closed before reward was confirmed by AdMob SDK.',
        });
        return {
          ok: true,
          granted: false,
          sdkConfirmed: false,
          rewardType: offer.id,
          reason: 'reward_not_earned',
          message: 'Reward was not confirmed by the AdMob SDK.',
        };
      }

      this._setState({
        rewardedLoading: false,
        rewardedReady: false,
        lastError: null,
        lastStatusMessage: `${offer.title} reward confirmed by AdMob SDK.`,
      });

      return {
        ok: true,
        granted: true,
        sdkConfirmed: true,
        rewardType: offer.id,
        offer,
        nativeRewardItem,
        message: `${offer.rewardLabel} confirmed!`,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this._setState({
        rewardedLoading: false,
        rewardedReady: false,
        lastError: errorMessage,
        lastStatusMessage: `Rewarded ad failed: ${errorMessage}`,
      });
      return {
        ok: false,
        granted: false,
        sdkConfirmed: false,
        rewardType: offer.id,
        reason: 'rewarded_failed',
        error: errorMessage,
        message: `Rewarded ad error: ${errorMessage}`,
      };
    } finally {
      if (listenerHandle && typeof listenerHandle.remove === 'function') {
        try {
          await listenerHandle.remove();
        } catch {
          // Ignore listener cleanup errors on teardown
        }
      }
    }
  }
}

export const adsManager = new AdsManager(ADMOB_CONFIG);
export default adsManager;
