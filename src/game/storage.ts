import { LevelId, SaveData, VehicleId, VehicleUpgrades } from './types';

const STORAGE_KEY = 'apex_climb_3d_save_v2';

const DEFAULT_UPGRADES: VehicleUpgrades = {
  engine: 1,
  suspension: 1,
  tires: 1,
  fuel: 1,
};

const STARTER_STAGES: LevelId[] = ['countryside'];
const STARTER_VEHICLES: VehicleId[] = ['jeep', 'motocross', 'buggy', 'scooter'];

const VALID_LEVELS = new Set<LevelId>([
  'countryside',
  'arctic',
  'desert',
  'forest_valley',
  'village_road',
  'mountain',
  'volcano',
  'highway',
]);

export function getDefaultSaveData(): SaveData {
  return {
    playerName: 'Pahad Racer',
    coins: 1500,
    gems: 250,
    xp: 1140,
    selectedLevel: 'countryside',
    selectedVehicle: 'jeep',
    unlockedStages: [...STARTER_STAGES],
    unlockedVehicles: [...STARTER_VEHICLES],
    bestDistanceByLevel: {
      countryside: 0,
      arctic: 0,
      desert: 0,
      forest_valley: 0,
      village_road: 0,
      mountain: 0,
      volcano: 0,
      highway: 0,
    },
    bestScoreByLevel: {
      countryside: 0,
      arctic: 0,
      desert: 0,
      forest_valley: 0,
      village_road: 0,
      mountain: 0,
      volcano: 0,
      highway: 0,
    },
    upgradesByVehicle: {
      jeep: { ...DEFAULT_UPGRADES },
      monster: { ...DEFAULT_UPGRADES },
      motocross: { ...DEFAULT_UPGRADES },
      tractor: { ...DEFAULT_UPGRADES },
      racing_truck: { ...DEFAULT_UPGRADES },
      sports_suv: { ...DEFAULT_UPGRADES },
      race_car: { ...DEFAULT_UPGRADES },
      heavy_truck: { ...DEFAULT_UPGRADES },
      buggy: { ...DEFAULT_UPGRADES },
      sports_car: { ...DEFAULT_UPGRADES },
      formula: { ...DEFAULT_UPGRADES },
      rotator: { ...DEFAULT_UPGRADES },
      scooter: { ...DEFAULT_UPGRADES },
      bus: { ...DEFAULT_UPGRADES },
      rover: { ...DEFAULT_UPGRADES },
      tank: { ...DEFAULT_UPGRADES },
      hill_climber_mk2: { ...DEFAULT_UPGRADES },
      super_diesel: { ...DEFAULT_UPGRADES },
      hot_rod: { ...DEFAULT_UPGRADES },
      chopper: { ...DEFAULT_UPGRADES },
      superbike: { ...DEFAULT_UPGRADES },
      snowmobile: { ...DEFAULT_UPGRADES },
      tourist_bus: { ...DEFAULT_UPGRADES },
    },
    muted: false,
    cameraMode: 'action3d',
    selectedWeather: 'sunny',
    dayTimeMode: 'auto',
    gameMode: 'climb',
    lastDailyClaimAt: 0,
    lastDailySpinAt: 0,
    claimedMissions: [],
    claimedAchievements: [],
    customPaintColor: null,
    careerStats: {
      totalDistance: 0,
      totalCoinsEarned: 0,
      totalStunts: 0,
      checkpointsReached: 0,
      runsCompleted: 0,
    },
  };
}

function normalizeLevelId(id: string | undefined): LevelId {
  if (id === 'moon') return 'forest_valley';
  if (id === 'mars') return 'village_road';
  if (id && VALID_LEVELS.has(id as LevelId)) return id as LevelId;
  return 'countryside';
}

export function loadSaveData(): SaveData {
  const base = getDefaultSaveData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SaveData> & {
      bestDistanceByLevel?: Record<string, number>;
      bestScoreByLevel?: Record<string, number>;
      selectedLevel?: string;
    };

    const mergedUpgrades = {
      ...base.upgradesByVehicle,
      ...(parsed.upgradesByVehicle ?? {}),
    };

    const mergedBestDist = { ...base.bestDistanceByLevel };
    if (parsed.bestDistanceByLevel) {
      for (const [k, v] of Object.entries(parsed.bestDistanceByLevel)) {
        const mapped = normalizeLevelId(k);
        mergedBestDist[mapped] = Math.max(mergedBestDist[mapped] ?? 0, Number(v) || 0);
      }
    }

    const mergedBestScore = { ...base.bestScoreByLevel };
    if (parsed.bestScoreByLevel) {
      for (const [k, v] of Object.entries(parsed.bestScoreByLevel)) {
        const mapped = normalizeLevelId(k);
        mergedBestScore[mapped] = Math.max(mergedBestScore[mapped] ?? 0, Number(v) || 0);
      }
    } else {
      // Backfill initial score from existing best distances for returning players
      for (const lvl of Object.keys(mergedBestDist) as LevelId[]) {
        mergedBestScore[lvl] = Math.round((mergedBestDist[lvl] ?? 0) * 12);
      }
    }

    const selectedLevel = normalizeLevelId(parsed.selectedLevel);

    // Preserve starter, currently selected, and previously driven stages
    const unlockedStagesSet = new Set<LevelId>(
      Array.isArray(parsed.unlockedStages)
        ? parsed.unlockedStages.map((s) => normalizeLevelId(s))
        : STARTER_STAGES
    );
    for (const st of STARTER_STAGES) unlockedStagesSet.add(st);
    unlockedStagesSet.add(selectedLevel);
    for (const [lvl, dist] of Object.entries(mergedBestDist) as [LevelId, number][]) {
      if (dist > 0) unlockedStagesSet.add(lvl);
    }

    // Preserve starter, currently selected, or previously upgraded vehicles
    const unlockedVehiclesSet = new Set<VehicleId>(
      Array.isArray(parsed.unlockedVehicles) ? parsed.unlockedVehicles : STARTER_VEHICLES
    );
    for (const starter of STARTER_VEHICLES) unlockedVehiclesSet.add(starter);
    if (parsed.selectedVehicle) unlockedVehiclesSet.add(parsed.selectedVehicle);
    for (const [vid, upg] of Object.entries(mergedUpgrades) as [VehicleId, VehicleUpgrades][]) {
      if (upg && (upg.engine > 1 || upg.suspension > 1 || upg.tires > 1 || upg.fuel > 1)) {
        unlockedVehiclesSet.add(vid);
      }
    }

    const cleanName =
      typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
        ? parsed.playerName.trim().slice(0, 20)
        : base.playerName;

    return {
      ...base,
      ...parsed,
      playerName: cleanName,
      selectedLevel,
      gems: typeof parsed.gems === 'number' ? parsed.gems : base.gems,
      xp: typeof parsed.xp === 'number' ? parsed.xp : base.xp,
      selectedWeather: parsed.selectedWeather ?? base.selectedWeather,
      dayTimeMode: parsed.dayTimeMode ?? base.dayTimeMode,
      gameMode: parsed.gameMode ?? base.gameMode,
      unlockedStages: Array.from(unlockedStagesSet),
      unlockedVehicles: Array.from(unlockedVehiclesSet),
      lastDailyClaimAt: typeof parsed.lastDailyClaimAt === 'number' ? parsed.lastDailyClaimAt : 0,
      lastDailySpinAt: typeof parsed.lastDailySpinAt === 'number' ? parsed.lastDailySpinAt : 0,
      claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      customPaintColor: typeof parsed.customPaintColor === 'string' ? parsed.customPaintColor : null,
      bestDistanceByLevel: mergedBestDist,
      bestScoreByLevel: mergedBestScore,
      upgradesByVehicle: mergedUpgrades,
      careerStats: {
        ...base.careerStats,
        ...(parsed.careerStats ?? {}),
      },
    };
  } catch {
    return base;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBestDistance(data: SaveData, levelId: LevelId): number {
  return data.bestDistanceByLevel[levelId] ?? 0;
}

export function getBestScore(data: SaveData, levelId: LevelId): number {
  return data.bestScoreByLevel[levelId] ?? 0;
}

export function getVehicleUpgrades(data: SaveData, vehicleId: VehicleId): VehicleUpgrades {
  return data.upgradesByVehicle[vehicleId] ?? { ...DEFAULT_UPGRADES };
}
