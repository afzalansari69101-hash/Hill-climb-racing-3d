import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VehicleConfig, VehicleId } from './types';

THREE.Cache.enabled = true;

export const UPLOADED_MODEL_PATHS = {
  jeep: '/models/hcr2_hill_climber.glb',
  hill_climber_mk2: '/models/hcr2_hill_climber_mk._2.glb',
  monster: '/models/hcr2_monster_truck.glb',
  super_diesel: '/models/hcr2_super_diesel.glb',
  hot_rod: '/models/hcr2_hot_rod.glb',
  chopper: '/models/hcr2_chopper.glb',
  superbike: '/models/hcr2_superbike.glb',
  snowmobile: '/models/hcr2_snowmobile.glb',
  tank: '/models/hcr2_tank.glb',
  tourist_bus: '/models/hcr_tourist_bus.glb',
  buggy: '/models/hcr2_buggy.glb',
  sports_car: '/models/hcr2_sports_car.glb',
  race_car: '/models/hcr_race_car.glb',
  formula: '/models/hcr2_formula.glb',
  rotator: '/models/hcr2_rotator.glb',
  scooter: '/models/hcr2_scooter.glb',
  tractor: '/models/hcr2_tractor.glb',
  racing_truck: '/models/hcr2_racing_truck.glb',
  bus: '/models/hcr2_bus.glb',
  coin: '/models/stylized_coin.glb',
  fuel: '/models/fuel_tank.glb',
  nitro: '/models/car_nitro_bottle.glb',
  bill_newton: '/models/bill_newton_hcrhcr2.glb',
} as const;

export interface LoadedGlbVehicle {
  root: THREE.Group;
  frontWheels: { node: THREE.Object3D; baseY: number }[];
  rearWheels: { node: THREE.Object3D; baseY: number }[];
  boostFlame: THREE.Mesh;
  dispose: () => void;
}

const IS_MOBILE_DEVICE =
  typeof navigator !== 'undefined' &&
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

// Seat placement in each GLB's local space (Y-up, +Z-forward)
const GLB_SEAT_CONFIG: Partial<
  Record<
    VehicleId,
    { x: number; y: number; z: number; scale: number; leanX: number; motoPose?: boolean }
  >
> = {
  jeep: { x: 0.28, y: 0.72, z: -0.18, scale: 0.76, leanX: 0.1 },
  hill_climber_mk2: { x: 0.28, y: 0.88, z: -0.34, scale: 0.74, leanX: 0.1 },
  monster: { x: 0.28, y: 1.38, z: -0.18, scale: 0.78, leanX: 0.08 },
  super_diesel: { x: 0.36, y: 1.06, z: -0.1, scale: 0.78, leanX: 0.08 },
  hot_rod: { x: 0.2, y: 0.48, z: -0.75, scale: 0.76, leanX: 0.16 },
  chopper: { x: 0, y: 0.72, z: -0.92, scale: 0.78, leanX: 0.12, motoPose: true },
  superbike: { x: 0, y: 0.82, z: -0.38, scale: 0.74, leanX: 0.36, motoPose: true },
  snowmobile: { x: 0, y: 0.78, z: -0.82, scale: 0.76, leanX: 0.16, motoPose: true },
  tourist_bus: { x: 0.65, y: 1.12, z: 2.25, scale: 0.78, leanX: 0.06 },
  buggy: { x: 0, y: 0.56, z: -0.34, scale: 0.78, leanX: 0.08 },
  sports_car: { x: 0.33, y: 0.56, z: -0.32, scale: 0.68, leanX: 0.14 },
  race_car: { x: 0, y: 0.38, z: -0.04, scale: 0.72, leanX: 0.18 },
  formula: { x: 0, y: 0.36, z: 0.24, scale: 0.68, leanX: 0.24 },
  rotator: { x: 0, y: 0.68, z: -0.38, scale: 0.74, leanX: 0.1 },
  scooter: { x: 0, y: 0.78, z: -0.58, scale: 0.76, leanX: 0.18, motoPose: true },
  tractor: { x: 0, y: 0.94, z: -1.26, scale: 0.82, leanX: 0.06 },
  racing_truck: { x: 0.39, y: 1.05, z: -0.08, scale: 0.78, leanX: 0.08 },
  bus: { x: 0.36, y: 0.82, z: 1.05, scale: 0.76, leanX: 0.06 },
};

const SMALL_DETAIL_REGEX = /(Glass|Window|Light|Mask|Anntena|Antenna|Ar_|Radio|Sprng|Details|Mirror)/i;

function optimizeMaterialForDevice(mat: THREE.Material) {
  if ('envMapIntensity' in mat) {
    (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
  }
  const std = mat as THREE.MeshStandardMaterial;
  const maxAniso = IS_MOBILE_DEVICE ? 2 : 4;
  if (std.map) {
    std.map.anisotropy = Math.min(std.map.anisotropy || maxAniso, maxAniso);
  }
  if (std.normalMap) {
    std.normalMap.anisotropy = Math.min(std.normalMap.anisotropy || maxAniso, maxAniso);
  }
  if (std.roughnessMap) {
    std.roughnessMap.anisotropy = Math.min(std.roughnessMap.anisotropy || maxAniso, maxAniso);
  }
}

class GlbAssetManager {
  private loader = new GLTFLoader();
  private cache = new Map<string, Promise<THREE.Group>>();

  public loadRaw(url: string): Promise<THREE.Group> {
    const existing = this.cache.get(url);
    if (existing) return existing;

    const promise = new Promise<THREE.Group>((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          const meshBox = new THREE.Box3();
          const meshSize = new THREE.Vector3();

          root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.frustumCulled = true;

              // Optimize shadow passes on mobile by skipping tiny trim/glass/gauge meshes
              let cast = true;
              if (SMALL_DETAIL_REGEX.test(mesh.name || '') || SMALL_DETAIL_REGEX.test(mesh.parent?.name || '')) {
                cast = false;
              } else if (IS_MOBILE_DEVICE && mesh.geometry) {
                mesh.geometry.computeBoundingBox();
                if (mesh.geometry.boundingBox) {
                  meshBox.copy(mesh.geometry.boundingBox);
                  meshBox.getSize(meshSize);
                  if (Math.max(meshSize.x, meshSize.y, meshSize.z) < 0.35) {
                    cast = false;
                  }
                }
              }

              mesh.castShadow = cast;
              mesh.receiveShadow = !IS_MOBILE_DEVICE || cast;

              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const mat of mats) {
                if (mat) optimizeMaterialForDevice(mat);
              }
            }
          });
          resolve(root);
        },
        undefined,
        (err) => {
          console.error(`[GlbAssetManager] Failed to load model at ${url}:`, err);
          reject(err);
        }
      );
    });

    this.cache.set(url, promise);
    return promise;
  }

  public preloadAll(): Promise<void> {
    // Preload core pickups, driver, and starter vehicles first for fast initial startup
    const priorityUrls = [
      UPLOADED_MODEL_PATHS.bill_newton,
      UPLOADED_MODEL_PATHS.coin,
      UPLOADED_MODEL_PATHS.fuel,
      UPLOADED_MODEL_PATHS.nitro,
      UPLOADED_MODEL_PATHS.jeep,
      UPLOADED_MODEL_PATHS.buggy,
      UPLOADED_MODEL_PATHS.scooter,
    ];
    return Promise.allSettled(priorityUrls.map((u) => this.loadRaw(u))).then(() => undefined);
  }

  public async getNormalizedPickup(
    url: string,
    targetSize: number,
    rotateY = 0
  ): Promise<THREE.Group> {
    const raw = await this.loadRaw(url);
    const clone = raw.clone(true);

    const wrapper = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(clone);
    if (rotateY !== 0) inner.rotation.y = rotateY;
    wrapper.add(inner);

    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetSize / maxDim;

    inner.scale.setScalar(scale);
    inner.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    wrapper.updateMatrixWorld(true);

    return wrapper;
  }

  /**
   * Poses Bill Newton (bill_newton_hcrhcr2.glb) into a seated driving posture
   * facing +Z with hips anchored at (0, 0, 0), legs bent forward, and arms reaching the wheel.
   */
  public async createSeatedDriver(
    motoPose = false,
    isSoftwareGl = false
  ): Promise<THREE.Group> {
    const raw = await this.loadRaw(UPLOADED_MODEL_PATHS.bill_newton);
    const clone = raw.clone(true);
    clone.updateMatrixWorld(true);

    const seatedRoot = new THREE.Group();
    const hipShift = new THREE.Group();
    seatedRoot.add(hipShift);

    const legsPivot = new THREE.Group();
    legsPivot.position.set(0, 0.47, 0.02);
    const legsHolder = new THREE.Group();
    legsHolder.position.set(0, -0.47, -0.02);
    legsPivot.add(legsHolder);

    const leftArmTilt = new THREE.Group();
    leftArmTilt.position.set(-0.14, 0.98, -0.02);
    const leftArmYaw = new THREE.Group();
    const leftArmHolder = new THREE.Group();
    leftArmHolder.position.set(0.14, -0.98, 0.02);
    leftArmYaw.add(leftArmHolder);
    leftArmTilt.add(leftArmYaw);

    const rightArmTilt = new THREE.Group();
    rightArmTilt.position.set(0.14, 0.98, -0.02);
    const rightArmYaw = new THREE.Group();
    const rightArmHolder = new THREE.Group();
    rightArmHolder.position.set(-0.14, -0.98, 0.02);
    rightArmYaw.add(rightArmHolder);
    rightArmTilt.add(rightArmYaw);

    const bodyGroup = new THREE.Group();
    hipShift.add(bodyGroup, legsPivot, leftArmTilt, rightArmTilt);
    seatedRoot.updateMatrixWorld(true);

    const meshesToSort: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
    const worldBox = new THREE.Box3();

    clone.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const m = node as THREE.Mesh;
        m.castShadow = !isSoftwareGl && !IS_MOBILE_DEVICE;
        m.receiveShadow = !isSoftwareGl;
        worldBox.setFromObject(m);
        meshesToSort.push({ mesh: m, box: worldBox.clone() });
      }
    });

    for (const { mesh, box } of meshesToSort) {
      if (box.max.y < 0.45) {
        legsHolder.attach(mesh);
      } else if (box.min.y >= 0.88 && box.max.y <= 1.08 && box.max.x <= -0.01) {
        leftArmHolder.attach(mesh);
      } else if (box.min.y >= 0.88 && box.max.y <= 1.08 && box.min.x >= 0.01) {
        rightArmHolder.attach(mesh);
      } else {
        bodyGroup.attach(mesh);
      }
    }

    hipShift.position.set(0, -0.46, 0);
    legsPivot.rotation.x = motoPose ? -0.68 : -1.36;
    leftArmTilt.rotation.x = 0.22;
    leftArmYaw.rotation.y = 1.15;
    rightArmTilt.rotation.x = 0.22;
    rightArmYaw.rotation.y = -1.15;
    seatedRoot.updateMatrixWorld(true);

    return seatedRoot;
  }

  /**
   * Loads an HCR/HCR2 vehicle GLB, seats Bill Newton in the driver seat, aligns tires to ground,
   * and binds front/rear wheel nodes for real-time rotation and suspension travel.
   */
  public async createVehicleInstance(
    vehicle: VehicleConfig,
    isSoftwareGl: boolean
  ): Promise<LoadedGlbVehicle> {
    if (!vehicle.glbPath) {
      throw new Error(`Vehicle ${vehicle.id} has no glbPath`);
    }
    const seatCfg = GLB_SEAT_CONFIG[vehicle.id];
    const [raw, driverModel] = await Promise.all([
      this.loadRaw(vehicle.glbPath),
      seatCfg
        ? this.createSeatedDriver(Boolean(seatCfg.motoPose), isSoftwareGl).catch(() => null)
        : Promise.resolve(null),
    ]);
    const model = raw.clone(true);

    const root = new THREE.Group();
    const orientGroup = new THREE.Group();
    // HCR/HCR2 models face +Z; rotate +PI/2 around Y so +Z points along +X (track forward)
    orientGroup.rotation.y = Math.PI / 2;
    const s = vehicle.glbScale ?? 1.0;
    orientGroup.scale.setScalar(s);
    orientGroup.add(model);
    root.add(orientGroup);

    // Seat Bill Newton directly inside the vehicle's driver seat (in GLB +Z-forward space)
    if (driverModel && seatCfg) {
      driverModel.position.set(seatCfg.x, seatCfg.y, seatCfg.z);
      driverModel.scale.setScalar(seatCfg.scale);
      driverModel.rotation.x = seatCfg.leanX;
      orientGroup.add(driverModel);
    }

    root.updateMatrixWorld(true);

    const frontWheels: { node: THREE.Object3D; baseY: number }[] = [];
    const rearWheels: { node: THREE.Object3D; baseY: number }[] = [];
    const wheelBox = new THREE.Box3();
    let hasWheelBounds = false;

    model.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        if (isSoftwareGl) {
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        }

        if (isSoftwareGl && mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat) => {
            if ('transmission' in mat && (mat as THREE.MeshPhysicalMaterial).transmission > 0) {
              const physMat = mat as THREE.MeshPhysicalMaterial;
              physMat.transmission = 0;
              physMat.transparent = true;
              physMat.opacity = 0.42;
              physMat.needsUpdate = true;
            }
          });
        }
      }

      const name = node.name || '';
      const isWheelOrTireOrRim = /(Wheel|Tire|Rim|Skis)/i.test(name);
      if (!isWheelOrTireOrRim) return;

      wheelBox.expandByObject(node);
      hasWheelBounds = true;

      // Do not rotate stationary tank treads or snowmobile skis
      if (/(WheelTr|Skis)/i.test(name)) return;

      if (
        /(_FL_|_FR_|_FWheel_|_Front_Wheel_|_Wheel_Front_|_Wheels_Front_|_Front_Tire_|_Front_Rim_|_LWheel_[123]_|_RWheel_[123]_)/i.test(
          name
        )
      ) {
        frontWheels.push({ node, baseY: node.position.y });
      } else if (
        /(_RL_|_RR_|_RWheel_|_Rear_Wheel_|_Wheel_Rear_|_Wheels_Rear_|_Wheels_Mid_|_Rear_Tire_|_Rear_Rim_|_LWheel_[456]_|_RWheel_[456]_)/i.test(
          name
        )
      ) {
        rearWheels.push({ node, baseY: node.position.y });
      }
    });

    const overallBox = new THREE.Box3().setFromObject(orientGroup);
    const tireBottomY = hasWheelBounds ? wheelBox.min.y : overallBox.min.y;

    const rearR = vehicle.rearWheelRadius ?? vehicle.wheelRadius;
    const avgR = (vehicle.wheelRadius + rearR) * 0.5;
    const restingChassisAboveGround = avgR + vehicle.suspensionRest * 0.85;
    orientGroup.position.y = -restingChassisAboveGround - tireBottomY;

    const flameGeo = new THREE.ConeGeometry(0.24, 1.15, 10);
    flameGeo.rotateZ(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const boostFlame = new THREE.Mesh(flameGeo, flameMat);
    boostFlame.position.set(-vehicle.wheelBase * 0.72 - 0.3, -restingChassisAboveGround + 0.45, 0);
    boostFlame.visible = false;
    root.add(boostFlame);

    return {
      root,
      frontWheels,
      rearWheels,
      boostFlame,
      dispose: () => {
        flameGeo.dispose();
        flameMat.dispose();
      },
    };
  }
}

export const glbAssets = new GlbAssetManager();
