export type LevelId =
  | 'countryside'
  | 'arctic'
  | 'desert'
  | 'forest_valley'
  | 'village_road'
  | 'mountain'
  | 'volcano'
  | 'highway';

export type VehicleId =
  | 'jeep'
  | 'monster'
  | 'motocross'
  | 'tractor'
  | 'racing_truck'
  | 'sports_suv'
  | 'race_car'
  | 'heavy_truck'
  | 'buggy'
  | 'sports_car'
  | 'formula'
  | 'rotator'
  | 'scooter'
  | 'bus'
  | 'rover'
  | 'tank'
  | 'hill_climber_mk2'
  | 'super_diesel'
  | 'hot_rod'
  | 'chopper'
  | 'superbike'
  | 'snowmobile'
  | 'tourist_bus';

export type CameraMode = 'action3d' | 'side3d' | 'chase' | 'firstperson';

export type WeatherId = 'sunny' | 'rain' | 'storm' | 'snow' | 'fog' | 'sandstorm';

export type GameMode = 'climb' | 'time_trial' | 'ghost' | 'explore';

export type DayTimeMode = 'auto' | 'morning' | 'noon' | 'sunset' | 'night';

export type UpgradeKey = 'engine' | 'suspension' | 'tires' | 'fuel';

export interface VehicleUpgrades {
  engine: number; // 1..5
  suspension: number; // 1..5
  tires: number; // 1..5
  fuel: number; // 1..5
}

export interface LevelConfig {
  id: LevelId;
  name: string;
  subtitle: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Extreme';
  unlockCost: number;
  highlights: string[];
  gravity: number; // m/s^2
  grip: number; // 0.5 .. 1.25
  rollingDrag: number;
  fuelDrainMult: number;
  skyTopColor: string;
  skyBottomColor: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  groundColor: string;
  groundSideColor: string;
  roadStripColor: string;
  accentColor: string;
  propType: 'forest' | 'desert' | 'arctic' | 'forest_valley' | 'village' | 'alpine' | 'volcano' | 'city';
  hasWaterOrLava?: 'water' | 'lava' | 'ice';
  baseAmplitude: number;
  roughness: number;
  slopeBias: number;
}

export interface VehicleConfig {
  id: VehicleId;
  name: string;
  category: string;
  description: string;
  unlockCost?: number; // 0 or undefined = starter unlocked
  garageGroup?: 'featured' | 'bonus';
  glbPath?: string;
  glbScale?: number;
  bodyColor: string;
  accentColor: string;
  wheelCount: 2 | 4 | 6;
  wheelBase: number; // distance between front and rear axle
  wheelRadius: number;
  rearWheelRadius?: number;
  chassisHeight: number;
  roofHeight: number; // local Y height of driver head / rollbar top
  mass: number;
  baseEngineTorque: number;
  baseTopSpeed: number; // m/s
  suspensionRest: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  airTorque: number; // pitch agility
  baseGripMult: number;
  fuelCapacitySec: number;
  boostPower: number;
  awd: boolean; // all-wheel drive vs rear-wheel drive
  statsPreview: {
    speed: number; // 1..10
    torque: number; // 1..10
    grip: number; // 1..10
    agility: number; // 1..10
  };
}

export interface CareerStats {
  totalDistance: number;
  totalCoinsEarned: number;
  totalStunts: number;
  checkpointsReached: number;
  runsCompleted: number;
}

export interface SaveData {
  playerName: string;
  coins: number;
  gems: number;
  xp: number;
  selectedLevel: LevelId;
  selectedVehicle: VehicleId;
  unlockedStages: LevelId[];
  unlockedVehicles: VehicleId[];
  bestDistanceByLevel: Record<LevelId, number>;
  bestScoreByLevel: Record<LevelId, number>;
  upgradesByVehicle: Record<VehicleId, VehicleUpgrades>;
  muted: boolean;
  cameraMode: CameraMode;
  selectedWeather: WeatherId | 'auto';
  dayTimeMode: DayTimeMode;
  gameMode: GameMode;
  lastDailyClaimAt: number;
  lastDailySpinAt: number;
  claimedMissions: string[];
  claimedAchievements: string[];
  customPaintColor: string | null;
  careerStats: CareerStats;
}

export interface StuntEvent {
  id: number;
  label: string;
  bonusCoins: number;
}

export interface HudTelemetry {
  distance: number;
  bestDistance: number;
  speedKmh: number;
  rpmRatio: number; // 0..1
  fuel: number; // 0..100
  health: number; // 0..100
  boost: number; // 0..100
  runCoins: number;
  totalCoins: number;
  runStunts: number;
  checkpointsReached: number;
  lastCheckpointMeters: number;
  timeRemaining: number | null; // seconds in time_trial mode
  ghostDeltaMeters: number | null; // positive = player ahead of ghost
  ghostDistance: number | null;
  clockLabel: string;
  isNight: boolean;
  airborne: boolean;
  wheelieActive: boolean;
  latestStunt: StuntEvent | null;
  gameOverReason: 'crashed' | 'out_of_fuel' | 'time_up' | null;
}

export interface GhostFrame {
  t: number;
  x: number;
  y: number;
  pitch: number;
  wf: number;
  wr: number;
  b: 0 | 1;
}

export interface GhostRunRecord {
  levelId: LevelId;
  vehicleId: VehicleId;
  driverName: string;
  distance: number;
  durationSec: number;
  customPaintColor: string | null;
  recordedAt: number;
  frames: GhostFrame[];
}

export type RoomStatus = 'lobby' | 'countdown' | 'racing' | 'finished';

export interface MultiplayerPlayerSnapshot {
  id: string;
  name: string;
  vehicleId: VehicleId;
  customPaintColor: string | null;
  isHost: boolean;
  ready: boolean;
  distance: number;
  crashed: boolean;
  outOfFuel: boolean;
}

export interface MultiplayerRoomSnapshot {
  code: string;
  isPublic: boolean;
  hostId: string;
  levelId: LevelId;
  weatherId: WeatherId | 'auto';
  dayTimeMode: DayTimeMode;
  status: RoomStatus;
  countdownSec: number;
  raceTimeLeftSec: number;
  players: MultiplayerPlayerSnapshot[];
}

export interface RemoteTelemetrySnapshot {
  id: string;
  name: string;
  vehicleId: VehicleId;
  customPaintColor: string | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pitch: number;
  wheelRotFront: number;
  wheelRotRear: number;
  boosting: boolean;
  distance: number;
  crashed: boolean;
  outOfFuel: boolean;
}

export interface RaceStanding {
  rank: number;
  id: string;
  name: string;
  vehicleId: VehicleId;
  distance: number;
  crashed: boolean;
  outOfFuel: boolean;
  rewardCoins: number;
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  levelId: LevelId;
  weatherId: WeatherId | 'auto';
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
}
