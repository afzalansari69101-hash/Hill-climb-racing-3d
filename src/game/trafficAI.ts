import * as THREE from 'three';
import { getTerrainSlopeAndNormal } from './levels';
import { applyCollisionDamage, PhysicsState } from './physics';
import { LevelConfig, VehicleConfig } from './types';

interface NpcUnit {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.Mesh[];
  x: number;
  z: number;
  speed: number; // + rightbound, - oncoming
  dirSign: 1 | -1;
  wheelRot: number;
  honked: boolean;
}

interface RoadHazard {
  group: THREE.Group;
  x: number;
  hit: boolean;
  hitTimer: number;
}

export interface TrafficUpdateResult {
  hazardHit: boolean;
  hazardCrash: boolean;
  hazardX: number;
  hazardY: number;
  hornTriggered: boolean;
}

const NPC_COLORS = [0x0ea5e9, 0x22c55e, 0xeab308, 0xf97316];

export class TrafficManager3D {
  public root = new THREE.Group();
  private npcs: NpcUnit[] = [];
  private hazards: RoadHazard[] = [];
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private headLightMat: THREE.MeshStandardMaterial;

  constructor(initialPlayerX: number, level: LevelConfig) {
    // Shared Geometries (Mobile & Android friendly pooling)
    const bodyGeo = new THREE.BoxGeometry(2.3, 0.62, 1.15);
    const cabinGeo = new THREE.BoxGeometry(1.15, 0.5, 1.02);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const lightGeo = new THREE.BoxGeometry(0.1, 0.14, 0.22);
    const barrelGeo = new THREE.CylinderGeometry(0.34, 0.36, 0.72, 10);
    const stripeGeo = new THREE.CylinderGeometry(0.355, 0.355, 0.16, 10);

    this.sharedGeos.push(bodyGeo, cabinGeo, wheelGeo, lightGeo, barrelGeo, stripeGeo);

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.7,
    });
    this.headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.4,
    });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55, metalness: 0.25 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0x854d0e,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });

    this.sharedMats.push(tireMat, glassMat, tailMat, this.headLightMat, barrelMat, stripeMat);

    // Build 4 pooled AI traffic cars on flanking lanes (never blocks z=0 player climb unfairly)
    for (let i = 0; i < 4; i++) {
      const carColorMat = new THREE.MeshStandardMaterial({
        color: NPC_COLORS[i % NPC_COLORS.length],
        roughness: 0.35,
        metalness: 0.35,
      });
      this.sharedMats.push(carColorMat);

      const group = new THREE.Group();
      const chassis = new THREE.Mesh(bodyGeo, carColorMat);
      chassis.position.y = 0.52;
      chassis.castShadow = true;

      const cabin = new THREE.Mesh(cabinGeo, glassMat);
      cabin.position.set(-0.08, 1.02, 0);
      cabin.castShadow = true;

      group.add(chassis, cabin);

      const wheels: THREE.Mesh[] = [];
      const wheelCoords: [number, number][] = [
        [0.75, 0.58],
        [0.75, -0.58],
        [-0.75, 0.58],
        [-0.75, -0.58],
      ];
      for (const [wx, wz] of wheelCoords) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        group.add(w);
        wheels.push(w);
      }

      const headlights: THREE.Mesh[] = [];
      for (const lz of [-0.36, 0.36]) {
        const hl = new THREE.Mesh(lightGeo, this.headLightMat);
        hl.position.set(1.14, 0.56, lz);
        group.add(hl);
        headlights.push(hl);

        const tl = new THREE.Mesh(lightGeo, tailMat);
        tl.position.set(-1.14, 0.56, lz);
        group.add(tl);
      }

      const isOncoming = i % 2 === 0;
      const dirSign: 1 | -1 = isOncoming ? -1 : 1;
      group.rotation.y = dirSign === -1 ? Math.PI : 0;

      const npc: NpcUnit = {
        group,
        wheels,
        headlights,
        x: initialPlayerX + 42 + i * 38,
        z: isOncoming ? -1.65 : 1.65,
        speed: dirSign * (6.5 + (i % 3) * 1.6),
        dirSign,
        wheelRot: 0,
        honked: false,
      };
      this.syncNpcTransform(npc, level);
      this.root.add(group);
      this.npcs.push(npc);
    }

    // Build 3 pooled jumpable / smashable track hazard cones/barrels in main lane (z=0)
    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      const barrel = new THREE.Mesh(barrelGeo, barrelMat);
      barrel.position.y = 0.36;
      barrel.castShadow = true;
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 0.42;
      group.add(barrel, stripe);

      const hx = initialPlayerX + 95 + i * 115;
      const surf = getTerrainSlopeAndNormal(hx, level);
      group.position.set(hx, surf.height, 0);
      this.root.add(group);
      this.hazards.push({
        group,
        x: hx,
        hit: false,
        hitTimer: 0,
      });
    }
  }

  private syncNpcTransform(npc: NpcUnit, level: LevelConfig) {
    const surf = getTerrainSlopeAndNormal(npc.x, level);
    const slopeAngle = Math.atan2(surf.ty, surf.tx);
    npc.group.position.set(npc.x, surf.height + 0.02, npc.z);
    npc.group.rotation.z = npc.dirSign === 1 ? slopeAngle : -slopeAngle;
  }

  public update(
    dt: number,
    phys: PhysicsState,
    vehicle: VehicleConfig,
    level: LevelConfig,
    isNight: boolean
  ): TrafficUpdateResult {
    const res: TrafficUpdateResult = {
      hazardHit: false,
      hazardCrash: false,
      hazardX: 0,
      hazardY: 0,
      hornTriggered: false,
    };

    // Brighten NPC headlights at dusk / night
    this.headLightMat.emissiveIntensity = isNight ? 2.4 : 0.4;

    const trafficPaceMult = level.id === 'highway' ? 1.35 : level.id === 'village_road' ? 1.15 : 1.0;

    // Move & recycle NPC traffic vehicles along flanking mountain lanes
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.x += npc.speed * trafficPaceMult * dt;
      npc.wheelRot -= (Math.abs(npc.speed * trafficPaceMult) / 0.32) * dt;
      for (const w of npc.wheels) {
        w.rotation.z = npc.wheelRot;
      }

      // Recycle behind or far ahead of player
      if (npc.x < phys.x - 42) {
        npc.x = phys.x + 88 + i * 16;
        npc.honked = false;
      } else if (npc.x > phys.x + 150) {
        npc.x = phys.x + 65 + i * 14;
        npc.honked = false;
      }

      // Play NPC horn once when an oncoming vehicle passes near the player
      const dist = Math.abs(npc.x - phys.x);
      if (!npc.honked && npc.dirSign === -1 && dist < 8 && Math.abs(phys.vx) > 5) {
        npc.honked = true;
        res.hornTriggered = true;
      }

      this.syncNpcTransform(npc, level);
    }

    // Update jumpable main-lane hazards & check physical collisions
    const hitRadiusX = vehicle.wheelBase * 0.46 + 0.38;
    for (let i = 0; i < this.hazards.length; i++) {
      const hz = this.hazards[i];
      if (hz.hit) {
        hz.hitTimer += dt;
        hz.group.position.y += 5.5 * dt;
        hz.group.rotation.z += 7.5 * dt;
        hz.group.scale.setScalar(Math.max(0.01, 1 - hz.hitTimer * 1.8));
        if (hz.hitTimer > 0.55) {
          hz.hit = false;
          hz.hitTimer = 0;
          hz.group.scale.setScalar(1);
          hz.group.rotation.z = 0;
          hz.x = phys.x + 115 + i * 90;
          const surf = getTerrainSlopeAndNormal(hz.x, level);
          hz.group.position.set(hz.x, surf.height, 0);
        }
        continue;
      }

      if (hz.x < phys.x - 32) {
        hz.x = phys.x + 110 + i * 85;
        const surf = getTerrainSlopeAndNormal(hz.x, level);
        hz.group.position.set(hz.x, surf.height, 0);
      }

      const dx = Math.abs(hz.x - phys.x);
      const dy = phys.y - hz.group.position.y;
      if (dx < hitRadiusX && dy < 0.95 + vehicle.wheelRadius && dy > -0.6) {
        hz.hit = true;
        hz.hitTimer = 0;
        // Monster truck & tank plow through with minimal damage
        const baseDmg = vehicle.id === 'tank' || vehicle.id === 'monster' ? 6 : 14;
        const crashed = applyCollisionDamage(phys, baseDmg, -2.5, 2.6, 1.1);
        res.hazardHit = true;
        res.hazardCrash = crashed;
        res.hazardX = hz.x;
        res.hazardY = hz.group.position.y + 0.45;
      }
    }

    return res;
  }

  public dispose() {
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
  }
}
