import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Eye,
  EyeOff,
  Fuel,
  Gauge,
  Lock,
  Palette,
  Play,
  Shield,
  ShoppingCart,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { PAINT_SWATCHES } from '../game/missions';
import { SaveData, UpgradeKey, VehicleConfig, VehicleId } from '../game/types';
import {
  getUpgradeCost,
  getUpgradedVehicleStats,
  getVehicleLevel,
  VEHICLES,
} from '../game/vehicles';
import { VehicleShowcase3D } from './VehicleShowcase3D';

interface VehicleGarageModalProps {
  open: boolean;
  saveData: SaveData;
  onSelectVehicle: (vehicleId: VehicleId) => void;
  onUnlockVehicle: (vehicleId: VehicleId, cost: number) => void;
  onUpgradeVehicle: (vehicleId: VehicleId, key: UpgradeKey) => void;
  onSetCustomPaint: (hex: string | null) => void;
  onPlayDrive: () => void;
  onClose: () => void;
}

const UPGRADE_PARTS: { key: UpgradeKey; label: string; icon: typeof Zap }[] = [
  { key: 'engine', label: 'Engine Power', icon: Zap },
  { key: 'suspension', label: 'Suspension', icon: Shield },
  { key: 'tires', label: 'Tire Grip', icon: Gauge },
  { key: 'fuel', label: 'Fuel Tank', icon: Fuel },
];

export function VehicleGarageModal({
  open,
  saveData,
  onSelectVehicle,
  onUnlockVehicle,
  onUpgradeVehicle,
  onSetCustomPaint,
  onPlayDrive,
  onClose,
}: VehicleGarageModalProps) {
  const [fleetScope, setFleetScope] = useState<'all' | 'glb' | 'featured'>('all');
  const [inspectedId, setInspectedId] = useState<VehicleId>(saveData.selectedVehicle);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'upgrade' | 'customize'>('upgrade');
  const [previewMode, setPreviewMode] = useState(false);
  const [confirmBuyVehicle, setConfirmBuyVehicle] = useState<VehicleConfig | null>(null);
  const stripBtnRefs = useRef<Partial<Record<VehicleId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!open) {
      setPreviewMode(false);
      setConfirmBuyVehicle(null);
      return;
    }
    setInspectedId(saveData.selectedVehicle);
  }, [open, saveData.selectedVehicle]);

  const glbVehiclesCount = useMemo(
    () => VEHICLES.filter((v) => Boolean(v.glbPath)).length,
    []
  );

  const visibleVehicles = useMemo(() => {
    if (fleetScope === 'glb') {
      return VEHICLES.filter((v) => Boolean(v.glbPath));
    }
    if (fleetScope === 'featured') {
      return VEHICLES.filter((v) => v.garageGroup === 'featured');
    }
    return VEHICLES;
  }, [fleetScope]);

  const currentIdx = Math.max(
    0,
    visibleVehicles.findIndex((v) => v.id === inspectedId)
  );
  const inspectedVehicle = visibleVehicles[currentIdx] ?? visibleVehicles[0] ?? VEHICLES[0];

  const stepVehicle = useCallback(
    (dir: -1 | 1) => {
      if (visibleVehicles.length === 0) return;
      const nextIdx = (currentIdx + dir + visibleVehicles.length) % visibleVehicles.length;
      const nextVeh = visibleVehicles[nextIdx];
      setInspectedId(nextVeh.id);
      if (saveData.unlockedVehicles.includes(nextVeh.id)) {
        onSelectVehicle(nextVeh.id);
      }
    },
    [currentIdx, onSelectVehicle, saveData.unlockedVehicles, visibleVehicles]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmBuyVehicle) {
          setConfirmBuyVehicle(null);
        } else {
          onClose();
        }
        return;
      }
      if (confirmBuyVehicle) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepVehicle(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepVehicle(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmBuyVehicle, onClose, open, stepVehicle]);

  useEffect(() => {
    if (!open || previewMode) return;
    const btn = stripBtnRefs.current[inspectedVehicle.id];
    btn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [inspectedVehicle.id, open, previewMode, fleetScope]);

  if (!open) return null;

  const isUnlocked = saveData.unlockedVehicles.includes(inspectedVehicle.id);
  const isSelected = saveData.selectedVehicle === inspectedVehicle.id;
  const unlockCost = inspectedVehicle.unlockCost ?? 0;
  const upgrades = saveData.upgradesByVehicle[inspectedVehicle.id];
  const liveStats = getUpgradedVehicleStats(inspectedVehicle, upgrades);
  const vehicleLevel = getVehicleLevel(upgrades);

  // Normalized stat bars for clear visual comparison
  const maxSpeedKmh = Math.round(liveStats.topSpeed * 3.6);
  const speedPct = Math.min(100, Math.round((maxSpeedKmh / 160) * 100));
  const powerValue = Math.round(liveStats.engineTorque * 10);
  const powerPct = Math.min(100, Math.round((powerValue / 460) * 100));
  const gripPct = Math.min(100, Math.round((liveStats.gripMult / 1.8) * 100));
  const suspPct = Math.min(100, Math.round((liveStats.suspensionStiffness / 120) * 100));
  const fuelSec = Math.round(liveStats.fuelCapacitySec);
  const fuelPct = Math.min(100, Math.round((fuelSec / 70) * 100));

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[#070f1b] text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label="3D Vehicle Garage"
    >
      {/* Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#07101b]">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            3D Vehicle Garage
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-white/10 overflow-x-auto">
            <button
              type="button"
              onClick={() => setFleetScope('all')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                fleetScope === 'all'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All Vehicles ({VEHICLES.length})
            </button>
            <button
              type="button"
              onClick={() => setFleetScope('glb')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                fleetScope === 'glb'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              3D Models ({glbVehiclesCount})
            </button>
            <button
              type="button"
              onClick={() => setFleetScope('featured')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                fleetScope === 'featured'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Core 8
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-amber-400 font-telemetry text-sm font-bold">
            <Coins className="w-4 h-4" />
            <span>{saveData.coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            title="Toggle 360° Fullscreen Preview"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              previewMode
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
            }`}
          >
            {previewMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span className="hidden sm:inline">{previewMode ? 'Show Info' : 'Preview 360°'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <X className="w-4 h-4" />
            Back
          </button>
        </div>
      </header>

      {/* Main Content Area: Centered 3D Showcase + Information & Actions Panel */}
      <div className="relative flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Centered Large 3D Vehicle Turntable */}
        <div className="relative flex-1 min-h-[280px] lg:min-h-0">
          <VehicleShowcase3D
            vehicleId={inspectedVehicle.id}
            customPaintColor={saveData.customPaintColor}
            locked={!isUnlocked}
            previewFullscreen={previewMode}
          />

          {/* Top-Left Vehicle Title & Level Overlay */}
          <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-sm">
            <div className="font-display text-2xl sm:text-3xl font-bold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {inspectedVehicle.name}
            </div>
            <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-2">
              <span className="text-amber-400 font-telemetry font-bold">
                Level {vehicleLevel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{inspectedVehicle.category}</span>
              <span aria-hidden="true">·</span>
              <span>{inspectedVehicle.awd ? 'AWD' : 'RWD'}</span>
            </div>
          </div>

          {/* Drag Hint */}
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 text-[11px] text-slate-300/85 bg-slate-950/70 px-3 py-1 rounded-full border border-white/10">
            Drag to rotate 360° · Scroll to zoom
          </div>

          {/* Previous / Next Vehicle Buttons flanking the 3D showcase */}
          <button
            type="button"
            onClick={() => stepVehicle(-1)}
            aria-label="Previous Vehicle"
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-slate-950/85 hover:bg-amber-400 hover:text-slate-950 border border-white/15 text-white flex items-center justify-center shadow-xl transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => stepVehicle(1)}
            aria-label="Next Vehicle"
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-slate-950/85 hover:bg-amber-400 hover:text-slate-950 border border-white/15 text-white flex items-center justify-center shadow-xl transition-colors cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {!isUnlocked && (
            <div className="pointer-events-none absolute top-4 right-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/85 border border-amber-400/50 text-amber-300 font-telemetry text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>{unlockCost.toLocaleString()} Coins</span>
            </div>
          )}
        </div>

        {/* Right Vehicle Information, Upgrades, Customization & Actions Panel */}
        {!previewMode && (
          <aside className="w-full lg:w-[420px] xl:w-[450px] border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0b1727] flex flex-col justify-between overflow-y-auto p-4 sm:p-5 gap-4">
            <div className="space-y-4">
              {/* Description */}
              <p className="text-xs text-slate-300 leading-relaxed">
                {inspectedVehicle.description}
              </p>

              {/* Vehicle Specs */}
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#08121f] p-3.5">
                <div className="flex items-center justify-between text-xs pb-1.5 border-b border-white/10">
                  <span className="font-display font-bold uppercase tracking-wider text-amber-400">
                    Vehicle Telemetry
                  </span>
                  <span className="font-telemetry text-slate-300">
                    Vehicle Lv. {vehicleLevel}
                  </span>
                </div>

                {[
                  { label: 'Maximum Speed', val: `${maxSpeedKmh} km/h`, pct: speedPct, bar: 'bg-sky-400' },
                  { label: 'Engine Power', val: `${powerValue} Nm`, pct: powerPct, bar: 'bg-amber-400' },
                  { label: 'Grip', val: `${Math.round(liveStats.gripMult * 100)}%`, pct: gripPct, bar: 'bg-emerald-400' },
                  { label: 'Suspension', val: `${Math.round(liveStats.suspensionStiffness)} kN/m`, pct: suspPct, bar: 'bg-violet-400' },
                  { label: 'Fuel Capacity', val: `${fuelSec} sec`, pct: fuelPct, bar: 'bg-orange-400' },
                ].map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{stat.label}</span>
                      <span className="font-telemetry font-bold text-white">{stat.val}</span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                      <div className={`h-full ${stat.bar} transition-all`} style={{ width: `${stat.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Mode Tabs: UPGRADE | CUSTOMIZE */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDrawer(activeDrawer === 'upgrade' ? 'none' : 'upgrade')}
                  className={`py-2 px-3 rounded-xl border text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeDrawer === 'upgrade'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Upgrade
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer(activeDrawer === 'customize' ? 'none' : 'customize')}
                  className={`py-2 px-3 rounded-xl border text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    activeDrawer === 'customize'
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                      : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  Customize
                </button>
              </div>

              {/* Upgrade Parts List */}
              {activeDrawer === 'upgrade' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {UPGRADE_PARTS.map(({ key, label, icon: Icon }) => {
                    const lvl = upgrades[key];
                    const maxed = lvl >= 5;
                    const cost = getUpgradeCost(lvl);
                    const canAfford = isUnlocked && !maxed && saveData.coins >= cost;
                    return (
                      <div
                        key={key}
                        className="p-2.5 rounded-xl border border-white/10 bg-[#08121f] flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <Icon className="w-3.5 h-3.5 text-amber-400" />
                            <span>{label}</span>
                            <span className="font-telemetry text-slate-400">Lv.{lvl}/5</span>
                          </div>
                          <div className="flex gap-1 mt-1.5">
                            {[1, 2, 3, 4, 5].map((pip) => (
                              <span
                                key={pip}
                                className={`h-1.5 w-5 rounded-sm ${
                                  pip <= lvl ? 'bg-amber-400' : 'bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!isUnlocked || maxed || !canAfford}
                          onClick={() => onUpgradeVehicle(inspectedVehicle.id, key)}
                          className={`px-3 py-1.5 rounded-lg font-telemetry text-xs font-bold whitespace-nowrap shrink-0 ${
                            !isUnlocked
                              ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                              : maxed
                              ? 'bg-slate-800 text-slate-500 cursor-default'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {maxed ? 'MAX' : `${cost} C`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Customize Body Paint */}
              {activeDrawer === 'customize' && (
                <div className="p-3 rounded-xl border border-white/10 bg-[#08121f] space-y-2.5">
                  <div className="text-xs font-semibold text-slate-300">
                    Body Paint Finish (Custom Vehicles)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {PAINT_SWATCHES.map((sw) => {
                      const active = saveData.customPaintColor === sw.hex;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => onSetCustomPaint(sw.hex)}
                          title={sw.name}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border cursor-pointer ${
                            active
                              ? 'border-cyan-400 bg-slate-800'
                              : 'border-white/10 bg-slate-900/60 hover:border-white/30'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center"
                            style={{ backgroundColor: sw.hex ?? inspectedVehicle.bodyColor }}
                          >
                            {active && <Check className="w-3 h-3 text-white drop-shadow" />}
                          </span>
                          <span className="text-[10px] text-slate-300 truncate max-w-full">
                            {sw.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Bottom Actions: SELECT / BUY / DRIVE */}
            <div className="pt-2 border-t border-white/10 flex items-center gap-2.5">
              {isUnlocked ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(inspectedVehicle.id)}
                    className={`flex-1 py-3 rounded-xl font-display font-bold text-sm uppercase tracking-wider transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVehicle(inspectedVehicle.id);
                      onPlayDrive();
                    }}
                    className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    Drive
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBuyVehicle(inspectedVehicle)}
                  className={`w-full py-3 rounded-xl font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    saveData.coins >= unlockCost
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Buy {inspectedVehicle.name} · {unlockCost.toLocaleString()} C</span>
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Horizontal Quick-Select Vehicle Strip */}
      {!previewMode && (
        <div className="border-t border-white/10 bg-[#07101b] px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
          {visibleVehicles.map((v) => {
            const unlocked = saveData.unlockedVehicles.includes(v.id);
            const active = inspectedVehicle.id === v.id;
            const equipped = saveData.selectedVehicle === v.id;
            return (
              <button
                key={v.id}
                ref={(el) => {
                  stripBtnRefs.current[v.id] = el;
                }}
                type="button"
                onClick={() => {
                  setInspectedId(v.id);
                  if (unlocked) onSelectVehicle(v.id);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : equipped
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : unlocked
                    ? 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/30'
                    : 'bg-slate-900/60 text-slate-500 border-white/5 hover:text-slate-300'
                }`}
              >
                {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                <span>{v.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Vehicle Buy Confirmation Modal */}
      {confirmBuyVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#0f1d2e] p-5 shadow-2xl space-y-4">
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                Buy {confirmBuyVehicle.name}?
              </h3>
              <p className="text-xs text-slate-300 mt-1">{confirmBuyVehicle.description}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#08121e] p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Price</span>
                <span className="font-telemetry font-bold text-amber-400">
                  {(confirmBuyVehicle.unlockCost ?? 0).toLocaleString()} Coins
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Your Coins</span>
                <span className="font-telemetry font-bold text-white">
                  {saveData.coins.toLocaleString()} Coins
                </span>
              </div>
            </div>
            {saveData.coins < (confirmBuyVehicle.unlockCost ?? 0) && (
              <p className="text-xs font-semibold text-rose-400">
                Need {((confirmBuyVehicle.unlockCost ?? 0) - saveData.coins).toLocaleString()} more coins.
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmBuyVehicle(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saveData.coins < (confirmBuyVehicle.unlockCost ?? 0)}
                onClick={() => {
                  onUnlockVehicle(confirmBuyVehicle.id, confirmBuyVehicle.unlockCost ?? 0);
                  setConfirmBuyVehicle(null);
                }}
                className={`flex-1 py-2.5 rounded-xl font-display font-bold text-sm uppercase ${
                  saveData.coins >= (confirmBuyVehicle.unlockCost ?? 0)
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Confirm Buy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
