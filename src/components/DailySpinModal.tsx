import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Coins, Gem, RotateCw, Shield, Trophy, Wrench, X, Zap } from 'lucide-react';
import { SaveData, UpgradeKey, VehicleId } from '../game/types';
import { VEHICLE_MAP } from '../game/vehicles';

export const DAILY_SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface LuckyWheelOutcome {
  segmentId: string;
  label: string;
  coinsAwarded: number;
  gemsAwarded: number;
  xpAwarded: number;
  upgradedVehicleId?: VehicleId;
  upgradedPart?: UpgradeKey;
  newPartLevel?: number;
  fallbackNote?: string;
}

interface WheelSegment {
  id: string;
  wheelLabel: string;
  subLabel: string;
  kind: 'coins' | 'gems' | 'upgrade';
  amount: number;
  upgradeKey?: UpgradeKey;
  weight: number;
  fill: string;
  accent: string;
}

const WHEEL_SEGMENTS: WheelSegment[] = [
  {
    id: 'coins_350',
    wheelLabel: '350',
    subLabel: 'COINS',
    kind: 'coins',
    amount: 350,
    weight: 22,
    fill: '#1e3a5f',
    accent: '#fbbf24',
  },
  {
    id: 'gems_25',
    wheelLabel: '25',
    subLabel: 'GEMS',
    kind: 'gems',
    amount: 25,
    weight: 18,
    fill: '#0f4c5c',
    accent: '#38bdf8',
  },
  {
    id: 'upg_engine',
    wheelLabel: 'ENGINE',
    subLabel: 'FREE +1',
    kind: 'upgrade',
    amount: 1,
    upgradeKey: 'engine',
    weight: 12,
    fill: '#9a3412',
    accent: '#fde047',
  },
  {
    id: 'coins_750',
    wheelLabel: '750',
    subLabel: 'COINS',
    kind: 'coins',
    amount: 750,
    weight: 15,
    fill: '#155e75',
    accent: '#facc15',
  },
  {
    id: 'gems_40',
    wheelLabel: '40',
    subLabel: 'GEMS',
    kind: 'gems',
    amount: 40,
    weight: 11,
    fill: '#1e293b',
    accent: '#7dd3fc',
  },
  {
    id: 'upg_tires',
    wheelLabel: 'TIRES',
    subLabel: 'FREE +1',
    kind: 'upgrade',
    amount: 1,
    upgradeKey: 'tires',
    weight: 11,
    fill: '#065f46',
    accent: '#6ee7b7',
  },
  {
    id: 'upg_susp',
    wheelLabel: 'SHOCKS',
    subLabel: 'FREE +1',
    kind: 'upgrade',
    amount: 1,
    upgradeKey: 'suspension',
    weight: 6,
    fill: '#3730a3',
    accent: '#c4b5fd',
  },
  {
    id: 'coins_1500',
    wheelLabel: '1,500',
    subLabel: 'JACKPOT',
    kind: 'coins',
    amount: 1500,
    weight: 5,
    fill: '#b45309',
    accent: '#fef08a',
  },
];

const SLICE_COUNT = WHEEL_SEGMENTS.length;
const SLICE_DEG = 360 / SLICE_COUNT;

const PART_LABELS: Record<UpgradeKey, string> = {
  engine: 'Engine Power',
  suspension: 'Suspension',
  tires: 'Tire Grip',
  fuel: 'Fuel Tank',
};

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.sin(rad),
    y: cy - r * Math.cos(rad),
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const p1 = polarToCartesian(cx, cy, r, startDeg);
  const p2 = polarToCartesian(cx, cy, r, endDeg);
  return `M ${cx} ${cy} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;
}

function pickWeightedSegmentIndex(): number {
  const total = WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
    roll -= WHEEL_SEGMENTS[i].weight;
    if (roll <= 0) return i;
  }
  return 0;
}

function resolveSegmentReward(seg: WheelSegment, saveData: SaveData): LuckyWheelOutcome {
  if (seg.kind === 'coins') {
    return {
      segmentId: seg.id,
      label: `+${seg.amount.toLocaleString()} Coins`,
      coinsAwarded: seg.amount,
      gemsAwarded: 0,
      xpAwarded: 35,
    };
  }

  if (seg.kind === 'gems') {
    return {
      segmentId: seg.id,
      label: `+${seg.amount} Gems`,
      coinsAwarded: 0,
      gemsAwarded: seg.amount,
      xpAwarded: 35,
    };
  }

  const targetVehicleId = saveData.selectedVehicle;
  const vehicle = VEHICLE_MAP[targetVehicleId];
  const currentUpg = saveData.upgradesByVehicle[targetVehicleId];
  const preferredPart = seg.upgradeKey ?? 'engine';

  const candidates: UpgradeKey[] = [
    preferredPart,
    ...(['engine', 'tires', 'suspension', 'fuel'] as UpgradeKey[]).filter((k) => k !== preferredPart),
  ];

  const chosenPart = candidates.find((k) => (currentUpg?.[k] ?? 1) < 5);

  if (chosenPart && currentUpg) {
    const nextLvl = currentUpg[chosenPart] + 1;
    return {
      segmentId: seg.id,
      label: `Free ${PART_LABELS[chosenPart]} Upgrade`,
      coinsAwarded: 0,
      gemsAwarded: 0,
      xpAwarded: 45,
      upgradedVehicleId: targetVehicleId,
      upgradedPart: chosenPart,
      newPartLevel: nextLvl,
      fallbackNote:
        chosenPart !== preferredPart
          ? `${PART_LABELS[preferredPart]} was already max — upgraded ${PART_LABELS[chosenPart]} on ${vehicle.name} instead.`
          : `Applied to ${vehicle.name} (Lv.${nextLvl}/5).`,
    };
  }

  return {
    segmentId: seg.id,
    label: '+500 Bonus Coins',
    coinsAwarded: 500,
    gemsAwarded: 0,
    xpAwarded: 45,
    fallbackNote: `${vehicle.name} is fully maxed out — converted to 500 Bonus Coins.`,
  };
}

interface DailySpinModalProps {
  open: boolean;
  saveData: SaveData;
  onSpinComplete: (outcome: LuckyWheelOutcome, spunAt: number) => void;
  onClose: () => void;
}

export function DailySpinModal({
  open,
  saveData,
  onSpinComplete,
  onClose,
}: DailySpinModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [rotationDeg, setRotationDeg] = useState(0);
  const [pointerKick, setPointerKick] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<LuckyWheelOutcome | null>(null);

  const rafRef = useRef<number>(0);
  const rotationRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(saveData.muted);
  mutedRef.current = saveData.muted;

  useEffect(() => {
    if (!open) {
      cancelAnimationFrame(rafRef.current);
      setSpinning(false);
      setResult(null);
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      cancelAnimationFrame(rafRef.current);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      void audioCtxRef.current?.close();
      audioCtxRef.current = null;
    };
  }, []);

  if (!open) return null;

  const remainingMs = Math.max(0, saveData.lastDailySpinAt + DAILY_SPIN_COOLDOWN_MS - nowMs);
  const spinReady = remainingMs === 0;
  const activeVehicle = VEHICLE_MAP[saveData.selectedVehicle];

  const getAudioCtx = (): AudioContext | null => {
    if (mutedRef.current) return null;
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtxRef.current = new Ctx();
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playPegTick = () => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.032);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  };

  const playWinFanfare = (isJackpot: boolean) => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isJackpot ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.09, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.3);
    });
  };

  const handleSpin = () => {
    if (spinning || !spinReady) return;
    getAudioCtx();

    const targetIdx = pickWeightedSegmentIndex();
    const targetSeg = WHEEL_SEGMENTS[targetIdx];
    const outcome = resolveSegmentReward(targetSeg, saveData);
    const spinTimestamp = Date.now();

    // Rotate clockwise so the target slice center lands directly under 12 o'clock (0 deg)
    const sliceCenter = targetIdx * SLICE_DEG + SLICE_DEG * 0.5;
    const jitter = (Math.random() - 0.5) * 18; // keeps pointer safely inside slice boundaries
    const targetMod = (360 - ((sliceCenter + jitter) % 360) + 360) % 360;

    const startRot = rotationRef.current;
    const startMod = ((startRot % 360) + 360) % 360;
    const deltaMod = (targetMod - startMod + 360) % 360;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const extraTurns = reducedMotion ? 1 : 6;
    const totalDelta = extraTurns * 360 + deltaMod;
    const endRot = startRot + totalDelta;
    const durationMs = reducedMotion ? 550 : 4200;

    setSpinning(true);
    setResult(null);

    const startTime = performance.now();
    let lastPegSlot = Math.floor(startRot / SLICE_DEG);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Quintic ease-out for realistic heavy wheel deceleration
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentRot = startRot + totalDelta * eased;
      rotationRef.current = currentRot;
      setRotationDeg(currentRot);

      const pegSlot = Math.floor(currentRot / SLICE_DEG);
      if (pegSlot > lastPegSlot) {
        lastPegSlot = pegSlot;
        playPegTick();
        setPointerKick(-20);
        window.setTimeout(() => setPointerKick(0), 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rotationRef.current = endRot;
        setRotationDeg(endRot);
        setPointerKick(0);
        setSpinning(false);
        setResult(outcome);
        setNowMs(spinTimestamp);
        playWinFanfare(targetSeg.id === 'coins_1500' || targetSeg.kind === 'upgrade');
        onSpinComplete(outcome, spinTimestamp);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Lucky Spin"
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-amber-400/35 bg-[#0b1726] shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#07101b]">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-white uppercase">
              Daily Lucky Spin
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Active Rig: {activeVehicle.name} · 1 Free Spin Every 24 Hours
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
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
              disabled={spinning}
              onClick={onClose}
              aria-label="Close Lucky Wheel"
              className={`p-1.5 rounded-lg bg-slate-800 text-slate-200 ${
                spinning ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-700 cursor-pointer'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-6 items-center">
          {/* Left: SVG Lucky Wheel */}
          <div className="relative flex items-center justify-center py-2">
            {/* 12 O'Clock Flapper Pointer */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 z-20 origin-top transition-transform duration-75 pointer-events-none"
              style={{ transform: `rotate(${pointerKick}deg)` }}
            >
              <svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
                <polygon
                  points="18,42 4,8 18,2 32,8"
                  fill="#fbbf24"
                  stroke="#0f172a"
                  strokeWidth="2.5"
                />
                <circle cx="18" cy="11" r="4" fill="#0f172a" />
              </svg>
            </div>

            {/* Wheel Assembly */}
            <div className="relative w-72 h-72 sm:w-84 sm:h-84 rounded-full shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
              <svg
                viewBox="0 0 420 420"
                className="w-full h-full will-change-transform"
                style={{ transform: `rotate(${rotationDeg}deg)` }}
                aria-label="Prize Wheel"
              >
                {/* Outer Metallic Ring */}
                <circle cx="210" cy="210" r="204" fill="#1e293b" stroke="#f59e0b" strokeWidth="6" />
                <circle cx="210" cy="210" r="192" fill="#0f172a" />

                {/* 8 Prize Slices */}
                {WHEEL_SEGMENTS.map((seg, i) => {
                  const startDeg = i * SLICE_DEG;
                  const endDeg = startDeg + SLICE_DEG;
                  const midDeg = startDeg + SLICE_DEG * 0.5;
                  const path = buildSlicePath(210, 210, 188, startDeg, endDeg);

                  return (
                    <g key={seg.id}>
                      <path d={path} fill={seg.fill} stroke="#0f172a" strokeWidth="2.5" />
                      <g transform={`rotate(${midDeg} 210 210)`}>
                        <text
                          x="210"
                          y="78"
                          textAnchor="middle"
                          fill={seg.accent}
                          fontSize="18"
                          fontWeight="800"
                          fontFamily="Chakra Petch, sans-serif"
                          letterSpacing="0.5"
                        >
                          {seg.wheelLabel}
                        </text>
                        <text
                          x="210"
                          y="97"
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          letterSpacing="1"
                        >
                          {seg.subLabel}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Rim Peg Studs at Segment Boundaries */}
                {WHEEL_SEGMENTS.map((seg, i) => {
                  const p = polarToCartesian(210, 210, 193, i * SLICE_DEG);
                  return (
                    <circle
                      key={`${seg.id}_peg`}
                      cx={p.x}
                      cy={p.y}
                      r="5.5"
                      fill="#fde047"
                      stroke="#0f172a"
                      strokeWidth="1.8"
                    />
                  );
                })}

                {/* Center Hub */}
                <circle cx="210" cy="210" r="38" fill="#0f172a" stroke="#f59e0b" strokeWidth="5" />
                <circle cx="210" cy="210" r="24" fill="#f59e0b" />
                <text
                  x="210"
                  y="214"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="12"
                  fontWeight="800"
                  fontFamily="Chakra Petch, sans-serif"
                >
                  PAHAD
                </text>
              </svg>
            </div>
          </div>

          {/* Right: Spin Action, Status & Prize Summary */}
          <div className="flex flex-col justify-between gap-4">
            {result ? (
              <div className="rounded-xl border border-amber-400/50 bg-[#102236] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Daily Spin Reward Unlocked</span>
                </div>
                <div className="font-display text-2xl font-bold text-white leading-tight">
                  {result.label}
                </div>
                <div className="text-xs text-slate-300 leading-relaxed">
                  {result.fallbackNote
                    ? result.fallbackNote
                    : 'Reward has been added directly to your garage account.'}
                </div>
                <div className="text-xs font-telemetry text-amber-300 pt-1">
                  +{result.xpAwarded} Driver XP earned
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-[#102236] p-4 space-y-3">
                <div className="font-display text-base font-bold text-white">
                  Possible Daily Prizes
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                      Bonus Coins
                    </span>
                    <span className="font-telemetry font-bold text-amber-300">350 · 750 · 1,500</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Gem className="w-4 h-4 text-cyan-400 shrink-0" />
                      Mountain Gems
                    </span>
                    <span className="font-telemetry font-bold text-cyan-300">25 · 40</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-emerald-400 shrink-0" />
                      Free Part Upgrades
                    </span>
                    <span className="font-telemetry font-bold text-emerald-300">Engine · Tires · Shocks</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 pt-1 border-t border-white/10">
                  Free upgrades apply immediately to your active vehicle ({activeVehicle.name}).
                </p>
              </div>
            )}

            {/* Cooldown / Spin Status */}
            <div className="rounded-xl border border-white/10 bg-[#08121f] p-3.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-slate-300">
                {spinReady ? (
                  <Trophy className="w-4 h-4 text-amber-400" />
                ) : (
                  <Clock className="w-4 h-4 text-sky-400" />
                )}
                <span>{spinReady ? 'Daily Spin Status' : 'Next Spin In'}</span>
              </span>
              <span className="font-telemetry font-bold text-white">
                {spinning ? 'Spinning...' : spinReady ? 'Ready Now' : formatCountdown(remainingMs)}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={!spinReady || spinning}
                onClick={handleSpin}
                className={`w-full py-3.5 px-5 rounded-xl font-display font-bold text-base uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
                  spinReady && !spinning
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {spinning ? (
                  <>
                    <RotateCw className="w-5 h-5 animate-spin" />
                    <span>Spinning Wheel...</span>
                  </>
                ) : spinReady ? (
                  <>
                    <Zap className="w-5 h-5 fill-slate-950" />
                    <span>Spin Now</span>
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4" />
                    <span>Come Back Tomorrow</span>
                  </>
                )}
              </button>

              {result && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm uppercase tracking-wider cursor-pointer"
                >
                  Collect &amp; Back to Menu
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
