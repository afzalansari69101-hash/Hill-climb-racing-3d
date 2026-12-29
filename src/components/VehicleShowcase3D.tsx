import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { glbAssets, LoadedGlbVehicle } from '../game/modelLoader';
import { createContactShadowTexture, createTireTreadTexture } from '../game/textures';
import { VehicleId } from '../game/types';
import { buildVehicleModel, BuiltVehicleModel } from '../game/vehicleModels';
import { VEHICLE_MAP } from '../game/vehicles';

interface VehicleShowcase3DProps {
  vehicleId: VehicleId;
  customPaintColor: string | null;
  locked: boolean;
  previewFullscreen: boolean;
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

export function VehicleShowcase3D({
  vehicleId,
  customPaintColor,
  locked,
  previewFullscreen,
}: VehicleShowcase3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const userInteractingRef = useRef(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    const isSoftwareGl = detectSoftwareWebGL();
    const vehicle = VEHICLE_MAP[vehicleId] ?? VEHICLE_MAP.jeep;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = locked ? 0.92 : 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(container.clientWidth, Math.max(1, container.clientHeight));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#091322');
    scene.fog = new THREE.FogExp2('#091322', 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.15,
      90
    );
    const camDist = previewFullscreen ? 5.2 : 5.75;
    camera.position.set(camDist * 0.78, 2.25, camDist * 0.78);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.85, 0);
    controls.enablePan = false;
    controls.minDistance = 3.6;
    controls.maxDistance = 9.0;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.update();

    const onStart = () => {
      userInteractingRef.current = true;
    };
    const onEnd = () => {
      userInteractingRef.current = false;
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

    // 3-Point Realistic Garage Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#1e293b', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 2.4);
    keyLight.position.set(5.5, 9.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.15);
    rimLight.position.set(-6, 4.5, -5.5);
    scene.add(rimLight);

    // Garage Floor & Showroom Turntable Plinth
    const floorGeo = new THREE.CircleGeometry(28, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0b1628',
      roughness: 0.72,
      metalness: 0.18,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthGeo = new THREE.CylinderGeometry(2.65, 2.85, 0.16, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.32,
      metalness: 0.65,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeo = new THREE.RingGeometry(2.58, 2.68, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: locked ? 0xf59e0b : 0x38bdf8,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.165;
    scene.add(ring);

    // Contact Shadow under Tires
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    });
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(vehicle.wheelBase * 1.68, 2.45),
      shadowMat
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.17;
    scene.add(contactShadow);

    // Centered Vehicle Turntable Group
    const turntable = new THREE.Group();
    turntable.position.y = 0.16;
    scene.add(turntable);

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
          turntable.add(loaded.root);
        })
        .catch(() => {
          if (!disposed) {
            proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
            proceduralVehicle.root.position.y = avgR + vehicle.suspensionRest;
            turntable.add(proceduralVehicle.root);
            attachProceduralDriver(proceduralVehicle);
          }
        });
    } else {
      proceduralVehicle = buildVehicleModel(vehicle, tireTex, customPaintColor);
      proceduralVehicle.root.position.y = avgR + vehicle.suspensionRest;
      turntable.add(proceduralVehicle.root);
      attachProceduralDriver(proceduralVehicle);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const pFactor = camera.aspect < 1 ? THREE.MathUtils.clamp(1.0 / camera.aspect - 1.0, 0, 1.3) : 0;
      camera.fov = 40 + pFactor * 14;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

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
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Smooth 360-degree turntable rotation when user isn't dragging OrbitControls
      if (!userInteractingRef.current) {
        turntable.rotation.y += dt * 0.45;
        contactShadow.rotation.z = turntable.rotation.y;
      }

      // Realistic Vehicle Idle Suspension Animation
      const idleBounce = Math.sin(elapsed * 2.8) * 0.011;
      const idleRock = Math.sin(elapsed * 1.9) * 0.012;
      turntable.position.y = 0.16 + idleBounce;
      turntable.rotation.z = idleRock;

      controls.update();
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
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      glbVehicle?.dispose();
      proceduralVehicle?.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      contactShadow.geometry.dispose();
      tireTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [vehicleId, customPaintColor, locked, previewFullscreen]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full bg-[#091322] cursor-grab active:cursor-grabbing"
    />
  );
}
