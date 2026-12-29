import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { LEVEL_MAP, LEVELS } from '../game/levels';
import { DAY_TIME_PRESETS } from '../game/missions';
import { MultiplayerClient } from '../game/multiplayerClient';
import {
  DayTimeMode,
  LevelId,
  MultiplayerRoomSnapshot,
  PublicRoomSummary,
  SaveData,
  VehicleId,
  WeatherId,
} from '../game/types';
import { VEHICLE_MAP, VEHICLES } from '../game/vehicles';
import { WEATHER_LIST } from '../game/weather';

interface MultiplayerModalProps {
  open: boolean;
  connected: boolean;
  room: MultiplayerRoomSnapshot | null;
  selfId: string | null;
  errorMessage: string | null;
  saveData: SaveData;
  onChangePlayerName: (name: string) => void;
  onSelectVehicle: (vehicleId: VehicleId) => void;
  onQuickMatch: () => void;
  onCreateRoom: (isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onUpdateRoomSettings: (settings: {
    levelId?: LevelId;
    weatherId?: WeatherId | 'auto';
    dayTimeMode?: DayTimeMode;
  }) => void;
  onStartRace: () => void;
  onClearError: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  open,
  connected,
  room,
  selfId,
  errorMessage,
  saveData,
  onChangePlayerName,
  onSelectVehicle,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onUpdateRoomSettings,
  onStartRace,
  onClearError,
  onClose,
}: MultiplayerModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState<'code' | 'link' | null>(null);

  const refreshRooms = useCallback(async () => {
    setLoadingRooms(true);
    const list = await MultiplayerClient.fetchPublicRooms();
    setPublicRooms(list);
    setLoadingRooms(false);
  }, []);

  useEffect(() => {
    if (!open || room) return;
    void refreshRooms();
    const timer = window.setInterval(() => {
      void refreshRooms();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [open, room, refreshRooms]);

  if (!open) return null;

  const isHost = Boolean(room && selfId && room.hostId === selfId);
  const selfPlayer = room?.players.find((p) => p.id === selfId) ?? null;
  const unlockedVehicles = VEHICLES.filter((v) => saveData.unlockedVehicles.includes(v.id));

  const copyText = (text: string, kind: 'code' | 'link') => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
      setCopiedFlag(kind);
      window.setTimeout(() => setCopiedFlag(null), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Live Multiplayer Lobby"
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-sky-400/30 bg-[#07111f] text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0a1729]">
          <div className="flex items-center gap-3 min-w-0">
            <Users className="w-5 h-5 text-sky-400 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              Live Multiplayer Race
            </h2>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300">
              {connected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300 font-medium whitespace-nowrap">
                    Server Online
                  </span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-300 font-medium whitespace-nowrap">
                    Connecting...
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </header>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mx-5 mt-3 px-4 py-2.5 rounded-xl border border-rose-500/50 bg-rose-950/70 text-rose-200 text-xs flex items-center justify-between gap-3">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-rose-300 hover:text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!room ? (
            <>
              {/* Driver Profile + Instant Matchmaking */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0b192b] p-4 space-y-3">
                  <div>
                    <label
                      htmlFor="mp-driver-name"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Driver Name
                    </label>
                    <input
                      id="mp-driver-name"
                      type="text"
                      maxLength={20}
                      value={saveData.playerName}
                      onChange={(e) => onChangePlayerName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mp-vehicle-pick"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Race Vehicle ({unlockedVehicles.length} Unlocked)
                    </label>
                    <select
                      id="mp-vehicle-pick"
                      value={saveData.selectedVehicle}
                      onChange={(e) => onSelectVehicle(e.target.value as VehicleId)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
                    >
                      {unlockedVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} · {v.category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Quick Match & Room Creation */}
                <div className="rounded-xl border border-white/10 bg-[#0b192b] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                      Start or Join a Race
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Race rivals live in real-time over WebSockets across 90-second mountain distance battles.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={onQuickMatch}
                      className={`w-full py-2.5 px-4 rounded-xl font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
                        connected
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Zap className="w-4 h-4" />
                      <span>Quick Match (Public)</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onCreateRoom(true)}
                        className={`py-2 px-3 rounded-xl border font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          connected
                            ? 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/45 text-sky-200 cursor-pointer'
                            : 'bg-slate-800 border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Host Public</span>
                      </button>
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() => onCreateRoom(false)}
                        className={`py-2 px-3 rounded-xl border font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                          connected
                            ? 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200 cursor-pointer'
                            : 'bg-slate-800 border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Host Private</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Join by Room Code */}
              <div className="rounded-xl border border-white/10 bg-[#0b192b] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Join with Room Code</h3>
                  <p className="text-xs text-slate-400">
                    Enter a 6-character code shared by a friend or another browser tab.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (joinCode.trim().length >= 3 && connected) {
                      onJoinRoom(joinCode.trim().toUpperCase());
                    }
                  }}
                  className="flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    className="w-32 px-3 py-2 rounded-lg bg-slate-950 border border-white/15 font-telemetry text-sm font-bold tracking-widest text-amber-300 uppercase focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={!connected || joinCode.trim().length < 3}
                    className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors ${
                      connected && joinCode.trim().length >= 3
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Join Room
                  </button>
                </form>
              </div>

              {/* Open Public Rooms */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
                    Open Public Rooms ({publicRooms.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void refreshRooms()}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0b192b]/70 px-4 py-6 text-center text-xs text-slate-400">
                    No open public rooms right now. Click Quick Match or Host Public to open a race lobby.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="rounded-xl border border-white/10 bg-[#0b192b] px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-telemetry font-bold text-sm text-amber-300">
                              {r.code}
                            </span>
                            <span className="text-xs text-slate-300 truncate">
                              Host: {r.hostName}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                            <span>{LEVEL_MAP[r.levelId]?.name ?? r.levelId}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {r.playerCount}/{r.maxPlayers} Racers
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!connected}
                          onClick={() => onJoinRoom(r.code)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Active Room Lobby View */
            <div className="space-y-4">
              {/* Room Header Bar */}
              <div className="rounded-xl border border-sky-400/30 bg-[#0b192b] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">
                    {room.isPublic ? 'Public Room' : 'Private Room'} ·{' '}
                    {room.status === 'countdown'
                      ? `Launching in ${room.countdownSec}s`
                      : `${room.players.length}/6 Racers`}
                  </div>
                  <div className="flex items-center gap-2.5 mt-1">
                    <span className="font-telemetry text-2xl font-bold tracking-widest text-amber-400">
                      {room.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(room.code, 'code')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {copiedFlag === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedFlag === 'code' ? 'Copied' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
                        copyText(inviteUrl, 'link');
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs text-sky-200 cursor-pointer whitespace-nowrap"
                    >
                      {copiedFlag === 'link' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedFlag === 'link' ? 'Link Copied' : 'Invite Link'}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="px-3.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Leave Room
                </button>
              </div>

              {/* Stage, Weather & Your Vehicle */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#0b192b] p-3">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Stage Track {isHost ? '(Host Control)' : '(Host Selected)'}
                  </label>
                  <select
                    disabled={!isHost || room.status !== 'lobby'}
                    value={room.levelId}
                    onChange={(e) => onUpdateRoomSettings({ levelId: e.target.value as LevelId })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white disabled:opacity-70"
                  >
                    {LEVELS.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.name} ({lvl.difficulty})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0b192b] p-3">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Weather &amp; Time
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      disabled={!isHost || room.status !== 'lobby'}
                      value={room.weatherId}
                      onChange={(e) =>
                        onUpdateRoomSettings({ weatherId: e.target.value as WeatherId | 'auto' })
                      }
                      className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white disabled:opacity-70"
                    >
                      <option value="auto">Auto Biome</option>
                      {WEATHER_LIST.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.shortLabel}
                        </option>
                      ))}
                    </select>
                    <select
                      disabled={!isHost || room.status !== 'lobby'}
                      value={room.dayTimeMode}
                      onChange={(e) =>
                        onUpdateRoomSettings({ dayTimeMode: e.target.value as DayTimeMode })
                      }
                      className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white disabled:opacity-70"
                    >
                      {DAY_TIME_PRESETS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0b192b] p-3">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Your Vehicle
                  </label>
                  <select
                    disabled={room.status !== 'lobby'}
                    value={saveData.selectedVehicle}
                    onChange={(e) => onSelectVehicle(e.target.value as VehicleId)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white disabled:opacity-70"
                  >
                    {unlockedVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Racers Roster */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold uppercase tracking-wider text-slate-300">
                    Connected Racers
                  </span>
                  {room.players.length < 2 && (
                    <span className="text-amber-300">
                      Open another tab or share the Invite Link to add rivals!
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {room.players.map((p) => {
                    const isSelf = p.id === selfId;
                    const vehName = VEHICLE_MAP[p.vehicleId]?.name ?? p.vehicleId;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                          isSelf
                            ? 'border-sky-400/50 bg-sky-950/35'
                            : 'border-white/10 bg-[#0b192b]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                            {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            <span className="truncate">{p.name}</span>
                            {isSelf && <span className="text-xs text-sky-300 font-normal">(You)</span>}
                          </div>
                          <div className="text-xs text-slate-400 truncate mt-0.5">{vehName}</div>
                        </div>

                        <span
                          className={`text-xs font-display font-bold uppercase tracking-wider whitespace-nowrap ${
                            p.isHost
                              ? 'text-amber-400'
                              : p.ready
                              ? 'text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {p.isHost ? 'Host' : p.ready ? 'Ready' : 'Waiting'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Launch Actions */}
              <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  90-second live distance race · 1st: 450 C · 2nd: 250 C · 3rd: 150 C
                </div>
                {isHost ? (
                  <button
                    type="button"
                    disabled={room.status !== 'lobby'}
                    onClick={onStartRace}
                    className={`px-6 py-2.5 rounded-xl font-display font-extrabold text-sm uppercase tracking-wider flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                      room.status === 'lobby'
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {room.players.length >= 2 ? 'Start Multiplayer Race' : 'Start Race'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={room.status !== 'lobby'}
                    onClick={() => onToggleReady(!selfPlayer?.ready)}
                    className={`px-6 py-2.5 rounded-xl font-display font-extrabold text-sm uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                      selfPlayer?.ready
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    {selfPlayer?.ready ? 'Ready for Launch' : 'Ready Up'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
