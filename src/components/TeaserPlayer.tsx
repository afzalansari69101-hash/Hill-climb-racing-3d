import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../game/audio';
import { getTerrainHeight, LEVEL_MAP } from '../game/levels';
import { glbAssets, LoadedGlbVehicle } from '../game/modelLoader';
import {
  CollectibleItem,
  createInitialPhysicsState,
  InputState,
  PhysicsState,
  stepVehiclePhysics,
} from '../game/physics';
import { buildTerrainChunk, CHUNK_WIDTH, TerrainChunk } from '../game/terrainChunk';
import {
  createContactShadowTexture,
  createSkyTexture,
  createTerrainTexture,
  createTireTreadTexture,
} from '../game/textures';
import { LevelId, VehicleId, WeatherId } from '../game/types';
import { buildVehicleModel, BuiltVehicleModel } from '../game/vehicleModels';
import { VEHICLE_MAP } from '../game/vehicles';
import { applyWeatherToScene, WEATHER_MAP, WeatherSystem3D } from '../game/weather';

interface TeaserPlayerProps {
  muted: boolean;
  customPaintColor: string | null;
  onPlayNow: () => void;
  onClose: () => void;
}

interface TeaserShot {
  levelId: LevelId;
  vehicleId: VehicleId;
  weatherId: WeatherId;
  headline: string;
  subline: string;
  camStyle: 'orbit' | 'chase' | 'low_side' | 'crest';
  duration: number;
}

const TEASER_SHOTS: TeaserShot[] = [
  {
    levelId: 'countryside',
    vehicleId: 'buggy',
    weatherId: 'sunny',
    headline: 'FROM THE DEEPEST VALLEYS',
    subline: 'GREEN VALLEY · DUNE BUGGY',
    camStyle: 'orbit',
    duration: 4.5,
  },
  {
    levelId: 'desert',
    vehicleId: 'racing_truck',
    weatherId: 'sandstorm',
    headline: 'CONQUER EVERY SUMMIT',
    subline: 'DESERT CANYON · DUST STORM',
    camStyle: 'chase',
    duration: 4.5,
  },
  {
    levelId: 'volcano',
    vehicleId: 'monster',
    weatherId: 'storm',
    headline: '8 EPIC STAGES · 23 RIGS',
    subline: 'VOLCANO CALDERA · THUNDERSTORM',
    camStyle: 'low_side',
    duration: 4.5,
  },
  {
    levelId: 'mountain',
    vehicleId: 'sports_car',
    weatherId: 'snow',
    headline: 'EXPLORE • DRIVE • DISCOVER',
    subline: 'MOUNTAIN PEAK · SNOWFALL',
    camStyle: 'crest',
    duration: 4.5,
  },
];

const TOTAL_ACTION_TIME = TEASER_SHOTS.reduce((s, sh) => s + sh.duration, 0); // 18s
const END_SLATE_DURATION = 4.0;
const TOTAL_TRAILER_TIME = TOTAL_ACTION_TIME + END_SLATE_DURATION; // 22s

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

export function TeaserPlayer({
  muted,
  customPaintColor,
  onPlayNow,
  onClose,
}: TeaserPlayerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [shotIdx, setShotIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const [progressTime, setProgressTime] = useState(0);
  const [replaySeed, setReplaySeed] = useState(1);
  const [recording, setRecording] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const recordingStateRef = useRef<{
    active: boolean;
    recorder: MediaRecorder | null;
    compositeCanvas: HTMLCanvasElement | null;
    ctx: CanvasRenderingContext2D | null;
    chunks: Blob[];
  }>({
    active: false,
    recorder: null,
    compositeCanvas: null,
    ctx: null,
    chunks: [],
  });

  const uiStateRef = useRef({ shotIdx: 0, finished: false, progressTime: 0 });

  const stopRecorder = useCallback((saveBlob: boolean) => {
    const rec = recordingStateRef.current;
    if (!rec.active) return;
    rec.active = false;
    setRecording(false);
    if (rec.recorder && rec.recorder.state !== 'inactive') {
      if (!saveBlob) {
        rec.recorder.onstop = null;
      }
      rec.recorder.stop();
    }
  }, []);

  const handleStartRecording = useCallback(() => {
    if (recordingStateRef.current.active) return;
    if (typeof MediaRecorder === 'undefined') return;

    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const comp = document.createElement('canvas');
    comp.width = 1280;
    comp.height = 720;
    const ctx = comp.getContext('2d');
    if (!ctx) return;

    const stream = comp.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4_500_000,
    });
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'project-pahad-teaser.webm';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    recordingStateRef.current = {
      active: true,
      recorder,
      compositeCanvas: comp,
      ctx,
      chunks,
    };
    recorder.start(200);
    setRecording(true);
    setFinished(false);
    setShotIdx(0);
    setProgressTime(0);
    setReplaySeed((s) => s + 1);
  }, [downloadUrl]);

  useEffect(() => {
    return () => {
      stopRecorder(false);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl, stopRecorder]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareWebGL();
    const sound = new SoundEngine();
    sound.setMuted(muted);
    sound.unlock();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      54,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      360
    );

    const tireTex = createTireTreadTexture(renderer.capabilities.getMaxAnisotropy());
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });

    // Active shot state
    let activeWorldGroup: THREE.Group | null = null;
    let activeChunks = new Map<number, TerrainChunk>();
    let activeSkyGeo: THREE.BufferGeometry | null = null;
    let activeSkyMat: THREE.MeshBasicMaterial | null = null;
    let activeSkyTex: THREE.Texture | null = null;
    let activeTerrainTex: THREE.Texture | null = null;
    let activeTerrainMat: THREE.MeshStandardMaterial | null = null;
    let activeContactShadow: THREE.Mesh | null = null;
    let activeSunLight: THREE.DirectionalLight | null = null;
    let activeSkyDome: THREE.Mesh | null = null;
    let activeVehicleAnchor = new THREE.Group();
    let activeGlbVehicle: LoadedGlbVehicle | null = null;
    let activeProcVehicle: BuiltVehicleModel | null = null;
    let activeWeatherFx: WeatherSystem3D | null = null;
    let activeBaseSun = 1.8;
    let activePhys: PhysicsState | null = null;
    let activeShot: TeaserShot = TEASER_SHOTS[0];
    let currentShotIndex = -1;
    let shotElapsed = 0;

    // Reusable dust particle pool per scene
    const PARTICLE_COUNT = 48;
    const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const particleMat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 });
    const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
    particleMesh.frustumCulled = false;
    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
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

    const _vec3A = new THREE.Vector3();
    const _mat4 = new THREE.Matrix4();
    const _quat = new THREE.Quaternion();
    const _scaleVec = new THREE.Vector3();

    const spawnParticle = (
      px: number,
      py: number,
      pz: number,
      vx: number,
      vy: number,
      vz: number,
      colorHex: number,
      scale = 1,
      maxLife = 0.5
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

    const cleanupShot = () => {
      if (activeWorldGroup) {
        scene.remove(activeWorldGroup);
        activeWorldGroup = null;
      }
      for (const c of activeChunks.values()) c.dispose();
      activeChunks.clear();
      activeGlbVehicle?.dispose();
      activeGlbVehicle = null;
      activeProcVehicle?.dispose();
      activeProcVehicle = null;
      activeWeatherFx?.dispose();
      activeWeatherFx = null;
      activeSkyGeo?.dispose();
      activeSkyMat?.dispose();
      activeSkyTex?.dispose();
      activeTerrainTex?.dispose();
      activeTerrainMat?.dispose();
      activeContactShadow?.geometry.dispose();
      for (const p of particles) p.active = false;
    };

    const emptyCollectibles: CollectibleItem[] = [];

    const loadShot = (idx: number) => {
      cleanupShot();
      currentShotIndex = idx;
      shotElapsed = 0;
      activeShot = TEASER_SHOTS[idx];

      const level = LEVEL_MAP[activeShot.levelId];
      const vehicle = VEHICLE_MAP[activeShot.vehicleId];

      const world = new THREE.Group();
      activeWorldGroup = world;
      scene.add(world);
      scene.fog = new THREE.FogExp2(level.fogColor, level.fogDensity);

      activeSkyTex = createSkyTexture(level);
      activeSkyMat = new THREE.MeshBasicMaterial({
        map: activeSkyTex,
        side: THREE.BackSide,
        fog: false,
      });
      activeSkyGeo = new THREE.SphereGeometry(220, 24, 16);
      activeSkyDome = new THREE.Mesh(activeSkyGeo, activeSkyMat);
      world.add(activeSkyDome);

      const hemi = new THREE.HemisphereLight(level.hemiSkyColor, level.hemiGroundColor, 0.85);
      world.add(hemi);

      const sun = new THREE.DirectionalLight(level.sunColor, level.sunIntensity);
      sun.castShadow = !isSoftwareGl;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 90;
      sun.shadow.camera.left = -26;
      sun.shadow.camera.right = 26;
      sun.shadow.camera.top = 26;
      sun.shadow.camera.bottom = -26;
      sun.shadow.bias = -0.0005;
      world.add(sun);
      world.add(sun.target);
      activeSunLight = sun;

      const rim = new THREE.DirectionalLight(level.hemiSkyColor, 0.6);
      rim.position.set(-15, 14, -20);
      world.add(rim);

      const wPreset = WEATHER_MAP[activeShot.weatherId];
      const { baseSunIntensity } = applyWeatherToScene(
        scene,
        level,
        wPreset,
        sun,
        hemi,
        activeSkyMat
      );
      activeBaseSun = baseSunIntensity;
      activeWeatherFx = new WeatherSystem3D(wPreset, 180);
      world.add(activeWeatherFx.mesh);

      activeTerrainTex = createTerrainTexture(level, renderer.capabilities.getMaxAnisotropy());
      activeTerrainMat = new THREE.MeshStandardMaterial({
        map: activeTerrainTex,
        roughness: level.id === 'arctic' ? 0.32 : 0.88,
        metalness: level.id === 'arctic' ? 0.12 : 0.04,
      });

      activeVehicleAnchor = new THREE.Group();
      world.add(activeVehicleAnchor);
      world.add(particleMesh);

      activeContactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(vehicle.wheelBase * 1.65, 2.5),
        shadowMat
      );
      activeContactShadow.rotation.x = -Math.PI / 2;
      world.add(activeContactShadow);

      // Load 3D vehicle with Bill Newton seated inside
      const attachProc = (built: BuiltVehicleModel) => {
        glbAssets
          .createSeatedDriver(vehicle.id === 'motocross', isSoftwareGl)
          .then((driver) => {
            if (disposed || currentShotIndex !== idx) return;
            driver.rotation.x = 0.12;
            built.driverAnchor.add(driver);
          })
          .catch(() => undefined);
      };

      if (vehicle.glbPath) {
        glbAssets
          .createVehicleInstance(vehicle, isSoftwareGl)
          .then((loaded) => {
            if (disposed || currentShotIndex !== idx) {
              loaded.dispose();
              return;
            }
            activeGlbVehicle = loaded;
            activeVehicleAnchor.add(loaded.root);
          })
          .catch(() => {
            if (!disposed && currentShotIndex === idx) {
              activeProcVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
              activeVehicleAnchor.add(activeProcVehicle.root);
              attachProc(activeProcVehicle);
            }
          });
      } else {
        activeProcVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
        activeVehicleAnchor.add(activeProcVehicle.root);
        attachProc(activeProcVehicle);
      }

      // Initialize physics and pre-roll 1.8s so vehicle enters the shot at full climbing speed
      const phys = createInitialPhysicsState(level, vehicle);
      const upg = { engine: 4, suspension: 4, tires: 4, fuel: 4 };
      const preRollInput: InputState = { gas: true, brake: false, boost: false };
      for (let step = 0; step < 110; step++) {
        stepVehiclePhysics(phys, preRollInput, 1 / 60, level, vehicle, upg, emptyCollectibles);
        if (phys.crashed) {
          phys.crashed = false;
          phys.pitch = 0;
        }
      }
      phys.fuel = 100;
      phys.boost = 100;
      activePhys = phys;

      const minC = Math.floor((phys.x - 60) / CHUNK_WIDTH);
      const maxC = Math.floor((phys.x + 120) / CHUNK_WIDTH);
      for (let c = minC; c <= maxC; c++) {
        const chunk = buildTerrainChunk(c, level, activeTerrainMat);
        activeChunks.set(c, chunk);
        world.add(chunk.group);
      }

      camera.position.set(phys.x - 5, phys.y + 3, 11);
      camera.lookAt(phys.x + 1.5, phys.y + 0.8, 0);
    };

    loadShot(0);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let lastTime = performance.now();
    let totalTime = 0;
    let lastUiSync = 0;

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

    const drawRecordingOverlay = (
      ctx: CanvasRenderingContext2D,
      t: number,
      shot: TeaserShot,
      isEnd: boolean
    ) => {
      ctx.drawImage(canvas, 0, 0, 1280, 720);
      // Cinema letterbox bars
      ctx.fillStyle = '#050911';
      ctx.fillRect(0, 0, 1280, 58);
      ctx.fillRect(0, 662, 1280, 58);

      if (!isEnd) {
        const fadeIn = Math.min(1, shotElapsed / 0.45);
        ctx.save();
        ctx.globalAlpha = fadeIn;
        ctx.fillStyle = 'rgba(8, 16, 28, 0.72)';
        ctx.fillRect(48, 560, 540, 78);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(shot.subline, 68, 588);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic bold 30px sans-serif';
        ctx.fillText(shot.headline, 68, 622);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(4, 10, 20, 0.68)';
        ctx.fillRect(0, 58, 1280, 604);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'italic bold 42px sans-serif';
        ctx.fillText('PROJECT', 640, 300);
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'italic bold 92px sans-serif';
        ctx.fillText('PAHAD', 640, 384);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'italic bold 22px sans-serif';
        ctx.fillText('OPEN WORLD MOUNTAIN ADVENTURE', 640, 428);
        ctx.textAlign = 'left';
      }
      void t;
    };

    const tick = () => {
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.045);

      const isEndSlate = totalTime >= TOTAL_ACTION_TIME;
      const timeStep = isEndSlate ? dt * 0.25 : dt;
      totalTime += dt;
      shotElapsed += timeStep;

      // Determine active shot from totalTime
      let acc = 0;
      let targetShot = TEASER_SHOTS.length - 1;
      for (let i = 0; i < TEASER_SHOTS.length; i++) {
        if (totalTime < acc + TEASER_SHOTS[i].duration) {
          targetShot = i;
          break;
        }
        acc += TEASER_SHOTS[i].duration;
      }

      if (!isEndSlate && targetShot !== currentShotIndex) {
        loadShot(targetShot);
      }

      if (activePhys) {
        const level = LEVEL_MAP[activeShot.levelId];
        const vehicle = VEHICLE_MAP[activeShot.vehicleId];
        const upg = { engine: 4, suspension: 4, tires: 4, fuel: 4 };

        // Auto-pilot AI driving & dramatic boost bursts
        const airborne = !activePhys.frontGrounded && !activePhys.rearGrounded;
        const boostWindow = shotElapsed > 1.3 && shotElapsed < 3.4;
        const aiInput: InputState = {
          gas: !isEndSlate,
          brake: !isEndSlate && airborne && activePhys.pitch < 0.3,
          boost: !isEndSlate && boostWindow,
        };
        activePhys.fuel = 100;
        if (boostWindow) activePhys.boost = Math.max(40, activePhys.boost);

        const wPreset = WEATHER_MAP[activeShot.weatherId];
        const stepRes = stepVehiclePhysics(
          activePhys,
          aiInput,
          timeStep,
          level,
          vehicle,
          upg,
          emptyCollectibles,
          wPreset.gripMult
        );
        if (activePhys.crashed) {
          activePhys.crashed = false;
          activePhys.pitch = 0;
        }

        const teaserActive = !isEndSlate && totalTime < TOTAL_TRAILER_TIME;
        sound.updateEngine(
          activePhys.rpmRatio,
          vehicle.id,
          teaserActive,
          activePhys.boosting,
          teaserActive
        );
        sound.updateTireScreech(stepRes.tireSlip, teaserActive, wPreset.id === 'storm');
        sound.updateAmbientWeather(wPreset.audioType, teaserActive, activePhys.boosting);
        if (!isEndSlate && stepRes.landingForce > 3.5) {
          sound.playImpact(stepRes.landingForce);
        }

        // Stream terrain chunks ahead
        const minC = Math.floor((activePhys.x - 60) / CHUNK_WIDTH);
        const maxC = Math.floor((activePhys.x + 120) / CHUNK_WIDTH);
        if (activeTerrainMat && activeWorldGroup) {
          for (let c = minC; c <= maxC; c++) {
            if (!activeChunks.has(c)) {
              const built = buildTerrainChunk(c, level, activeTerrainMat);
              activeChunks.set(c, built);
              activeWorldGroup.add(built.group);
            }
          }
          for (const [cIdx, chunk] of activeChunks.entries()) {
            if (cIdx < minC - 1) {
              activeWorldGroup.remove(chunk.group);
              chunk.dispose();
              activeChunks.delete(cIdx);
            }
          }
        }

        // Dust & Nitro particles
        const dustColor =
          level.id === 'volcano'
            ? 0xf97316
            : level.id === 'desert'
            ? 0xfbbf24
            : 0xa8a29e;
        if (activePhys.rearGrounded && Math.abs(activePhys.vx) > 4 && Math.random() < 0.65) {
          spawnParticle(
            activePhys.x - Math.cos(activePhys.pitch) * vehicle.wheelBase * 0.55,
            activePhys.y - 0.35,
            (Math.random() - 0.5) * 0.8,
            -activePhys.vx * 0.25 + (Math.random() - 0.5) * 1.4,
            0.9 + Math.random() * 1.5,
            (Math.random() - 0.5) * 1.1,
            dustColor,
            0.9 + Math.random() * 0.6,
            0.46
          );
        }
        if (activePhys.boosting) {
          spawnParticle(
            activePhys.x - Math.cos(activePhys.pitch) * vehicle.wheelBase * 0.65,
            activePhys.y + 0.15,
            (Math.random() - 0.5) * 0.3,
            -activePhys.vx * 0.45 - 3,
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 0.4,
            0x38bdf8,
            1.15,
            0.32
          );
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
          p.life -= timeStep;
          if (p.life <= 0) {
            p.active = false;
            continue;
          }
          p.x += p.vx * timeStep;
          p.y += p.vy * timeStep;
          p.z += p.vz * timeStep;
          p.vy -= 3.5 * timeStep;
          const t = p.life / p.maxLife;
          _vec3A.set(p.x, p.y, p.z);
          _scaleVec.setScalar(p.scale * t);
          _quat.identity();
          _mat4.compose(_vec3A, _quat, _scaleVec);
          particleMesh.setMatrixAt(i, _mat4);
          particleMesh.setColorAt(i, p.color);
        }
        particleMesh.instanceMatrix.needsUpdate = true;
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

        // Sync vehicle transforms
        activeVehicleAnchor.position.set(activePhys.x, activePhys.y, 0);
        activeVehicleAnchor.rotation.z = activePhys.pitch;

        if (activeGlbVehicle) {
          const restOffset = -vehicle.suspensionRest * 0.85;
          const frontTravel = activePhys.frontWheelOffset - restOffset;
          const rearTravel = activePhys.rearWheelOffset - restOffset;
          for (const fw of activeGlbVehicle.frontWheels) {
            fw.node.rotation.x = -activePhys.wheelRotFront;
            fw.node.position.y = fw.baseY + frontTravel * 0.65;
          }
          for (const rw of activeGlbVehicle.rearWheels) {
            rw.node.rotation.x = -activePhys.wheelRotRear;
            rw.node.position.y = rw.baseY + rearTravel * 0.65;
          }
          activeGlbVehicle.boostFlame.visible = activePhys.boosting;
        } else if (activeProcVehicle) {
          for (const fw of activeProcVehicle.frontWheels) {
            fw.position.y = activePhys.frontWheelOffset;
            fw.rotation.z = activePhys.wheelRotFront;
          }
          for (const rw of activeProcVehicle.rearWheels) {
            rw.position.y = activePhys.rearWheelOffset;
            rw.rotation.z = activePhys.wheelRotRear;
          }
          for (const mw of activeProcVehicle.midWheels) {
            mw.position.y = (activePhys.frontWheelOffset + activePhys.rearWheelOffset) * 0.5;
            mw.rotation.z = (activePhys.wheelRotFront + activePhys.wheelRotRear) * 0.5;
          }
          activeProcVehicle.boostFlame.visible = activePhys.boosting;
        }

        if (activeContactShadow) {
          const groundUnder = getTerrainHeight(activePhys.x, level);
          activeContactShadow.position.set(activePhys.x, groundUnder + 0.04, 0);
        }
        if (activeSunLight) {
          activeSunLight.position.set(activePhys.x + 18, activePhys.y + 34, 22);
          activeSunLight.target.position.set(activePhys.x + 4, activePhys.y, 0);
          activeSunLight.target.updateMatrixWorld();
        }
        if (activeSkyDome) {
          activeSkyDome.position.set(activePhys.x, activePhys.y, 0);
        }
        if (activeWeatherFx && activeSunLight) {
          activeWeatherFx.update(
            dt,
            totalTime,
            activePhys.x,
            activePhys.y,
            activeSunLight,
            activeBaseSun,
            () => {
              if (!isEndSlate) sound.playThunder();
            }
          );
        }

        // Dynamic Cinema Camera Choreography per shot style
        const sProg = Math.min(1, shotElapsed / activeShot.duration);
        let camX = activePhys.x - 4;
        let camY = activePhys.y + 2.6;
        let camZ = 10.5;
        let lookX = activePhys.x + 1.4;
        let lookY = activePhys.y + 0.7;

        if (activeShot.camStyle === 'orbit') {
          const angle = -0.3 + sProg * 1.45;
          camX = activePhys.x + Math.sin(angle) * 8.5;
          camZ = Math.cos(angle) * 9.5;
          camY = activePhys.y + 2.2 + sProg * 1.1;
          lookX = activePhys.x + 0.8;
        } else if (activeShot.camStyle === 'chase') {
          camX = activePhys.x - 7.8 + sProg * 1.8;
          camY = activePhys.y + 2.9;
          camZ = 3.2 - sProg * 1.4;
          lookX = activePhys.x + 4.5;
        } else if (activeShot.camStyle === 'low_side') {
          camX = activePhys.x + 2.5 - sProg * 5.2;
          camY = activePhys.y + 1.35;
          camZ = 8.4;
          lookX = activePhys.x + 0.6;
        } else if (activeShot.camStyle === 'crest') {
          camX = activePhys.x - 5.2;
          camY = activePhys.y + 2.5 + Math.sin(sProg * Math.PI) * 1.6;
          camZ = 11.2 - sProg * 2.5;
          lookX = activePhys.x + 2.2;
        }

        camera.position.set(camX, camY, camZ);
        camera.lookAt(lookX, lookY, 0);
      }

      renderer.render(scene, camera);

      // Composite frame for optional .webm video download
      const rec = recordingStateRef.current;
      if (rec.active && rec.ctx) {
        drawRecordingOverlay(rec.ctx, totalTime, activeShot, isEndSlate);
      }

      if (totalTime - lastUiSync > 0.08) {
        lastUiSync = totalTime;
        const clampedT = Math.min(TOTAL_TRAILER_TIME, totalTime);
        if (
          uiStateRef.current.shotIdx !== targetShot ||
          uiStateRef.current.finished !== isEndSlate ||
          Math.abs(uiStateRef.current.progressTime - clampedT) > 0.08
        ) {
          uiStateRef.current = { shotIdx: targetShot, finished: isEndSlate, progressTime: clampedT };
          setShotIdx(targetShot);
          setFinished(isEndSlate);
          setProgressTime(clampedT);
        }
      }

      if (totalTime >= TOTAL_TRAILER_TIME && recordingStateRef.current.active) {
        stopRecorder(true);
      }

      if (totalTime < TOTAL_TRAILER_TIME + 0.1) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      } else {
        sound.updateEngine(0, activeShot.vehicleId, false, false);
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
      window.removeEventListener('resize', handleResize);
      sound.updateEngine(0, activeShot.vehicleId, false, false);
      sound.dispose();
      cleanupShot();
      particleGeo.dispose();
      particleMat.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      tireTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [muted, customPaintColor, replaySeed, stopRecorder]);

  const currentShot = TEASER_SHOTS[shotIdx] ?? TEASER_SHOTS[0];
  const progressPct = Math.min(100, (progressTime / TOTAL_TRAILER_TIME) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between overflow-hidden select-none">
      {/* Live 3D Trailer Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Cinema Letterbox Bar + Controls */}
      <div className="relative z-10 h-14 sm:h-16 bg-black/95 border-b border-white/10 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-display italic font-bold text-sm sm:text-base tracking-wider text-amber-400">
            PROJECT PAHAD · OFFICIAL GAME TEASER
          </span>
          {recording && (
            <span className="font-telemetry text-xs font-bold text-red-400">
              RECORDING ({Math.ceil(TOTAL_TRAILER_TIME - progressTime)}s)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={recording}
            onClick={handleStartRecording}
            className={`px-3 py-1.5 rounded-lg font-display font-bold text-xs tracking-wider uppercase cursor-pointer ${
              recording
                ? 'bg-red-600/40 text-red-200 cursor-wait'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {recording ? 'Recording...' : 'Save Video (.webm)'}
          </button>

          <button
            type="button"
            onClick={() => {
              stopRecorder(false);
              onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-display font-bold text-xs uppercase cursor-pointer"
          >
            Back to Menu
          </button>
        </div>
      </div>

      {/* Center / End Slate Overlay */}
      {finished ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center bg-slate-950/75 px-4 text-center">
          <div className="-rotate-2">
            <div className="font-display italic font-bold text-3xl sm:text-5xl tracking-wider text-slate-100 pahad-logo-stroke">
              PROJECT
            </div>
            <div
              className="font-display italic font-extrabold text-6xl sm:text-8xl tracking-wide leading-[0.88] pahad-logo-stroke"
              style={{
                backgroundImage: 'linear-gradient(180deg, #fde047 0%, #f97316 58%, #dc2626 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              PAHAD
            </div>
            <div className="mt-2 font-display italic font-bold text-sm sm:text-lg tracking-widest text-amber-200 uppercase">
              Open World Mountain Adventure
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                stopRecorder(false);
                onPlayNow();
              }}
              className="pahad-btn-hex px-8 py-3 bg-gradient-to-b from-lime-400 to-emerald-600 hover:from-lime-300 hover:to-emerald-500 text-white font-display italic font-black text-xl tracking-wider shadow-xl cursor-pointer"
            >
              PLAY NOW &raquo;
            </button>

            <button
              type="button"
              onClick={() => {
                setFinished(false);
                setShotIdx(0);
                setProgressTime(0);
                setReplaySeed((s) => s + 1);
              }}
              className="px-5 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-white font-display font-bold text-sm uppercase cursor-pointer"
            >
              Replay Teaser
            </button>

            <button
              type="button"
              disabled={recording}
              onClick={handleStartRecording}
              className="px-5 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-display font-bold text-sm uppercase cursor-pointer"
            >
              Download .webm
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex flex-col justify-end p-6 sm:p-10 pointer-events-none">
          <div className="max-w-xl rounded-xl bg-slate-950/80 border border-amber-400/35 px-5 py-3.5 shadow-2xl">
            <div className="font-telemetry text-xs font-bold tracking-widest text-amber-400 uppercase">
              {currentShot.subline}
            </div>
            <div className="font-display italic font-extrabold text-2xl sm:text-4xl text-white tracking-wide mt-0.5">
              {currentShot.headline}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Cinema Letterbox Bar + Timeline */}
      <div className="relative z-10 h-14 sm:h-16 bg-black/95 border-t border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex-1 h-2 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <span className="font-telemetry text-xs text-zinc-400 shrink-0">
          {Math.min(22, Math.floor(progressTime))}s / {TOTAL_TRAILER_TIME}s
        </span>

        {!finished && (
          <button
            type="button"
            onClick={() => {
              stopRecorder(false);
              onPlayNow();
            }}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs uppercase cursor-pointer shrink-0"
          >
            Skip &amp; Play
          </button>
        )}
      </div>
    </div>
  );
}
