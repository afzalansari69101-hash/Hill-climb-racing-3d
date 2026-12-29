import { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Palette,
  Play,
  RotateCcw,
  Settings,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { LEVELS } from '../game/levels';
import {
  ACHIEVEMENTS,
  DAY_TIME_PRESETS,
  GAME_MODES,
  MISSIONS,
  PAINT_SWATCHES,
  STAGE_WEATHER,
} from '../game/missions';
import {
  CameraMode,
  DayTimeMode,
  GameMode,
  SaveData,
  UpgradeKey,
  VehicleId,
  WeatherId,
} from '../game/types';
import { RewardedAdOfferId, RewardedAdResult } from '../game/AdsManager.js';
import { getUpgradeCost, VEHICLE_MAP, VEHICLES } from '../game/vehicles';
import { WEATHER_LIST } from '../game/weather';
import { RewardedAdPanel } from './RewardedAdModal';

export type MenuModalKind =
  | 'missions'
  | 'customization'
  | 'leaderboard'
  | 'settings'
  | 'watch_ad'
  | 'store'
  | 'lucky_wheel'
  | null;

interface MenuModalsProps {
  activeModal: MenuModalKind;
  saveData: SaveData;
  onClose: () => void;
  onClaimMission: (missionId: string, coins: number, gems: number) => void;
  onClaimAchievement: (achievementId: string, coins: number, gems: number) => void;
  onSetCustomPaint: (hex: string | null) => void;
  onSelectVehicle: (vehicleId: VehicleId) => void;
  onUpgradeVehicle: (vehicleId: VehicleId, key: UpgradeKey) => void;
  onChangeCamera: (mode: CameraMode) => void;
  onSelectWeather: (weather: WeatherId | 'auto') => void;
  onSelectDayTime: (mode: DayTimeMode) => void;
  onSelectGameMode: (mode: GameMode) => void;
  onToggleMute: () => void;
  onGrantAdReward: (offerId: RewardedAdOfferId, result: RewardedAdResult) => void;
  onExchangeGems: (gemsCost: number, coinsGain: number) => void;
  onResetSave: () => void;
}

const LEADERBOARD_RIVALS = [
  { name: 'Rohan_4x4', baseDist: 1840, vehicle: 'Monster Truck' },
  { name: 'PahadiKing', baseDist: 1520, vehicle: 'Dune Buggy' },
  { name: 'VikramClimb', baseDist: 1247, vehicle: 'Hill Climber' },
  { name: 'AishaDrift', baseDist: 980, vehicle: 'Sports Car' },
  { name: 'SummitWolf', baseDist: 640, vehicle: 'Tractor' },
];

export function MenuModals({
  activeModal,
  saveData,
  onClose,
  onClaimMission,
  onClaimAchievement,
  onSetCustomPaint,
  onSelectVehicle,
  onUpgradeVehicle,
  onChangeCamera,
  onSelectWeather,
  onSelectDayTime,
  onSelectGameMode,
  onToggleMute,
  onGrantAdReward,
  onExchangeGems,
  onResetSave,
}: MenuModalsProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [trophyTab, setTrophyTab] = useState<'ranks' | 'achievements'>('ranks');

  useEffect(() => {
    if (activeModal !== 'settings') {
      setConfirmReset(false);
    }
  }, [activeModal]);

  if (!activeModal || activeModal === 'lucky_wheel') return null;

  const activeVehicle = VEHICLE_MAP[saveData.selectedVehicle];
  const activeUpgrades = saveData.upgradesByVehicle[saveData.selectedVehicle];
  const totalBest = Object.values(saveData.bestDistanceByLevel).reduce((a, b) => a + b, 0);
  const bestSelectedStage = saveData.bestDistanceByLevel[saveData.selectedLevel] ?? 0;

  const leaderboardEntries = [
    ...LEADERBOARD_RIVALS.map((r) => ({ ...r, isPlayer: false })),
    {
      name: 'Player (You)',
      baseDist: bestSelectedStage,
      vehicle: activeVehicle.name,
      isPlayer: true,
    },
  ].sort((a, b) => b.baseDist - a.baseDist);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-cyan-400/30 bg-[#0b1726] shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#07101b]">
          <div className="flex items-center gap-2.5">
            {activeModal === 'missions' && <Target className="w-5 h-5 text-amber-400" />}
            {activeModal === 'customization' && <Palette className="w-5 h-5 text-cyan-400" />}
            {activeModal === 'leaderboard' && <Crown className="w-5 h-5 text-amber-400" />}
            {activeModal === 'settings' && <Settings className="w-5 h-5 text-slate-300" />}
            {activeModal === 'watch_ad' && <Play className="w-5 h-5 text-sky-400" />}
            {activeModal === 'store' && <Coins className="w-5 h-5 text-amber-400" />}
            <h2 className="font-display text-xl font-bold tracking-wide uppercase">
              {activeModal === 'missions' && 'Mountain Missions'}
              {activeModal === 'customization' && 'Vehicle Customization'}
              {activeModal === 'leaderboard' && 'Climb Leaderboard'}
              {activeModal === 'settings' && 'Game Settings & Controls'}
              {activeModal === 'watch_ad' && 'Optional Rewarded Ads'}
              {activeModal === 'store' && 'Supply & Gem Exchange'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-amber-400 font-telemetry text-sm font-bold">
              <Coins className="w-4 h-4" />
              <span>{saveData.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 text-cyan-400 font-telemetry text-sm font-bold">
              <Gem className="w-4 h-4" />
              <span>{saveData.gems}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dialog"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeModal === 'missions' && (
            <div className="space-y-3">
              {MISSIONS.map((m) => {
                const { current, target } = m.getProgress(saveData);
                const pct = Math.round((current / target) * 100);
                const done = current >= target;
                const claimed = saveData.claimedMissions.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/10 bg-[#102236] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-base text-white">{m.title}</span>
                        <span className="font-telemetry text-xs text-amber-400">
                          +{m.rewardCoins} Coins · +{m.rewardGems} Gems
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{m.description}</p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className={`h-full transition-all ${done ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-telemetry text-xs text-slate-300 shrink-0">
                          {current} / {target}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => onClaimMission(m.id, m.rewardCoins, m.rewardGems)}
                      className={`px-4 py-2 rounded-lg font-display font-bold text-xs tracking-wider uppercase whitespace-nowrap shrink-0 ${
                        claimed
                          ? 'bg-slate-800 text-emerald-400 border border-emerald-500/30 cursor-default'
                          : done
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? 'Claimed' : done ? 'Claim Reward' : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeModal === 'customization' && (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                    Active Rig: {activeVehicle.name}
                  </h3>
                  <span className="text-xs text-slate-400">Owned rigs &amp; custom body finish</span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {VEHICLES.filter((v) => saveData.unlockedVehicles.includes(v.id)).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVehicle(v.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                        v.id === saveData.selectedVehicle
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/30'
                      }`}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Body Paint Finish (Custom Rigs)
                </h4>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                  {PAINT_SWATCHES.map((sw) => {
                    const active = saveData.customPaintColor === sw.hex;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => onSetCustomPaint(sw.hex)}
                        title={sw.name}
                        className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border cursor-pointer transition-all ${
                          active
                            ? 'border-amber-400 bg-slate-800'
                            : 'border-white/10 bg-slate-900/70 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-full border border-white/30 flex items-center justify-center"
                          style={{ backgroundColor: sw.hex ?? activeVehicle.bodyColor }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </span>
                        <span className="text-[10px] text-slate-300 truncate max-w-full">
                          {sw.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-400" /> Quick Performance Tuning
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['engine', 'suspension', 'tires', 'fuel'] as UpgradeKey[]).map((key) => {
                    const lvl = activeUpgrades[key];
                    const maxed = lvl >= 5;
                    const cost = getUpgradeCost(lvl);
                    const canAfford = !maxed && saveData.coins >= cost;
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-xl border border-white/10 bg-[#102236] flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-sm capitalize text-white">
                            {key}{' '}
                            <span className="font-telemetry text-xs text-amber-400">Lv.{lvl}/5</span>
                          </div>
                          <div className="flex gap-1 mt-1.5">
                            {[1, 2, 3, 4, 5].map((p) => (
                              <span
                                key={p}
                                className={`h-1.5 w-5 rounded-sm ${
                                  p <= lvl ? 'bg-amber-400' : 'bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={maxed || !canAfford}
                          onClick={() => onUpgradeVehicle(activeVehicle.id, key)}
                          className={`px-3 py-1.5 rounded-lg font-telemetry text-xs font-bold ${
                            maxed
                              ? 'bg-slate-800 text-slate-500'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {maxed ? 'MAX' : `${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeModal === 'leaderboard' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-1 rounded-xl bg-[#07101b] border border-white/10">
                <button
                  type="button"
                  onClick={() => setTrophyTab('ranks')}
                  className={`flex-1 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
                    trophyTab === 'ranks'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" /> Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => setTrophyTab('achievements')}
                  className={`flex-1 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
                    trophyTab === 'achievements'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" /> Achievements ({saveData.claimedAchievements.length}/{ACHIEVEMENTS.length})
                </button>
              </div>

              {trophyTab === 'ranks' ? (
                <>
                  <div className="rounded-xl border border-amber-400/30 bg-[#102236] p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-400">Active Stage Leaderboard</div>
                      <div className="font-display text-lg font-bold text-white">
                        {STAGE_WEATHER[saveData.selectedLevel].label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Total Career Distance</div>
                      <div className="font-telemetry text-lg font-bold text-amber-400">
                        {Math.max(totalBest, Math.floor(saveData.careerStats?.totalDistance ?? 0))} m
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {leaderboardEntries.map((entry, idx) => (
                      <div
                        key={entry.name}
                        className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                          entry.isPlayer
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-white/10 bg-[#102236]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-telemetry text-xs font-bold ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                ? 'bg-slate-300 text-slate-950'
                                : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-sm text-white">{entry.name}</div>
                            <div className="text-xs text-slate-400">{entry.vehicle}</div>
                          </div>
                        </div>
                        <div className="font-telemetry font-bold text-base text-amber-300 flex items-center gap-1.5">
                          <Trophy className="w-4 h-4" />
                          {entry.baseDist} m
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    {LEVELS.map((lvl) => (
                      <div key={lvl.id} className="rounded-lg border border-white/10 bg-[#07101b] p-2.5">
                        <div className="text-[11px] text-slate-400 truncate">
                          {STAGE_WEATHER[lvl.id].label}
                        </div>
                        <div className="font-telemetry text-sm font-bold text-white mt-0.5">
                          {saveData.bestDistanceByLevel[lvl.id] ?? 0} m
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  {ACHIEVEMENTS.map((ach) => {
                    const { current, target } = ach.getProgress(saveData);
                    const pct = Math.round((current / target) * 100);
                    const done = current >= target;
                    const claimed = saveData.claimedAchievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className="rounded-xl border border-white/10 bg-[#102236] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Award className={`w-4 h-4 shrink-0 ${done ? 'text-amber-400' : 'text-slate-500'}`} />
                            <span className="font-display font-bold text-base text-white">{ach.title}</span>
                            <span className="font-telemetry text-xs text-amber-400">
                              +{ach.rewardCoins} C · +{ach.rewardGems} G
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{ach.description}</p>
                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                              <div
                                className={`h-full ${done ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-telemetry text-xs text-slate-300 shrink-0">
                              {current} / {target}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onClaimAchievement(ach.id, ach.rewardCoins, ach.rewardGems)}
                          className={`px-4 py-2 rounded-lg font-display font-bold text-xs tracking-wider uppercase whitespace-nowrap shrink-0 ${
                            claimed
                              ? 'bg-slate-800 text-emerald-400 border border-emerald-500/30 cursor-default'
                              : done
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {claimed ? 'Unlocked' : done ? 'Claim' : 'Locked'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeModal === 'settings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl border border-white/10 bg-[#102236]">
                <div className="flex items-center gap-3">
                  {saveData.muted ? (
                    <VolumeX className="w-5 h-5 text-red-400" />
                  ) : (
                    <Volume2 className="w-5 h-5 text-emerald-400" />
                  )}
                  <div>
                    <div className="font-semibold text-sm text-white">Engine &amp; Stunt Audio</div>
                    <div className="text-xs text-slate-400">
                      {saveData.muted ? 'Sound effects muted' : 'Procedural engine, screech & impact audio active'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase cursor-pointer ${
                    saveData.muted
                      ? 'bg-slate-700 text-slate-200'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {saveData.muted ? 'Unmute' : 'Sound On'}
                </button>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-[#102236] space-y-2.5">
                <div className="flex items-center gap-2 font-semibold text-sm text-white">
                  <Camera className="w-4 h-4 text-cyan-400" />
                  Driving Camera (3rd &amp; 1st Person)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['action3d', 'Action 3D'],
                      ['chase', 'Chase Cam'],
                      ['side3d', 'Side View'],
                      ['firstperson', '1st Person'],
                    ] as [CameraMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeCamera(mode)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                        saveData.cameraMode === mode
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-[#102236] space-y-2.5">
                <div className="flex items-center gap-2 font-semibold text-sm text-white">
                  <Compass className="w-4 h-4 text-amber-400" />
                  Game Mode
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {GAME_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectGameMode(m.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                        saveData.gameMode === m.id
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-[#102236] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-300" /> Day / Night Cycle
                  </span>
                  <span className="text-xs text-slate-400">Auto-activates vehicle headlights at night</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DAY_TIME_PRESETS.map((dt) => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => onSelectDayTime(dt.id)}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                        saveData.dayTimeMode === dt.id
                          ? 'bg-sky-400 text-slate-950 border-sky-200'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {dt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-[#102236] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white">Weather Condition</span>
                  <span className="text-xs text-slate-400">Changes 3D sky, rain/snow &amp; grip</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectWeather('auto')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                      saveData.selectedWeather === 'auto'
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-slate-900 text-slate-300 border-white/10'
                    }`}
                  >
                    Stage Auto
                  </button>
                  {WEATHER_LIST.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWeather(w.id)}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                        saveData.selectedWeather === w.id
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {w.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-[#102236] space-y-2 text-xs text-slate-300">
                <div className="font-semibold text-sm text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" /> Driving Controls
                </div>
                <p>Gas / Pitch Back: W, D, Up Arrow, or Right Arrow (or Gas Pedal)</p>
                <p>Brake / Pitch Forward: S, A, Down Arrow, or Left Arrow (or Brake Pedal)</p>
                <p>Nitro Boost: Space or Shift · Camera: C · Quick Restart: R · Garage: G</p>
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border border-red-500/30 bg-red-950/20">
                <div>
                  <div className="font-semibold text-sm text-red-200">Reset Saved Progress</div>
                  <div className="text-xs text-red-300/70">
                    Clears stage records, upgrades, coins, and mission progress
                  </div>
                </div>
                {confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Confirm Reset
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Reset Save
                  </button>
                )}
              </div>
            </div>
          )}

          {activeModal === 'watch_ad' && (
            <RewardedAdPanel
              canRefuelActiveRun={false}
              onRewardConfirmed={onGrantAdReward}
            />
          )}

          {activeModal === 'store' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { gems: 25, coins: 500, title: 'Trail Coin Pack' },
                { gems: 50, coins: 1200, title: 'Summit Coin Crate' },
                { gems: 100, coins: 2800, title: 'Pro Tuner Chest' },
                { gems: 200, coins: 6500, title: 'Pahad Legend Vault' },
              ].map((pack) => {
                const canAfford = saveData.gems >= pack.gems;
                return (
                  <div
                    key={pack.title}
                    className="p-4 rounded-xl border border-white/10 bg-[#102236] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-display font-bold text-base text-white">{pack.title}</div>
                      <div className="text-xs text-amber-400 font-telemetry mt-0.5">
                        +{pack.coins.toLocaleString()} Coins
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onExchangeGems(pack.gems, pack.coins)}
                      className={`px-3.5 py-2 rounded-lg font-telemetry text-xs font-bold flex items-center gap-1.5 ${
                        canAfford
                          ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Gem className="w-3.5 h-3.5" />
                      {pack.gems}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
