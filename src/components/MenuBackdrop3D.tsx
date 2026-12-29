import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVEL_MAP } from '../game/levels';
import { glbAssets, LoadedGlbVehicle } from '../game/modelLoader';
import { createSkyTexture, createTireTreadTexture } from '../game/textures';
import { DayTimeMode, LevelId, VehicleId, WeatherId } from '../game/types';
import { buildVehicleModel, BuiltVehicleModel } from '../game/vehicleModels';
import { VEHICLE_MAP } from '../game/vehicles';
import {
  applyWeatherToScene,
  computeDayNightLighting,
  resolveActiveWeather,
  WeatherSystem3D,
} from '../game/weather';

interface MenuBackdrop3DProps {
  vehicleId: VehicleId;
  levelId: LevelId;
  weatherId: WeatherId | 'auto';
  dayTimeMode: DayTimeMode;
  customPaintColor: string | null;
}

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

export function MenuBackdrop3D({
  vehicleId,
  levelId,
  weatherId,
  dayTimeMode,
  customPaintColor,
}: MenuBackdrop3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const dayTimeRef = useRef(dayTimeMode);
  dayTimeRef.current = dayTimeMode;

  useEffect(() => {
    void glbAssets.preloadAll();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareWebGL();
    const level = LEVEL_MAP[levelId] ?? LEVEL_MAP.countryside;
    const vehicle = VEHICLE_MAP[vehicleId] ?? VEHICLE_MAP.buggy;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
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

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#a8d8ff', 0.0052);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      320
    );
    camera.position.set(0.3, 2.15, 7.6);
    camera.lookAt(-0.15, 0.95, 0);

    // Sunny alpine sky dome
    const skyLevel = {
      ...level,
      skyTopColor: '#1366d6',
      skyBottomColor: '#b8e3ff',
    };
    const skyTex = createSkyTexture(skyLevel);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Outdoor sunlight + crisp alpine bounce
    const hemiLight = new THREE.HemisphereLight('#bfe4ff', '#3f6212', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff8e6', 2.25);
    sunLight.position.set(16, 28, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.72);
    rimLight.position.set(-12, 10, -14);
    scene.add(rimLight);

    const activeWeather = resolveActiveWeather(weatherId, levelId);
    const initialDn = computeDayNightLighting(dayTimeRef.current, 0);
    let { baseSunIntensity } = applyWeatherToScene(
      scene,
      skyLevel,
      activeWeather,
      sunLight,
      hemiLight,
      skyMat,
      initialDn
    );
    const weatherFx = new WeatherSystem3D(activeWeather, 160);
    scene.add(weatherFx.mesh);

    // Green Valley Terrain Floor + Winding Mountain Road
    const groundGeo = new THREE.PlaneGeometry(140, 120, 48, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i);
      const gz = posAttr.getZ(i);
      // Keep foreground pad around vehicle flat, elevate flanking valley slopes and distant hills
      const distFromPad = Math.hypot(gx, gz);
      let y = 0;
      if (gz < -10) {
        const valleyWall = Math.max(0, Math.abs(gx) - 7) * 0.48 + (-gz - 10) * 0.08;
        y += valleyWall;
      } else if (distFromPad > 5.5) {
        y += Math.sin(gx * 0.14) * 0.35 + Math.cos(gz * 0.18) * 0.25;
      }
      if (gx < -6 && gz > -8) {
        y += (Math.abs(gx) - 6) * 0.12;
      }
      if (gx > 6 && gz < -4) {
        y += (gx - 6) * 0.26;
      }
      posAttr.setY(i, y);
    }
    groundGeo.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      color:
        level.id === 'countryside' || level.id === 'forest_valley'
          ? '#4b7c25'
          : level.groundColor,
      roughness: 0.92,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // Curved dirt/asphalt road ribbon sweeping from foreground to right valley
    const roadPoints = [
      new THREE.Vector3(-4.5, 0.04, 5.8),
      new THREE.Vector3(-0.2, 0.04, 1.2),
      new THREE.Vector3(1.6, 0.05, -2.5),
      new THREE.Vector3(6.5, 0.18, -9.5),
      new THREE.Vector3(13.5, 0.85, -18),
      new THREE.Vector3(21, 1.9, -28),
    ];
    const roadCurve = new THREE.CatmullRomCurve3(roadPoints);
    const roadSegs = 40;
    const roadWidth = 4.8;
    const roadGeo = new THREE.BufferGeometry();
    const rVerts: number[] = [];
    const rUvs: number[] = [];
    const rIdx: number[] = [];
    for (let i = 0; i <= roadSegs; i++) {
      const t = i / roadSegs;
      const pt = roadCurve.getPoint(t);
      const tan = roadCurve.getTangent(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const pL = pt.clone().addScaledVector(side, -roadWidth * 0.5);
      const pR = pt.clone().addScaledVector(side, roadWidth * 0.5);
      rVerts.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      rUvs.push(0, t * 8, 1, t * 8);
      if (i < roadSegs) {
        const base = i * 2;
        rIdx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    roadGeo.setIndex(rIdx);
    roadGeo.computeVertexNormals();

    const roadMat = new THREE.MeshStandardMaterial({
      color: '#6b655c',
      roughness: 0.88,
      metalness: 0.06,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Metallic roadside guardrails on right cliff drop
    const railMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.38,
      metalness: 0.68,
    });
    const railGroup = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const t = 0.08 + i * 0.075;
      const pt = roadCurve.getPoint(t);
      const tan = roadCurve.getTangent(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const postPos = pt.clone().addScaledVector(side, roadWidth * 0.52);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), railMat);
      post.position.set(postPos.x, postPos.y + 0.34, postPos.z);
      post.castShadow = true;
      railGroup.add(post);

      if (i < 7) {
        const nextT = 0.08 + (i + 1) * 0.075;
        const nPt = roadCurve.getPoint(nextT);
        const nTan = roadCurve.getTangent(nextT).normalize();
        const nSide = new THREE.Vector3(-nTan.z, 0, nTan.x).normalize();
        const nextPos = nPt.clone().addScaledVector(nSide, roadWidth * 0.52);
        const mid = postPos.clone().add(nextPos).multiplyScalar(0.5);
        const len = postPos.distanceTo(nextPos);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, len), railMat);
        beam.position.set(mid.x, mid.y + 0.52, mid.z);
        beam.lookAt(nextPos.x, nextPos.y + 0.52, nextPos.z);
        beam.castShadow = true;
        railGroup.add(beam);
      }
    }
    scene.add(railGroup);

    // Distant snow-capped Himalayan mountain range
    const mountainGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: '#334e70', roughness: 0.9, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, flatShading: true });
    const peaks: [number, number, number, number][] = [
      [-55, -78, 28, 34],
      [-28, -86, 32, 42],
      [-4, -95, 36, 46],
      [24, -84, 34, 40],
      [54, -76, 30, 35],
      [-76, -64, 24, 26],
      [78, -62, 26, 28],
    ];
    for (const [px, pz, rad, h] of peaks) {
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), rockMat);
      mtn.position.set(px, h * 0.42 - 1, pz);
      mtn.rotation.y = px * 0.13;
      mountainGroup.add(mtn);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.46, h * 0.46, 7), snowMat);
      cap.position.set(px, h * 0.42 + h * 0.28 - 1, pz);
      cap.rotation.y = px * 0.13;
      mountainGroup.add(cap);
    }
    scene.add(mountainGroup);

    // Pine trees, roadside boulders, flowers, and alpine cottages
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.95 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#1b5e20', roughness: 0.85, flatShading: true });
    const boulderMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92, flatShading: true });
    const flowerMat = new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.5 });

    const treePositions: [number, number, number][] = [
      [-6.8, 1.4, 2.2],
      [-8.5, 1.6, -2.6],
      [-5.2, 1.3, -6.5],
      [-11.5, 2.2, -9.5],
      [-14.5, 2.5, -16],
      [9.5, 1.2, -6.8],
      [14.5, 1.8, -11.5],
      [19.5, 2.6, -15.5],
      [-18, 2.8, -22],
      [25, 3.2, -22],
    ];
    for (const [tx, s, tz] of treePositions) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.2 * s, 6), trunkMat);
      trunk.position.y = 0.6 * s;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.1 * s, 2.2 * s, 7), pineMat);
      c1.position.y = 1.9 * s;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.8 * s, 1.8 * s, 7), pineMat);
      c2.position.y = 3.0 * s;
      c2.castShadow = true;
      tree.add(trunk, c1, c2);
      tree.position.set(tx, 0.1, tz);
      scene.add(tree);
    }

    // Foreground boulders + pink wildflowers (left roadside)
    const rocks: [number, number, number][] = [
      [-2.8, 0.35, 3.3],
      [-3.5, 0.22, 2.5],
      [-1.9, 0.18, 3.8],
      [3.1, 0.24, 3.2],
    ];
    for (const [rx, rs, rz] of rocks) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), boulderMat);
      rock.position.set(rx, rs * 0.55, rz);
      rock.rotation.set(rx, rz, 0.3);
      rock.castShadow = true;
      scene.add(rock);
    }
    for (let i = 0; i < 6; i++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), flowerMat);
      fl.position.set(-2.5 - (i % 3) * 0.35, 0.12, 2.7 + Math.floor(i / 3) * 0.45);
      scene.add(fl);
    }

    // Alpine cottages on right hillside
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f1e3d3', roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.8 });
    const cottageCoords: [number, number, number][] = [
      [10.2, 1.15, -13.5],
      [15.8, 2.05, -17.5],
      [-7.2, 0.55, -10.5],
    ];
    for (const [hx, hy, hz] of cottageCoords) {
      const house = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 1.8), wallMat);
      base.position.y = 0.68;
      base.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.95, 4), roofMat);
      roof.position.y = 1.82;
      roof.rotation.y = Math.PI / 4;
      house.add(base, roof);
      house.position.set(hx, hy, hz);
      house.rotation.y = -0.45;
      scene.add(house);
    }

    // Hero Selected Vehicle in center foreground facing toward bottom-right
    const heroRig = new THREE.Group();
    heroRig.position.set(0.15, 0.04, 0.45);
    heroRig.rotation.y = -0.52;
    scene.add(heroRig);

    const tireTex = createTireTreadTexture(renderer.capabilities.getMaxAnisotropy());
    let proceduralVehicle: BuiltVehicleModel | null = null;
    let glbVehicle: LoadedGlbVehicle | null = null;

    const avgR = (vehicle.wheelRadius + (vehicle.rearWheelRadius ?? vehicle.wheelRadius)) * 0.5;
    const groundLift = avgR + vehicle.suspensionRest * 0.85;

    const attachProceduralDriver = (built: BuiltVehicleModel) => {
      glbAssets
        .createSeatedDriver(vehicle.id === 'motocross', isSoftwareGl)
        .then((driverModel) => {
          if (disposed) return;
          driverModel.rotation.x = vehicle.id === 'motocross' ? 0.26 : 0.1;
          built.driverAnchor.add(driverModel);
        })
        .catch(() => undefined);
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
          loaded.root.position.y = groundLift;
          heroRig.add(loaded.root);
        })
        .catch(() => {
          if (!disposed) {
            proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
            proceduralVehicle.root.position.y = avgR + vehicle.suspensionRest;
            heroRig.add(proceduralVehicle.root);
            attachProceduralDriver(proceduralVehicle);
          }
        });
    } else {
      proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
      proceduralVehicle.root.position.y = avgR + vehicle.suspensionRest;
      heroRig.add(proceduralVehicle.root);
      attachProceduralDriver(proceduralVehicle);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const isPortrait = camera.aspect < 1;
      const pFactor = isPortrait ? THREE.MathUtils.clamp(1.0 / camera.aspect - 1.0, 0, 1.35) : 0;
      camera.fov = 42 + pFactor * 12;
      camera.position.z = 7.6 + pFactor * 4.4;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let frameId = 0;
    let elapsed = 0;
    let lastTime = performance.now();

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
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Subtle living alpine camera drift & pointer parallax
      const targetCamX = 0.3 + Math.sin(elapsed * 0.45) * 0.16 + pointerRef.current.x * 0.28;
      const targetCamY = 2.15 + Math.cos(elapsed * 0.55) * 0.06 - pointerRef.current.y * 0.14;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.5, dt);
      camera.lookAt(-0.15, 0.95, 0);

      // Gentle idle engine vibration on vehicle + live Day/Night sky adaptation
      const dn = computeDayNightLighting(dayTimeRef.current, elapsed);
      baseSunIntensity = applyWeatherToScene(
        scene,
        skyLevel,
        activeWeather,
        sunLight,
        hemiLight,
        skyMat,
        dn
      ).baseSunIntensity;

      heroRig.position.y = 0.04 + Math.sin(elapsed * 2.2) * 0.008;
      weatherFx.update(dt, elapsed, 0, 0, sunLight, baseSunIntensity);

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
      window.removeEventListener('pointermove', handlePointerMove);
      weatherFx.dispose();
      glbVehicle?.dispose();
      proceduralVehicle?.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      roadGeo.dispose();
      roadMat.dispose();
      railMat.dispose();
      rockMat.dispose();
      snowMat.dispose();
      trunkMat.dispose();
      pineMat.dispose();
      boulderMat.dispose();
      flowerMat.dispose();
      wallMat.dispose();
      roofMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      skyTex.dispose();
      tireTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [vehicleId, levelId, weatherId, customPaintColor]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full bg-gradient-to-b from-sky-600 via-sky-300 to-emerald-800"
    />
  );
}
