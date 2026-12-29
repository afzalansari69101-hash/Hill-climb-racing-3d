import { LevelConfig, LevelId } from './types';

export const LEVELS: LevelConfig[] = [
  {
    id: 'countryside',
    name: 'Green Hills',
    subtitle: 'Green mountain slopes, dirt roads, pine trees, and small wooden bridges',
    difficulty: 'Easy',
    unlockCost: 0,
    highlights: ['Green Mountain', 'Dirt Roads', 'Pine Trees', 'Small Bridges'],
    gravity: 9.81,
    grip: 1.0,
    rollingDrag: 0.014,
    fuelDrainMult: 1.0,
    skyTopColor: '#1d4ed8',
    skyBottomColor: '#bae6fd',
    fogColor: '#bae6fd',
    fogDensity: 0.004,
    sunColor: '#fffbeb',
    sunIntensity: 1.88,
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#3f6212',
    groundColor: '#4d7c0f',
    groundSideColor: '#5c4033',
    roadStripColor: '#854d0e',
    accentColor: '#22c55e',
    propType: 'forest',
    hasWaterOrLava: 'water',
    baseAmplitude: 4.5,
    roughness: 1.0,
    slopeBias: 0.018,
  },
  {
    id: 'arctic',
    name: 'Snow Mountain',
    subtitle: 'Snow-covered mountain peaks, slippery ice roads, snowfall, and frozen lakes',
    difficulty: 'Medium',
    unlockCost: 600,
    highlights: ['Snow Peaks', 'Slippery Ice', 'Snowfall', 'Frozen Lakes'],
    gravity: 9.81,
    grip: 0.68,
    rollingDrag: 0.009,
    fuelDrainMult: 1.08,
    skyTopColor: '#0f172a',
    skyBottomColor: '#a5f3fc',
    fogColor: '#cffafe',
    fogDensity: 0.0048,
    sunColor: '#e0f2fe',
    sunIntensity: 1.75,
    hemiSkyColor: '#67e8f9',
    hemiGroundColor: '#475569',
    groundColor: '#e2e8f0',
    groundSideColor: '#64748b',
    roadStripColor: '#94a3b8',
    accentColor: '#38bdf8',
    propType: 'arctic',
    hasWaterOrLava: 'ice',
    baseAmplitude: 5.8,
    roughness: 1.25,
    slopeBias: 0.025,
  },
  {
    id: 'desert',
    name: 'Desert Adventure',
    subtitle: 'Golden sandy hills, rocky canyon trails, and arid desert plateaus',
    difficulty: 'Easy',
    unlockCost: 400,
    highlights: ['Sandy Hills', 'Rocky Roads', 'Red Mesas', 'Cactus Valley'],
    gravity: 9.81,
    grip: 0.88,
    rollingDrag: 0.02,
    fuelDrainMult: 1.05,
    skyTopColor: '#ea580c',
    skyBottomColor: '#fde68a',
    fogColor: '#fcd34d',
    fogDensity: 0.0046,
    sunColor: '#fef3c7',
    sunIntensity: 2.0,
    hemiSkyColor: '#fdba74',
    hemiGroundColor: '#92400e',
    groundColor: '#d97706',
    groundSideColor: '#9a3412',
    roadStripColor: '#b45309',
    accentColor: '#f59e0b',
    propType: 'desert',
    baseAmplitude: 5.4,
    roughness: 1.15,
    slopeBias: 0.022,
  },
  {
    id: 'forest_valley',
    name: 'Forest Valley',
    subtitle: 'Dense evergreen forest, cascading waterfalls, and timber river bridges',
    difficulty: 'Medium',
    unlockCost: 900,
    highlights: ['Dense Forest', 'Waterfalls', 'Wooden Bridges', 'Mossy Trails'],
    gravity: 9.81,
    grip: 0.94,
    rollingDrag: 0.015,
    fuelDrainMult: 1.03,
    skyTopColor: '#0f766e',
    skyBottomColor: '#a7f3d0',
    fogColor: '#6ee7b7',
    fogDensity: 0.005,
    sunColor: '#ecfdf5',
    sunIntensity: 1.72,
    hemiSkyColor: '#6ee7b7',
    hemiGroundColor: '#14532d',
    groundColor: '#15803d',
    groundSideColor: '#3f2e21',
    roadStripColor: '#713f12',
    accentColor: '#10b981',
    propType: 'forest_valley',
    hasWaterOrLava: 'water',
    baseAmplitude: 5.6,
    roughness: 1.22,
    slopeBias: 0.024,
  },
  {
    id: 'village_road',
    name: 'Village Road',
    subtitle: 'Traditional mountain village, roadside houses, narrow roads, and local traffic',
    difficulty: 'Medium',
    unlockCost: 1200,
    highlights: ['Mountain Village', 'Hill Houses', 'Narrow Roads', 'Local Traffic'],
    gravity: 9.81,
    grip: 1.04,
    rollingDrag: 0.013,
    fuelDrainMult: 1.06,
    skyTopColor: '#2563eb',
    skyBottomColor: '#fde68a',
    fogColor: '#dbeafe',
    fogDensity: 0.0042,
    sunColor: '#fef3c7',
    sunIntensity: 1.9,
    hemiSkyColor: '#93c5fd',
    hemiGroundColor: '#4d7c0f',
    groundColor: '#65a30d',
    groundSideColor: '#78350f',
    roadStripColor: '#78716c',
    accentColor: '#eab308',
    propType: 'village',
    baseAmplitude: 5.1,
    roughness: 1.12,
    slopeBias: 0.023,
  },
  {
    id: 'mountain',
    name: 'Rocky Mountain',
    subtitle: 'Steep rocky terrain, narrow mountain ledges, and treacherous cliff climbs',
    difficulty: 'Hard',
    unlockCost: 1800,
    highlights: ['Rocky Terrain', 'Steep Climbs', 'Boulders', 'Cliff Drops'],
    gravity: 9.81,
    grip: 0.95,
    rollingDrag: 0.016,
    fuelDrainMult: 1.12,
    skyTopColor: '#1e3a8a',
    skyBottomColor: '#cbd5e1',
    fogColor: '#94a3b8',
    fogDensity: 0.0048,
    sunColor: '#ffffff',
    sunIntensity: 1.95,
    hemiSkyColor: '#93c5fd',
    hemiGroundColor: '#334155',
    groundColor: '#475569',
    groundSideColor: '#1e293b',
    roadStripColor: '#334155',
    accentColor: '#0ea5e9',
    propType: 'alpine',
    baseAmplitude: 8.2,
    roughness: 1.6,
    slopeBias: 0.036,
  },
  {
    id: 'volcano',
    name: 'Volcano Island',
    subtitle: 'Scorching volcanic ridge with dark basalt rocks, magma rivers, and ash',
    difficulty: 'Hard',
    unlockCost: 2500,
    highlights: ['Volcanic Ridge', 'Dark Rocks', 'Ash Particles', 'Lava Channels'],
    gravity: 9.81,
    grip: 0.96,
    rollingDrag: 0.017,
    fuelDrainMult: 1.14,
    skyTopColor: '#180909',
    skyBottomColor: '#991b1b',
    fogColor: '#450a0a',
    fogDensity: 0.0055,
    sunColor: '#fca5a5',
    sunIntensity: 1.8,
    hemiSkyColor: '#ef4444',
    hemiGroundColor: '#1c1917',
    groundColor: '#292524',
    groundSideColor: '#1c1917',
    roadStripColor: '#44403c',
    accentColor: '#ef4444',
    propType: 'volcano',
    hasWaterOrLava: 'lava',
    baseAmplitude: 7.4,
    roughness: 1.5,
    slopeBias: 0.032,
  },
  {
    id: 'highway',
    name: 'City Drive',
    subtitle: 'High-altitude mountain city with skyline towers, urban roads, and busy traffic',
    difficulty: 'Extreme',
    unlockCost: 3200,
    highlights: ['Mountain City', 'Skyline Towers', 'Urban Roads', 'Heavy Traffic'],
    gravity: 9.81,
    grip: 1.2,
    rollingDrag: 0.008,
    fuelDrainMult: 1.15,
    skyTopColor: '#0f172a',
    skyBottomColor: '#38bdf8',
    fogColor: '#334155',
    fogDensity: 0.0038,
    sunColor: '#fef08a',
    sunIntensity: 1.9,
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#1f2937',
    groundColor: '#3f3f46',
    groundSideColor: '#27272a',
    roadStripColor: '#18181b',
    accentColor: '#06b6d4',
    propType: 'city',
    baseAmplitude: 5.2,
    roughness: 1.08,
    slopeBias: 0.022,
  },
];

export const LEVEL_MAP: Record<LevelId, LevelConfig> = LEVELS.reduce(
  (acc, lvl) => {
    acc[lvl.id] = lvl;
    return acc;
  },
  {} as Record<LevelId, LevelConfig>
);

function hash1D(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1D(i) * (1 - u) + hash1D(i + 1) * u;
}

/**
 * Deterministic terrain height along track X (meters).
 * Guarantees a flat launchpad at x <= 10m, then progressively wilder hills.
 */
export function getTerrainHeight(x: number, level: LevelConfig): number {
  if (x <= 10) {
    return 0;
  }

  const ramp = Math.min(1, Math.max(0, (x - 10) / 18));
  const smoothRamp = ramp * ramp * (3 - 2 * ramp);

  const distFactor = 1 + Math.min(1.8, Math.max(0, x - 40) / 900);
  const amp = level.baseAmplitude * distFactor;
  const r = level.roughness;

  const seedOffset = level.id.charCodeAt(0) * 19.3 + level.id.charCodeAt(1) * 7.1;
  const nx = x + seedOffset;

  let h = 0;

  if (level.id === 'highway') {
    // Urban mountain city ramps, overpasses, and swooping expressway hills
    h += Math.sin(nx * 0.045) * amp * 0.92;
    h += Math.sin(nx * 0.11 + 1.4) * amp * 0.34;
    h += (smoothNoise(nx * 0.03) - 0.5) * amp * 0.55;
  } else if (level.id === 'volcano' || level.id === 'mountain') {
    // Jagged steep climbs and technical dips
    h += Math.sin(nx * 0.05) * amp * 0.9;
    h += Math.sin(nx * 0.125 * r + 0.8) * amp * 0.48;
    h += Math.sin(nx * 0.27 * r) * amp * 0.18;
    h += (smoothNoise(nx * 0.22) - 0.5) * amp * 0.38;
  } else if (level.id === 'forest_valley' || level.id === 'village_road') {
    // Winding mountain valley switchbacks and creek dips
    h += Math.sin(nx * 0.048) * amp * 0.86;
    h += Math.sin(nx * 0.115 * r + 0.6) * amp * 0.4;
    h += (smoothNoise(nx * 0.14) - 0.5) * amp * 0.36;
  } else {
    // Green Hills, Desert Adventure, Snow Mountain
    h += Math.sin(nx * 0.052) * amp * 0.85;
    h += Math.sin(nx * 0.12 * r + 1.1) * amp * 0.42;
    h += Math.sin(nx * 0.26 * r + 2.3) * amp * 0.14;
    h += (smoothNoise(nx * 0.15) - 0.5) * amp * 0.32;
  }

  const climb = Math.max(0, x - 20) * level.slopeBias * (0.75 + 0.25 * Math.sin(x * 0.015));

  return (h + climb) * smoothRamp;
}

export function getTerrainSlopeAndNormal(
  x: number,
  level: LevelConfig
): { height: number; slopeAngle: number; tx: number; ty: number; nx: number; ny: number } {
  const eps = 0.25;
  const hL = getTerrainHeight(x - eps, level);
  const hR = getTerrainHeight(x + eps, level);
  const hC = getTerrainHeight(x, level);
  const dy = hR - hL;
  const dx = eps * 2;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const nx = -ty;
  const ny = tx;
  const slopeAngle = Math.atan2(dy, dx);
  return { height: hC, slopeAngle, tx, ty, nx, ny };
}

/**
 * Lateral roadside terrain height (Z-axis away from the road strip)
 */
export function getSideTerrainOffset(x: number, z: number, level: LevelConfig): number {
  const absZ = Math.abs(z);
  if (absZ <= 2.7) return 0;

  const t = absZ - 2.7;
  const bankFactor = Math.min(1, t / 3.5);
  const noise = smoothNoise(x * 0.09 + z * 0.15);

  if (level.id === 'highway') {
    return -Math.min(2.2, t * 0.16) + (noise - 0.5) * 0.45;
  }
  if (level.id === 'volcano') {
    if (z < 0) return t * 0.65 + noise * 2.5;
    return -Math.min(4.2, t * 0.5) + noise * 0.7;
  }
  if (level.id === 'desert' || level.id === 'mountain') {
    if (z < 0) return bankFactor * (t * 0.58 + noise * 3.2);
    return -Math.min(2.8, t * 0.25) + (noise - 0.5) * 0.9;
  }
  if (level.id === 'forest_valley' || level.id === 'village_road') {
    if (z < 0) return bankFactor * (t * 0.44 + noise * 2.4);
    return -Math.min(2.4, t * 0.22) + (noise - 0.5) * 0.75;
  }
  if (z < 0) return bankFactor * (t * 0.35 + noise * 2.2);
  return -Math.min(2.0, t * 0.18) + (noise - 0.5) * 0.7;
}
