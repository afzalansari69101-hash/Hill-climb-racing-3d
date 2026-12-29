import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../game/audio';
import { GhostRecorder, sampleGhostAtTime } from '../game/ghost';
import { getTerrainHeight, LEVEL_MAP } from '../game/levels';
import { glbAssets, LoadedGlbVehicle, UPLOADED_MODEL_PATHS } from '../game/modelLoader';
import type { OutboundTelemetryPayload } from '../game/multiplayerClient';
import {
  CollectibleItem,
  createInitialPhysicsState,
  generateTrackCollectibles,
  InputState,
  PhysicsState,
  respawnAtCheckpoint,
  stepVehiclePhysics,
} from '../game/physics';
import { RemoteRacerRig } from '../game/remoteRacer3D';
import { buildTerrainChunk, CHUNK_WIDTH, TerrainChunk } from '../game/terrainChunk';
import {
  createContactShadowTexture,
  createSkyTexture,
  createTerrainTexture,
  createTireTreadTexture,
} from '../game/textures';
import { TrafficManager3D } from '../game/trafficAI';
import {
  CameraMode,
  DayTimeMode,
  GameMode,
  GhostRunRecord,
  HudTelemetry,
  LevelId,
  RemoteTelemetrySnapshot,
  VehicleId,
  VehicleUpgrades,
  WeatherId,
} from '../game/types';
import { buildVehicleModel, BuiltVehicleModel } from '../game/vehicleModels';
import { VEHICLE_MAP } from '../game/vehicles';
import {
  applyWeatherToScene,
  computeDayNightLighting,
  resolveActiveWeather,
  WeatherSystem3D,
} from '../game/weather';

interface GameCanvas3DProps {
  levelId: LevelId;
  vehicleId: VehicleId;
  driverName?: string;
  weatherId: WeatherId | 'auto';
  dayTimeMode: DayTimeMode;
  gameMode: GameMode;
  customPaintColor?: string | null;
  upgrades: VehicleUpgrades;
  bestDistance: number;
  totalCoins: number;
  paused: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  runKey: number;
  respawnTrigger: number;
  repairTrigger: number;
  refuelTrigger?: number;
  inputRef: React.MutableRefObject<InputState>;
  ghostRun?: GhostRunRecord | null;
  recordGhost?: boolean;
  onGhostRunRecorded?: (record: GhostRunRecord) => void;
  multiplayerActive?: boolean;
  multiplayerSelfId?: string | null;
  multiplayerOpponentsRef?: React.MutableRefObject<RemoteTelemetrySnapshot[]>;
  onLocalTelemetryBroadcast?: (payload: OutboundTelemetryPayload, force?: boolean) => void;
  onTelemetry: (telemetry: HudTelemetry) => void;
  onRunEnd: (result: {
    reason: 'crashed' | 'out_of_fuel' | 'time_up';
    distance: number;
    runCoins: number;
    runStunts: number;
    checkpointsReached: number;
  }) => void;
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

// Module-scope reusable math objects for zero GC inside render loop
const _vec3A = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _euler = new THREE.Euler();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function GameCanvas3D({
  levelId,
  vehicleId,
  driverName = 'Pahad Racer',
  weatherId,
  dayTimeMode,
  gameMode,
  customPaintColor,
  upgrades,
  bestDistance,
  totalCoins,
  paused,
  cameraMode,
  muted,
  runKey,
  respawnTrigger,
  repairTrigger,
  refuelTrigger = 0,
  inputRef,
  ghostRun = null,
  recordGhost = false,
  onGhostRunRecorded,
  multiplayerActive = false,
  multiplayerSelfId = null,
  multiplayerOpponentsRef,
  onLocalTelemetryBroadcast,
  onTelemetry,
  onRunEnd,
}: GameCanvas3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    levelId,
    vehicleId,
    driverName,
    customPaintColor: customPaintColor ?? null,
    dayTimeMode,
    gameMode,
    upgrades,
    bestDistance,
    totalCoins,
    paused,
    cameraMode,
    muted,
    respawnTrigger,
    repairTrigger,
    refuelTrigger,
    ghostRun,
    recordGhost,
    onGhostRunRecorded,
    multiplayerActive,
    multiplayerSelfId,
    multiplayerOpponentsRef,
    onLocalTelemetryBroadcast,
    onTelemetry,
    onRunEnd,
  });
  propsRef.current = {
    levelId,
    vehicleId,
    driverName,
    customPaintColor: customPaintColor ?? null,
    dayTimeMode,
    gameMode,
    upgrades,
    bestDistance,
    totalCoins,
    paused,
    cameraMode,
    muted,
    respawnTrigger,
    repairTrigger,
    refuelTrigger,
    ghostRun,
    recordGhost,
    onGhostRunRecorded,
    multiplayerActive,
    multiplayerSelfId,
    multiplayerOpponentsRef,
    onLocalTelemetryBroadcast,
    onTelemetry,
    onRunEnd,
  };

  const soundRef = useRef<SoundEngine | null>(null);

  useEffect(() => {
    void glbAssets.preloadAll();
  }, []);

  useEffect(() => {
    const sound = new SoundEngine();
    soundRef.current = sound;
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      sound.dispose();
    };
  }, []);

  useEffect(() => {
    soundRef.current?.setMuted(muted);
  }, [muted]);

  // Main Three.js World & Simulation Lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const level = LEVEL_MAP[levelId];
    const vehicle = VEHICLE_MAP[vehicleId];
    const isSoftwareGl = detectSoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(level.fogColor, level.fogDensity);

    // Mandatory studio environment reflection map on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.15,
      360
    );

    // Sky Dome
    const skyTex = createSkyTexture(level);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    const skyGeo = new THREE.SphereGeometry(220, 24, 16);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Three-point Outdoor Lighting Rig
    const hemiLight = new THREE.HemisphereLight(level.hemiSkyColor, level.hemiGroundColor, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(level.sunColor, level.sunIntensity);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.camera.left = -26;
    sunLight.shadow.camera.right = 26;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -26;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(level.hemiSkyColor, 0.55);
    rimLight.position.set(-15, 14, -20);
    scene.add(rimLight);

    const activeWeather = resolveActiveWeather(weatherId, levelId);
    const initialDn = computeDayNightLighting(propsRef.current.dayTimeMode, 0);
    let { baseSunIntensity } = applyWeatherToScene(
      scene,
      level,
      activeWeather,
      sunLight,
      hemiLight,
      skyMat,
      initialDn
    );
    const weatherFx = new WeatherSystem3D(activeWeather, 190);
    scene.add(weatherFx.mesh);

    // Shared procedural textures & materials for terrain
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const terrainTex = createTerrainTexture(level, maxAniso);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      roughness: level.id === 'arctic' ? 0.32 : 0.88,
      metalness: level.id === 'arctic' ? 0.12 : 0.04,
    });

    // Vehicle container: either loaded GLB model or specialized composite model
    const tireTex = createTireTreadTexture(maxAniso);
    let proceduralVehicle: BuiltVehicleModel | null = null;
    let glbVehicle: LoadedGlbVehicle | null = null;
    const vehicleAnchor = new THREE.Group();
    scene.add(vehicleAnchor);

    // Working Headlight Beam Cones (automatically illuminate at dusk/night)
    const beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(2.1, 9.5, 14, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    beamGeo.translate(4.75, 0, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const beamMeshL = new THREE.Mesh(beamGeo, beamMat);
    beamMeshL.position.set(vehicle.wheelBase * 0.45, 0.35, -0.45);
    const beamMeshR = new THREE.Mesh(beamGeo, beamMat);
    beamMeshR.position.set(vehicle.wheelBase * 0.45, 0.35, 0.45);
    beamGroup.add(beamMeshL, beamMeshR);
    beamGroup.visible = initialDn.isNight;
    vehicleAnchor.add(beamGroup);

    let nightSpotLight: THREE.SpotLight | null = null;
    if (!isSoftwareGl) {
      nightSpotLight = new THREE.SpotLight(0xfef3c7, 0, 32, Math.PI / 5, 0.45, 1.4);
      nightSpotLight.position.set(vehicle.wheelBase * 0.45, 0.45, 0);
      nightSpotLight.target.position.set(vehicle.wheelBase * 0.5 + 14, -1.2, 0);
      vehicleAnchor.add(nightSpotLight);
      vehicleAnchor.add(nightSpotLight.target);
    }

    const attachProceduralDriver = (built: BuiltVehicleModel) => {
      glbAssets
        .createSeatedDriver(vehicle.id === 'motocross', isSoftwareGl)
        .then((driverModel) => {
          if (disposed) return;
          driverModel.rotation.x = vehicle.id === 'motocross' ? 0.26 : 0.1;
          built.driverAnchor.add(driverModel);
        })
        .catch((err) => {
          console.error('Failed loading Bill Newton GLB driver:', err);
        });
    };

    if (vehicle.glbPath) {
      glbAssets
        .createVehicleInstance(vehicle, isSoftwareGl)
        .then((loaded) => {
          if (disposed) {
            loaded.dispose();
            return;
          }
          glbVehicle = loaded;
          vehicleAnchor.add(loaded.root);
        })
        .catch((err) => {
          console.error('GLB vehicle load failed:', err);
          if (!disposed) {
            proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
            vehicleAnchor.add(proceduralVehicle.root);
            attachProceduralDriver(proceduralVehicle);
          }
        });
    } else {
      proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
      vehicleAnchor.add(proceduralVehicle.root);
      attachProceduralDriver(proceduralVehicle);
    }

    // Contact shadow plane directly under vehicle
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(vehicle.wheelBase * 1.65, 2.5),
      shadowMat
    );
    contactShadow.rotation.x = -Math.PI / 2;
    scene.add(contactShadow);

    // Pooled 3D Checkpoint Gate Arch (shows the upcoming 200m checkpoint gate)
    const cpGroup = new THREE.Group();
    const cpPostGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.8, 10);
    const cpBannerGeo = new THREE.BoxGeometry(0.28, 0.65, 5.4);
    const cpPostMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.35 });
    const cpBannerMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    const cpPostL = new THREE.Mesh(cpPostGeo, cpPostMat);
    cpPostL.position.set(0, 1.9, -2.55);
    const cpPostR = new THREE.Mesh(cpPostGeo, cpPostMat);
    cpPostR.position.set(0, 1.9, 2.55);
    const cpBanner = new THREE.Mesh(cpBannerGeo, cpBannerMat);
    cpBanner.position.set(0, 3.65, 0);
    cpGroup.add(cpPostL, cpPostR, cpBanner);
    scene.add(cpGroup);

    // Particle InstancedMesh pool (exhaust / dust / snow / sparks)
    const PARTICLE_COUNT = 64;
    const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const particleMat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 });
    const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
    particleMesh.frustumCulled = false;
    scene.add(particleMesh);

    const particles: DustParticle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      scale: 0,
      color: new THREE.Color(0xffffff),
    }));
    let particleCursor = 0;

    const spawnParticle = (
      px: number,
      py: number,
      pz: number,
      vx: number,
      vy: number,
      vz: number,
      colorHex: number,
      scale = 1,
      maxLife = 0.55
    ) => {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.x = px;
      p.y = py;
      p.z = pz;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.scale = scale;
      p.color.setHex(colorHex);
    };

    // Physics & Streaming Terrain State
    const phys: PhysicsState = createInitialPhysicsState(level, vehicle, gameMode);
    const trafficMgr = new TrafficManager3D(phys.x, level);
    if (!multiplayerActive) {
      scene.add(trafficMgr.root);
    }

    // Ghost Telemetry Recorder & Translucent Ghost Vehicle Rig
    const ghostRecorder = new GhostRecorder();
    ghostRecorder.sample(0, phys.x, phys.y, phys.pitch, 0, 0, false, true);

    let ghostRig: RemoteRacerRig | null = null;
    if (gameMode === 'ghost' && ghostRun) {
      ghostRig = new RemoteRacerRig(scene, {
        vehicleId: ghostRun.vehicleId,
        customPaintColor: ghostRun.customPaintColor,
        label: `GHOST · ${ghostRun.distance}m`,
        isGhost: true,
        zOffset: -1.45,
        isSoftwareGl,
        tireTex,
      });
      const initialPose = sampleGhostAtTime(ghostRun, 0);
      ghostRig.setTargetPose(
        initialPose.x,
        initialPose.y,
        initialPose.pitch,
        initialPose.wheelRotFront,
        initialPose.wheelRotRear,
        initialPose.boosting,
        true
      );
      ghostRig.update(0.016, 0, level, true);
    }

    // Real-time Multiplayer Opponent Rigs (keyed by server playerId)
    const remoteRigs = new Map<string, RemoteRacerRig>();
    const MP_LANES = [-1.55, 1.55, -2.95, 2.95, -4.3];

    const syncCheckpointGate = () => {
      const h = getTerrainHeight(phys.nextCheckpointX, level);
      cpGroup.position.set(phys.nextCheckpointX, h, 0);
    };
    syncCheckpointGate();

    const chunks = new Map<number, TerrainChunk>();
    const collectibles: CollectibleItem[] = [];
    const collectibleMeshes = new Map<number, THREE.Object3D>();
    const nextItemId = { current: 1 };
    const nextFuelX = { current: 78 };
    let generatedUpToX = 12;

    const haloGeo = new THREE.RingGeometry(0.48, 0.58, 20);
    const halo25Mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
    });
    const halo100Mat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
    });

    // Shared procedural geometry/material for Repair Kit pickup crates
    const repairCrateGeo = new THREE.BoxGeometry(0.68, 0.54, 0.54);
    const repairCrossHGeo = new THREE.BoxGeometry(0.38, 0.12, 0.58);
    const repairCrossVGeo = new THREE.BoxGeometry(0.12, 0.34, 0.58);
    const repairCrateMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x047857,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.2,
    });
    const repairCrossMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.3,
      roughness: 0.25,
    });

    const spawnPickupMesh = (item: CollectibleItem) => {
      const containerObj = new THREE.Group();
      containerObj.position.set(item.x, item.y, 0);
      scene.add(containerObj);
      collectibleMeshes.set(item.id, containerObj);

      if (item.type === 'repair') {
        const box = new THREE.Mesh(repairCrateGeo, repairCrateMat);
        const crossH = new THREE.Mesh(repairCrossHGeo, repairCrossMat);
        const crossV = new THREE.Mesh(repairCrossVGeo, repairCrossMat);
        containerObj.add(box, crossH, crossV);
        return;
      }

      const modelPath =
        item.type === 'fuel'
          ? UPLOADED_MODEL_PATHS.fuel
          : item.type === 'nitro'
          ? UPLOADED_MODEL_PATHS.nitro
          : UPLOADED_MODEL_PATHS.coin;
      const targetSize =
        item.type === 'fuel'
          ? 1.1
          : item.type === 'nitro'
          ? 1.05
          : item.type === 'coin5'
          ? 0.85
          : 1.08;

      glbAssets
        .getNormalizedPickup(modelPath, targetSize)
        .then((pickupModel) => {
          if (disposed || item.collected) return;
          containerObj.add(pickupModel);
          if (item.type === 'coin25' || item.type === 'coin100') {
            const halo = new THREE.Mesh(
              haloGeo,
              item.type === 'coin100' ? halo100Mat : halo25Mat
            );
            containerObj.add(halo);
          }
        })
        .catch((err) => {
          console.error(`Failed loading pickup GLB ${modelPath}:`, err);
        });
    };

    const syncChunksAndCollectibles = (playerX: number) => {
      const minChunk = Math.floor((playerX - 72) / CHUNK_WIDTH);
      const maxChunk = Math.floor((playerX + 148) / CHUNK_WIDTH);

      for (let c = minChunk; c <= maxChunk; c++) {
        if (!chunks.has(c)) {
          const built = buildTerrainChunk(c, level, terrainMat);
          chunks.set(c, built);
          scene.add(built.group);
        }
      }

      for (const [cIdx, chunk] of chunks.entries()) {
        if (cIdx < minChunk - 1) {
          scene.remove(chunk.group);
          chunk.dispose();
          chunks.delete(cIdx);
        }
      }

      if (playerX + 130 > generatedUpToX) {
        const newItems = generateTrackCollectibles(
          generatedUpToX,
          playerX + 160,
          level,
          nextItemId,
          nextFuelX
        );
        generatedUpToX = playerX + 160;
        for (const item of newItems) {
          collectibles.push(item);
          spawnPickupMesh(item);
        }
      }

      for (let i = collectibles.length - 1; i >= 0; i--) {
        const item = collectibles[i];
        if (item.collected || item.x < playerX - 40) {
          const mesh = collectibleMeshes.get(item.id);
          if (mesh) {
            scene.remove(mesh);
            collectibleMeshes.delete(item.id);
          }
          if (item.x < playerX - 40) {
            collectibles.splice(i, 1);
          }
        }
      }
    };

    syncChunksAndCollectibles(phys.x);

    camera.position.set(phys.x - 4.5, phys.y + 3.2, 12.0);
    camera.lookAt(phys.x + 1.2, phys.y + 0.6, 0);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    let frameId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let endReported = false;
    let elapsed = 0;
    let camLookX = phys.x + 1.2;
    let camLookY = phys.y + 0.6;
    let camLookZ = 0;
    let seenRespawnTrigger = propsRef.current.respawnTrigger;
    let seenRepairTrigger = propsRef.current.repairTrigger;
    let seenRefuelTrigger = propsRef.current.refuelTrigger;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const curProps = propsRef.current;

      // Handle imperative Respawn at Checkpoint command
      if (curProps.respawnTrigger !== seenRespawnTrigger) {
        seenRespawnTrigger = curProps.respawnTrigger;
        if (endReported) {
          phys.runCoins = 0;
          phys.runStunts = 0;
          phys.checkpointsReached = 0;
        }
        respawnAtCheckpoint(phys, level, vehicle);
        endReported = false;
        soundRef.current?.playCheckpoint();
      }

      // Handle imperative Quick Repair command
      if (curProps.repairTrigger !== seenRepairTrigger) {
        seenRepairTrigger = curProps.repairTrigger;
        phys.health = 100;
        phys.fuel = Math.min(100, phys.fuel + 15);
        soundRef.current?.playRepair();
        for (let s = 0; s < 8; s++) {
          spawnParticle(
            phys.x + (Math.random() - 0.5) * 1.4,
            phys.y + 0.4,
            (Math.random() - 0.5) * 0.8,
            (Math.random() - 0.5) * 3,
            2 + Math.random() * 2.5,
            (Math.random() - 0.5) * 2,
            0x34d399,
            0.9,
            0.5
          );
        }
      }

      // Handle imperative Extra Fuel Reward (invoked only after native SDK confirmation)
      if (curProps.refuelTrigger !== seenRefuelTrigger) {
        seenRefuelTrigger = curProps.refuelTrigger;
        phys.fuel = 100;
        phys.outOfFuel = false;
        endReported = false;
        soundRef.current?.playFuel();
      }

      const dn = computeDayNightLighting(curProps.dayTimeMode, elapsed);

      if (!curProps.paused) {
        elapsed += dt;
        const stepRes = stepVehiclePhysics(
          phys,
          inputRef.current,
          dt,
          level,
          vehicle,
          curProps.upgrades,
          collectibles,
          activeWeather.gripMult,
          curProps.gameMode
        );

        if (curProps.recordGhost && !phys.crashed && !phys.outOfFuel && !phys.timeUp) {
          ghostRecorder.sample(
            elapsed,
            phys.x,
            phys.y,
            phys.pitch,
            phys.wheelRotFront,
            phys.wheelRotRear,
            phys.boosting
          );
        }

        const trafficRes = curProps.multiplayerActive
          ? { hornTriggered: false, hazardHit: false, hazardX: 0, hazardY: 0, hazardCrash: false }
          : trafficMgr.update(dt, phys, vehicle, level, dn.isNight);

        if (stepRes.checkpointReached) {
          syncCheckpointGate();
        }

        // Sound triggers
        const sound = soundRef.current;
        const drivingActive = !phys.crashed && !phys.outOfFuel && !phys.timeUp && !curProps.paused;
        const isWetSurface =
          activeWeather.id === 'rain' || activeWeather.id === 'storm' || level.id === 'arctic';
        if (sound) {
          sound.updateEngine(
            phys.rpmRatio,
            vehicle.id,
            drivingActive,
            phys.boosting,
            inputRef.current.gas
          );
          sound.updateTireScreech(stepRes.tireSlip, drivingActive, isWetSurface);
          sound.updateAmbientWeather(activeWeather.audioType, drivingActive, phys.boosting);
          if (stepRes.collectedCoins > 0) sound.playCoin(stepRes.collectedCoins);
          if (stepRes.collectedFuel || stepRes.collectedNitro) sound.playFuel();
          if (stepRes.collectedRepair) sound.playRepair();
          if (stepRes.checkpointReached) sound.playCheckpoint();
          if (stepRes.stuntTriggered && !stepRes.checkpointReached) sound.playStunt();
          if (stepRes.landingForce > 3.2) sound.playImpact(stepRes.landingForce);
          if (trafficRes.hornTriggered) sound.playHorn();
          if (trafficRes.hazardHit) {
            sound.playImpact(8.5);
            for (let s = 0; s < 10; s++) {
              spawnParticle(
                trafficRes.hazardX,
                trafficRes.hazardY,
                (Math.random() - 0.5) * 0.6,
                (Math.random() - 0.5) * 6,
                2.5 + Math.random() * 4,
                (Math.random() - 0.5) * 4,
                0xf97316,
                1.0,
                0.55
              );
            }
          }
          if (stepRes.crashedNow || trafficRes.hazardCrash) sound.playCrash();
        }

        // Dust / Tire Skid / Boost particle spawns
        const dustColor =
          level.id === 'arctic'
            ? 0xf8fafc
            : level.id === 'volcano'
            ? 0xf97316
            : level.id === 'desert'
            ? 0xfbbf24
            : level.id === 'forest_valley'
            ? 0x78350f
            : 0xa8a29e;

        if (phys.rearGrounded && Math.abs(phys.vx) > 4.5 && Math.random() < 0.55) {
          spawnParticle(
            phys.x - Math.cos(phys.pitch) * vehicle.wheelBase * 0.55,
            phys.y - 0.35,
            (Math.random() - 0.5) * 0.8,
            -phys.vx * 0.25 + (Math.random() - 0.5) * 1.5,
            0.8 + Math.random() * 1.4,
            (Math.random() - 0.5) * 1.2,
            dustColor,
            0.85 + Math.random() * 0.6,
            0.48
          );
        }
        if (stepRes.tireSlip > 0.28 && Math.random() < 0.75) {
          spawnParticle(
            phys.x - Math.cos(phys.pitch) * vehicle.wheelBase * 0.45,
            phys.y - 0.32,
            (Math.random() - 0.5) * 1.1,
            -phys.vx * 0.15 + (Math.random() - 0.5) * 1.2,
            0.7 + Math.random() * 1.0,
            (Math.random() - 0.5) * 1.2,
            isWetSurface ? 0xcbd5e1 : 0xd4d4d8,
            0.7 + stepRes.tireSlip * 0.6,
            0.38
          );
        }
        if (phys.boosting) {
          spawnParticle(
            phys.x - Math.cos(phys.pitch) * (vehicle.wheelBase * 0.65),
            phys.y + 0.15,
            (Math.random() - 0.5) * 0.3,
            -phys.vx * 0.45 - 3,
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 0.4,
            0x38bdf8,
            1.1,
            0.32
          );
        }

        if ((phys.crashed || phys.outOfFuel || phys.timeUp) && !endReported) {
          endReported = true;
          if (curProps.recordGhost) {
            ghostRecorder.sample(
              elapsed,
              phys.x,
              phys.y,
              phys.pitch,
              phys.wheelRotFront,
              phys.wheelRotRear,
              false,
              true
            );
            const rec = ghostRecorder.buildRecord(
              level.id,
              vehicle.id,
              curProps.driverName,
              phys.distance,
              elapsed,
              curProps.customPaintColor
            );
            if (rec) {
              curProps.onGhostRunRecorded?.(rec);
            }
          }
          if (curProps.multiplayerActive) {
            curProps.onLocalTelemetryBroadcast?.(
              {
                x: phys.x,
                y: phys.y,
                vx: phys.vx,
                vy: phys.vy,
                pitch: phys.pitch,
                wheelRotFront: phys.wheelRotFront,
                wheelRotRear: phys.wheelRotRear,
                boosting: false,
                distance: Math.floor(phys.distance),
                health: phys.health,
                fuel: phys.fuel,
                crashed: phys.crashed,
                outOfFuel: phys.outOfFuel,
              },
              true
            );
          }
          curProps.onRunEnd({
            reason: phys.crashed ? 'crashed' : phys.timeUp ? 'time_up' : 'out_of_fuel',
            distance: Math.floor(phys.distance),
            runCoins: phys.runCoins,
            runStunts: phys.runStunts,
            checkpointsReached: phys.checkpointsReached,
          });
        }
      } else {
        soundRef.current?.updateEngine(0, vehicle.id, false, false, false);
        soundRef.current?.updateTireScreech(0, false, false);
        soundRef.current?.updateAmbientWeather('clear', false, false);
      }

      // Broadcast local player telemetry during active multiplayer race (throttled 20Hz)
      if (curProps.multiplayerActive && !curProps.paused) {
        curProps.onLocalTelemetryBroadcast?.({
          x: phys.x,
          y: phys.y,
          vx: phys.vx,
          vy: phys.vy,
          pitch: phys.pitch,
          wheelRotFront: phys.wheelRotFront,
          wheelRotRear: phys.wheelRotRear,
          boosting: phys.boosting,
          distance: Math.floor(phys.distance),
          health: phys.health,
          fuel: phys.fuel,
          crashed: phys.crashed,
          outOfFuel: phys.outOfFuel,
        });
      }

      // Update Ghost Racer Replay
      let ghostDeltaMeters: number | null = null;
      if (ghostRig && curProps.ghostRun) {
        const pose = sampleGhostAtTime(curProps.ghostRun, elapsed);
        ghostRig.setTargetPose(
          pose.x,
          pose.y,
          pose.pitch,
          pose.wheelRotFront,
          pose.wheelRotRear,
          pose.boosting,
          true
        );
        ghostRig.update(dt, elapsed, level, true);
        ghostDeltaMeters = Math.round(phys.x - pose.x);
      }

      // Sync & Smoothly Damp Live Multiplayer Opponents
      if (curProps.multiplayerActive && curProps.multiplayerOpponentsRef) {
        const opponents = curProps.multiplayerOpponentsRef.current.filter(
          (p) => p.id !== curProps.multiplayerSelfId
        );
        const activeIds = new Set(opponents.map((o) => o.id));
        for (const [id, rig] of remoteRigs.entries()) {
          if (!activeIds.has(id)) {
            rig.dispose(scene);
            remoteRigs.delete(id);
          }
        }
        opponents.forEach((opp, idx) => {
          let rig = remoteRigs.get(opp.id);
          if (!rig || rig.vehicleId !== opp.vehicleId) {
            if (rig) rig.dispose(scene);
            const laneZ = MP_LANES[idx % MP_LANES.length];
            rig = new RemoteRacerRig(scene, {
              vehicleId: opp.vehicleId,
              customPaintColor: opp.customPaintColor,
              label: opp.name,
              isGhost: false,
              zOffset: laneZ,
              isSoftwareGl,
              tireTex,
            });
            remoteRigs.set(opp.id, rig);
          }
          rig.setTargetPose(
            opp.x,
            opp.y,
            opp.pitch,
            opp.wheelRotFront,
            opp.wheelRotRear,
            opp.boosting,
            false
          );
          rig.update(dt, elapsed, level, false);
        });
      }

      // Dynamic Day/Night sky, sun, fog & vehicle headlights update
      baseSunIntensity = applyWeatherToScene(
        scene,
        level,
        activeWeather,
        sunLight,
        hemiLight,
        skyMat,
        dn
      ).baseSunIntensity;
      beamGroup.visible = dn.isNight;
      if (nightSpotLight) {
        nightSpotLight.intensity = dn.isNight ? 42 : 0;
      }

      // Update particles
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (!p.active) {
          _vec3A.set(0, -500, 0);
          _scaleVec.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          particleMesh.setMatrixAt(i, _mat4);
          continue;
        }
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 3.5 * dt;
        const t = p.life / p.maxLife;
        _vec3A.set(p.x, p.y, p.z);
        _scaleVec.setScalar(p.scale * t);
        _euler.set(elapsed * 4 + i, elapsed * 3, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        particleMesh.setMatrixAt(i, _mat4);
        particleMesh.setColorAt(i, p.color);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
      if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

      // Sync vehicle 3D transform & suspension
      vehicleAnchor.position.set(phys.x, phys.y, 0);
      vehicleAnchor.rotation.z = phys.pitch;

      if (glbVehicle) {
        const restOffset = -vehicle.suspensionRest * 0.85;
        const frontTravel = phys.frontWheelOffset - restOffset;
        const rearTravel = phys.rearWheelOffset - restOffset;
        for (const fw of glbVehicle.frontWheels) {
          fw.node.rotation.x = -phys.wheelRotFront;
          fw.node.position.y = fw.baseY + frontTravel * 0.65;
        }
        for (const rw of glbVehicle.rearWheels) {
          rw.node.rotation.x = -phys.wheelRotRear;
          rw.node.position.y = rw.baseY + rearTravel * 0.65;
        }
        glbVehicle.boostFlame.visible = phys.boosting;
        if (phys.boosting) {
          glbVehicle.boostFlame.scale.x = 0.85 + Math.sin(elapsed * 48) * 0.3;
        }
      } else if (proceduralVehicle) {
        const frontRestY = phys.frontWheelOffset;
        const rearRestY = phys.rearWheelOffset;
        for (const fw of proceduralVehicle.frontWheels) {
          fw.position.y = frontRestY;
          fw.rotation.z = phys.wheelRotFront;
        }
        for (const rw of proceduralVehicle.rearWheels) {
          rw.position.y = rearRestY;
          rw.rotation.z = phys.wheelRotRear;
        }
        for (const mw of proceduralVehicle.midWheels) {
          mw.position.y = (frontRestY + rearRestY) * 0.5;
          mw.rotation.z = (phys.wheelRotFront + phys.wheelRotRear) * 0.5;
        }
        for (const fs of proceduralVehicle.frontStruts) {
          fs.position.y = frontRestY * 0.45;
        }
        for (const rs of proceduralVehicle.rearStruts) {
          rs.position.y = rearRestY * 0.45;
        }
        proceduralVehicle.boostFlame.visible = phys.boosting;
        if (phys.boosting) {
          proceduralVehicle.boostFlame.scale.x = 0.85 + Math.sin(elapsed * 48) * 0.3;
        }
      }

      // Ground contact shadow follows terrain height directly beneath vehicle
      const groundUnder = getTerrainHeight(phys.x, level);
      const heightAbove = Math.max(0, phys.y - groundUnder - vehicle.wheelRadius);
      contactShadow.position.set(phys.x, groundUnder + 0.04, 0);
      const shadowScale = Math.max(0.45, 1 - heightAbove * 0.08);
      contactShadow.scale.set(shadowScale, shadowScale, 1);
      shadowMat.opacity = Math.max(0.08, 0.52 - heightAbove * 0.06);

      // Rotate collectibles smoothly
      for (const [id, mesh] of collectibleMeshes.entries()) {
        mesh.rotation.y = elapsed * 2.6 + (id % 5) * 0.4;
      }

      // Stream terrain chunks & collectibles ahead
      syncChunksAndCollectibles(phys.x);

      // Move sun, sky dome & weather particles with player
      sunLight.position.set(phys.x + 18, phys.y + 34, 22);
      sunLight.target.position.set(phys.x + 4, phys.y, 0);
      sunLight.target.updateMatrixWorld();
      skyDome.position.set(phys.x, phys.y, 0);
      weatherFx.update(dt, elapsed, phys.x, phys.y, sunLight, baseSunIntensity, () => {
        if (!propsRef.current.paused) soundRef.current?.playThunder();
      });

      // Camera Choreography: 3rd-Person (Action 3D, Chase, Side) + 1st-Person Cockpit/Hood
      // Automatically adapt distance & FOV when aspect < 1 (mobile portrait) so hills ahead stay visible
      const aspect = camera.aspect || 1.77;
      const isPortrait = aspect < 1;
      const portraitFactor = isPortrait ? THREE.MathUtils.clamp(1.0 / aspect - 1.0, 0, 1.35) : 0;
      const speedLookahead = THREE.MathUtils.clamp(phys.vx * 0.15, -1.0, 3.5);
      const mode = curProps.cameraMode;
      let targetCamX = phys.x - 4.5 + speedLookahead + (isPortrait ? 3.2 : 0);
      let targetCamY = phys.y + 3.2 + portraitFactor * 1.1;
      let targetCamZ = 12.0 + portraitFactor * 8.5;
      let targetLookX = phys.x + 1.2 + speedLookahead * 0.4 + (isPortrait ? 0.6 : 0);
      let targetLookY = phys.y + 0.6;
      let targetLookZ = 0;
      let targetFov = 52 + Math.min(10, Math.abs(phys.vx) * 0.25) + portraitFactor * 10;

      if (mode === 'side3d') {
        targetCamX = phys.x + 1.0 + speedLookahead * 0.5;
        targetCamY = phys.y + 2.1 + portraitFactor * 1.2;
        targetCamZ = 15.8 + portraitFactor * 10.5;
        targetFov = 48 + portraitFactor * 10;
      } else if (mode === 'chase') {
        targetCamX = phys.x - 8.5 - portraitFactor * 2.5 + speedLookahead * 0.25;
        targetCamY = phys.y + 3.4 + portraitFactor * 0.8;
        targetCamZ = 2.4;
        targetLookX = phys.x + 6.5 + speedLookahead * 0.4;
        targetFov = 58 + Math.min(10, Math.abs(phys.vx) * 0.28) + portraitFactor * 10;
      } else if (mode === 'firstperson') {
        // First-Person Windshield / Hood view anchored cleanly ahead of cabin occlusion along chassis pitch
        const cosP = Math.cos(phys.pitch);
        const sinP = Math.sin(phys.pitch);
        const eyeUp = Math.max(0.76, vehicle.chassisHeight + 0.34);
        const eyeFwd = vehicle.wheelBase * 0.45;
        targetCamX = phys.x + cosP * eyeFwd - sinP * eyeUp;
        targetCamY = phys.y + sinP * eyeFwd + cosP * eyeUp;
        targetCamZ = 0;
        targetLookX = targetCamX + cosP * 18;
        targetLookY = targetCamY + sinP * 18 - 0.8;
        targetLookZ = 0;
        targetFov = 74 + Math.min(8, Math.abs(phys.vx) * 0.2) + portraitFactor * 8;
      }

      const camSmooth = mode === 'firstperson' ? 18.0 : 5.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, camSmooth, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, camSmooth, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, camSmooth, dt);

      camLookX = THREE.MathUtils.damp(camLookX, targetLookX, mode === 'firstperson' ? 18.0 : 6.5, dt);
      camLookY = THREE.MathUtils.damp(camLookY, targetLookY, mode === 'firstperson' ? 18.0 : 5.5, dt);
      camLookZ = THREE.MathUtils.damp(camLookZ, targetLookZ, 8.0, dt);
      camera.lookAt(camLookX, camLookY, camLookZ);

      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
        camera.updateProjectionMatrix();
      }

      hudTimer += dt;
      if (hudTimer >= 0.05) {
        hudTimer = 0;
        const dist = Math.floor(phys.distance);
        curProps.onTelemetry({
          distance: dist,
          bestDistance: Math.max(curProps.bestDistance, dist),
          speedKmh: Math.round(Math.abs(phys.vx) * 3.6),
          rpmRatio: phys.rpmRatio,
          fuel: phys.fuel,
          health: phys.health,
          boost: phys.boost,
          runCoins: phys.runCoins,
          totalCoins: curProps.totalCoins + phys.runCoins,
          runStunts: phys.runStunts,
          checkpointsReached: phys.checkpointsReached,
          lastCheckpointMeters: Math.max(0, Math.round(phys.lastCheckpointX - 4)),
          timeRemaining: phys.timeRemaining,
          ghostDeltaMeters,
          ghostDistance: curProps.ghostRun ? curProps.ghostRun.distance : null,
          clockLabel: dn.clockLabel,
          isNight: dn.isNight,
          airborne: !phys.frontGrounded && !phys.rearGrounded,
          wheelieActive: phys.rearGrounded && !phys.frontGrounded && phys.vx > 3.5,
          latestStunt: phys.latestStunt,
          gameOverReason: phys.crashed
            ? 'crashed'
            : phys.timeUp
            ? 'time_up'
            : phys.outOfFuel
            ? 'out_of_fuel'
            : null,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      soundRef.current?.updateEngine(0, vehicle.id, false, false, false);
      soundRef.current?.updateTireScreech(0, false, false);
      soundRef.current?.updateAmbientWeather('clear', false, false);

      for (const chunk of chunks.values()) {
        chunk.dispose();
      }
      chunks.clear();
      ghostRig?.dispose(scene);
      for (const rig of remoteRigs.values()) {
        rig.dispose(scene);
      }
      remoteRigs.clear();
      trafficMgr.dispose();
      weatherFx.dispose();
      proceduralVehicle?.dispose();
      glbVehicle?.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      cpPostGeo.dispose();
      cpBannerGeo.dispose();
      cpPostMat.dispose();
      cpBannerMat.dispose();
      repairCrateGeo.dispose();
      repairCrossHGeo.dispose();
      repairCrossVGeo.dispose();
      repairCrateMat.dispose();
      repairCrossMat.dispose();
      haloGeo.dispose();
      halo25Mat.dispose();
      halo100Mat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      skyTex.dispose();
      terrainTex.dispose();
      terrainMat.dispose();
      tireTex.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      contactShadow.geometry.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [levelId, vehicleId, weatherId, gameMode, customPaintColor, runKey, inputRef, multiplayerActive]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/90 text-zinc-100 z-30">
          <div className="text-center space-y-2 p-6 rounded-xl border border-zinc-800 bg-zinc-900">
            <p className="font-display text-lg font-bold">3D Graphics Context Paused</p>
            <p className="text-sm text-zinc-400">Restoring WebGL renderer...</p>
          </div>
        </div>
      )}
    </div>
  );
}
