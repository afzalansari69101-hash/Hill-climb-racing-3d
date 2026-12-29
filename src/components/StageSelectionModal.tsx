import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Coins,
  Lock,
  Play,
  Sun,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import { LEVELS } from '../game/levels';
import { DAY_TIME_PRESETS } from '../game/missions';
import { DayTimeMode, LevelConfig, LevelId, SaveData, WeatherId } from '../game/types';
import { WEATHER_LIST } from '../game/weather';
import { StageArtwork } from './StageArtwork';

interface StageSelectionModalProps {
  open: boolean;
  saveData: SaveData;
  onSelectStage: (levelId: LevelId) => void;
  onUnlockStage: (levelId: LevelId, cost: number) => void;
  onSelectWeather: (weatherId: WeatherId | 'auto') => void;
  onSelectDayTime: (mode: DayTimeMode) => void;
  onPlayStage: (levelId: LevelId) => void;
  onClose: () => void;
}

export function StageSelectionModal({
  open,
  saveData,
  onSelectStage,
  onUnlockStage,
  onSelectWeather,
  onSelectDayTime,
  onPlayStage,
  onClose,
}: StageSelectionModalProps) {
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [confirmUnlockStage, setConfirmUnlockStage] = useState<LevelConfig | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmUnlockStage(null);
      return;
    }
    const idx = Math.max(
      0,
      LEVELS.findIndex((l) => l.id === saveData.selectedLevel)
    );
    setFocusedIndex(idx);
    window.setTimeout(() => {
      scrollCardIntoView(idx, 'auto');
    }, 30);
  }, [open, saveData.selectedLevel]);

  const scrollCardIntoView = (index: number, behavior: ScrollBehavior = 'smooth') => {
    const container = carouselRef.current;
    if (!container) return;
    const card = container.children[index] as HTMLElement | undefined;
    if (card) {
      card.scrollIntoView({ behavior, inline: 'center', block: 'nearest' });
    }
  };

  const stepStage = (dir: -1 | 1) => {
    const next = Math.max(0, Math.min(LEVELS.length - 1, focusedIndex + dir));
    setFocusedIndex(next);
    scrollCardIntoView(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmUnlockStage) return;
      if (e.code === 'ArrowLeft') stepStage(-1);
      else if (e.code === 'ArrowRight') stepStage(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  const unlockedCount = saveData.unlockedStages.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Stage Selection"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-white/10 bg-[#0b1523] shadow-2xl overflow-hidden text-slate-100">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#07101b]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              Select Mountain Stage
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {unlockedCount} of {LEVELS.length} Open-World Biomes Unlocked
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1.5 text-amber-400 font-telemetry text-sm font-bold">
              <Coins className="w-4 h-4" />
              <span>{saveData.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Back
            </button>
          </div>
        </div>

        {/* Weather & Time Controls Bar */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#0d1a2b] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 mr-1">
              <CloudSun className="w-4 h-4" /> Weather:
            </span>
            <button
              type="button"
              onClick={() => onSelectWeather('auto')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                saveData.selectedWeather === 'auto'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white'
              }`}
            >
              Auto
            </button>
            {WEATHER_LIST.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWeather(w.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  saveData.selectedWeather === w.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                {w.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-300 mr-1">
              <Sun className="w-4 h-4" /> Time:
            </span>
            {DAY_TIME_PRESETS.map((dt) => (
              <button
                key={dt.id}
                type="button"
                onClick={() => onSelectDayTime(dt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  saveData.dayTimeMode === dt.id
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                {dt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Horizontal Scrolling Stage Carousel */}
        <div className="relative flex-1 flex flex-col justify-center overflow-hidden py-5 px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Previous Navigation Button */}
            <button
              type="button"
              disabled={focusedIndex === 0}
              onClick={() => stepStage(-1)}
              aria-label="Previous Stage"
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                focusedIndex === 0
                  ? 'border-white/5 bg-slate-900/40 text-slate-600 cursor-not-allowed'
                  : 'border-white/15 bg-slate-800/90 hover:bg-amber-400 hover:text-slate-950 text-white cursor-pointer'
              }`}
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Scrollable Cards Track */}
            <div
              ref={carouselRef}
              className="flex-1 flex items-stretch gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 pt-1 px-1"
            >
              {LEVELS.map((lvl, idx) => {
                const isSelected = saveData.selectedLevel === lvl.id;
                const isUnlocked = saveData.unlockedStages.includes(lvl.id);
                const bestDist = saveData.bestDistanceByLevel[lvl.id] ?? 0;
                const bestScore = saveData.bestScoreByLevel[lvl.id] ?? 0;
                const canAfford = saveData.coins >= lvl.unlockCost;

                return (
                  <div
                    key={lvl.id}
                    onClick={() => {
                      setFocusedIndex(idx);
                      if (isUnlocked) onSelectStage(lvl.id);
                    }}
                    className={`snap-center shrink-0 w-[280px] sm:w-[320px] rounded-2xl border transition-all flex flex-col justify-between overflow-hidden cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-[#12263e] shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                        : isUnlocked
                        ? 'border-white/12 bg-[#0f1d2e] hover:border-cyan-400/50'
                        : 'border-white/10 bg-[#0a1421] hover:border-amber-400/40'
                    }`}
                  >
                    {/* Top Environment Thumbnail */}
                    <div>
                      <div className="relative h-44 w-full overflow-hidden border-b border-white/10">
                        <StageArtwork levelId={lvl.id} className="w-full h-full object-cover" />
                        {!isUnlocked && (
                          <div className="absolute inset-0 bg-slate-950/55 flex flex-col items-center justify-center gap-1.5">
                            <div className="w-12 h-12 rounded-full bg-slate-900/90 border border-amber-400/60 flex items-center justify-center">
                              <Lock className="w-6 h-6 text-amber-400" />
                            </div>
                            <span className="font-telemetry text-xs font-bold text-amber-300">
                              {lvl.unlockCost.toLocaleString()} Coins
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Stage Info */}
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-xl font-bold text-white leading-tight">
                              {lvl.name}
                            </h3>
                            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                              <span
                                className={
                                  lvl.difficulty === 'Extreme'
                                    ? 'text-rose-400 font-semibold'
                                    : lvl.difficulty === 'Hard'
                                    ? 'text-orange-400 font-semibold'
                                    : lvl.difficulty === 'Medium'
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-emerald-400 font-semibold'
                                }
                              >
                                {lvl.difficulty}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{isSelected ? 'Selected' : isUnlocked ? 'Unlocked' : 'Locked'}</span>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                          )}
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                          {lvl.subtitle}
                        </p>

                        <div className="text-[11px] text-slate-400">
                          {lvl.highlights.join(' · ')}
                        </div>

                        {/* Best Distance & Best Score */}
                        <div className="pt-2.5 border-t border-white/10 grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <div className="text-slate-400">Best Distance</div>
                            <div className="font-telemetry font-bold text-sm text-white mt-0.5 flex items-center gap-1">
                              <Trophy className="w-3.5 h-3.5 text-amber-400" />
                              {bestDist} m
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Best Score</div>
                            <div className="font-telemetry font-bold text-sm text-cyan-300 mt-0.5">
                              {bestScore.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Action Footer */}
                    <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                      {isUnlocked ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectStage(lvl.id);
                            }}
                            className={`flex-1 py-2.5 rounded-xl font-display font-bold text-xs tracking-wider uppercase transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-white'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select Stage'}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayStage(lvl.id);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs tracking-wider uppercase flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-slate-950" />
                            Drive
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmUnlockStage(lvl);
                          }}
                          className={`w-full py-2.5 rounded-xl font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                          }`}
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Unlock · {lvl.unlockCost.toLocaleString()} C</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Next Navigation Button */}
            <button
              type="button"
              disabled={focusedIndex === LEVELS.length - 1}
              onClick={() => stepStage(1)}
              aria-label="Next Stage"
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                focusedIndex === LEVELS.length - 1
                  ? 'border-white/5 bg-slate-900/40 text-slate-600 cursor-not-allowed'
                  : 'border-white/15 bg-slate-800/90 hover:bg-amber-400 hover:text-slate-950 text-white cursor-pointer'
              }`}
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* Quick Jump Stage Strip */}
          <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
            {LEVELS.map((lvl, idx) => {
              const selected = saveData.selectedLevel === lvl.id;
              const unlocked = saveData.unlockedStages.includes(lvl.id);
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    setFocusedIndex(idx);
                    scrollCardIntoView(idx);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    focusedIndex === idx
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : selected
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                      : unlocked
                      ? 'bg-slate-800/80 text-slate-300 hover:text-white'
                      : 'bg-slate-900 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {lvl.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Unlock Stage Confirmation Popup */}
      {confirmUnlockStage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#0f1d2e] p-5 shadow-2xl space-y-4">
            <div className="relative h-32 rounded-xl overflow-hidden border border-white/10">
              <StageArtwork levelId={confirmUnlockStage.id} className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                Unlock {confirmUnlockStage.name}?
              </h3>
              <p className="text-xs text-slate-300 mt-1">{confirmUnlockStage.subtitle}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#08121e] p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Unlock Cost</span>
                <span className="font-telemetry font-bold text-amber-400">
                  {confirmUnlockStage.unlockCost.toLocaleString()} Coins
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Your Balance</span>
                <span className="font-telemetry font-bold text-white">
                  {saveData.coins.toLocaleString()} Coins
                </span>
              </div>
            </div>

            {saveData.coins < confirmUnlockStage.unlockCost && (
              <p className="text-xs font-semibold text-rose-400">
                You need {(confirmUnlockStage.unlockCost - saveData.coins).toLocaleString()} more
                coins to unlock this stage.
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmUnlockStage(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saveData.coins < confirmUnlockStage.unlockCost}
                onClick={() => {
                  onUnlockStage(confirmUnlockStage.id, confirmUnlockStage.unlockCost);
                  setConfirmUnlockStage(null);
                }}
                className={`flex-1 py-2.5 rounded-xl font-display font-bold text-sm uppercase tracking-wide ${
                  saveData.coins >= confirmUnlockStage.unlockCost
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Confirm Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
