import * as THREE from 'three';
import { getTerrainHeight } from './levels';
import { glbAssets, LoadedGlbVehicle } from './modelLoader';
import { LevelConfig, VehicleId } from './types';
import { buildVehicleModel, BuiltVehicleModel } from './vehicleModels';
import { VEHICLE_MAP } from './vehicles';

export interface RemoteRacerOptions {
  vehicleId: VehicleId;
  customPaintColor: string | null;
  label: string;
  isGhost: boolean;
  zOffset: number;
  isSoftwareGl: boolean;
  tireTex: THREE.CanvasTexture;
}

function createNameplateTexture(label: string, isGhost: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark pill badge background for crisp readability over sky and terrain
    ctx.fillStyle = isGhost ? 'rgba(8, 47, 73, 0.86)' : 'rgba(9, 14, 24, 0.86)';
    ctx.strokeStyle = isGhost ? 'rgba(56, 189, 248, 0.9)' : 'rgba(251, 191, 36, 0.9)';
    ctx.lineWidth = 3;

    const x = 8;
    const y = 8;
    const w = canvas.width - 16;
    const h = canvas.height - 16;
    const r = 14;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isGhost ? '#7dd3fc' : '#fef3c7';
    ctx.fillText(label.slice(0, 22), canvas.width / 2, canvas.height / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class RemoteRacerRig {
  public readonly root = new THREE.Group();
  public readonly vehicleId: VehicleId;
  public readonly zOffset: number;
  private readonly isGhost: boolean;

  private glbVehicle: LoadedGlbVehicle | null = null;
  private proceduralVehicle: BuiltVehicleModel | null = null;
  private ghostClonedMaterials: THREE.Material[] = [];
  private nameplateTex: THREE.CanvasTexture;
  private nameplateMat: THREE.SpriteMaterial;
  private nameplateSprite: THREE.Sprite;
  private haloRing: THREE.Mesh | null = null;
  private haloGeo: THREE.RingGeometry | null = null;
  private haloMat: THREE.MeshBasicMaterial | null = null;

  private disposed = false;
  private initializedPose = false;
  private curX = 4;
  private curY = 2;
  private curPitch = 0;
  private curWheelF = 0;
  private curWheelR = 0;
  private targetX = 4;
  private targetY = 2;
  private targetPitch = 0;
  private targetWheelF = 0;
  private targetWheelR = 0;
  private targetBoosting = false;

  constructor(scene: THREE.Scene, opts: RemoteRacerOptions) {
    this.vehicleId = opts.vehicleId;
    this.isGhost = opts.isGhost;
    this.zOffset = opts.zOffset;

    const vehicle = VEHICLE_MAP[opts.vehicleId] ?? VEHICLE_MAP.jeep;

    this.nameplateTex = createNameplateTexture(opts.label, opts.isGhost);
    this.nameplateMat = new THREE.SpriteMaterial({
      map: this.nameplateTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.nameplateSprite = new THREE.Sprite(this.nameplateMat);
    this.nameplateSprite.position.set(0, Math.max(2.1, vehicle.roofHeight + 1.15), 0);
    this.nameplateSprite.scale.set(3.2, 0.72, 1);
    this.root.add(this.nameplateSprite);

    if (opts.isGhost) {
      this.haloGeo = new THREE.RingGeometry(1.1, 1.38, 28);
      this.haloGeo.rotateX(-Math.PI / 2);
      this.haloMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.haloRing = new THREE.Mesh(this.haloGeo, this.haloMat);
      scene.add(this.haloRing);
    }

    this.root.position.set(4, 2, opts.zOffset);
    scene.add(this.root);

    const applyGhostLook = (obj: THREE.Object3D) => {
      if (!opts.isGhost) return;
      const ghostHoloMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.62,
        roughness: 0.25,
        metalness: 0.15,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      });
      this.ghostClonedMaterials.push(ghostHoloMat);
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.castShadow = false;
          m.receiveShadow = false;
          m.renderOrder = 3;
          m.material = ghostHoloMat;
        }
      });
    };

    if (vehicle.glbPath) {
      glbAssets
        .createVehicleInstance(vehicle, opts.isSoftwareGl)
        .then((loaded) => {
          if (this.disposed) {
            loaded.dispose();
            return;
          }
          this.glbVehicle = loaded;
          applyGhostLook(loaded.root);
          this.root.add(loaded.root);
        })
        .catch(() => {
          if (this.disposed) return;
          const built = buildVehicleModel(vehicle, opts.tireTex, opts.customPaintColor);
          this.proceduralVehicle = built;
          applyGhostLook(built.root);
          this.root.add(built.root);
        });
    } else {
      const built = buildVehicleModel(vehicle, opts.tireTex, opts.customPaintColor);
      this.proceduralVehicle = built;
      applyGhostLook(built.root);
      this.root.add(built.root);
      glbAssets
        .createSeatedDriver(vehicle.id === 'motocross', opts.isSoftwareGl)
        .then((driverModel) => {
          if (this.disposed) return;
          driverModel.rotation.x = vehicle.id === 'motocross' ? 0.26 : 0.1;
          applyGhostLook(driverModel);
          built.driverAnchor.add(driverModel);
        })
        .catch(() => undefined);
    }
  }

  public setTargetPose(
    x: number,
    y: number,
    pitch: number,
    wheelFront: number,
    wheelRear: number,
    boosting: boolean,
    snap = false
  ): void {
    this.targetX = x;
    this.targetY = y;
    this.targetPitch = pitch;
    this.targetWheelF = wheelFront;
    this.targetWheelR = wheelRear;
    this.targetBoosting = boosting;

    if (snap || !this.initializedPose) {
      this.initializedPose = true;
      this.curX = x;
      this.curY = y;
      this.curPitch = pitch;
      this.curWheelF = wheelFront;
      this.curWheelR = wheelRear;
    }
  }

  public update(dt: number, elapsed: number, level: LevelConfig, directSnap = false): void {
    if (this.disposed) return;

    if (directSnap) {
      this.curX = this.targetX;
      this.curY = this.targetY;
      this.curPitch = this.targetPitch;
      this.curWheelF = this.targetWheelF;
      this.curWheelR = this.targetWheelR;
    } else {
      const smooth = 16;
      this.curX = THREE.MathUtils.damp(this.curX, this.targetX, smooth, dt);
      this.curY = THREE.MathUtils.damp(this.curY, this.targetY, smooth, dt);
      // Shortest-angle pitch damping
      let pitchDiff = ((this.targetPitch - this.curPitch + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (pitchDiff < -Math.PI) pitchDiff += Math.PI * 2;
      this.curPitch += pitchDiff * (1 - Math.exp(-smooth * dt));
      this.curWheelF = THREE.MathUtils.damp(this.curWheelF, this.targetWheelF, smooth, dt);
      this.curWheelR = THREE.MathUtils.damp(this.curWheelR, this.targetWheelR, smooth, dt);
    }

    this.root.position.set(this.curX, this.curY, this.zOffset);
    this.root.rotation.z = this.curPitch;

    if (this.glbVehicle) {
      for (const fw of this.glbVehicle.frontWheels) {
        fw.node.rotation.x = -this.curWheelF;
      }
      for (const rw of this.glbVehicle.rearWheels) {
        rw.node.rotation.x = -this.curWheelR;
      }
      this.glbVehicle.boostFlame.visible = this.targetBoosting;
      if (this.targetBoosting) {
        this.glbVehicle.boostFlame.scale.x = 0.85 + Math.sin(elapsed * 44) * 0.25;
      }
    } else if (this.proceduralVehicle) {
      for (const fw of this.proceduralVehicle.frontWheels) {
        fw.rotation.z = this.curWheelF;
      }
      for (const rw of this.proceduralVehicle.rearWheels) {
        rw.rotation.z = this.curWheelR;
      }
      for (const mw of this.proceduralVehicle.midWheels) {
        mw.rotation.z = (this.curWheelF + this.curWheelR) * 0.5;
      }
      this.proceduralVehicle.boostFlame.visible = this.targetBoosting;
      if (this.targetBoosting) {
        this.proceduralVehicle.boostFlame.scale.x = 0.85 + Math.sin(elapsed * 44) * 0.25;
      }
    }

    if (this.haloRing && this.isGhost) {
      const groundH = getTerrainHeight(this.curX, level);
      this.haloRing.position.set(this.curX, groundH + 0.06, this.zOffset);
      this.haloRing.rotation.z = elapsed * 1.4;
    }
  }

  public dispose(scene: THREE.Scene): void {
    if (this.disposed) return;
    this.disposed = true;
    scene.remove(this.root);
    if (this.haloRing) scene.remove(this.haloRing);
    this.glbVehicle?.dispose();
    this.proceduralVehicle?.dispose();
    for (const mat of this.ghostClonedMaterials) {
      mat.dispose();
    }
    this.ghostClonedMaterials = [];
    this.nameplateTex.dispose();
    this.nameplateMat.dispose();
    this.haloGeo?.dispose();
    this.haloMat?.dispose();
  }
}
