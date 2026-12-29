import { getTerrainHeight, getTerrainSlopeAndNormal } from './levels';
import { getUpgradedVehicleStats } from './vehicles';
import { GameMode, LevelConfig, StuntEvent, VehicleConfig, VehicleUpgrades } from './types';

export const CHECKPOINT_INTERVAL_M = 200;

export interface CollectibleItem {
  id: number;
  x: number;
  y: number;
  type: 'coin5' | 'coin25' | 'coin100' | 'fuel' | 'nitro' | 'repair';
  collected: boolean;
}

export interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pitch: number; // radians (0 = level, + = nose up / wheelie, - = nose down)
  angularVel: number;
  wheelRotFront: number;
  wheelRotRear: number;
  frontWheelOffset: number; // suspension travel
  rearWheelOffset: number;
  frontGrounded: boolean;
  rearGrounded: boolean;
  fuel: number; // 0..100
  health: number; // 0..100
  boost: number; // 0..100
  boosting: boolean;
  rpmRatio: number; // 0..1
  distance: number; // max X reached in meters
  runCoins: number;
  runStunts: number;
  airTime: number;
  airPitchAccum: number;
  wheelieTime: number;
  stuntCounter: number;
  nextMilestone: number;
  lastCheckpointX: number;
  nextCheckpointX: number;
  checkpointsReached: number;
  timeRemaining: number | null;
  damageCooldown: number;
  crashed: boolean;
  outOfFuel: boolean;
  timeUp: boolean;
  outOfFuelTimer: number;
  upsideDownTimer: number;
  latestStunt: StuntEvent | null;
  lastLandingImpact: number;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  boost: boolean;
}

export function createInitialPhysicsState(
  level: LevelConfig,
  vehicle: VehicleConfig,
  gameMode: GameMode = 'climb'
): PhysicsState {
  const startX = 4;
  const startGroundY = getTerrainHeight(startX, level);
  const rearR = vehicle.rearWheelRadius ?? vehicle.wheelRadius;
  const avgR = (vehicle.wheelRadius + rearR) * 0.5;
  return {
    x: startX,
    y: startGroundY + avgR + vehicle.suspensionRest * 0.85,
    vx: 0,
    vy: 0,
    pitch: 0,
    angularVel: 0,
    wheelRotFront: 0,
    wheelRotRear: 0,
    frontWheelOffset: -vehicle.suspensionRest * 0.85,
    rearWheelOffset: -vehicle.suspensionRest * 0.85,
    frontGrounded: true,
    rearGrounded: true,
    fuel: 100,
    health: 100,
    boost: 60,
    boosting: false,
    rpmRatio: 0.12,
    distance: 0,
    runCoins: 0,
    runStunts: 0,
    airTime: 0,
    airPitchAccum: 0,
    wheelieTime: 0,
    stuntCounter: 0,
    nextMilestone: 250,
    lastCheckpointX: startX,
    nextCheckpointX: startX + CHECKPOINT_INTERVAL_M,
    checkpointsReached: 0,
    timeRemaining: gameMode === 'time_trial' ? 75 : null,
    damageCooldown: 0,
    crashed: false,
    outOfFuel: false,
    timeUp: false,
    outOfFuelTimer: 0,
    upsideDownTimer: 0,
    latestStunt: null,
    lastLandingImpact: 0,
  };
}

export function respawnAtCheckpoint(
  state: PhysicsState,
  level: LevelConfig,
  vehicle: VehicleConfig
): void {
  const spawnX = Math.max(4, state.lastCheckpointX);
  const surf = getTerrainSlopeAndNormal(spawnX, level);
  const rearR = vehicle.rearWheelRadius ?? vehicle.wheelRadius;
  const avgR = (vehicle.wheelRadius + rearR) * 0.5;

  state.x = spawnX;
  state.y = surf.height + avgR + vehicle.suspensionRest * 0.9;
  state.vx = 0;
  state.vy = 0;
  state.pitch = Math.atan2(surf.ty, surf.tx) * 0.5;
  state.angularVel = 0;
  state.crashed = false;
  state.outOfFuel = false;
  state.timeUp = false;
  state.upsideDownTimer = 0;
  state.outOfFuelTimer = 0;
  state.airTime = 0;
  state.airPitchAccum = 0;
  state.health = Math.max(state.health, 75);
  state.fuel = Math.max(state.fuel, 60);
  state.damageCooldown = 1.4;
  if (state.timeRemaining !== null && state.timeRemaining < 12) {
    state.timeRemaining = 15;
  }
}

export function applyCollisionDamage(
  state: PhysicsState,
  damage: number,
  knockVx: number,
  knockVy: number,
  pitchKick = 0
): boolean {
  if (state.crashed || state.outOfFuel || state.timeUp || state.damageCooldown > 0) {
    return false;
  }
  state.health = Math.max(0, state.health - damage);
  state.vx = Math.max(-8, state.vx * 0.58 + knockVx);
  state.vy += knockVy;
  state.angularVel += pitchKick;
  state.damageCooldown = 0.75;
  if (state.health <= 0) {
    state.crashed = true;
    return true;
  }
  return false;
}

export function generateTrackCollectibles(
  fromX: number,
  toX: number,
  level: LevelConfig,
  nextIdRef: { current: number },
  nextFuelXRef: { current: number }
): CollectibleItem[] {
  const items: CollectibleItem[] = [];
  let cursor = Math.max(16, Math.ceil(fromX / 12) * 12);

  while (cursor < toX) {
    // Fuel tank spawns regularly along the route
    if (cursor >= nextFuelXRef.current) {
      const h = getTerrainHeight(cursor, level);
      items.push({
        id: nextIdRef.current++,
        x: cursor,
        y: h + 0.58,
        type: 'fuel',
        collected: false,
      });
      const extraSpacing = Math.min(28, cursor * 0.015);
      nextFuelXRef.current = cursor + 82 + extraSpacing;
      cursor += 10;
      continue;
    }

    // Periodic Repair Kit pickup
    if (Math.floor(cursor / 12) % 13 === 8) {
      const h = getTerrainHeight(cursor, level);
      items.push({
        id: nextIdRef.current++,
        x: cursor,
        y: h + 0.65,
        type: 'repair',
        collected: false,
      });
      cursor += 12;
      continue;
    }

    // Periodic Nitro Bottle pickup between fuel cans
    if (Math.floor(cursor / 12) % 9 === 5) {
      const h = getTerrainHeight(cursor, level);
      items.push({
        id: nextIdRef.current++,
        x: cursor,
        y: h + 0.62,
        type: 'nitro',
        collected: false,
      });
      cursor += 14;
      continue;
    }

    // Coin clusters on hill crests and arcs
    const arcCount = 3 + (Math.floor(cursor / 37) % 3);
    const highValue = Math.floor(cursor / 110) % 4 === 2;
    for (let i = 0; i < arcCount; i++) {
      const cx = cursor + i * 2.5;
      if (cx >= toX) break;
      const groundH = getTerrainHeight(cx, level);
      const lift = Math.sin((i / Math.max(1, arcCount - 1)) * Math.PI) * 1.1;
      const type =
        i === Math.floor(arcCount / 2) && highValue
          ? cx > 400
            ? 'coin100'
            : 'coin25'
          : 'coin5';
      items.push({
        id: nextIdRef.current++,
        x: cx,
        y: groundH + 0.72 + lift,
        type,
        collected: false,
      });
    }

    cursor += 20 + (Math.floor(cursor * 0.31) % 10);
  }

  return items;
}

export interface StepResult {
  collectedCoins: number;
  collectedFuel: boolean;
  collectedNitro: boolean;
  collectedRepair: boolean;
  checkpointReached: boolean;
  stuntTriggered: StuntEvent | null;
  landingForce: number;
  damageTaken: number;
  tireSlip: number;
  crashedNow: boolean;
  outOfFuelNow: boolean;
  timeUpNow: boolean;
}

export function stepVehiclePhysics(
  state: PhysicsState,
  input: InputState,
  dt: number,
  level: LevelConfig,
  vehicle: VehicleConfig,
  upgrades: VehicleUpgrades,
  collectibles: CollectibleItem[],
  weatherGripMult = 1.0,
  gameMode: GameMode = 'climb'
): StepResult {
  const result: StepResult = {
    collectedCoins: 0,
    collectedFuel: false,
    collectedNitro: false,
    collectedRepair: false,
    checkpointReached: false,
    stuntTriggered: null,
    landingForce: 0,
    damageTaken: 0,
    tireSlip: 0,
    crashedNow: false,
    outOfFuelNow: false,
    timeUpNow: false,
  };

  if (state.crashed || state.outOfFuel || state.timeUp) {
    return result;
  }

  if (state.damageCooldown > 0) {
    state.damageCooldown = Math.max(0, state.damageCooldown - dt);
  }

  if (gameMode === 'time_trial' && state.timeRemaining !== null) {
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      state.timeUp = true;
      result.timeUpNow = true;
      return result;
    }
  }

  const stats = getUpgradedVehicleStats(vehicle, upgrades);
  const substeps = 4;
  const subDt = Math.min(dt, 0.05) / substeps;

  const frontR = vehicle.wheelRadius;
  const rearR = vehicle.rearWheelRadius ?? vehicle.wheelRadius;
  const halfBase = vehicle.wheelBase * 0.5;

  const hasFuel = gameMode === 'explore' || state.fuel > 0;
  const activeGas = input.gas && hasFuel;
  const activeBrake = input.brake && hasFuel;
  const activeBoost = input.boost && hasFuel && state.boost > 2;
  state.boosting = activeBoost;

  if (activeBoost) {
    state.boost = Math.max(0, state.boost - 34 * dt);
  } else {
    state.boost = Math.min(100, state.boost + 3.5 * dt);
  }

  // Fuel consumption (Explore mode has infinite fuel)
  if (gameMode === 'explore') {
    state.fuel = 100;
  } else if (state.fuel > 0) {
    const throttleBurn = activeGas || activeBrake ? 1.32 : 0.72;
    const drainPerSec = (100 / stats.fuelCapacitySec) * level.fuelDrainMult * throttleBurn;
    state.fuel = Math.max(0, state.fuel - drainPerSec * dt);
  }

  const wasAirborne = !state.frontGrounded && !state.rearGrounded;
  let maxLandingStep = 0;

  for (let s = 0; s < substeps; s++) {
    const cosP = Math.cos(state.pitch);
    const sinP = Math.sin(state.pitch);

    // Front & rear axle mount points in world space (chassis center = state.x, state.y)
    const frontAxleX = state.x + cosP * halfBase;
    const frontAxleY = state.y + sinP * halfBase;
    const rearAxleX = state.x - cosP * halfBase;
    const rearAxleY = state.y - sinP * halfBase;

    const frontSurf = getTerrainSlopeAndNormal(frontAxleX, level);
    const rearSurf = getTerrainSlopeAndNormal(rearAxleX, level);

    // Velocity at front and rear axle mounts (v + omega x r)
    const frontVy = state.vy + state.angularVel * halfBase * cosP;
    const frontVx = state.vx - state.angularVel * halfBase * sinP;
    const rearVy = state.vy - state.angularVel * halfBase * cosP;
    const rearVx = state.vx + state.angularVel * halfBase * sinP;

    // Height of axle center above terrain surface along Y
    const frontTargetAxleY = frontSurf.height + frontR;
    const rearTargetAxleY = rearSurf.height + rearR;

    const frontDist = frontAxleY - frontTargetAxleY;
    const rearDist = rearAxleY - rearTargetAxleY;

    const rest = vehicle.suspensionRest;
    const frontComp = Math.max(0, rest - frontDist);
    const rearComp = Math.max(0, rest - rearDist);

    state.frontGrounded = frontComp > 0.001;
    state.rearGrounded = rearComp > 0.001;

    // Visual suspension offset (0 = fully extended, negative = compressed)
    state.frontWheelOffset = Math.max(-rest * 0.9, Math.min(0, frontTargetAxleY - frontAxleY));
    state.rearWheelOffset = Math.max(-rest * 0.9, Math.min(0, rearTargetAxleY - rearAxleY));

    let fx = 0;
    let fy = -level.gravity; // acceleration (mass-normalized)
    let torque = 0;

    // Suspension normal forces + drive traction
    const effGrip = level.grip * stats.gripMult * weatherGripMult;

    if (state.frontGrounded) {
      const kForce = frontComp * stats.suspensionStiffness - frontVy * stats.suspensionDamping;
      const nForce = Math.max(0, kForce);
      fx += frontSurf.nx * nForce;
      fy += frontSurf.ny * nForce;

      // Hard bottom-out safety clamp so wheels never tunnel deep underground
      if (frontDist < -0.18) {
        state.y += (-0.18 - frontDist) * 0.65;
        if (state.vy < 0) {
          maxLandingStep = Math.max(maxLandingStep, -state.vy);
          state.vy *= 0.2;
        }
      }

      // Torque from front lever arm
      const rx = frontAxleX - state.x;
      const ry = frontAxleY - state.y;
      torque += rx * (frontSurf.ny * nForce) - ry * (frontSurf.nx * nForce);

      // Front wheel drive & braking along tangent
      const tanSpeed = frontVx * frontSurf.tx + frontVy * frontSurf.ty;
      let driveAccel = 0;
      if (activeGas && vehicle.awd) {
        const speedRatio = Math.max(0, 1 - tanSpeed / stats.topSpeed);
        driveAccel += stats.engineTorque * 0.48 * (0.35 + 0.65 * speedRatio) * effGrip;
      }
      if (activeBrake) {
        if (tanSpeed > 0.6) {
          driveAccel -= stats.engineTorque * 0.62 * effGrip;
        } else if (tanSpeed > -9) {
          driveAccel -= stats.engineTorque * 0.35 * effGrip;
        }
      }
      // Rolling drag
      driveAccel -= tanSpeed * (level.rollingDrag * 18);

      fx += frontSurf.tx * driveAccel;
      fy += frontSurf.ty * driveAccel;
    }

    if (state.rearGrounded) {
      const kForce = rearComp * stats.suspensionStiffness - rearVy * stats.suspensionDamping;
      const nForce = Math.max(0, kForce);
      fx += rearSurf.nx * nForce;
      fy += rearSurf.ny * nForce;

      if (rearDist < -0.18) {
        state.y += (-0.18 - rearDist) * 0.65;
        if (state.vy < 0) {
          maxLandingStep = Math.max(maxLandingStep, -state.vy);
          state.vy *= 0.2;
        }
      }

      const rx = rearAxleX - state.x;
      const ry = rearAxleY - state.y;
      torque += rx * (rearSurf.ny * nForce) - ry * (rearSurf.nx * nForce);

      const tanSpeed = rearVx * rearSurf.tx + rearVy * rearSurf.ty;
      let driveAccel = 0;
      if (activeGas) {
        const rearShare = vehicle.awd ? 0.62 : 1.0;
        const speedRatio = Math.max(0, 1 - tanSpeed / stats.topSpeed);
        driveAccel += stats.engineTorque * rearShare * (0.35 + 0.65 * speedRatio) * effGrip;
        // Authentic wheelie kick on high torque
        torque += stats.engineTorque * 0.042;
      }
      if (activeBrake) {
        if (tanSpeed > 0.6) {
          driveAccel -= stats.engineTorque * 0.58 * effGrip;
        } else if (tanSpeed > -9) {
          driveAccel -= stats.engineTorque * 0.42 * effGrip;
        }
      }
      driveAccel -= tanSpeed * (level.rollingDrag * 18);

      fx += rearSurf.tx * driveAccel;
      fy += rearSurf.ty * driveAccel;
    }

    // Nitro Boost thrust forward along chassis direction
    if (activeBoost) {
      fx += cosP * stats.boostPower;
      fy += sinP * stats.boostPower * 0.4;
      if (state.rearGrounded && !state.frontGrounded) {
        torque += 0.6;
      }
    }

    // Mid-air pitch control (Gas pitches nose UP / Backflip, Brake pitches nose DOWN / Frontflip)
    const isAirborne = !state.frontGrounded && !state.rearGrounded;
    if (isAirborne) {
      if (input.gas) {
        torque += stats.airTorque * 1.45;
      }
      if (input.brake) {
        torque -= stats.airTorque * 1.45;
      }
      // Subtle aerodynamic drag
      state.angularVel *= 1 - 0.85 * subDt;
    } else {
      // Ground rotational damping
      state.angularVel *= 1 - 2.6 * subDt;
    }

    // Gentle speed cap & air drag
    fx -= state.vx * Math.abs(state.vx) * 0.0028;
    fy -= state.vy * Math.abs(state.vy) * 0.0018;

    // Integrate linear & angular motion
    state.vx += fx * subDt;
    state.vy += fy * subDt;
    state.x += state.vx * subDt;
    state.y += state.vy * subDt;

    // Keep player from reversing behind start barrier
    if (state.x < 1.8) {
      state.x = 1.8;
      if (state.vx < 0) state.vx = 0;
    }

    // Rotational inertia scale
    const inertiaFactor = vehicle.wheelCount === 2 ? 0.82 : vehicle.id === 'tank' ? 0.45 : 0.62;
    state.angularVel += torque * inertiaFactor * subDt;
    state.angularVel = Math.max(-7.5, Math.min(7.5, state.angularVel));
    state.pitch += state.angularVel * subDt;

    // Roof / Driver Head crash check against terrain!
    const roofOffset = vehicle.roofHeight - vehicle.chassisHeight * 0.4;
    const headX = state.x - Math.sin(state.pitch) * roofOffset;
    const headY = state.y + Math.cos(state.pitch) * roofOffset;
    const headGroundY = getTerrainHeight(headX, level);

    // Check upside-down orientation (cos(pitch) < 0.05) AND head contact with ground
    if (headY < headGroundY + 0.16 && Math.cos(state.pitch) < 0.15) {
      // Tank has armored cupola tolerance unless deeply upside down
      const armorAllowance = vehicle.id === 'tank' ? -0.35 : 0.15;
      if (Math.cos(state.pitch) < armorAllowance) {
        state.crashed = true;
        result.crashedNow = true;
        state.vx *= 0.2;
        state.vy = 0;
        break;
      }
    }
  }

  // Landing impact check & chassis damage
  if (wasAirborne && (state.frontGrounded || state.rearGrounded)) {
    result.landingForce = Math.max(maxLandingStep, Math.abs(state.vy));
    state.lastLandingImpact = result.landingForce;
    if (result.landingForce > 9.5 && state.damageCooldown <= 0) {
      const armorMitigation = 1 - (upgrades.suspension - 1) * 0.08;
      const dmg = Math.min(28, (result.landingForce - 9.5) * 3.1 * armorMitigation);
      state.health = Math.max(0, state.health - dmg);
      result.damageTaken = dmg;
      state.damageCooldown = 0.45;
      if (state.health <= 0) {
        state.crashed = true;
        result.crashedNow = true;
      }
    }
  }

  // Compute tire slip intensity (0..1) for procedural tire screeching & skid dust
  const anyGrounded = state.frontGrounded || state.rearGrounded;
  let slip = 0;
  if (anyGrounded) {
    const absVx = Math.abs(state.vx);
    // Hard braking skid
    if (activeBrake && state.vx > 3.2) {
      slip = Math.max(slip, Math.min(1, (state.vx - 2.5) / 14));
    }
    // Hard acceleration wheelspin on low grip / uphill climbs / boost launch
    const effectiveTraction = level.grip * stats.gripMult * weatherGripMult;
    if (activeGas && state.rearGrounded && absVx > 1.2) {
      const spinThreshold = effectiveTraction < 0.95 ? 0.65 : 0.3;
      if (absVx < stats.topSpeed * spinThreshold && (effectiveTraction < 0.95 || activeBoost)) {
        slip = Math.max(slip, Math.min(0.85, (1.15 - effectiveTraction) * 1.4 + (activeBoost ? 0.35 : 0.15)));
      }
    }
    // Hard impact tire scrub
    if (result.landingForce > 3.5) {
      slip = Math.max(slip, Math.min(0.95, result.landingForce * 0.1));
    }
  }
  result.tireSlip = slip;

  // Wheel spin visual rotation
  const targetWheelSpeed =
    activeGas && !state.rearGrounded && !state.frontGrounded
      ? stats.topSpeed * 0.85
      : state.vx;
  state.wheelRotFront -= (targetWheelSpeed / frontR) * dt;
  state.wheelRotRear -= (targetWheelSpeed / rearR) * dt;

  // RPM indicator
  const speedRatio = Math.min(1, Math.abs(state.vx) / stats.topSpeed);
  const targetRpm = activeGas
    ? 0.35 + speedRatio * 0.6 + (activeBoost ? 0.1 : 0)
    : 0.12 + speedRatio * 0.35;
  state.rpmRatio += (Math.min(1, targetRpm) - state.rpmRatio) * Math.min(1, dt * 8);

  // Max distance & milestone bonuses
  if (state.x - 4 > state.distance) {
    state.distance = state.x - 4;
  }

  // 200m Checkpoints (Respawn anchor + Time Trial +15s + Bonus Coins)
  if (state.x >= state.nextCheckpointX) {
    state.lastCheckpointX = state.nextCheckpointX;
    state.checkpointsReached += 1;
    state.nextCheckpointX += CHECKPOINT_INTERVAL_M;
    result.checkpointReached = true;
    const cpBonus = 60;
    state.runCoins += cpBonus;
    if (state.timeRemaining !== null) {
      state.timeRemaining += 15;
    }
    const stunt: StuntEvent = {
      id: ++state.stuntCounter,
      label: state.timeRemaining !== null ? 'Checkpoint +15s' : `Checkpoint ${Math.round(state.lastCheckpointX - 4)}m`,
      bonusCoins: cpBonus,
    };
    state.latestStunt = stunt;
    result.stuntTriggered = stunt;
  }

  if (state.distance >= state.nextMilestone) {
    const bonus = Math.min(500, Math.round(state.nextMilestone * 0.35));
    state.runCoins += bonus;
    const stunt: StuntEvent = {
      id: ++state.stuntCounter,
      label: `${state.nextMilestone}m Milestone`,
      bonusCoins: bonus,
    };
    state.latestStunt = stunt;
    result.stuntTriggered = stunt;
    state.nextMilestone += 250;
  }

  // Stunt tracking: Flips & Big Air
  const isAirborneNow = !state.frontGrounded && !state.rearGrounded;
  if (isAirborneNow) {
    state.airTime += dt;
    state.airPitchAccum += state.angularVel * dt;

    // Check full flip (315 deg threshold feels crisp and rewarding)
    const flipRad = Math.PI * 1.75;
    if (state.airPitchAccum >= flipRad) {
      state.airPitchAccum -= Math.PI * 2;
      const bonus = 250;
      state.runCoins += bonus;
      state.runStunts += 1;
      state.boost = Math.min(100, state.boost + 32);
      const stunt: StuntEvent = {
        id: ++state.stuntCounter,
        label: 'Backflip',
        bonusCoins: bonus,
      };
      state.latestStunt = stunt;
      result.stuntTriggered = stunt;
    } else if (state.airPitchAccum <= -flipRad) {
      state.airPitchAccum += Math.PI * 2;
      const bonus = 250;
      state.runCoins += bonus;
      state.runStunts += 1;
      state.boost = Math.min(100, state.boost + 32);
      const stunt: StuntEvent = {
        id: ++state.stuntCounter,
        label: 'Frontflip',
        bonusCoins: bonus,
      };
      state.latestStunt = stunt;
      result.stuntTriggered = stunt;
    }
  } else {
    if (state.airTime > 1.15) {
      const bonus = Math.min(200, Math.round(state.airTime * 75));
      state.runCoins += bonus;
      state.runStunts += 1;
      state.boost = Math.min(100, state.boost + 18);
      const stunt: StuntEvent = {
        id: ++state.stuntCounter,
        label: `Big Air ${state.airTime.toFixed(1)}s`,
        bonusCoins: bonus,
      };
      state.latestStunt = stunt;
      result.stuntTriggered = stunt;
    }
    state.airTime = 0;
    state.airPitchAccum = 0;
  }

  // Wheelie bonus
  if (state.rearGrounded && !state.frontGrounded && state.vx > 3.5) {
    state.wheelieTime += dt;
    if (state.wheelieTime > 1.4) {
      state.wheelieTime = 0;
      const bonus = 60;
      state.runCoins += bonus;
      state.runStunts += 1;
      state.boost = Math.min(100, state.boost + 12);
      const stunt: StuntEvent = {
        id: ++state.stuntCounter,
        label: 'Wheelie',
        bonusCoins: bonus,
      };
      state.latestStunt = stunt;
      result.stuntTriggered = stunt;
    }
  } else {
    state.wheelieTime = 0;
  }

  // Upside-down stuck check (if pinned without moving)
  if (Math.cos(state.pitch) < -0.45 && Math.hypot(state.vx, state.vy) < 1.2) {
    state.upsideDownTimer += dt;
    if (state.upsideDownTimer > 1.2) {
      state.crashed = true;
      result.crashedNow = true;
    }
  } else {
    state.upsideDownTimer = 0;
  }

  // Out of fuel stop check (ignored in Explore mode)
  if (gameMode !== 'explore' && state.fuel <= 0 && Math.abs(state.vx) < 0.75 && !isAirborneNow) {
    state.outOfFuelTimer += dt;
    if (state.outOfFuelTimer > 1.5) {
      state.outOfFuel = true;
      result.outOfFuelNow = true;
    }
  } else {
    state.outOfFuelTimer = 0;
  }

  // Collectibles pickup check
  const pickupRadiusX = vehicle.wheelBase * 0.68 + 0.55;
  const pickupRadiusY = 1.45;
  for (let i = 0; i < collectibles.length; i++) {
    const item = collectibles[i];
    if (item.collected) continue;
    if (Math.abs(item.x - state.x) < pickupRadiusX && Math.abs(item.y - state.y) < pickupRadiusY) {
      item.collected = true;
      if (item.type === 'fuel') {
        state.fuel = 100;
        result.collectedFuel = true;
      } else if (item.type === 'repair') {
        state.health = Math.min(100, state.health + 45);
        state.fuel = Math.min(100, state.fuel + 15);
        result.collectedRepair = true;
      } else if (item.type === 'nitro') {
        state.boost = Math.min(100, state.boost + 45);
        result.collectedNitro = true;
      } else {
        const val = item.type === 'coin100' ? 100 : item.type === 'coin25' ? 25 : 5;
        state.runCoins += val;
        state.boost = Math.min(100, state.boost + 3);
        result.collectedCoins += val;
      }
    }
  }

  return result;
}
