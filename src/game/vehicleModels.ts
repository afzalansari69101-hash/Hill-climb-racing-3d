import * as THREE from 'three';
import { VehicleConfig } from './types';

export interface BuiltVehicleModel {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  driverAnchor: THREE.Group;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  midWheels: THREE.Group[];
  frontStruts: THREE.Mesh[];
  rearStruts: THREE.Mesh[];
  boostFlame: THREE.Mesh;
  dispose: () => void;
}

function createWheelMesh(
  radius: number,
  width: number,
  rimColor: number,
  tireMat: THREE.Material,
  isTankWheel = false
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire cylinder
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheelGroup.add(tire);

  // Sidewall lug rings (visual rotation indicator)
  const lugMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.9,
    metalness: 0.1,
  });
  const lugCount = isTankWheel ? 6 : 8;
  for (let i = 0; i < lugCount; i++) {
    const angle = (i / lugCount) * Math.PI * 2;
    const lugGeo = new THREE.BoxGeometry(radius * 0.24, radius * 0.16, width + 0.04);
    const lug = new THREE.Mesh(lugGeo, lugMat);
    lug.position.set(Math.cos(angle) * (radius * 0.88), Math.sin(angle) * (radius * 0.88), 0);
    lug.rotation.z = angle;
    wheelGroup.add(lug);
  }

  // Metallic rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.25,
    metalness: 0.85,
  });
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 14);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Center hub nut + spoke bar so wheel spin is clearly readable
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.35,
    metalness: 0.7,
  });
  const spokeGeo = new THREE.BoxGeometry(radius * 0.92, radius * 0.14, width + 0.05);
  const spoke1 = new THREE.Mesh(spokeGeo, spokeMat);
  const spoke2 = new THREE.Mesh(spokeGeo, spokeMat);
  spoke2.rotation.z = Math.PI / 2;
  wheelGroup.add(spoke1, spoke2);

  return wheelGroup;
}

export function buildVehicleModel(
  vehicle: VehicleConfig,
  tireTexture: THREE.Texture,
  overrideBodyColor?: string | null
): BuiltVehicleModel {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const driverAnchor = new THREE.Group();
  // Rotate +PI/2 so +Z-facing GLB driver faces +X track forward
  driverAnchor.rotation.y = Math.PI / 2;
  chassisGroup.add(driverAnchor);
  root.add(chassisGroup);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: overrideBodyColor || vehicle.bodyColor,
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: vehicle.accentColor,
    roughness: 0.35,
    metalness: 0.55,
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.6,
    metalness: 0.45,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.95,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    map: tireTexture,
    color: 0x27272a,
    roughness: 0.88,
    metalness: 0.08,
  });

  const halfBase = vehicle.wheelBase * 0.5;
  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];
  const midWheels: THREE.Group[] = [];
  const frontStruts: THREE.Mesh[] = [];
  const rearStruts: THREE.Mesh[] = [];

  // Build composite chassis per vehicle type (6-12 distinct parts each)
  if (vehicle.id === 'jeep') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.68, 1.48), primaryMat);
    body.position.set(0, 0.25, 0);
    body.castShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 1.38), primaryMat);
    hood.position.set(0.95, 0.45, 0);
    hood.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 1.32), glassMat);
    windshield.position.set(0.38, 0.86, 0);
    windshield.rotation.z = 0.24;

    const rollbarTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.34), darkFrameMat);
    rollbarTop.position.set(-0.42, 1.15, 0);

    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), darkFrameMat);
    postL.position.set(-1.05, 0.82, 0.62);
    const postR = postL.clone();
    postR.position.z = -0.62;

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 1.52), chromeMat);
    bullBar.position.set(1.62, 0.28, 0);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.18), darkFrameMat);
    lightBar.position.set(0.12, 1.24, 0);
    for (const lz of [-0.42, -0.14, 0.14, 0.42]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10), headlightMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(0.18, 1.32, lz);
      chassisGroup.add(pod);
    }

    const spare = createWheelMesh(0.42, 0.26, 0x334155, tireMat);
    spare.position.set(-1.66, 0.45, 0);
    spare.rotation.y = Math.PI / 2;

    driverAnchor.position.set(-0.22, 0.44, 0);
    driverAnchor.scale.setScalar(0.62);

    chassisGroup.add(body, hood, windshield, rollbarTop, postL, postR, bullBar, lightBar, spare);
  } else if (vehicle.id === 'motocross') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.34), darkFrameMat);
    frame.position.set(0, 0.18, 0);
    frame.castShadow = true;

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.42), chromeMat);
    engine.position.set(0.05, -0.02, 0);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, 0.44), primaryMat);
    tank.position.set(0.38, 0.42, 0);
    tank.rotation.z = -0.22;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.36), darkFrameMat);
    seat.position.set(-0.28, 0.38, 0);
    seat.rotation.z = 0.08;

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.95, 10), chromeMat);
    fork.position.set(0.78, 0.22, 0);
    fork.rotation.z = 0.36;

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.24), primaryMat);
    frontFender.position.set(0.95, 0.48, 0);
    frontFender.rotation.z = -0.18;

    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.26), accentMat);
    rearFender.position.set(-0.85, 0.44, 0);
    rearFender.rotation.z = 0.28;

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.8, 10), chromeMat);
    exhaust.rotation.z = Math.PI / 2 - 0.18;
    exhaust.position.set(-0.55, 0.16, 0.22);

    driverAnchor.position.set(-0.2, 0.44, 0);
    driverAnchor.scale.setScalar(0.68);
    driverAnchor.rotation.z = -0.26;

    chassisGroup.add(frame, engine, tank, seat, fork, frontFender, rearFender, exhaust);
  } else if (vehicle.id === 'monster') {
    const subFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 1.3), darkFrameMat);
    subFrame.position.set(0, 0.12, 0);

    const truckBody = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.72, 1.72), primaryMat);
    truckBody.position.set(0, 0.56, 0);
    truckBody.castShadow = true;

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.56), primaryMat);
    cabRoof.position.set(0.15, 1.5, 0);
    cabRoof.castShadow = true;

    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 1.54), primaryMat);
    cabBack.position.set(-0.44, 1.16, 0);
    cabBack.castShadow = true;

    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), primaryMat);
    pillarL.position.set(0.8, 1.18, 0.72);
    pillarL.rotation.z = 0.18;
    const pillarR = pillarL.clone();
    pillarR.position.z = -0.72;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 1.38), glassMat);
    windshield.position.set(0.82, 1.18, 0);
    windshield.rotation.z = 0.18;

    const supercharger = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.52), chromeMat);
    supercharger.position.set(1.22, 1.04, 0);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.16, 1.74), accentMat);
    stripe.position.set(0, 0.58, 0);

    const rollbar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 1.46), chromeMat);
    rollbar.position.set(-0.68, 1.12, 0);

    driverAnchor.position.set(0.16, 0.76, 0);
    driverAnchor.scale.setScalar(0.64);

    chassisGroup.add(
      subFrame,
      truckBody,
      cabRoof,
      cabBack,
      pillarL,
      pillarR,
      windshield,
      supercharger,
      stripe,
      rollbar
    );
  } else if (vehicle.id === 'buggy') {
    const tub = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.36, 1.24), primaryMat);
    tub.position.set(-0.1, 0.15, 0);
    tub.castShadow = true;

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.92), primaryMat);
    nose.position.set(1.02, 0.18, 0);
    nose.rotation.z = -0.14;

    const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), darkFrameMat);
    cageTop.position.set(-0.22, 0.96, 0);

    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 8), darkFrameMat);
    strutF.position.set(0.55, 0.56, 0.52);
    strutF.rotation.z = 0.55;
    const strutFR = strutF.clone();
    strutFR.position.z = -0.52;

    const rearEngine = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 0.96), chromeMat);
    rearEngine.position.set(-1.12, 0.36, 0);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 1.42), accentMat);
    wing.position.set(-1.32, 0.95, 0);
    wing.rotation.z = 0.15;

    driverAnchor.position.set(-0.1, 0.3, 0);
    driverAnchor.scale.setScalar(0.62);

    chassisGroup.add(tub, nose, cageTop, strutF, strutFR, rearEngine, wing);
  } else if (vehicle.id === 'sports_car' || vehicle.id === 'formula') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.58, 1.62), primaryMat);
    body.position.set(0, 0.22, 0);
    body.castShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 1.42), primaryMat);
    cabin.position.set(-0.15, 0.72, 0);
    cabin.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.44, 1.44), glassMat);
    windshield.position.set(-0.15, 0.7, 0);

    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.42), accentMat);
    scoop.position.set(0.05, 1.04, 0);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 1.66), darkFrameMat);
    spoiler.position.set(-1.62, 0.96, 0);
    spoiler.rotation.z = 0.18;

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.66), darkFrameMat);
    splitter.position.set(1.76, 0.02, 0);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.14, 1.64), accentMat);
    stripe.position.set(0, 0.24, 0);

    chassisGroup.add(body, cabin, windshield, scoop, spoiler, splitter, stripe);
  } else if (vehicle.id === 'rover') {
    const foilMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.92,
    });
    const baseChassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 1.56), primaryMat);
    baseChassis.position.set(0, 0.16, 0);
    baseChassis.castShadow = true;

    const foilCore = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.46, 1.25), foilMat);
    foilCore.position.set(-0.55, 0.5, 0);

    const solarWing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 1.85), new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.15,
      metalness: 0.85,
    }));
    solarWing.position.set(-0.75, 0.86, 0);
    solarWing.rotation.z = 0.12;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), chromeMat);
    mast.position.set(0.85, 0.65, 0.46);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.2, 16), chromeMat);
    dish.position.set(0.85, 1.12, 0.46);
    dish.rotation.z = -0.65;

    driverAnchor.position.set(0.35, 0.32, 0);
    driverAnchor.scale.setScalar(0.66);

    chassisGroup.add(baseChassis, foilCore, solarWing, mast, dish);
  } else if (vehicle.id === 'sports_suv') {
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.54, 1.62), primaryMat);
    lowerBody.position.set(0, 0.24, 0);
    lowerBody.castShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 1.48), primaryMat);
    cabin.position.set(-0.22, 0.78, 0);
    cabin.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 1.4), glassMat);
    windshield.position.set(0.84, 0.76, 0);
    windshield.rotation.z = 0.26;

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 1.5), glassMat);
    sideGlass.position.set(-0.26, 0.78, 0);

    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 1.3), darkFrameMat);
    roofRack.position.set(-0.32, 1.12, 0);

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 1.52), chromeMat);
    bullBar.position.set(1.72, 0.22, 0);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.14, 1.64), accentMat);
    stripe.position.set(0, 0.28, 0);

    for (const lz of [-0.4, -0.14, 0.14, 0.4]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 8), headlightMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(0.45, 1.16, lz);
      chassisGroup.add(pod);
    }

    driverAnchor.position.set(0.08, 0.44, 0);
    driverAnchor.scale.setScalar(0.6);

    chassisGroup.add(lowerBody, cabin, windshield, sideGlass, roofRack, bullBar, stripe);
  } else if (vehicle.id === 'heavy_truck') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.32, 1.56), darkFrameMat);
    frame.position.set(0, 0.12, 0);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.18, 1.72), primaryMat);
    cab.position.set(0.95, 0.82, 0);
    cab.castShadow = true;

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 1.62), primaryMat);
    hood.position.set(1.72, 0.56, 0);
    hood.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 1.54), glassMat);
    windshield.position.set(1.76, 1.05, 0);
    windshield.rotation.z = 0.12;

    const cargoBed = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 1.76), accentMat);
    cargoBed.position.set(-1.02, 0.62, 0);
    cargoBed.castShadow = true;

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 1.78), chromeMat);
    bumper.position.set(2.14, 0.24, 0);

    for (const sz of [-0.72, 0.72]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.35, 8), chromeMat);
      stack.position.set(0.12, 1.15, sz);
      chassisGroup.add(stack);
    }

    driverAnchor.position.set(0.95, 0.72, 0);
    driverAnchor.scale.setScalar(0.62);

    chassisGroup.add(frame, cab, hood, windshield, cargoBed, bumper);
  } else {
    // Heavy Tank
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.72, 1.92), primaryMat);
    hull.position.set(0, 0.28, 0);
    hull.castShadow = true;

    const trackPodL = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.42, 0.46), darkFrameMat);
    trackPodL.position.set(0, -0.05, 0.86);
    const trackPodR = trackPodL.clone();
    trackPodR.position.z = -0.86;

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 0.52, 8), primaryMat);
    turret.position.set(-0.15, 0.88, 0);
    turret.castShadow = true;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.25, 12), darkFrameMat);
    barrel.rotation.z = Math.PI / 2 - 0.08;
    barrel.position.set(1.35, 0.96, 0);
    barrel.castShadow = true;

    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.24, 10), accentMat);
    cupola.position.set(-0.35, 1.24, 0);

    // Seat Bill Newton peeking out of the tank commander hatch
    driverAnchor.position.set(-0.35, 0.88, 0);
    driverAnchor.scale.setScalar(0.64);

    chassisGroup.add(hull, trackPodL, trackPodR, turret, barrel, cupola);
  }

  // Headlights & Taillights (shared accent cues)
  const frontX = vehicle.id === 'motocross' ? 0.92 : vehicle.wheelBase * 0.56;
  const rearX = vehicle.id === 'motocross' ? -0.92 : -vehicle.wheelBase * 0.56;
  const lightZ = vehicle.wheelCount === 2 ? 0 : 0.48;

  const headLamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.24), headlightMat);
  headLamp.position.set(frontX, 0.34, lightZ);
  chassisGroup.add(headLamp);
  if (vehicle.wheelCount > 2) {
    const headLamp2 = headLamp.clone();
    headLamp2.position.z = -lightZ;
    chassisGroup.add(headLamp2);
  }

  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.22), taillightMat);
  tailLamp.position.set(rearX, 0.34, lightZ);
  chassisGroup.add(tailLamp);
  if (vehicle.wheelCount > 2) {
    const tailLamp2 = tailLamp.clone();
    tailLamp2.position.z = -lightZ;
    chassisGroup.add(tailLamp2);
  }

  // Boost exhaust flame cone (hidden unless boosting)
  const flameGeo = new THREE.ConeGeometry(0.24, 1.15, 10);
  flameGeo.rotateZ(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  const boostFlame = new THREE.Mesh(flameGeo, flameMat);
  boostFlame.position.set(rearX - 0.55, 0.18, 0);
  boostFlame.visible = false;
  chassisGroup.add(boostFlame);

  // Wheels & Suspension Struts
  const frontR = vehicle.wheelRadius;
  const rearR = vehicle.rearWheelRadius ?? vehicle.wheelRadius;
  const tireW = vehicle.wheelCount === 2 ? 0.28 : vehicle.id === 'monster' ? 0.62 : 0.38;
  const rimCol = parseInt(vehicle.accentColor.replace('#', ''), 16);
  const zOffsets = vehicle.wheelCount === 2 ? [0] : [0.84, -0.84];
  const isTank = vehicle.id === 'tank';

  const strutMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.35,
    metalness: 0.7,
  });

  for (const zOff of zOffsets) {
    // Front wheel
    const fw = createWheelMesh(frontR, tireW, rimCol, tireMat, isTank);
    fw.position.set(halfBase, -vehicle.suspensionRest, zOff);
    root.add(fw);
    frontWheels.push(fw);

    const fStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), strutMat);
    fStrut.position.set(halfBase, 0, zOff * 0.85);
    root.add(fStrut);
    frontStruts.push(fStrut);

    // Rear wheel
    const rw = createWheelMesh(rearR, tireW * (vehicle.id === 'buggy' ? 1.3 : 1), rimCol, tireMat, isTank);
    rw.position.set(-halfBase, -vehicle.suspensionRest, zOff);
    root.add(rw);
    rearWheels.push(rw);

    const rStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), strutMat);
    rStrut.position.set(-halfBase, 0, zOff * 0.85);
    root.add(rStrut);
    rearStruts.push(rStrut);

    // Middle axle for 6x6 Moon Rover or Tank road wheels
    if (vehicle.wheelCount === 6) {
      const mw = createWheelMesh(frontR * 0.96, tireW, rimCol, tireMat, isTank);
      mw.position.set(0, -vehicle.suspensionRest, zOff);
      root.add(mw);
      midWheels.push(mw);
    }
  }

  return {
    root,
    chassisGroup,
    driverAnchor,
    frontWheels,
    rearWheels,
    midWheels,
    frontStruts,
    rearStruts,
    boostFlame,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
