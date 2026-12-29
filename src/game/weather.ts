import * as THREE from 'three';
import { DayTimeMode, LevelConfig, LevelId, WeatherId } from './types';

export interface WeatherPreset {
  id: WeatherId;
  name: string;
  shortLabel: string;
  description: string;
  gripMult: number;
  fogDensityMult: number;
  fogTint: string;
  sunIntensityMult: number;
  hemiIntensityMult: number;
  skyDarken: number;
  particleMode: 'none' | 'rain' | 'snow' | 'dust';
  particleColor: number;
  audioType: 'clear' | 'rain' | 'storm' | 'wind';
}

export const WEATHER_LIST: WeatherPreset[] = [
  {
    id: 'sunny',
    name: 'Sunny Clear',
    shortLabel: 'Sunny',
    description: 'Bright alpine sun, crisp sky, and peak dry-tire traction.',
    gripMult: 1.0,
    fogDensityMult: 0.9,
    fogTint: '#bae6fd',
    sunIntensityMult: 1.08,
    hemiIntensityMult: 1.0,
    skyDarken: 0,
    particleMode: 'none',
    particleColor: 0xffffff,
    audioType: 'clear',
  },
  {
    id: 'rain',
    name: 'Monsoon Rain',
    shortLabel: 'Rainy',
    description: 'Steady mountain downpour that slicks roads and triggers tire skids.',
    gripMult: 0.85,
    fogDensityMult: 1.55,
    fogTint: '#64748b',
    sunIntensityMult: 0.52,
    hemiIntensityMult: 0.72,
    skyDarken: 0.38,
    particleMode: 'rain',
    particleColor: 0x93c5fd,
    audioType: 'rain',
  },
  {
    id: 'storm',
    name: 'Thunderstorm',
    shortLabel: 'Storm',
    description: 'Heavy torrential rain with lightning flashes, thunder, and slick terrain.',
    gripMult: 0.79,
    fogDensityMult: 1.9,
    fogTint: '#334155',
    sunIntensityMult: 0.36,
    hemiIntensityMult: 0.55,
    skyDarken: 0.56,
    particleMode: 'rain',
    particleColor: 0xbae6fd,
    audioType: 'storm',
  },
  {
    id: 'snow',
    name: 'Snowfall',
    shortLabel: 'Snowy',
    description: 'Drifting winter flakes across frosty ridges with reduced ice grip.',
    gripMult: 0.75,
    fogDensityMult: 1.65,
    fogTint: '#cbd5e1',
    sunIntensityMult: 0.68,
    hemiIntensityMult: 0.85,
    skyDarken: 0.25,
    particleMode: 'snow',
    particleColor: 0xf8fafc,
    audioType: 'wind',
  },
  {
    id: 'fog',
    name: 'Mountain Fog',
    shortLabel: 'Foggy',
    description: 'Thick mystical valley mist shrouding distant slopes and crests.',
    gripMult: 0.94,
    fogDensityMult: 3.1,
    fogTint: '#94a3b8',
    sunIntensityMult: 0.58,
    hemiIntensityMult: 0.82,
    skyDarken: 0.3,
    particleMode: 'none',
    particleColor: 0xe2e8f0,
    audioType: 'wind',
  },
  {
    id: 'sandstorm',
    name: 'Dust & Wind',
    shortLabel: 'Dust Storm',
    description: 'Gusty desert haze and swirling grit sweeping across the mountain track.',
    gripMult: 0.87,
    fogDensityMult: 2.2,
    fogTint: '#d97706',
    sunIntensityMult: 0.78,
    hemiIntensityMult: 0.8,
    skyDarken: 0.22,
    particleMode: 'dust',
    particleColor: 0xfbbf24,
    audioType: 'wind',
  },
];

export const WEATHER_MAP: Record<WeatherId, WeatherPreset> = WEATHER_LIST.reduce(
  (acc, w) => {
    acc[w.id] = w;
    return acc;
  },
  {} as Record<WeatherId, WeatherPreset>
);

export function getDefaultWeatherForLevel(levelId: LevelId): WeatherId {
  switch (levelId) {
    case 'arctic':
      return 'snow';
    case 'volcano':
      return 'sandstorm';
    case 'forest_valley':
    case 'mountain':
      return 'fog';
    case 'highway':
      return 'rain';
    default:
      return 'sunny';
  }
}

export function resolveActiveWeather(
  selectedWeather: WeatherId | 'auto',
  levelId: LevelId
): WeatherPreset {
  const id = selectedWeather === 'auto' ? getDefaultWeatherForLevel(levelId) : selectedWeather;
  return WEATHER_MAP[id] ?? WEATHER_MAP.sunny;
}

export interface DayNightLighting {
  hour: number; // 0..24
  clockLabel: string;
  isNight: boolean;
  sunIntensityMult: number;
  hemiIntensityMult: number;
  sunColor: THREE.Color;
  skyTint: THREE.Color;
  fogTint: THREE.Color;
}

const _dnSunCol = new THREE.Color();
const _dnSkyTint = new THREE.Color();
const _dnFogTint = new THREE.Color();
const _colDay = new THREE.Color(0xffffff);
const _colSunset = new THREE.Color(0xffa06b);
const _colNightSky = new THREE.Color(0x162447);
const _colNightFog = new THREE.Color(0x0b132b);
const _colSunNoon = new THREE.Color(0xfff8e7);
const _colSunSunset = new THREE.Color(0xff7b39);
const _colSunMoon = new THREE.Color(0x93c5fd);

export function computeDayNightLighting(mode: DayTimeMode, elapsedSec: number): DayNightLighting {
  let hour = 11.5;
  if (mode === 'morning') hour = 7.5;
  else if (mode === 'noon') hour = 12.5;
  else if (mode === 'sunset') hour = 18.2;
  else if (mode === 'night') hour = 22.5;
  else {
    // Full 24h cycle every 96 seconds starting around bright 10:15 AM
    hour = (10.25 + (elapsedSec / 96) * 24) % 24;
  }

  const hInt = Math.floor(hour) % 24;
  const mins = Math.floor((hour - Math.floor(hour)) * 60);
  const ampm = hInt >= 12 ? 'PM' : 'AM';
  const h12 = hInt % 12 === 0 ? 12 : hInt % 12;
  const clockLabel = `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;

  // Daylight curve: 6..18 is day, 18..20 dusk, 20..5 night, 5..6 dawn
  let dayFactor = 1.0;
  let sunsetFactor = 0.0;
  if (hour >= 8 && hour <= 16.5) {
    dayFactor = 1.0;
  } else if (hour > 16.5 && hour < 19.8) {
    const t = (hour - 16.5) / 3.3;
    dayFactor = 1 - t * 0.84;
    sunsetFactor = Math.sin(t * Math.PI);
  } else if (hour >= 5.2 && hour < 8) {
    const t = (hour - 5.2) / 2.8;
    dayFactor = 0.16 + t * 0.84;
    sunsetFactor = Math.sin(t * Math.PI) * 0.65;
  } else {
    dayFactor = 0.16;
  }

  const isNight = hour >= 18.4 || hour < 5.8;

  _dnSunCol.copy(_colSunMoon).lerp(_colSunNoon, Math.max(0, (dayFactor - 0.16) / 0.84));
  if (sunsetFactor > 0.02) {
    _dnSunCol.lerp(_colSunSunset, sunsetFactor * 0.85);
  }

  _dnSkyTint.copy(_colNightSky).lerp(_colDay, Math.max(0, (dayFactor - 0.16) / 0.84));
  if (sunsetFactor > 0.02) {
    _dnSkyTint.lerp(_colSunset, sunsetFactor * 0.45);
  }

  _dnFogTint.copy(_colNightFog).lerp(_colDay, Math.max(0, (dayFactor - 0.16) / 0.84));
  if (sunsetFactor > 0.02) {
    _dnFogTint.lerp(_colSunset, sunsetFactor * 0.35);
  }

  return {
    hour,
    clockLabel,
    isNight,
    sunIntensityMult: 0.22 + dayFactor * 0.85,
    hemiIntensityMult: 0.35 + dayFactor * 0.68,
    sunColor: _dnSunCol,
    skyTint: _dnSkyTint,
    fogTint: _dnFogTint,
  };
}

const _wFogBase = new THREE.Color();
const _wFogTint = new THREE.Color();
const _wSkyTint = new THREE.Color();

export function applyWeatherToScene(
  scene: THREE.Scene,
  level: LevelConfig,
  weather: WeatherPreset,
  sunLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight,
  skyMat: THREE.MeshBasicMaterial,
  dayNight?: DayNightLighting
): { baseSunIntensity: number } {
  _wFogBase.set(level.fogColor);
  _wFogTint.set(weather.fogTint);
  _wFogBase.lerp(_wFogTint, weather.id === 'sunny' ? 0.08 : 0.62);
  if (dayNight) {
    _wFogBase.multiply(dayNight.fogTint);
  }

  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(_wFogBase);
    scene.fog.density = level.fogDensity * weather.fogDensityMult;
  } else {
    scene.fog = new THREE.FogExp2(
      _wFogBase.getHex(),
      level.fogDensity * weather.fogDensityMult
    );
  }

  const dnSunMult = dayNight ? dayNight.sunIntensityMult : 1;
  const dnHemiMult = dayNight ? dayNight.hemiIntensityMult : 1;
  const baseSunIntensity = level.sunIntensity * weather.sunIntensityMult * dnSunMult;
  sunLight.intensity = baseSunIntensity;
  if (dayNight) {
    sunLight.color.copy(dayNight.sunColor);
  }
  hemiLight.intensity = 0.82 * weather.hemiIntensityMult * dnHemiMult;

  _wSkyTint.setHex(0xffffff);
  if (weather.skyDarken > 0) {
    _wSkyTint.lerp(_wFogTint, weather.skyDarken);
  }
  if (dayNight) {
    _wSkyTint.multiply(dayNight.skyTint);
  }
  skyMat.color.copy(_wSkyTint);

  return { baseSunIntensity };
}

interface DropState {
  x: number;
  y: number;
  z: number;
  speedY: number;
  speedX: number;
  phase: number;
}

const _wPos = new THREE.Vector3();
const _wQuat = new THREE.Quaternion();
const _wScale = new THREE.Vector3();
const _wEuler = new THREE.Euler();
const _wMat = new THREE.Matrix4();

export class WeatherSystem3D {
  public mesh: THREE.InstancedMesh;
  private geo: THREE.BoxGeometry;
  private mat: THREE.MeshBasicMaterial;
  private drops: DropState[];
  private preset: WeatherPreset;
  private lightningTimer = 4.2;
  private lightningFlash = 0;

  constructor(preset: WeatherPreset, count = 180) {
    this.preset = preset;
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.mat = new THREE.MeshBasicMaterial({
      color: preset.particleColor,
      transparent: true,
      opacity: preset.particleMode === 'rain' ? 0.58 : preset.particleMode === 'snow' ? 0.85 : 0.45,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.visible = preset.particleMode !== 'none';

    this.drops = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 34,
      y: (Math.random() - 0.5) * 20,
      z: (Math.random() - 0.5) * 18,
      speedY: 1 + Math.random() * 0.5,
      speedX: (Math.random() - 0.5) * 2,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  public update(
    dt: number,
    elapsed: number,
    focusX: number,
    focusY: number,
    sunLight: THREE.DirectionalLight,
    baseSunIntensity: number,
    onThunder?: () => void
  ) {
    // Lightning flash for storm weather
    if (this.preset.id === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 4.5 + Math.random() * 5.0;
        onThunder?.();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
        const flicker = this.lightningFlash > 0.45 ? Math.sin(elapsed * 55) * 0.5 + 0.5 : this.lightningFlash;
        sunLight.intensity = baseSunIntensity + flicker * 3.4;
      } else {
        sunLight.intensity = baseSunIntensity;
      }
    }

    if (this.preset.particleMode === 'none') return;

    const isRain = this.preset.particleMode === 'rain';
    const isSnow = this.preset.particleMode === 'snow';
    const isDust = this.preset.particleMode === 'dust';

    const spanX = 34;
    const spanY = 20;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (isRain) {
        d.x -= (5.5 + d.speedX) * dt;
        d.y -= 24 * d.speedY * dt;
        _wScale.set(0.035, 0.72, 0.035);
        _wEuler.set(0, 0, -0.22);
      } else if (isSnow) {
        d.x += Math.sin(elapsed * 1.8 + d.phase) * 1.6 * dt - 1.2 * dt;
        d.y -= 3.2 * d.speedY * dt;
        _wScale.set(0.11, 0.11, 0.11);
        _wEuler.set(elapsed + d.phase, elapsed * 0.7, 0);
      } else if (isDust) {
        d.x -= (11.5 + d.speedY * 3) * dt;
        d.y += Math.sin(elapsed * 3.2 + d.phase) * 1.8 * dt - 0.5 * dt;
        _wScale.set(0.16, 0.07, 0.07);
        _wEuler.set(0, 0, 0.08);
      }

      if (d.y < -spanY * 0.5) d.y += spanY;
      if (d.y > spanY * 0.5) d.y -= spanY;
      if (d.x < -spanX * 0.5) d.x += spanX;
      if (d.x > spanX * 0.5) d.x -= spanX;

      _wPos.set(focusX + d.x, focusY + 3.5 + d.y, d.z);
      _wQuat.setFromEuler(_wEuler);
      _wMat.compose(_wPos, _wQuat, _wScale);
      this.mesh.setMatrixAt(i, _wMat);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
