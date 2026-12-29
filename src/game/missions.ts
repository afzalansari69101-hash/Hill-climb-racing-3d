import { DayTimeMode, GameMode, LevelId, SaveData } from './types';

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardGems: number;
  getProgress: (save: SaveData) => { current: number; target: number };
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardGems: number;
  getProgress: (save: SaveData) => { current: number; target: number };
}

export const GAME_MODES: { id: GameMode; name: string; shortLabel: string; description: string }[] = [
  {
    id: 'climb',
    name: 'Mountain Climb',
    shortLabel: 'Climb',
    description: 'Classic hill-climb survival: manage fuel, vehicle health, checkpoints, and stunt combos.',
  },
  {
    id: 'ghost',
    name: 'Ghost Race',
    shortLabel: 'Ghost Race',
    description: 'Race head-to-head against the replayed telemetry ghost of the best distance run on this stage.',
  },
  {
    id: 'time_trial',
    name: 'Time Trial',
    shortLabel: 'Time Trial',
    description: '75-second mountain sprint! Cross 200m checkpoint gates to earn +15s time extensions.',
  },
  {
    id: 'explore',
    name: 'Free Explore',
    shortLabel: 'Explore',
    description: 'Infinite fuel open-world expedition. Cruise scenic valleys, test stunts, and discover biomes.',
  },
];

export const DAY_TIME_PRESETS: { id: DayTimeMode; label: string; shortLabel: string }[] = [
  { id: 'auto', label: 'Dynamic Day/Night', shortLabel: 'Auto Cycle' },
  { id: 'morning', label: 'Alpine Morning', shortLabel: 'Morning' },
  { id: 'noon', label: 'Bright Noon', shortLabel: 'Noon' },
  { id: 'sunset', label: 'Golden Sunset', shortLabel: 'Sunset' },
  { id: 'night', label: 'Moonlit Night', shortLabel: 'Night' },
];

export const STAGE_WEATHER: Record<LevelId, { label: string; weather: string }> = {
  countryside: { label: 'Green Hills', weather: 'Sunny' },
  arctic: { label: 'Snow Mountain', weather: 'Snowy' },
  desert: { label: 'Desert Adventure', weather: 'Arid Heat' },
  forest_valley: { label: 'Forest Valley', weather: 'Valley Mist' },
  village_road: { label: 'Village Road', weather: 'Clear Breeze' },
  mountain: { label: 'Rocky Mountain', weather: 'Highland Fog' },
  volcano: { label: 'Volcano Island', weather: 'Ash & Storm' },
  highway: { label: 'City Drive', weather: 'Urban Rain' },
};

export const PAINT_SWATCHES: { id: string; name: string; hex: string | null }[] = [
  { id: 'stock', name: 'Factory Finish', hex: null },
  { id: 'pahad_red', name: 'Pahad Crimson', hex: '#dc2626' },
  { id: 'amber', name: 'Summit Gold', hex: '#f59e0b' },
  { id: 'emerald', name: 'Valley Green', hex: '#16a34a' },
  { id: 'cobalt', name: 'Glacier Blue', hex: '#2563eb' },
  { id: 'obsidian', name: 'Carbon Black', hex: '#18181b' },
  { id: 'arctic', name: 'Alpine White', hex: '#f1f5f9' },
  { id: 'sunset', name: 'Blaze Orange', hex: '#ea580c' },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'trail_rookie',
    title: 'Valley Trailblazer',
    description: 'Reach 250m in a single run on any mountain stage.',
    rewardCoins: 400,
    rewardGems: 15,
    getProgress: (save) => ({
      current: Math.min(250, Math.max(0, ...Object.values(save.bestDistanceByLevel))),
      target: 250,
    }),
  },
  {
    id: 'summit_climber',
    title: 'Summit Conqueror',
    description: 'Reach 1,000m distance in any terrain stage.',
    rewardCoins: 1000,
    rewardGems: 40,
    getProgress: (save) => ({
      current: Math.min(1000, Math.max(0, ...Object.values(save.bestDistanceByLevel))),
      target: 1000,
    }),
  },
  {
    id: 'stage_explorer',
    title: 'Open World Explorer',
    description: 'Set a distance record on at least 3 different stages.',
    rewardCoins: 650,
    rewardGems: 25,
    getProgress: (save) => ({
      current: Math.min(
        3,
        Object.values(save.bestDistanceByLevel).filter((d) => d > 30).length
      ),
      target: 3,
    }),
  },
  {
    id: 'garage_tuner',
    title: 'Mountain Mechanic',
    description: 'Upgrade vehicle parts 5 times across your garage.',
    rewardCoins: 500,
    rewardGems: 20,
    getProgress: (save) => {
      const totalUpgrades = Object.values(save.upgradesByVehicle).reduce(
        (sum, upg) => sum + (upg.engine - 1) + (upg.suspension - 1) + (upg.tires - 1) + (upg.fuel - 1),
        0
      );
      return { current: Math.min(5, totalUpgrades), target: 5 };
    },
  },
  {
    id: 'alpine_legend',
    title: 'Rocky Peak Legend',
    description: 'Climb 500m on the extreme Rocky Mountain stage.',
    rewardCoins: 1500,
    rewardGems: 60,
    getProgress: (save) => ({
      current: Math.min(500, save.bestDistanceByLevel.mountain ?? 0),
      target: 500,
    }),
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_run',
    title: 'First Ignition',
    description: 'Complete 3 mountain runs in any mode.',
    rewardCoins: 300,
    rewardGems: 15,
    getProgress: (save) => ({
      current: Math.min(3, save.careerStats?.runsCompleted ?? 0),
      target: 3,
    }),
  },
  {
    id: 'ach_stunt_ace',
    title: 'Aerial Acrobat',
    description: 'Land 10 flips, wheelies, or big-air stunts.',
    rewardCoins: 600,
    rewardGems: 25,
    getProgress: (save) => ({
      current: Math.min(10, save.careerStats?.totalStunts ?? 0),
      target: 10,
    }),
  },
  {
    id: 'ach_collector',
    title: 'Fleet Builder',
    description: 'Unlock 5 vehicles in your PROJECT PAHAD garage.',
    rewardCoins: 800,
    rewardGems: 35,
    getProgress: (save) => ({
      current: Math.min(5, save.unlockedVehicles?.length ?? 3),
      target: 5,
    }),
  },
  {
    id: 'ach_checkpoints',
    title: 'Checkpoint Sprinter',
    description: 'Pass through 8 mountain checkpoint gates.',
    rewardCoins: 750,
    rewardGems: 30,
    getProgress: (save) => ({
      current: Math.min(8, save.careerStats?.checkpointsReached ?? 0),
      target: 8,
    }),
  },
  {
    id: 'ach_marathon',
    title: 'Himalayan Marathon',
    description: 'Drive 5,000m total cumulative career distance.',
    rewardCoins: 1400,
    rewardGems: 50,
    getProgress: (save) => ({
      current: Math.min(5000, Math.floor(save.careerStats?.totalDistance ?? 0)),
      target: 5000,
    }),
  },
];

export function getPlayerLevelInfo(xp: number): { level: number; progressPct: number } {
  const level = Math.max(1, Math.floor(xp / 100) + 1);
  const progressPct = Math.min(100, Math.max(8, xp % 100));
  return { level, progressPct };
}
