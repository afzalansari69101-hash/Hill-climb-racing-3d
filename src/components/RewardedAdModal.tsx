import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Clapperboard,
  Coins,
  Fuel,
  Gift,
  Loader2,
  Smartphone,
  X,
} from 'lucide-react';
import {
  AdManagerState,
  adsManager,
  REWARDED_AD_OFFERS,
  RewardedAdOfferId,
  RewardedAdResult,
} from '../game/AdsManager.js';

interface RewardedAdPanelProps {
  canRefuelActiveRun: boolean;
  onRewardConfirmed: (offerId: RewardedAdOfferId, result: RewardedAdResult) => void;
}

const OFFER_ORDER: RewardedAdOfferId[] = ['free_coins', 'extra_fuel', 'bonus_reward'];

export function RewardedAdPanel({
  canRefuelActiveRun,
  onRewardConfirmed,
}: RewardedAdPanelProps) {
  const [adState, setAdState] = useState<AdManagerState>(() => adsManager.getState());
  const [activeOfferId, setActiveOfferId] = useState<RewardedAdOfferId | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'neutral' | 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setAdState(adsManager.getState());
    return adsManager.subscribe(setAdState);
  }, []);

  const nativeReady =
    adState.adsEnabled && adState.isCapacitorAndroid && adState.nativePluginAvailable;

  const handleRequestAd = async (offerId: RewardedAdOfferId) => {
    if (adState.rewardedLoading) return;
    setActiveOfferId(offerId);
    setFeedback(null);

    const result = await adsManager.showRewardedAd(offerId);
    setActiveOfferId(null);

    if (result.granted && result.sdkConfirmed) {
      onRewardConfirmed(offerId, result);
      setFeedback({
        tone: 'success',
        text: result.message || 'Reward confirmed by native AdMob SDK.',
      });
      return;
    }

    setFeedback({
      tone: result.error ? 'error' : 'neutral',
      text:
        result.message ||
        'Native AdMob is not active in this environment. No reward was granted.',
    });
  };

  return (
    <div className="space-y-4">
      {/* Platform & SDK Status Banner */}
      <div className="rounded-xl border border-white/10 bg-[#07101b] p-4 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display font-bold text-sm text-white">
              Rewarded Video Offers (Optional)
            </span>
            <span className="font-telemetry text-xs text-slate-400">
              {nativeReady
                ? 'Capacitor Android SDK Ready'
                : adState.isCapacitorAndroid
                ? 'Android · AdMob Disabled'
                : 'Browser Preview · Native Ads Disabled'}
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Rewards are granted strictly after the Google AdMob SDK confirms full ad completion inside the Android Capacitor build.
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${
            feedback.tone === 'success'
              ? 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
              : feedback.tone === 'error'
              ? 'border-red-400/40 bg-red-950/30 text-red-200'
              : 'border-amber-400/35 bg-amber-950/25 text-amber-200'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Three Optional Rewarded Ad Placements */}
      <div className="grid grid-cols-1 gap-3">
        {OFFER_ORDER.map((offerId) => {
          const offer = REWARDED_AD_OFFERS[offerId];
          const isLoadingThis = adState.rewardedLoading && activeOfferId === offerId;
          const isBusy = adState.rewardedLoading;

          return (
            <div
              key={offer.id}
              className="rounded-xl border border-white/10 bg-[#102236] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#07101b] border border-white/10 flex items-center justify-center shrink-0">
                  {offer.id === 'free_coins' && <Coins className="w-5 h-5 text-amber-400" />}
                  {offer.id === 'extra_fuel' && <Fuel className="w-5 h-5 text-emerald-400" />}
                  {offer.id === 'bonus_reward' && <Gift className="w-5 h-5 text-cyan-400" />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base text-white">
                      {offer.title}
                    </span>
                    <span className="text-slate-500" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-telemetry text-xs font-semibold text-amber-300">
                      {offer.id === 'extra_fuel' && !canRefuelActiveRun
                        ? '+200 Fuel Bonus Coins'
                        : offer.rewardLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{offer.description}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRequestAd(offer.id)}
                className={`px-4 py-2.5 rounded-lg font-display font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  isBusy
                    ? 'bg-slate-800 text-slate-400 cursor-wait'
                    : nativeReady
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer'
                }`}
              >
                {isLoadingThis ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading Ad</span>
                  </>
                ) : (
                  <>
                    <Clapperboard className="w-4 h-4" />
                    <span>{nativeReady ? 'Watch Ad' : 'Android Only'}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {adState.lastError && (
        <p className="text-xs text-red-300 px-1">SDK Error: {adState.lastError}</p>
      )}
    </div>
  );
}

interface RewardedAdModalProps {
  open: boolean;
  canRefuelActiveRun: boolean;
  coins: number;
  gems: number;
  onRewardConfirmed: (offerId: RewardedAdOfferId, result: RewardedAdResult) => void;
  onClose: () => void;
}

export function RewardedAdModal({
  open,
  canRefuelActiveRun,
  coins,
  gems,
  onRewardConfirmed,
  onClose,
}: RewardedAdModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Rewarded Ad Offers"
    >
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-cyan-400/30 bg-[#0b1726] shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#07101b]">
          <div className="flex items-center gap-2.5">
            <Clapperboard className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-xl font-bold tracking-wide">
              Optional Rewarded Ads
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-telemetry text-xs text-amber-300 tabular-nums">
              {coins.toLocaleString()} C · {gems} G
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Rewarded Ads"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <RewardedAdPanel
            canRefuelActiveRun={canRefuelActiveRun}
            onRewardConfirmed={onRewardConfirmed}
          />
        </div>
      </div>
    </div>
  );
}
