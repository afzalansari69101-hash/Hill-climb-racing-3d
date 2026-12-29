import { useEffect, useState } from 'react';
import {
  Car,
  Clapperboard,
  Clock,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Crown,
  Download,
  Film,
  MapPin,
  Mountain,
  Palette,
  Play,
  Plus,
  Power,
  RefreshCw,
  Settings,
  ShoppingCart,
  Snowflake,
  Sun,
  Target,
  Trophy,
  Users,
  Wind,
} from 'lucide-react';
import { loadGhostRun } from '../game/ghost';
import { DAY_TIME_PRESETS, GAME_MODES, getPlayerLevelInfo, STAGE_WEATHER } from '../game/missions';
import { GameMode, SaveData } from '../game/types';
import { resolveActiveWeather } from '../game/weather';
import { DAILY_SPIN_COOLDOWN_MS } from './DailySpinModal';
import { MenuModalKind } from './MenuModals';

interface MainMenuOverlayProps {
  saveData: SaveData;
  onPlayGame: () => void;
  onOpenGarage: (tab: 'levels' | 'vehicles') => void;
  onOpenModal: (modal: MenuModalKind) => void;
  onOpenMultiplayer: () => void;
  onOpenTeaser: () => void;
  onCycleWeather: () => void;
  onCycleDayTime: () => void;
  onSelectGameMode: (mode: GameMode) => void;
  onClaimDailyReward: () => void;
}

const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MainMenuOverlay({
  saveData,
  onPlayGame,
  onOpenGarage,
  onOpenModal,
  onOpenMultiplayer,
  onOpenTeaser,
  onCycleWeather,
  onCycleDayTime,
  onSelectGameMode,
  onClaimDailyReward,
}: MainMenuOverlayProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setInstallPrompt(null);
    }
  };

  const stageMeta = STAGE_WEATHER[saveData.selectedLevel] ?? {
    label: 'Green Valley',
    weather: 'Sunny',
  };
  const activeWeather = resolveActiveWeather(saveData.selectedWeather, saveData.selectedLevel);
  const dayTimeMeta =
    DAY_TIME_PRESETS.find((d) => d.id === saveData.dayTimeMode) ?? DAY_TIME_PRESETS[0];
  const bestDistance = saveData.bestDistanceByLevel[saveData.selectedLevel] ?? 0;
  const stageGhost = loadGhostRun(saveData.selectedLevel);
  const { level: playerLevel, progressPct } = getPlayerLevelInfo(saveData.xp);

  const remainingDailyMs = Math.max(0, saveData.lastDailyClaimAt + DAILY_COOLDOWN_MS - nowMs);
  const dailyReady = remainingDailyMs === 0;
  const remainingSpinMs = Math.max(0, saveData.lastDailySpinAt + DAILY_SPIN_COOLDOWN_MS - nowMs);
  const spinReady = remainingSpinMs === 0;

  const handleDailyClick = () => {
    if (!dailyReady) return;
    onClaimDailyReward();
    setRewardToast('+500 Coins & +25 Gems Claimed!');
    window.setTimeout(() => setRewardToast(null), 2400);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto md:overflow-hidden safe-area-inset select-none gap-2 sm:gap-3">
      {/* TOP BAR: Logo (Left) + Player Card + Currency + Action Icons (Right) */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3 shrink-0">
        {/* TOP-LEFT: PROJECT PAHAD Mountain Emblem */}
        <div className="pointer-events-auto relative flex flex-col items-start shrink-0">
          {/* Illustrated Snowy Mountain & Pine Crest */}
          <div className="relative w-56 sm:w-72 pt-7 sm:pt-9">
            <svg
              viewBox="0 0 280 95"
              className="absolute -top-1 left-2 w-52 sm:w-64 h-20 sm:h-24 pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
              aria-hidden="true"
            >
              {/* Mountain shadow peak */}
              <polygon points="30,86 105,12 165,86" fill="#0f2942" />
              <polygon points="105,12 165,86 122,86 98,42" fill="#e2e8f0" />
              <polygon points="105,12 88,44 104,40 112,50" fill="#ffffff" />
              {/* Secondary peak */}
              <polygon points="118,86 175,24 238,86" fill="#163859" />
              <polygon points="175,24 238,86 196,86 168,52" fill="#f8fafc" />
              {/* Left & right pine silhouettes */}
              <polygon points="12,86 24,52 36,86" fill="#14532d" />
              <polygon points="24,86 38,44 52,86" fill="#166534" />
              <polygon points="222,86 234,54 246,86" fill="#14532d" />
              <polygon points="236,86 250,48 264,86" fill="#166534" />
            </svg>

            <div className="relative z-10 pl-3 -rotate-2">
              <div className="font-display italic font-bold text-2xl sm:text-3xl tracking-wider leading-none text-slate-100 pahad-logo-stroke drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]">
                PROJECT
              </div>
              <div
                className="font-display italic font-bold text-4xl sm:text-5xl tracking-wide leading-[0.88] pahad-logo-stroke drop-shadow-[0_5px_12px_rgba(0,0,0,0.9)]"
                style={{
                  backgroundImage: 'linear-gradient(180deg, #fde047 0%, #f97316 58%, #dc2626 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                PAHAD
              </div>
              <div className="mt-1 inline-block bg-slate-950/80 border-y border-emerald-400/40 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold italic tracking-wide text-amber-100 shadow-md">
                Open World Mountain Adventure
              </div>
            </div>
          </div>
        </div>

        {/* TOP CENTER + TOP RIGHT HUD */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2 sm:gap-4">
          {/* Player Avatar & Level */}
          <div className="flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full bg-gradient-to-r from-[#0e2238]/95 to-[#0b1726]/70 border border-sky-400/35 shadow-lg">
            {/* Illustrated Sunglasses Driver Avatar */}
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 border-amber-400 bg-gradient-to-b from-sky-500 to-slate-800 overflow-hidden shrink-0 flex items-center justify-center shadow">
              <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
                <circle cx="32" cy="32" r="32" fill="#1e3a5f" />
                <path d="M12 64 C14 48, 50 48, 52 64 Z" fill="#0f172a" />
                <path d="M25 46 L39 46 L36 55 L28 55 Z" fill="#d99b72" />
                <ellipse cx="32" cy="30" rx="13" ry="15" fill="#e8b088" />
                <path d="M19 24 C19 11, 45 11, 45 24 C42 18, 22 18, 19 24 Z" fill="#111827" />
                {/* Sunglasses */}
                <rect x="20" y="25" width="11" height="7" rx="2" fill="#09090b" stroke="#64748b" strokeWidth="1" />
                <rect x="33" y="25" width="11" height="7" rx="2" fill="#09090b" stroke="#64748b" strokeWidth="1" />
                <line x1="31" y1="27" x2="33" y2="27" stroke="#94a3b8" strokeWidth="1.5" />
                <path d="M27 38 Q32 41 37 38" fill="none" stroke="#9a5c3a" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-[82px]">
              <div className="text-xs sm:text-sm font-bold text-white leading-tight truncate max-w-[110px]">
                {saveData.playerName}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-telemetry text-[11px] font-bold text-amber-300">
                  Lv. {playerLevel}
                </span>
                <div className="w-14 h-2 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Coins Counter */}
          <div className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-full bg-[#0d1d2f]/90 border border-amber-400/35 shadow-lg">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 border border-yellow-100 flex items-center justify-center shadow text-slate-950 font-black text-xs">
              $
            </div>
            <span className="font-telemetry font-bold text-sm sm:text-base text-white px-1 min-w-[54px] text-center">
              {saveData.coins}
            </span>
            <button
              type="button"
              onClick={() => onOpenModal('watch_ad')}
              aria-label="Get More Coins"
              className="w-7 h-7 rounded-md bg-gradient-to-b from-lime-400 to-emerald-600 hover:from-lime-300 hover:to-emerald-500 border border-lime-200/60 flex items-center justify-center text-white shadow cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>

          {/* Diamonds / Gems Counter */}
          <div className="hidden sm:flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-full bg-[#0d1d2f]/90 border border-cyan-400/35 shadow-lg">
            <div className="w-7 h-7 flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-6 h-6 drop-shadow" aria-hidden="true">
                <polygon points="6,3 18,3 22,9 12,21 2,9" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
                <polygon points="6,3 18,3 15,9 9,9" fill="#7dd3fc" />
                <polygon points="9,9 15,9 12,21" fill="#0284c7" />
              </svg>
            </div>
            <span className="font-telemetry font-bold text-base text-white px-1 min-w-[38px] text-center">
              {saveData.gems}
            </span>
            <button
              type="button"
              onClick={() => onOpenModal('store')}
              aria-label="Gem Exchange"
              className="w-7 h-7 rounded-md bg-gradient-to-b from-lime-400 to-emerald-600 hover:from-lime-300 hover:to-emerald-500 border border-lime-200/60 flex items-center justify-center text-white shadow cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>

          {/* Top-Right 3 Glossy Icon Square Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenModal('leaderboard')}
              title="Leaderboard & Records"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-b from-[#294366] to-[#122238] hover:from-[#345582] hover:to-[#182d4a] border border-sky-300/35 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <Trophy className="w-5 h-5 text-amber-400" />
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              title="Settings & Controls"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-b from-[#294366] to-[#122238] hover:from-[#345582] hover:to-[#182d4a] border border-sky-300/35 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <Settings className="w-5 h-5 text-slate-100" />
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              title="Options & Reset"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-b from-red-500 to-red-800 hover:from-red-400 hover:to-red-700 border border-red-300/45 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <Power className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Reward Claim Toast */}
      {rewardToast && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 px-5 py-2 rounded-xl bg-emerald-600 border border-emerald-300 text-white font-display font-bold text-sm shadow-xl">
          {rewardToast}
        </div>
      )}

      {/* MIDDLE ROW: Side-by-side on Landscape/Desktop, Stacked clean grid on Mobile Portrait */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 my-auto py-1 shrink-0">
        {/* LEFT COLUMN: Menu Buttons (2-col compact grid on portrait phones, stacked column on sm+/landscape) */}
        <nav className="pointer-events-auto grid grid-cols-2 sm:flex sm:flex-col gap-1.5 sm:gap-2 w-full sm:w-52 md:w-56">
          {/* 1. PLAY GAME (Bright Gold/Amber CTA) */}
          <button
            type="button"
            onClick={onPlayGame}
            className="pahad-btn-left group relative flex items-center gap-3 px-4 py-2.5 sm:py-3 bg-gradient-to-b from-[#ffd426] via-[#f59e0b] to-[#d97706] hover:from-[#ffe055] hover:to-[#ea580c] text-slate-950 font-display font-extrabold text-base sm:text-lg tracking-wide shadow-[0_6px_16px_rgba(0,0,0,0.5)] border border-amber-200/70 cursor-pointer transition-transform active:scale-[0.98]"
          >
            <span className="w-7 h-7 flex items-center justify-center rounded bg-white/30 text-white drop-shadow">
              <Play className="w-5 h-5 fill-white text-white" />
            </span>
            <span className="whitespace-nowrap">PLAY GAME</span>
          </button>

          {/* 1B. MULTIPLAYER (Live WebSocket Race) */}
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-sky-600/95 via-sky-700/90 to-indigo-900/90 hover:from-sky-500 hover:to-indigo-700 text-white font-display font-bold text-sm sm:text-base tracking-wide border border-sky-300/45 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <Users className="w-5 h-5 text-cyan-200 shrink-0" />
            <span className="whitespace-nowrap">MULTIPLAYER</span>
          </button>

          {/* 2. GARAGE */}
          <button
            type="button"
            onClick={() => onOpenGarage('vehicles')}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#0e2a45]/92 via-[#0e2339]/90 to-[#091829]/85 hover:from-[#163f66] hover:to-[#112d4a] text-white font-display font-bold text-sm sm:text-base tracking-wide border border-cyan-300/25 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <Car className="w-5 h-5 text-white shrink-0" />
            <span className="whitespace-nowrap">GARAGE</span>
          </button>

          {/* 3. WORLD MAP */}
          <button
            type="button"
            onClick={() => onOpenGarage('levels')}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#0e2a45]/92 via-[#0e2339]/90 to-[#091829]/85 hover:from-[#163f66] hover:to-[#112d4a] text-white font-display font-bold text-sm sm:text-base tracking-wide border border-emerald-300/25 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <polygon points="2,6 9,3 15,6 22,3 22,18 15,21 9,18 2,21" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.2" />
                <circle cx="13" cy="9" r="3" fill="#ef4444" />
              </svg>
            </span>
            <span className="whitespace-nowrap">WORLD MAP</span>
          </button>

          {/* 4. MISSIONS */}
          <button
            type="button"
            onClick={() => onOpenModal('missions')}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#0e2a45]/92 via-[#0e2339]/90 to-[#091829]/85 hover:from-[#163f66] hover:to-[#112d4a] text-white font-display font-bold text-sm sm:text-base tracking-wide border border-amber-300/25 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <Target className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="whitespace-nowrap">MISSIONS</span>
          </button>

          {/* 5. VEHICLE SHOP */}
          <button
            type="button"
            onClick={() => onOpenGarage('vehicles')}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#0e2a45]/92 via-[#0e2339]/90 to-[#091829]/85 hover:from-[#163f66] hover:to-[#112d4a] text-white font-display font-bold text-sm sm:text-base tracking-wide border border-sky-300/25 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <ShoppingCart className="w-5 h-5 text-slate-100 shrink-0" />
            <span className="whitespace-nowrap">VEHICLE SHOP</span>
          </button>

          {/* 6. CUSTOMIZATION */}
          <button
            type="button"
            onClick={() => onOpenModal('customization')}
            className="pahad-btn-left flex items-center gap-3 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#0e2a45]/92 via-[#0e2339]/90 to-[#091829]/85 hover:from-[#163f66] hover:to-[#112d4a] text-white font-display font-bold text-sm sm:text-base tracking-wide border border-teal-300/25 shadow-lg cursor-pointer transition-transform active:scale-[0.98]"
          >
            <Palette className="w-5 h-5 text-slate-100 shrink-0" />
            <span className="whitespace-nowrap">CUSTOMIZATION</span>
          </button>
        </nav>

        {/* RIGHT COLUMN: Location/Weather/Time/Best Card + Daily Reward Card */}
        <div className="pointer-events-auto flex flex-col gap-2 sm:gap-3 w-full sm:w-56 md:w-60">
          {/* Current Location & Stats Card */}
          <div className="pahad-card-cut bg-[#0b1826]/88 border border-white/20 px-4 py-3 shadow-2xl space-y-2.5">
            <div className="flex items-center gap-3 pb-2 border-b border-white/10">
              <MapPin className="w-5 h-5 text-red-500 fill-red-500/30 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-300 leading-none">Current Location:</div>
                <div className="font-bold text-sm text-white truncate mt-1">
                  {stageMeta.label}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onCycleWeather}
              title="Click to switch weather"
              className="w-full flex items-center justify-between gap-2 pb-2 border-b border-white/10 text-left hover:bg-white/5 rounded px-1 -mx-1 py-0.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3">
                {activeWeather.id === 'rain' ? (
                  <CloudRain className="w-5 h-5 text-sky-400 shrink-0" />
                ) : activeWeather.id === 'storm' ? (
                  <CloudLightning className="w-5 h-5 text-violet-400 shrink-0" />
                ) : activeWeather.id === 'snow' ? (
                  <Snowflake className="w-5 h-5 text-cyan-200 shrink-0" />
                ) : activeWeather.id === 'fog' ? (
                  <CloudFog className="w-5 h-5 text-slate-300 shrink-0" />
                ) : activeWeather.id === 'sandstorm' ? (
                  <Wind className="w-5 h-5 text-amber-300 shrink-0" />
                ) : (
                  <Sun className="w-5 h-5 text-amber-400 shrink-0" />
                )}
                <div className="text-xs text-slate-200 flex items-center gap-1.5">
                  <span className="text-slate-400">Weather:</span>
                  <span className="font-semibold text-white">{activeWeather.shortLabel}</span>
                </div>
              </div>
              <RefreshCw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onCycleDayTime}
              title="Click to switch Day / Night cycle"
              className="w-full flex items-center justify-between gap-2 pb-2 border-b border-white/10 text-left hover:bg-white/5 rounded px-1 -mx-1 py-0.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-slate-200 shrink-0" />
                <div className="text-xs text-slate-200 flex items-center gap-1.5">
                  <span className="text-slate-400">Time:</span>
                  <span className="font-telemetry font-semibold text-white">
                    {dayTimeMeta.shortLabel}
                  </span>
                </div>
              </div>
              <RefreshCw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <div className="flex items-center gap-3">
              <Mountain className="w-5 h-5 text-slate-100 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-300 leading-none">Best Distance:</div>
                <div className="font-telemetry font-bold text-base text-white mt-0.5">
                  {bestDistance} m
                </div>
                {saveData.gameMode === 'ghost' && (
                  <div className="text-[11px] text-sky-300 mt-0.5 truncate">
                    {stageGhost
                      ? `Ghost Target: ${stageGhost.distance} m`
                      : 'First run saves Ghost'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Daily Reward Card */}
          <div className="rounded-xl bg-[#0d1824]/92 border-2 border-amber-400/75 p-3 shadow-2xl flex items-center gap-3">
            {/* Gift Box Icon */}
            <div className="w-12 h-12 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 48 48" className="w-12 h-12 drop-shadow-[0_3px_8px_rgba(245,158,11,0.5)]" aria-hidden="true">
                <rect x="8" y="20" width="32" height="22" rx="3" fill="#ea580c" />
                <rect x="6" y="14" width="36" height="8" rx="2" fill="#f97316" />
                <rect x="21" y="14" width="6" height="28" fill="#fde047" />
                <rect x="6" y="16" width="36" height="4" fill="#facc15" />
                <path d="M24 14 C16 4, 10 10, 18 14 Z" fill="#fde047" />
                <path d="M24 14 C32 4, 38 10, 30 14 Z" fill="#fde047" />
              </svg>
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white leading-tight">Daily Reward</div>
              <div className="flex items-center gap-1 font-telemetry text-[11px] text-amber-300 mt-0.5">
                <Clock className="w-3 h-3 shrink-0" />
                <span>{dailyReady ? 'READY!' : formatCountdown(remainingDailyMs)}</span>
              </div>
              <button
                type="button"
                disabled={!dailyReady}
                onClick={handleDailyClick}
                className={`mt-2 w-full pahad-btn-hex py-1 px-3 font-display font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-1 shadow ${
                  dailyReady
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>{dailyReady ? 'CLAIM' : 'CLAIMED'}</span>
              </button>
            </div>
          </div>

          {/* Daily Lucky Spin Wheel Card */}
          <button
            type="button"
            onClick={() => onOpenModal('lucky_wheel')}
            className={`w-full rounded-xl bg-[#0d1824]/92 border-2 p-2.5 shadow-2xl flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.98] ${
              spinReady
                ? 'border-cyan-400/80 hover:border-amber-300'
                : 'border-white/20 hover:border-cyan-400/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Mini 8-Slice Lucky Wheel Icon */}
              <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0 drop-shadow" aria-hidden="true">
                <circle cx="20" cy="20" r="18" fill="#1e293b" stroke="#fbbf24" strokeWidth="2.5" />
                <path d="M20 20 L20 4 A16 16 0 0 1 31.3 8.7 Z" fill="#f59e0b" />
                <path d="M20 20 L31.3 8.7 A16 16 0 0 1 36 20 Z" fill="#0ea5e9" />
                <path d="M20 20 L36 20 A16 16 0 0 1 31.3 31.3 Z" fill="#10b981" />
                <path d="M20 20 L31.3 31.3 A16 16 0 0 1 20 36 Z" fill="#ea580c" />
                <path d="M20 20 L20 36 A16 16 0 0 1 8.7 31.3 Z" fill="#6366f1" />
                <path d="M20 20 L8.7 31.3 A16 16 0 0 1 4 20 Z" fill="#14b8a6" />
                <path d="M20 20 L4 20 A16 16 0 0 1 8.7 8.7 Z" fill="#eab308" />
                <path d="M20 20 L8.7 8.7 A16 16 0 0 1 20 4 Z" fill="#0284c7" />
                <circle cx="20" cy="20" r="4.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                <polygon points="20,6 17,1 23,1" fill="#fde047" />
              </svg>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white leading-tight">Lucky Wheel</div>
                <div
                  className={`font-telemetry text-[11px] mt-0.5 truncate ${
                    spinReady ? 'text-cyan-300 font-bold' : 'text-slate-400'
                  }`}
                >
                  {spinReady ? 'FREE SPIN' : formatCountdown(remainingSpinMs)}
                </div>
              </div>
            </div>

            <span
              className={`pahad-btn-hex px-3 py-1 font-display font-extrabold text-[11px] tracking-wider uppercase shrink-0 ${
                spinReady
                  ? 'bg-gradient-to-b from-cyan-300 to-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-200'
              }`}
            >
              {spinReady ? 'SPIN' : 'OPEN'}
            </span>
          </button>
        </div>
      </div>

      {/* BOTTOM BAR: Version Stamp (Left) + Tagline Brushstroke (Center) + PLAY >> & Bottom Action Buttons (Right) */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 shrink-0">
        {/* Bottom-Left: Mountain Brand Stamp + Watch Teaser + Optional Install App */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-950/65 border border-white/10 rounded-lg px-3 py-1.5 shadow-lg">
            <Mountain className="w-5 h-5 text-white shrink-0" />
            <span className="font-display font-bold text-xs tracking-wider text-slate-100 whitespace-nowrap">
              PROJECT PAHAD v1.0.0
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenTeaser}
            className="pahad-btn-hex flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-b from-rose-500 to-red-700 hover:from-rose-400 hover:to-red-600 border border-rose-300/45 text-white font-display font-bold text-xs tracking-wider uppercase shadow-lg cursor-pointer transition-transform active:scale-95"
          >
            <Film className="w-3.5 h-3.5" />
            <span className="whitespace-nowrap">WATCH TEASER</span>
          </button>
          {!isInstalled && installPrompt && (
            <button
              type="button"
              onClick={() => void handleInstallApp()}
              className="pahad-btn-hex flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 border border-emerald-300/45 text-white font-display font-bold text-xs tracking-wider uppercase shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">INSTALL APP</span>
            </button>
          )}
        </div>

        {/* Bottom-Center: EXPLORE • DRIVE • DISCOVER Swoop Banner */}
        <div className="hidden md:flex flex-col items-center pointer-events-none mb-1">
          <div className="-rotate-2 font-display italic font-extrabold text-xl lg:text-2xl tracking-wider drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
            <span className="text-white">EXPLORE • DRIVE • </span>
            <span className="text-amber-400">DISCOVER</span>
          </div>
          <svg viewBox="0 0 300 18" className="w-64 lg:w-72 h-3.5 -mt-1" aria-hidden="true">
            <path
              d="M8 14 Q150 2 292 8"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Bottom-Right: Game Mode Switcher + Green PLAY >> + LEADERBOARD + WATCH AD */}
        <div className="pointer-events-auto flex flex-col items-stretch sm:items-end gap-2 w-full sm:w-auto">
          <div className="flex items-center justify-center sm:justify-end gap-1 bg-[#0b1826]/90 border border-white/15 rounded-lg p-1 shadow-lg overflow-x-auto">
            {GAME_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectGameMode(m.id)}
                title={m.description}
                className={`px-2.5 py-1 rounded text-[11px] font-display font-bold tracking-wide uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  saveData.gameMode === m.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {m.shortLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onPlayGame}
            className="pahad-btn-hex w-full sm:w-64 md:w-68 py-2.5 sm:py-3 px-8 bg-gradient-to-b from-[#6ee736] via-[#22c55e] to-[#15803d] hover:from-[#86ef52] hover:to-[#16a34a] border-2 border-lime-200/70 shadow-[0_8px_22px_rgba(0,0,0,0.65)] flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95"
          >
            <span className="font-display italic font-black text-2xl sm:text-3xl tracking-wider text-white drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]">
              PLAY
            </span>
            <span className="font-display italic font-black text-2xl sm:text-3xl text-white drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]">
              &raquo;
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            {/* Purple LEADERBOARD button */}
            <button
              type="button"
              onClick={() => onOpenModal('leaderboard')}
              className="pahad-btn-hex px-4 py-2 bg-gradient-to-b from-[#4c1d95] to-[#2e1065] hover:from-[#5b21b6] hover:to-[#3b0764] border border-violet-300/45 shadow-lg flex items-center gap-2 text-white font-display font-bold text-xs tracking-wider uppercase cursor-pointer transition-transform active:scale-95"
            >
              <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span className="whitespace-nowrap">LEADERBOARD</span>
            </button>

            {/* Blue WATCH AD / GET 500 button */}
            <button
              type="button"
              onClick={() => onOpenModal('watch_ad')}
              className="pahad-btn-hex px-4 py-1.5 bg-gradient-to-b from-[#0284c7] to-[#1e3a8a] hover:from-[#0ea5e9] hover:to-[#1d4ed8] border border-sky-300/50 shadow-lg flex items-center gap-2 text-white cursor-pointer transition-transform active:scale-95"
            >
              <Clapperboard className="w-4 h-4 text-white shrink-0" />
              <div className="text-left leading-tight">
                <div className="font-display font-bold text-[10px] tracking-wider uppercase">
                  WATCH AD
                </div>
                <div className="font-display font-extrabold text-[11px] text-amber-300 flex items-center gap-1">
                  <span>GET 500</span>
                  <Coins className="w-3 h-3 text-amber-300" />
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
