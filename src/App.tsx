import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  Clock,
  CloudSun,
  Coins,
  Flag,
  Flame,
  Fuel,
  Ghost,
  Heart,
  Home,
  Mountain,
  RotateCcw,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { Clapperboard } from 'lucide-react';
import { DailySpinModal, LuckyWheelOutcome } from './components/DailySpinModal';
import { GameCanvas3D } from './components/GameCanvas3D';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { MenuBackdrop3D } from './components/MenuBackdrop3D';
import { MenuModalKind, MenuModals } from './components/MenuModals';
import { MultiplayerModal } from './components/MultiplayerModal';
import { RewardedAdModal } from './components/RewardedAdModal';
import { StageSelectionModal } from './components/StageSelectionModal';
import { TeaserPlayer } from './components/TeaserPlayer';
import { VehicleGarageModal } from './components/VehicleGarageModal';
import {
  adsManager,
  REWARDED_AD_OFFERS,
  RewardedAdOfferId,
  RewardedAdResult,
} from './game/AdsManager.js';
import {
  fetchServerGhostRun,
  loadGhostRun,
  saveGhostRunIfBest,
  syncGhostRunToServer,
} from './game/ghost';
import { LEVEL_MAP, LEVELS } from './game/levels';
import { DAY_TIME_PRESETS, GAME_MODES } from './game/missions';
import { MultiplayerClient, OutboundTelemetryPayload } from './game/multiplayerClient';
import { InputState } from './game/physics';
import {
  getBestDistance,
  getDefaultSaveData,
  getVehicleUpgrades,
  loadSaveData,
  persistSaveData,
} from './game/storage';
import {
  CameraMode,
  DayTimeMode,
  GameMode,
  GhostRunRecord,
  HudTelemetry,
  LevelId,
  MultiplayerRoomSnapshot,
  RaceStanding,
  RemoteTelemetrySnapshot,
  SaveData,
  UpgradeKey,
  VehicleId,
  WeatherId,
} from './game/types';
import { getUpgradeCost, VEHICLE_MAP } from './game/vehicles';
import { resolveActiveWeather, WEATHER_LIST } from './game/weather';

const CAMERA_LABELS: Record<CameraMode, string> = {
  action3d: 'Action 3D',
  side3d: 'Side View',
  chase: 'Chase Cam',
  firstperson: '1st Person',
};

const CAMERA_ORDER: CameraMode[] = ['action3d', 'chase', 'side3d', 'firstperson'];
const QUICK_REPAIR_COST = 75;
const RESPAWN_COST = 100;

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [runKey, setRunKey] = useState(1);
  const [respawnTrigger, setRespawnTrigger] = useState(0);
  const [repairTrigger, setRepairTrigger] = useState(0);
  const [refuelTrigger, setRefuelTrigger] = useState(0);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageTab, setGarageTab] = useState<'levels' | 'vehicles'>('vehicles');
  const [activeMenuModal, setActiveMenuModal] = useState<MenuModalKind>(null);
  const [postRunAdOpen, setPostRunAdOpen] = useState(false);
  const [teaserOpen, setTeaserOpen] = useState(false);

  // Ghost Racing State
  const [activeGhostRun, setActiveGhostRun] = useState<GhostRunRecord | null>(() =>
    loadGhostRun(saveData.selectedLevel)
  );
  const [ghostOutcome, setGhostOutcome] = useState<{
    beatGhost: boolean;
    previousBestDist: number;
    bonusCoins: number;
  } | null>(null);

  // Real-time WebSocket Multiplayer State
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const mpOpponentsRef = useRef<RemoteTelemetrySnapshot[]>([]);
  const [mpOpen, setMpOpen] = useState(false);
  const [mpConnected, setMpConnected] = useState(false);
  const [mpSelfId, setMpSelfId] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpRaceResult, setMpRaceResult] = useState<{
    standings: RaceStanding[];
    reason: string;
  } | null>(null);
  const prevMpStatusRef = useRef<string>('none');
  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const [gameOverSummary, setGameOverSummary] = useState<{
    reason: 'crashed' | 'out_of_fuel' | 'time_up';
    distance: number;
    runCoins: number;
    runScore: number;
    isNewRecord: boolean;
  } | null>(null);

  const [telemetry, setTelemetry] = useState<HudTelemetry>({
    distance: 0,
    bestDistance: getBestDistance(saveData, saveData.selectedLevel),
    speedKmh: 0,
    rpmRatio: 0.12,
    fuel: 100,
    health: 100,
    boost: 60,
    runCoins: 0,
    totalCoins: saveData.coins,
    runStunts: 0,
    checkpointsReached: 0,
    lastCheckpointMeters: 0,
    timeRemaining: null,
    ghostDeltaMeters: null,
    ghostDistance: null,
    clockLabel: '10:15 AM',
    isNight: false,
    airborne: false,
    wheelieActive: false,
    latestStunt: null,
    gameOverReason: null,
  });

  const [visibleStunt, setVisibleStunt] = useState<{ id: number; label: string; bonusCoins: number } | null>(null);
  const stuntTimerRef = useRef<number | null>(null);

  // Active keyboard / pedal input state
  const inputRef = useRef<InputState>({ gas: false, brake: false, boost: false });
  const [pedalUi, setPedalUi] = useState({ gas: false, brake: false, boost: false });

  useEffect(() => {
    persistSaveData(saveData);
  }, [saveData]);

  // Initialize Capacitor-ready AdsManager safely (disabled in browser preview)
  useEffect(() => {
    void adsManager.initializeAds();
  }, []);

  // Show menu banner only outside active driving / teaser playback
  useEffect(() => {
    if (screen === 'menu' && !teaserOpen) {
      void adsManager.showBanner();
    } else {
      void adsManager.hideBanner();
    }
  }, [screen, teaserOpen]);

  // Load local ghost telemetry (and check server fallback) when stage or Ghost Race changes
  useEffect(() => {
    let cancelled = false;
    const localGhost = loadGhostRun(saveData.selectedLevel);
    setActiveGhostRun(localGhost);
    if (!localGhost) {
      void fetchServerGhostRun(saveData.selectedLevel).then((remote) => {
        if (!cancelled && remote) {
          saveGhostRunIfBest(remote);
          setActiveGhostRun(remote);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [saveData.selectedLevel, saveData.gameMode, runKey]);

  // Initialize Real WebSocket Multiplayer Client
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;

    client.setHandlers({
      onConnectionChange: (conn) => setMpConnected(conn),
      onConnected: (id) => setMpSelfId(id),
      onRoomState: (room, selfId) => {
        setMpRoom(room);
        if (selfId) setMpSelfId(selfId);

        const prevStatus = prevMpStatusRef.current;
        const nextStatus = room?.status ?? 'none';
        prevMpStatusRef.current = nextStatus;

        if (!room) {
          mpOpponentsRef.current = [];
          setMpRaceResult(null);
          return;
        }

        if (nextStatus === 'countdown' && prevStatus !== 'countdown') {
          inputRef.current = { gas: false, brake: false, boost: false };
          setPedalUi({ gas: false, brake: false, boost: false });
          mpOpponentsRef.current = [];
          setMpRaceResult(null);
          setGameOverSummary(null);
          setVisibleStunt(null);
          setMpOpen(false);
          setGarageOpen(false);
          setActiveMenuModal(null);
          setScreen('playing');
          setRunKey((k) => k + 1);
        } else if (nextStatus === 'racing' && prevStatus !== 'racing' && prevStatus !== 'countdown') {
          inputRef.current = { gas: false, brake: false, boost: false };
          setPedalUi({ gas: false, brake: false, boost: false });
          mpOpponentsRef.current = [];
          setMpRaceResult(null);
          setGameOverSummary(null);
          setMpOpen(false);
          setScreen('playing');
          setRunKey((k) => k + 1);
        } else if (nextStatus === 'lobby' && (prevStatus === 'finished' || prevStatus === 'racing')) {
          setMpRaceResult(null);
          setGameOverSummary(null);
          setScreen('menu');
          setMpOpen(true);
        }
      },
      onTelemetry: (players) => {
        mpOpponentsRef.current = players;
      },
      onRaceFinished: (standings, reason) => {
        inputRef.current = { gas: false, brake: false, boost: false };
        setPedalUi({ gas: false, brake: false, boost: false });
        setMpRaceResult({ standings, reason });
        const selfStanding = standings.find((s) => s.id === client.getSelfId());
        if (selfStanding) {
          setSaveData((prev) => ({
            ...prev,
            coins: prev.coins + selfStanding.rewardCoins,
            xp: prev.xp + 40,
            careerStats: {
              ...prev.careerStats,
              totalCoinsEarned: (prev.careerStats?.totalCoinsEarned ?? 0) + selfStanding.rewardCoins,
            },
          }));
        }
      },
      onError: (message) => setMpError(message),
    });

    client.connect();

    // Auto-open/join if launched via ?room=CODE invite URL
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room')?.trim().toUpperCase();
    if (inviteCode && inviteCode.length >= 3) {
      setMpOpen(true);
      const cur = saveRef.current;
      client.joinRoom({
        code: inviteCode,
        playerName: cur.playerName,
        vehicleId: cur.selectedVehicle,
        customPaintColor: cur.customPaintColor,
      });
    }

    return () => {
      client.disconnect();
      mpClientRef.current = null;
    };
  }, []);

  // Show stunt popups briefly when new stunt id arrives
  useEffect(() => {
    if (!telemetry.latestStunt) return;
    setVisibleStunt(telemetry.latestStunt);
    if (stuntTimerRef.current) window.clearTimeout(stuntTimerRef.current);
    stuntTimerRef.current = window.setTimeout(() => {
      setVisibleStunt(null);
    }, 1700);
  }, [telemetry.latestStunt]);

  const startPlayRun = useCallback(() => {
    inputRef.current = { gas: false, brake: false, boost: false };
    setPedalUi({ gas: false, brake: false, boost: false });
    setGameOverSummary(null);
    setGhostOutcome(null);
    setVisibleStunt(null);
    setGarageOpen(false);
    setActiveMenuModal(null);
    setActiveGhostRun(loadGhostRun(saveRef.current.selectedLevel));
    setScreen('playing');
    setRunKey((k) => k + 1);
  }, []);

  const restartRun = useCallback(() => {
    inputRef.current = { gas: false, brake: false, boost: false };
    setPedalUi({ gas: false, brake: false, boost: false });
    setGameOverSummary(null);
    setGhostOutcome(null);
    setVisibleStunt(null);
    setActiveGhostRun(loadGhostRun(saveRef.current.selectedLevel));
    setRunKey((k) => k + 1);
  }, []);

  const returnToMenu = useCallback(() => {
    inputRef.current = { gas: false, brake: false, boost: false };
    setPedalUi({ gas: false, brake: false, boost: false });
    setGameOverSummary(null);
    setGhostOutcome(null);
    setVisibleStunt(null);
    setGarageOpen(false);
    setActiveMenuModal(null);
    setPostRunAdOpen(false);
    setMpRaceResult(null);
    if (mpRoom) {
      mpClientRef.current?.leaveRoom();
    }
    setScreen('menu');
  }, [mpRoom]);

  const cycleCamera = useCallback(() => {
    setSaveData((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev.cameraMode);
      const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
      return { ...prev, cameraMode: next };
    });
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const updateKey = (code: string, down: boolean) => {
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowUp' || code === 'KeyW') {
        inputRef.current.gas = down;
        setPedalUi((p) => (p.gas === down ? p : { ...p, gas: down }));
      } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowDown' || code === 'KeyS') {
        inputRef.current.brake = down;
        setPedalUi((p) => (p.brake === down ? p : { ...p, brake: down }));
      } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        inputRef.current.boost = down;
        setPedalUi((p) => (p.boost === down ? p : { ...p, boost: down }));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (teaserOpen) {
          setTeaserOpen(false);
          return;
        }
        if (activeMenuModal) {
          setActiveMenuModal(null);
          return;
        }
        if (garageOpen) {
          setGarageOpen(false);
          return;
        }
        if (screen === 'playing') {
          returnToMenu();
        }
        return;
      }

      if (screen !== 'playing' || garageOpen || activeMenuModal || teaserOpen) {
        return;
      }

      if (e.code === 'KeyR') {
        restartRun();
        return;
      }
      if (e.code === 'KeyC') {
        cycleCamera();
        return;
      }
      if (e.code === 'KeyG') {
        setGarageTab('vehicles');
        setGarageOpen(true);
        return;
      }
      if (e.code === 'Space') e.preventDefault();
      updateKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      updateKey(e.code, false);
    };

    const onBlur = () => {
      inputRef.current = { gas: false, brake: false, boost: false };
      setPedalUi({ gas: false, brake: false, boost: false });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, garageOpen, activeMenuModal, teaserOpen, restartRun, returnToMenu, cycleCamera]);

  const handleGhostRunRecorded = useCallback((record: GhostRunRecord) => {
    const res = saveGhostRunIfBest(record);
    if (res.saved) {
      setActiveGhostRun(record);
      void syncGhostRunToServer(record);
    }
    if (saveRef.current.gameMode === 'ghost') {
      const bonusCoins = res.beatGhost ? 300 : 0;
      setGhostOutcome({
        beatGhost: res.beatGhost,
        previousBestDist: res.previousBestDist,
        bonusCoins,
      });
      if (bonusCoins > 0) {
        setSaveData((prev) => ({
          ...prev,
          coins: prev.coins + bonusCoins,
          xp: prev.xp + 50,
          careerStats: {
            ...prev.careerStats,
            totalCoinsEarned: (prev.careerStats?.totalCoinsEarned ?? 0) + bonusCoins,
          },
        }));
      }
    }
  }, []);

  const handleLocalTelemetryBroadcast = useCallback(
    (payload: OutboundTelemetryPayload, force = false) => {
      mpClientRef.current?.sendTelemetry(payload, force);
    },
    []
  );

  const handleRunEnd = useCallback(
    (result: {
      reason: 'crashed' | 'out_of_fuel' | 'time_up';
      distance: number;
      runCoins: number;
      runStunts: number;
      checkpointsReached: number;
    }) => {
      inputRef.current = { gas: false, brake: false, boost: false };
      setPedalUi({ gas: false, brake: false, boost: false });

      setSaveData((prev) => {
        const activeLvl =
          mpRoom && (mpRoom.status === 'racing' || mpRoom.status === 'countdown')
            ? mpRoom.levelId
            : prev.selectedLevel;
        const prevBest = prev.bestDistanceByLevel[activeLvl] ?? 0;
        const prevBestScore = prev.bestScoreByLevel?.[activeLvl] ?? 0;
        const isNewRecord = result.distance > prevBest;
        const runScore = Math.max(
          0,
          result.distance * 10 +
            result.runCoins +
            result.runStunts * 150 +
            result.checkpointsReached * 100
        );
        const earnedXp = Math.max(8, Math.round(result.distance / 12));
        setGameOverSummary({
          reason: result.reason,
          distance: result.distance,
          runCoins: result.runCoins,
          runScore,
          isNewRecord,
        });
        return {
          ...prev,
          coins: prev.coins + result.runCoins,
          xp: prev.xp + earnedXp,
          bestDistanceByLevel: {
            ...prev.bestDistanceByLevel,
            [activeLvl]: Math.max(prevBest, result.distance),
          },
          bestScoreByLevel: {
            ...prev.bestScoreByLevel,
            [activeLvl]: Math.max(prevBestScore, runScore),
          },
          careerStats: {
            totalDistance: (prev.careerStats?.totalDistance ?? 0) + result.distance,
            totalCoinsEarned: (prev.careerStats?.totalCoinsEarned ?? 0) + result.runCoins,
            totalStunts: (prev.careerStats?.totalStunts ?? 0) + result.runStunts,
            checkpointsReached: (prev.careerStats?.checkpointsReached ?? 0) + result.checkpointsReached,
            runsCompleted: (prev.careerStats?.runsCompleted ?? 0) + 1,
          },
        };
      });

      // Safe interstitial check strictly between solo runs (never during gameplay)
      if (!mpRoom || (mpRoom.status !== 'racing' && mpRoom.status !== 'countdown')) {
        void adsManager.showInterstitial();
      }
    },
    [mpRoom]
  );

  const handleSelectLevel = (levelId: LevelId) => {
    setSaveData((prev) => {
      if (!prev.unlockedStages.includes(levelId)) return prev;
      return { ...prev, selectedLevel: levelId };
    });
    setGameOverSummary(null);
    if (screen === 'playing') setRunKey((k) => k + 1);
  };

  const handleUnlockStage = (levelId: LevelId, cost: number) => {
    setSaveData((prev) => {
      if (prev.unlockedStages.includes(levelId) || prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        xp: prev.xp + 40,
        selectedLevel: levelId,
        unlockedStages: [...prev.unlockedStages, levelId],
      };
    });
    setGameOverSummary(null);
    if (screen === 'playing') setRunKey((k) => k + 1);
  };

  const handleSelectVehicle = (vehicleId: VehicleId) => {
    setSaveData((prev) => {
      if (!prev.unlockedVehicles.includes(vehicleId)) return prev;
      return { ...prev, selectedVehicle: vehicleId };
    });
    if (mpRoom && mpRoom.status === 'lobby') {
      mpClientRef.current?.updatePlayer({ vehicleId });
    }
    setGameOverSummary(null);
    if (screen === 'playing') setRunKey((k) => k + 1);
  };

  const handleUnlockVehicle = (vehicleId: VehicleId, cost: number) => {
    setSaveData((prev) => {
      if (prev.unlockedVehicles.includes(vehicleId) || prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        xp: prev.xp + 40,
        selectedVehicle: vehicleId,
        unlockedVehicles: [...prev.unlockedVehicles, vehicleId],
      };
    });
    setGameOverSummary(null);
    if (screen === 'playing') setRunKey((k) => k + 1);
  };

  const handleUpgradeVehicle = (vehicleId: VehicleId, key: UpgradeKey) => {
    setSaveData((prev) => {
      const currentUpg = prev.upgradesByVehicle[vehicleId];
      const lvl = currentUpg[key];
      const cost = getUpgradeCost(lvl);
      if (lvl >= 5 || prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        xp: prev.xp + 25,
        upgradesByVehicle: {
          ...prev.upgradesByVehicle,
          [vehicleId]: {
            ...currentUpg,
            [key]: lvl + 1,
          },
        },
      };
    });
  };

  const handleQuickRepair = () => {
    if (telemetry.health >= 95 || saveData.coins < QUICK_REPAIR_COST || gameOverSummary) return;
    setSaveData((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - QUICK_REPAIR_COST),
    }));
    setRepairTrigger((t) => t + 1);
  };

  const handleRespawnCheckpoint = () => {
    const cost = saveData.gameMode === 'explore' ? 0 : RESPAWN_COST;
    if (saveData.coins < cost) return;
    if (cost > 0) {
      setSaveData((prev) => ({
        ...prev,
        coins: Math.max(0, prev.coins - cost),
      }));
    }
    setGameOverSummary(null);
    setRespawnTrigger((t) => t + 1);
  };

  const handleClaimDailyReward = () => {
    setSaveData((prev) => ({
      ...prev,
      coins: prev.coins + 500,
      gems: prev.gems + 25,
      xp: prev.xp + 30,
      lastDailyClaimAt: Date.now(),
    }));
  };

  const handleLuckySpinComplete = (outcome: LuckyWheelOutcome, spunAt: number) => {
    setSaveData((prev) => {
      let nextUpgrades = prev.upgradesByVehicle;
      if (outcome.upgradedVehicleId && outcome.upgradedPart) {
        const vid = outcome.upgradedVehicleId;
        const part = outcome.upgradedPart;
        const currentUpg = prev.upgradesByVehicle[vid];
        if (currentUpg && currentUpg[part] < 5) {
          nextUpgrades = {
            ...prev.upgradesByVehicle,
            [vid]: {
              ...currentUpg,
              [part]: currentUpg[part] + 1,
            },
          };
        }
      }

      return {
        ...prev,
        coins: prev.coins + outcome.coinsAwarded,
        gems: prev.gems + outcome.gemsAwarded,
        xp: prev.xp + outcome.xpAwarded,
        lastDailySpinAt: spunAt,
        upgradesByVehicle: nextUpgrades,
        careerStats: {
          ...prev.careerStats,
          totalCoinsEarned: (prev.careerStats?.totalCoinsEarned ?? 0) + outcome.coinsAwarded,
        },
      };
    });
  };

  const handleClaimMission = (missionId: string, coins: number, gems: number) => {
    setSaveData((prev) => {
      if (prev.claimedMissions.includes(missionId)) return prev;
      return {
        ...prev,
        coins: prev.coins + coins,
        gems: prev.gems + gems,
        xp: prev.xp + 50,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
    });
  };

  const handleClaimAchievement = (achievementId: string, coins: number, gems: number) => {
    setSaveData((prev) => {
      if (prev.claimedAchievements.includes(achievementId)) return prev;
      return {
        ...prev,
        coins: prev.coins + coins,
        gems: prev.gems + gems,
        xp: prev.xp + 60,
        claimedAchievements: [...prev.claimedAchievements, achievementId],
      };
    });
  };

  const handleSetCustomPaint = (hex: string | null) => {
    setSaveData((prev) => ({ ...prev, customPaintColor: hex }));
  };

  const handleConfirmedAdReward = useCallback(
    (offerId: RewardedAdOfferId, result: RewardedAdResult) => {
      // Strictly refuse to grant any reward unless the native SDK confirmed it
      if (!result.granted || !result.sdkConfirmed) return;

      const offer = REWARDED_AD_OFFERS[offerId];
      if (!offer) return;

      if (offerId === 'extra_fuel' && gameOverSummary?.reason === 'out_of_fuel' && screen === 'playing') {
        setGameOverSummary(null);
        setPostRunAdOpen(false);
        setRefuelTrigger((t) => t + 1);
        return;
      }

      setSaveData((prev) => ({
        ...prev,
        coins: prev.coins + offer.coins,
        gems: prev.gems + offer.gems,
      }));
    },
    [gameOverSummary, screen]
  );

  const handleExchangeGems = (gemsCost: number, coinsGain: number) => {
    setSaveData((prev) => {
      if (prev.gems < gemsCost) return prev;
      return {
        ...prev,
        gems: prev.gems - gemsCost,
        coins: prev.coins + coinsGain,
      };
    });
  };

  const handleResetSave = () => {
    setSaveData(getDefaultSaveData());
  };

  const cycleWeather = () => {
    setSaveData((prev) => {
      const order: WeatherId[] = WEATHER_LIST.map((w) => w.id);
      const currentResolved = resolveActiveWeather(prev.selectedWeather, prev.selectedLevel).id;
      const idx = order.indexOf(currentResolved);
      const next = order[(idx + 1) % order.length];
      return { ...prev, selectedWeather: next };
    });
  };

  const cycleDayTime = () => {
    setSaveData((prev) => {
      const order: DayTimeMode[] = DAY_TIME_PRESETS.map((d) => d.id);
      const idx = order.indexOf(prev.dayTimeMode);
      const next = order[(idx + 1) % order.length];
      return { ...prev, dayTimeMode: next };
    });
  };

  const handleSelectWeather = (weather: WeatherId | 'auto') => {
    setSaveData((prev) => ({ ...prev, selectedWeather: weather }));
  };

  const handleSelectDayTime = (mode: DayTimeMode) => {
    setSaveData((prev) => ({ ...prev, dayTimeMode: mode }));
  };

  const handleSelectGameMode = (mode: GameMode) => {
    setSaveData((prev) => ({ ...prev, gameMode: mode }));
  };

  const toggleMute = () => {
    setSaveData((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const mpActive = Boolean(
    mpRoom &&
      (mpRoom.status === 'countdown' ||
        mpRoom.status === 'racing' ||
        mpRoom.status === 'finished')
  );
  const activeLevelId = mpActive && mpRoom ? mpRoom.levelId : saveData.selectedLevel;
  const activeWeatherId = mpActive && mpRoom ? mpRoom.weatherId : saveData.selectedWeather;
  const activeDayTimeMode = mpActive && mpRoom ? mpRoom.dayTimeMode : saveData.dayTimeMode;
  const effectiveGameMode: GameMode = mpActive ? 'climb' : saveData.gameMode;

  const currentLevel = LEVEL_MAP[activeLevelId];
  const currentVehicle = VEHICLE_MAP[saveData.selectedVehicle];
  const activeWeather = resolveActiveWeather(activeWeatherId, activeLevelId);
  const currentModeMeta = mpActive
    ? { id: 'climb' as GameMode, name: 'Multiplayer Race', shortLabel: 'Multiplayer' }
    : GAME_MODES.find((m) => m.id === saveData.gameMode) ?? GAME_MODES[0];
  const lowFuel = telemetry.fuel < 25 && effectiveGameMode !== 'explore';
  const lowHealth = telemetry.health < 35;

  const setHoldInput = (key: keyof InputState, active: boolean) => {
    inputRef.current[key] = active;
    setPedalUi((p) => ({ ...p, [key]: active }));
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-zinc-950">
      {screen === 'menu' ? (
        <>
          <MenuBackdrop3D
            vehicleId={saveData.selectedVehicle}
            levelId={saveData.selectedLevel}
            weatherId={saveData.selectedWeather}
            dayTimeMode={saveData.dayTimeMode}
            customPaintColor={saveData.customPaintColor}
          />
          <MainMenuOverlay
            saveData={saveData}
            onPlayGame={startPlayRun}
            onOpenGarage={(tab) => {
              setGarageTab(tab);
              setGarageOpen(true);
            }}
            onOpenModal={(modal) => setActiveMenuModal(modal)}
            onOpenMultiplayer={() => {
              mpClientRef.current?.connect();
              setMpOpen(true);
            }}
            onOpenTeaser={() => setTeaserOpen(true)}
            onCycleWeather={cycleWeather}
            onCycleDayTime={cycleDayTime}
            onSelectGameMode={handleSelectGameMode}
            onClaimDailyReward={handleClaimDailyReward}
          />
        </>
      ) : (
        <>
          {/* Dedicated Isolated 3D WebGL Gameplay Viewport */}
          <GameCanvas3D
            levelId={activeLevelId}
            vehicleId={saveData.selectedVehicle}
            driverName={saveData.playerName}
            weatherId={activeWeatherId}
            dayTimeMode={activeDayTimeMode}
            gameMode={effectiveGameMode}
            customPaintColor={saveData.customPaintColor}
            upgrades={getVehicleUpgrades(saveData, saveData.selectedVehicle)}
            bestDistance={getBestDistance(saveData, activeLevelId)}
            totalCoins={saveData.coins}
            paused={
              garageOpen ||
              activeMenuModal !== null ||
              postRunAdOpen ||
              gameOverSummary !== null ||
              mpRoom?.status === 'countdown' ||
              mpRaceResult !== null
            }
            cameraMode={saveData.cameraMode}
            muted={saveData.muted}
            runKey={runKey}
            respawnTrigger={respawnTrigger}
            repairTrigger={repairTrigger}
            refuelTrigger={refuelTrigger}
            inputRef={inputRef}
            ghostRun={!mpActive && saveData.gameMode === 'ghost' ? activeGhostRun : null}
            recordGhost={!mpActive}
            onGhostRunRecorded={handleGhostRunRecorded}
            multiplayerActive={mpActive}
            multiplayerSelfId={mpSelfId}
            multiplayerOpponentsRef={mpOpponentsRef}
            onLocalTelemetryBroadcast={handleLocalTelemetryBroadcast}
            onTelemetry={setTelemetry}
            onRunEnd={handleRunEnd}
          />

          {/* Top HUD Bar */}
          <header className="pointer-events-none absolute top-0 inset-x-0 z-20 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4 safe-area-top">
            {/* Top-Left Telemetry */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-4 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-zinc-950/88 border border-white/10 shadow-lg w-full sm:w-auto">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base sm:text-lg font-bold tracking-wide text-amber-400 leading-none">
                    PROJECT PAHAD
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-bold uppercase text-cyan-300">
                    {currentModeMeta.shortLabel}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 mt-1 flex items-center gap-2">
                  <span>{currentLevel.name} · {currentVehicle.name}</span>
                  <span className="hidden md:inline text-slate-500">·</span>
                  <span className="hidden md:inline-flex items-center gap-1 text-slate-300">
                    <Clock className="w-3 h-3" /> {telemetry.clockLabel}
                  </span>
                </div>
              </div>

              <div className="h-7 w-px bg-zinc-800 hidden sm:block" />

              <div className="flex items-center gap-3 sm:gap-5 font-telemetry text-xs sm:text-sm">
                <div>
                  <div className="text-[10px] text-zinc-400 leading-none">Distance</div>
                  <div className="text-zinc-100 font-bold text-sm sm:text-base mt-0.5">{telemetry.distance}m</div>
                </div>
                {telemetry.timeRemaining !== null ? (
                  <div>
                    <div className="text-[10px] text-zinc-400 leading-none">Timer</div>
                    <div
                      className={`font-bold text-sm sm:text-base mt-0.5 ${
                        telemetry.timeRemaining < 15 ? 'text-red-400' : 'text-cyan-300'
                      }`}
                    >
                      {Math.ceil(telemetry.timeRemaining)}s
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-[10px] text-zinc-400 leading-none">Best</div>
                    <div className="text-amber-400 font-bold text-sm sm:text-base mt-0.5 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      {telemetry.bestDistance}m
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-[10px] text-zinc-400 leading-none">Coins</div>
                  <div className="text-yellow-400 font-bold text-sm sm:text-base mt-0.5 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    {telemetry.totalCoins.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Top-Right Quick Actions */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={returnToMenu}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Home className="w-4 h-4 text-sky-400" />
                <span className="hidden sm:inline">{mpActive ? 'Leave' : 'Menu'}</span>
              </button>

              {!mpActive && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setGarageTab('levels');
                      setGarageOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Mountain className="w-4 h-4 text-amber-400" />
                    <span className="hidden md:inline">Stages ({LEVELS.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setGarageTab('vehicles');
                      setGarageOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Car className="w-4 h-4" />
                    <span className="hidden sm:inline">Garage</span>
                  </button>

                  <button
                    type="button"
                    onClick={cycleWeather}
                    title="Switch Weather"
                    className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CloudSun className="w-4 h-4 text-amber-300" />
                    <span>{activeWeather.shortLabel}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={cycleCamera}
                title="Switch Camera Angle (C)"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-cyan-400" />
                <span className="hidden sm:inline">{CAMERA_LABELS[saveData.cameraMode]}</span>
              </button>

              {!mpActive && telemetry.lastCheckpointMeters > 0 && !gameOverSummary && (
                <button
                  type="button"
                  disabled={saveData.gameMode !== 'explore' && saveData.coins < RESPAWN_COST}
                  onClick={handleRespawnCheckpoint}
                  title={`Respawn at ${telemetry.lastCheckpointMeters}m Checkpoint (${
                    saveData.gameMode === 'explore' ? 'Free' : `${RESPAWN_COST} C`
                  })`}
                  className={`flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-semibold ${
                    saveData.gameMode === 'explore' || saveData.coins >= RESPAWN_COST
                      ? 'bg-emerald-950/90 hover:bg-emerald-900 border-emerald-500/40 text-emerald-300 cursor-pointer'
                      : 'bg-zinc-900/80 border-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">CP {telemetry.lastCheckpointMeters}m</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleMute}
                aria-label={saveData.muted ? 'Unmute Audio' : 'Mute Audio'}
                className="p-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-200 transition-colors cursor-pointer"
              >
                {saveData.muted ? <VolumeX className="w-4 h-4 text-zinc-400" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {!mpActive && (
                <button
                  type="button"
                  onClick={restartRun}
                  aria-label="Restart Run"
                  title="Restart (R)"
                  className="p-2 rounded-lg bg-zinc-950/85 hover:bg-zinc-800 border border-white/10 text-zinc-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </header>

          {/* Ghost Race Live Gap Strip */}
          {!mpActive && saveData.gameMode === 'ghost' && !gameOverSummary && (
            <div className="pointer-events-none absolute top-32 sm:top-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-1.5 rounded-xl bg-zinc-950/88 border border-sky-400/40 shadow-lg text-xs max-w-[94vw] whitespace-nowrap">
              <Ghost className="w-4 h-4 text-sky-400 shrink-0" />
              {activeGhostRun && telemetry.ghostDeltaMeters !== null ? (
                <>
                  <span className="text-slate-300">
                    Best Ghost: <strong className="font-telemetry text-white">{activeGhostRun.distance}m</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span
                    className={`font-telemetry font-bold ${
                      telemetry.ghostDeltaMeters >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {telemetry.ghostDeltaMeters >= 0
                      ? `+${telemetry.ghostDeltaMeters}m Ahead`
                      : `${telemetry.ghostDeltaMeters}m Behind`}
                  </span>
                </>
              ) : (
                <span className="text-sky-200 font-medium">
                  Recording First Stage Ghost Telemetry
                </span>
              )}
            </div>
          )}

          {/* Multiplayer Live Race Standings & Timer */}
          {mpActive && mpRoom && mpRoom.status === 'racing' && !mpRaceResult && (
            <div className="pointer-events-none absolute top-32 sm:top-24 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 rounded-xl bg-zinc-950/90 border border-sky-400/40 shadow-lg text-xs max-w-[94vw]">
              <div className="flex items-center gap-1.5 font-telemetry font-bold text-amber-300">
                <Clock className="w-3.5 h-3.5" />
                <span>{mpRoom.raceTimeLeftSec}s</span>
              </div>
              <span aria-hidden="true" className="text-slate-600">|</span>
              <div className="flex items-center gap-3">
                {mpRoom.players.slice(0, 4).map((p, idx) => (
                  <span
                    key={p.id}
                    className={`font-telemetry ${
                      p.id === mpSelfId ? 'text-emerald-300 font-bold' : 'text-slate-200'
                    }`}
                  >
                    #{idx + 1} {p.name} {p.distance}m{p.crashed ? ' (Out)' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Multiplayer Synchronized Countdown Overlay */}
          {mpActive && mpRoom && mpRoom.status === 'countdown' && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/65 pointer-events-none">
              <div className="rounded-2xl border border-amber-400/50 bg-[#0b1727]/95 px-10 py-8 text-center shadow-2xl space-y-2">
                <div className="text-xs font-display font-bold uppercase tracking-widest text-sky-300">
                  Multiplayer Room {mpRoom.code} · {currentLevel.name}
                </div>
                <div className="font-display text-7xl font-black text-amber-400 leading-none">
                  {mpRoom.countdownSec > 0 ? mpRoom.countdownSec : 'GO!'}
                </div>
                <div className="text-xs text-slate-300">
                  {mpRoom.players.length} Racers Ready on Starting Line
                </div>
              </div>
            </div>
          )}

          {/* Stunt / Checkpoint Notification */}
          {visibleStunt && !gameOverSummary && mpRoom?.status !== 'countdown' && (
            <div className="pointer-events-none absolute top-40 sm:top-32 left-1/2 -translate-x-1/2 z-20 px-5 py-2 rounded-xl bg-zinc-950/90 border border-amber-500/60 text-center shadow-xl">
              <div className="font-display text-lg font-bold text-amber-400 tracking-wide">
                {visibleStunt.label} +{visibleStunt.bonusCoins}
              </div>
            </div>
          )}

          {/* Bottom Driving Controls & Gauges Dock (Stacked on Portrait, Single Row on Landscape/sm+) */}
          <footer className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex flex-wrap sm:flex-nowrap items-end justify-between gap-2 sm:gap-3 safe-area-bottom">
            {/* Brake / Reverse / Tilt Back Pedal */}
            <button
              type="button"
              onPointerDown={() => setHoldInput('brake', true)}
              onPointerUp={() => setHoldInput('brake', false)}
              onPointerLeave={() => setHoldInput('brake', false)}
              onPointerCancel={() => setHoldInput('brake', false)}
              className={`order-2 sm:order-1 pointer-events-auto touch-none select-none flex-1 sm:flex-none sm:w-36 h-16 sm:h-20 rounded-xl border-2 font-display font-bold text-sm tracking-wide transition-transform flex flex-col items-center justify-center gap-0.5 sm:gap-1 cursor-pointer ${
                pedalUi.brake
                  ? 'bg-red-600 border-red-400 text-white scale-95'
                  : 'bg-zinc-950/85 border-zinc-700 text-zinc-200 hover:border-zinc-500'
              }`}
            >
              <span className="text-sm sm:text-base">BRAKE</span>
              <span className="text-[10px] sm:text-[11px] font-sans font-normal opacity-75">A / Air Tilt</span>
            </button>

            {/* Center Gauges: Speed, Health + Repair, Fuel, RPM & Nitro */}
            <div className="order-1 sm:order-2 w-full sm:w-auto pointer-events-auto flex items-center justify-between sm:justify-center gap-2.5 sm:gap-5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-zinc-950/88 border border-white/10 shadow-xl">
              {/* Speed */}
              <div className="text-center min-w-[48px] sm:min-w-[60px]">
                <div className="font-telemetry text-xl sm:text-2xl font-bold text-zinc-100 leading-none">
                  {telemetry.speedKmh}
                </div>
                <div className="text-[10px] text-zinc-400 mt-1">KM/H</div>
              </div>

              {/* Health, Fuel & RPM Bars */}
              <div className="w-28 sm:w-44 space-y-1.5">
                {/* Vehicle Health */}
                <div>
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className={`flex items-center gap-1 font-medium ${lowHealth ? 'text-red-400' : 'text-zinc-300'}`}>
                      <Heart className="w-3 h-3" />
                      {lowHealth ? 'DAMAGED' : 'Health'}
                    </span>
                    <span className="font-telemetry text-zinc-300">{Math.ceil(telemetry.health)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        lowHealth ? 'bg-red-500' : 'bg-sky-400'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, telemetry.health))}%` }}
                    />
                  </div>
                </div>

                {/* Fuel */}
                <div>
                  <div className="flex items-center justify-between text-[10px] mb-0.5">
                    <span className={`flex items-center gap-1 font-medium ${lowFuel ? 'text-red-400' : 'text-zinc-300'}`}>
                      <Fuel className="w-3 h-3" />
                      {saveData.gameMode === 'explore' ? 'Infinite' : lowFuel ? 'LOW FUEL' : 'Fuel'}
                    </span>
                    <span className="font-telemetry text-zinc-300">
                      {saveData.gameMode === 'explore' ? '∞' : `${Math.ceil(telemetry.fuel)}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        lowFuel ? 'bg-red-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, telemetry.fuel))}%` }}
                    />
                  </div>
                </div>

                {/* RPM */}
                <div className="hidden sm:block">
                  <div className="h-1 w-full rounded bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all duration-75"
                      style={{ width: `${Math.round(telemetry.rpmRatio * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Quick Repair Action (when vehicle damaged) */}
              {telemetry.health < 90 && (
                <button
                  type="button"
                  disabled={saveData.coins < QUICK_REPAIR_COST}
                  onClick={handleQuickRepair}
                  title={`Field Repair (+45 HP & +15 Fuel) for ${QUICK_REPAIR_COST} Coins`}
                  className={`px-2.5 py-2 rounded-lg border font-display font-bold text-[10px] tracking-wide flex flex-col items-center gap-0.5 ${
                    saveData.coins >= QUICK_REPAIR_COST
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 hover:bg-emerald-500/35 cursor-pointer'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-600 cursor-not-allowed'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{QUICK_REPAIR_COST}C</span>
                </button>
              )}

              {/* Nitro Boost Trigger */}
              <button
                type="button"
                onPointerDown={() => setHoldInput('boost', true)}
                onPointerUp={() => setHoldInput('boost', false)}
                onPointerLeave={() => setHoldInput('boost', false)}
                onPointerCancel={() => setHoldInput('boost', false)}
                className={`touch-none select-none px-3 py-2.5 rounded-lg border font-display font-bold text-xs tracking-wide transition-transform flex flex-col items-center gap-1 cursor-pointer ${
                  pedalUi.boost && telemetry.boost > 2
                    ? 'bg-cyan-500 border-cyan-300 text-zinc-950 scale-95'
                    : 'bg-zinc-900 border-zinc-700 text-cyan-400 hover:border-cyan-500'
                }`}
              >
                <div className="flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">BOOST</span>
                </div>
                <div className="w-10 sm:w-12 h-1 rounded bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${Math.round(telemetry.boost)}%` }}
                  />
                </div>
              </button>
            </div>

            {/* Gas / Accelerate / Tilt Up Pedal */}
            <button
              type="button"
              onPointerDown={() => setHoldInput('gas', true)}
              onPointerUp={() => setHoldInput('gas', false)}
              onPointerLeave={() => setHoldInput('gas', false)}
              onPointerCancel={() => setHoldInput('gas', false)}
              className={`order-3 pointer-events-auto touch-none select-none flex-1 sm:flex-none sm:w-36 h-16 sm:h-20 rounded-xl border-2 font-display font-bold text-sm tracking-wide transition-transform flex flex-col items-center justify-center gap-0.5 sm:gap-1 cursor-pointer ${
                pedalUi.gas
                  ? 'bg-emerald-500 border-emerald-300 text-zinc-950 scale-95'
                  : 'bg-zinc-950/85 border-zinc-700 text-zinc-200 hover:border-zinc-500'
              }`}
            >
              <span className="text-sm sm:text-base">GAS</span>
              <span className="text-[10px] sm:text-[11px] font-sans font-normal opacity-75">D / Space Boost</span>
            </button>
          </footer>

          {/* Multiplayer Waiting / Wrecked While Rivals Still Racing */}
          {mpActive && gameOverSummary && !mpRaceResult && (
            <div className="fixed inset-x-0 top-36 z-30 flex justify-center px-4">
              <div className="w-full max-w-sm rounded-2xl border border-sky-400/40 bg-[#0b1727]/95 p-5 shadow-2xl text-center space-y-3">
                <div className="text-xs font-display font-bold uppercase tracking-wider text-amber-400">
                  Run Finished · {gameOverSummary.distance}m
                </div>
                <p className="text-xs text-slate-300">
                  Waiting for rivals to finish or timer ({mpRoom?.raceTimeLeftSec ?? 0}s) to complete...
                </p>
                <button
                  type="button"
                  onClick={returnToMenu}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Leave Match
                </button>
              </div>
            </div>
          )}

          {/* Authoritative Multiplayer Podium Results Modal */}
          {mpActive && mpRaceResult && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/80 p-4">
              <div className="w-full max-w-lg rounded-2xl border border-amber-400/45 bg-[#0a1626] p-6 shadow-2xl space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-sky-300">
                    <Users className="w-4 h-4" />
                    <span>Room {mpRoom?.code} · {currentLevel.name}</span>
                  </div>
                  <h2 className="font-display text-3xl font-bold text-white mt-1">
                    Multiplayer Standings
                  </h2>
                </div>

                <div className="space-y-2">
                  {mpRaceResult.standings.map((s) => {
                    const isSelf = s.id === mpSelfId;
                    const vehName = VEHICLE_MAP[s.vehicleId]?.name ?? s.vehicleId;
                    return (
                      <div
                        key={s.id}
                        className={`rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 ${
                          isSelf
                            ? 'border-emerald-400/60 bg-emerald-950/40'
                            : 'border-white/10 bg-[#07101c]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-telemetry text-lg font-extrabold w-7 ${
                              s.rank === 1
                                ? 'text-amber-400'
                                : s.rank === 2
                                ? 'text-slate-200'
                                : 'text-amber-600'
                            }`}
                          >
                            #{s.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {s.name} {isSelf ? '(You)' : ''}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {vehName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-telemetry text-sm font-bold text-white">
                            {s.distance}m
                          </div>
                          <div className="font-telemetry text-[11px] text-amber-300">
                            +{s.rewardCoins} C
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={returnToMenu}
                    className="flex-1 py-2.5 rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    Leave Room
                  </button>
                  {mpRoom && mpSelfId === mpRoom.hostId && (
                    <button
                      type="button"
                      onClick={() => mpClientRef.current?.requestRematch()}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm uppercase tracking-wider cursor-pointer"
                    >
                      Rematch Lobby
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Solo / Ghost Run Finished Overlay */}
          {!mpActive && gameOverSummary && !garageOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/75 p-4">
              <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl text-center">
                <p className="text-xs font-semibold text-amber-400">
                  {currentLevel.name} · {currentVehicle.name}
                </p>
                <h2 className="font-display text-3xl font-bold text-zinc-100 mt-1">
                  {gameOverSummary.reason === 'crashed'
                    ? 'Vehicle Wrecked'
                    : gameOverSummary.reason === 'time_up'
                    ? 'Time Expired'
                    : 'Out of Fuel'}
                </h2>
                {gameOverSummary.isNewRecord && (
                  <p className="text-sm font-semibold text-emerald-400 mt-2">
                    New Stage Record!
                  </p>
                )}
                {saveData.gameMode === 'ghost' && ghostOutcome && (
                  <p
                    className={`text-sm font-semibold mt-1.5 ${
                      ghostOutcome.beatGhost ? 'text-sky-300' : 'text-slate-300'
                    }`}
                  >
                    {ghostOutcome.beatGhost
                      ? `Ghost Defeated! (+${ghostOutcome.bonusCoins} Bonus Coins)`
                      : ghostOutcome.previousBestDist > 0
                      ? `Ghost Target Was ${ghostOutcome.previousBestDist}m`
                      : 'Stage Ghost Telemetry Saved!'}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2.5 my-5">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="text-[11px] text-zinc-400">Distance</div>
                    <div className="font-telemetry text-xl font-bold text-zinc-100 mt-1">
                      {gameOverSummary.distance}m
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="text-[11px] text-zinc-400">Stage Score</div>
                    <div className="font-telemetry text-xl font-bold text-cyan-300 mt-1">
                      {gameOverSummary.runScore.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="text-[11px] text-zinc-400">Coins Earned</div>
                    <div className="font-telemetry text-xl font-bold text-yellow-400 mt-1">
                      +{gameOverSummary.runCoins}
                    </div>
                  </div>
                </div>

                {telemetry.lastCheckpointMeters > 0 && (
                  <button
                    type="button"
                    disabled={saveData.gameMode !== 'explore' && saveData.coins < RESPAWN_COST}
                    onClick={handleRespawnCheckpoint}
                    className={`mb-3 w-full py-2.5 rounded-xl border font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                      saveData.gameMode === 'explore' || saveData.coins >= RESPAWN_COST
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <Flag className="w-4 h-4" />
                    <span>
                      Respawn at {telemetry.lastCheckpointMeters}m Checkpoint (
                      {saveData.gameMode === 'explore' ? 'Free' : `${RESPAWN_COST} C`})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPostRunAdOpen(true)}
                  className="mb-3 w-full py-2.5 rounded-xl border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-display font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Clapperboard className="w-4 h-4 text-sky-400" />
                  <span>
                    {gameOverSummary.reason === 'out_of_fuel'
                      ? 'Optional Rewarded Ad · Extra Fuel / Bonus'
                      : 'Optional Rewarded Ad · Free Coins & Bonus'}
                  </span>
                </button>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={returnToMenu}
                    className="px-4 py-3 rounded-xl border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGarageTab('vehicles');
                      setGarageOpen(true);
                    }}
                    className="flex-1 py-3 rounded-xl border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Garage
                  </button>
                  <button
                    type="button"
                    onClick={restartRun}
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-base transition-colors cursor-pointer"
                  >
                    Drive Again
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Stage Selection Carousel Modal */}
      <StageSelectionModal
        open={garageOpen && garageTab === 'levels'}
        saveData={saveData}
        onSelectStage={handleSelectLevel}
        onUnlockStage={handleUnlockStage}
        onSelectWeather={handleSelectWeather}
        onSelectDayTime={handleSelectDayTime}
        onPlayStage={(lvl) => {
          handleSelectLevel(lvl);
          startPlayRun();
        }}
        onClose={() => setGarageOpen(false)}
      />

      {/* 3D Vehicle Selection Garage Modal */}
      <VehicleGarageModal
        open={garageOpen && garageTab === 'vehicles'}
        saveData={saveData}
        onSelectVehicle={handleSelectVehicle}
        onUnlockVehicle={handleUnlockVehicle}
        onUpgradeVehicle={handleUpgradeVehicle}
        onSetCustomPaint={handleSetCustomPaint}
        onPlayDrive={startPlayRun}
        onClose={() => setGarageOpen(false)}
      />

      {/* Main Menu Feature Modals */}
      <MenuModals
        activeModal={activeMenuModal}
        saveData={saveData}
        onClose={() => setActiveMenuModal(null)}
        onClaimMission={handleClaimMission}
        onClaimAchievement={handleClaimAchievement}
        onSetCustomPaint={handleSetCustomPaint}
        onSelectVehicle={handleSelectVehicle}
        onUpgradeVehicle={handleUpgradeVehicle}
        onChangeCamera={(mode) => setSaveData((prev) => ({ ...prev, cameraMode: mode }))}
        onSelectWeather={handleSelectWeather}
        onSelectDayTime={handleSelectDayTime}
        onSelectGameMode={handleSelectGameMode}
        onToggleMute={toggleMute}
        onGrantAdReward={handleConfirmedAdReward}
        onExchangeGems={handleExchangeGems}
        onResetSave={handleResetSave}
      />

      <RewardedAdModal
        open={postRunAdOpen}
        canRefuelActiveRun={gameOverSummary?.reason === 'out_of_fuel' && screen === 'playing'}
        coins={saveData.coins}
        gems={saveData.gems}
        onRewardConfirmed={handleConfirmedAdReward}
        onClose={() => setPostRunAdOpen(false)}
      />

      <DailySpinModal
        open={activeMenuModal === 'lucky_wheel'}
        saveData={saveData}
        onSpinComplete={handleLuckySpinComplete}
        onClose={() => setActiveMenuModal(null)}
      />

      <MultiplayerModal
        open={mpOpen}
        connected={mpConnected}
        room={mpRoom}
        selfId={mpSelfId}
        errorMessage={mpError}
        saveData={saveData}
        onChangePlayerName={(name) => {
          const clean = name.slice(0, 20);
          setSaveData((prev) => ({ ...prev, playerName: clean }));
        }}
        onSelectVehicle={handleSelectVehicle}
        onQuickMatch={() => {
          mpClientRef.current?.quickMatch({
            playerName: saveData.playerName,
            vehicleId: saveData.selectedVehicle,
            customPaintColor: saveData.customPaintColor,
            levelId: saveData.selectedLevel,
            weatherId: saveData.selectedWeather,
            dayTimeMode: saveData.dayTimeMode,
          });
        }}
        onCreateRoom={(isPublic) => {
          mpClientRef.current?.createRoom({
            playerName: saveData.playerName,
            vehicleId: saveData.selectedVehicle,
            customPaintColor: saveData.customPaintColor,
            levelId: saveData.selectedLevel,
            weatherId: saveData.selectedWeather,
            dayTimeMode: saveData.dayTimeMode,
            isPublic,
          });
        }}
        onJoinRoom={(code) => {
          mpClientRef.current?.joinRoom({
            code,
            playerName: saveData.playerName,
            vehicleId: saveData.selectedVehicle,
            customPaintColor: saveData.customPaintColor,
          });
        }}
        onLeaveRoom={() => {
          mpClientRef.current?.leaveRoom();
          setMpRaceResult(null);
        }}
        onToggleReady={(ready) => {
          mpClientRef.current?.updatePlayer({ ready });
        }}
        onUpdateRoomSettings={(settings) => {
          mpClientRef.current?.updateRoomSettings(settings);
        }}
        onStartRace={() => {
          mpClientRef.current?.startRace();
        }}
        onClearError={() => setMpError(null)}
        onClose={() => setMpOpen(false)}
      />

      {teaserOpen && (
        <TeaserPlayer
          muted={saveData.muted}
          customPaintColor={saveData.customPaintColor}
          onPlayNow={() => {
            setTeaserOpen(false);
            startPlayRun();
          }}
          onClose={() => setTeaserOpen(false)}
        />
      )}
    </div>
  );
}
