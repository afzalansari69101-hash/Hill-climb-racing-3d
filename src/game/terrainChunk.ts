import * as THREE from 'three';
import { getSideTerrainOffset, getTerrainHeight } from './levels';
import { LevelConfig } from './types';

export const CHUNK_WIDTH = 64;

export interface TerrainChunk {
  index: number;
  startX: number;
  endX: number;
  group: THREE.Group;
  dispose: () => void;
}

const Z_SAMPLES = [-28, -17, -9, -4.5, -2.6, 0, 2.6, 4.5, 9.5, 18];

export function buildTerrainChunk(
  chunkIndex: number,
  level: LevelConfig,
  terrainMat: THREE.Material
): TerrainChunk {
  const startX = chunkIndex * CHUNK_WIDTH;
  const endX = startX + CHUNK_WIDTH;
  const group = new THREE.Group();

  const xSegs = 64;
  const zSegs = Z_SAMPLES.length - 1;
  const cols = xSegs + 1;
  const rows = Z_SAMPLES.length;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let ix = 0; ix < cols; ix++) {
    const x = startX + (ix / xSegs) * CHUNK_WIDTH;
    const baseH = getTerrainHeight(x, level);

    for (let iz = 0; iz < rows; iz++) {
      const z = Z_SAMPLES[iz];
      const y = baseH + getSideTerrainOffset(x, z, level);
      const vertIdx = ix * rows + iz;

      positions[vertIdx * 3] = x;
      positions[vertIdx * 3 + 1] = y;
      positions[vertIdx * 3 + 2] = z;

      uvs[vertIdx * 2] = x * 0.08;
      let vNorm = 0.5;
      if (z < -2.6) {
        const t = (z - Z_SAMPLES[0]) / (-2.6 - Z_SAMPLES[0]);
        vNorm = Math.max(0, t * 0.42);
      } else if (z > 2.6) {
        const t = (z - 2.6) / (Z_SAMPLES[rows - 1] - 2.6);
        vNorm = Math.min(1, 0.58 + t * 0.42);
      } else {
        vNorm = 0.42 + ((z + 2.6) / 5.2) * 0.16;
      }
      uvs[vertIdx * 2 + 1] = vNorm;
    }
  }

  for (let ix = 0; ix < xSegs; ix++) {
    for (let iz = 0; iz < zSegs; iz++) {
      const a = ix * rows + iz;
      const b = (ix + 1) * rows + iz;
      const c = (ix + 1) * rows + (iz + 1);
      const d = ix * rows + (iz + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Roadside 3D props tailored to the stage
  const propsGroup = buildChunkProps(startX, endX, level);
  group.add(propsGroup);

  // Small Wooden Bridges (Green Hills & Forest Valley)
  if (level.propType === 'forest' || level.propType === 'forest_valley') {
    const bridgeX = startX + CHUNK_WIDTH * 0.34;
    const bridgeY = getTerrainHeight(bridgeX, level);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 5.6), woodMat);
    deck.position.set(bridgeX, bridgeY + 0.04, 0);
    deck.receiveShadow = true;
    group.add(deck);

    for (const sideZ of [-2.72, 2.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 0.14), woodMat);
      rail.position.set(bridgeX, bridgeY + 0.72, sideZ);
      group.add(rail);
      for (const px of [-2.8, 0, 2.8]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.16), postMat);
        post.position.set(bridgeX + px, bridgeY + 0.38, sideZ);
        group.add(post);
      }
    }
  }

  // Frozen Lakes (Snow Mountain) & Valley Waterfalls (Forest Valley)
  if (level.hasWaterOrLava === 'ice') {
    const midY = getTerrainHeight((startX + endX) * 0.5, level) - 1.5;
    const iceGeo = new THREE.PlaneGeometry(CHUNK_WIDTH + 2, 13);
    iceGeo.rotateX(-Math.PI / 2);
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0369a1,
      emissiveIntensity: 0.2,
      roughness: 0.12,
      metalness: 0.35,
    });
    const lake = new THREE.Mesh(iceGeo, iceMat);
    lake.position.set((startX + endX) * 0.5, midY, 11.2);
    group.add(lake);
  } else if (level.propType === 'forest_valley') {
    // Cascading cliffside waterfall & pool
    const wfX = startX + CHUNK_WIDTH * 0.68;
    const wfBaseY = getTerrainHeight(wfX, level);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      transparent: true,
      opacity: 0.84,
    });
    const cascade = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.5, 0.65), waterMat);
    cascade.position.set(wfX, wfBaseY + 4.8, -11.8);
    cascade.rotation.x = 0.16;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 0.2, 14), waterMat);
    pool.position.set(wfX, wfBaseY + 0.1, -9.8);
    group.add(cascade, pool);
  }

  // City Drive urban guardrails & streetlights
  if (level.propType === 'city') {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.35,
      metalness: 0.8,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.5,
    });
    for (let ix = 0; ix < xSegs; ix += 4) {
      const rx = startX + ((ix + 2) / xSegs) * CHUNK_WIDTH;
      const ry = getTerrainHeight(rx, level) + 0.55;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 0.14), railMat);
      post.position.set(rx, ry - 0.2, -2.85);
      group.add(post);

      if (ix % 12 === 0) {
        const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 8), railMat);
        lampPole.position.set(rx, ry + 2.0, -3.2);
        const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.36), lampMat);
        lampHead.position.set(rx, ry + 4.4, -2.6);
        group.add(lampPole, lampHead);
      }
    }
  }

  if (level.hasWaterOrLava === 'lava') {
    const midY = getTerrainHeight((startX + endX) * 0.5, level) - 3.6;
    const lavaGeo = new THREE.PlaneGeometry(CHUNK_WIDTH + 2, 16);
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.45,
      roughness: 0.25,
    });
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.position.set((startX + endX) * 0.5, midY, 10.5);
    group.add(lava);
  }

  return {
    index: chunkIndex,
    startX,
    endX,
    group,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (m.material !== terrainMat) {
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        }
      });
    },
  };
}

function buildChunkProps(startX: number, endX: number, level: LevelConfig): THREE.Group {
  const propGroup = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });

  const foliageColor =
    level.propType === 'arctic'
      ? 0x0f766e
      : level.propType === 'forest_valley'
      ? 0x166534
      : level.propType === 'alpine'
      ? 0x14532d
      : 0x15803d;
  const foliageMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.85 });
  const rockMat = new THREE.MeshStandardMaterial({
    color:
      level.propType === 'desert'
        ? 0xb45309
        : level.propType === 'volcano'
        ? 0x1c1917
        : level.propType === 'arctic'
        ? 0x67e8f9
        : 0x64748b,
    roughness: level.propType === 'arctic' ? 0.22 : 0.88,
    metalness: level.propType === 'arctic' ? 0.15 : 0.05,
  });

  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

  let step = startX + 4;
  let idx = 0;
  const densityStep = level.propType === 'forest_valley' ? 5.2 : 7.5;
  while (step < endX) {
    const hash = Math.abs(Math.sin(step * 17.3 + idx * 5.7) * 43758.5453) % 1;
    const zBack = -4.2 - hash * 12;
    const baseY = getTerrainHeight(step, level) + getSideTerrainOffset(step, zBack, level);
    const scale = 0.8 + hash * 0.65;

    if (
      level.propType === 'forest' ||
      level.propType === 'forest_valley' ||
      level.propType === 'arctic' ||
      level.propType === 'village'
    ) {
      if (idx % 3 !== 0) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.8, 7), trunkMat);
        trunk.position.y = 0.9;
        const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 7), foliageMat);
        cone1.position.y = 2.4;
        const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.8, 7), foliageMat);
        cone2.position.y = 3.6;
        tree.add(trunk, cone1, cone2);
        tree.position.set(step, baseY - 0.1, zBack);
        tree.scale.setScalar(scale);
        propGroup.add(tree);
      } else {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * scale, 0), rockMat);
        rock.position.set(step, baseY + 0.35 * scale, zBack);
        rock.rotation.set(hash * 2, hash * 3, 0);
        propGroup.add(rock);
      }
    } else if (level.propType === 'desert') {
      if (idx % 2 === 0) {
        const cactus = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.6, 8), cactusMat);
        stem.position.y = 1.3;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.1, 7), cactusMat);
        armL.position.set(-0.45, 1.5, 0);
        armL.rotation.z = 0.5;
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.95, 7), cactusMat);
        armR.position.set(0.42, 1.75, 0);
        armR.rotation.z = -0.5;
        cactus.add(stem, armL, armR);
        cactus.position.set(step, baseY - 0.1, zBack);
        cactus.scale.setScalar(scale);
        propGroup.add(cactus);
      } else {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 3.6 * scale, 6), rockMat);
        spire.position.set(step, baseY + 1.5 * scale, zBack - 2);
        propGroup.add(spire);
      }
    } else {
      // Rocky Mountain, Volcano Island, City Drive rock outcrops
      const spire = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * scale, 0), rockMat);
      spire.position.set(step, baseY + 0.45 * scale, zBack);
      spire.scale.y = level.propType === 'volcano' ? 1.8 : 1.05;
      spire.rotation.y = hash * Math.PI;
      propGroup.add(spire);
    }

    step += densityStep + hash * 4;
    idx++;
  }

  // Place village houses, city towers, or alpine outposts
  const bldgCount = level.propType === 'city' || level.propType === 'village' ? 2 : 1;
  for (let b = 0; b < bldgCount; b++) {
    const frac = bldgCount === 1 ? 0.55 : b === 0 ? 0.28 : 0.76;
    const bldgX = startX + CHUNK_WIDTH * frac;
    const bldgZ = b % 2 === 0 ? -9.5 : -12.5;
    const bldgY = getTerrainHeight(bldgX, level) + getSideTerrainOffset(bldgX, bldgZ, level);
    const bldg = buildEnvironmentBuilding(level, b);
    bldg.position.set(bldgX, bldgY - 0.15, bldgZ);
    propGroup.add(bldg);
  }

  return propGroup;
}

function buildEnvironmentBuilding(level: LevelConfig, variant = 0): THREE.Group {
  const b = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color:
      level.propType === 'desert'
        ? 0xd97706
        : level.propType === 'arctic'
        ? 0xe2e8f0
        : level.propType === 'volcano'
        ? 0x292524
        : level.propType === 'city'
        ? variant === 0
          ? 0x334155
          : 0x475569
        : level.propType === 'village'
        ? variant === 0
          ? 0xfef3c7
          : 0xfde68a
        : 0x991b1b,
    roughness: level.propType === 'city' ? 0.45 : 0.78,
    metalness: level.propType === 'city' ? 0.35 : 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color:
      level.propType === 'arctic'
        ? 0x0284c7
        : level.propType === 'desert'
        ? 0x78350f
        : level.propType === 'volcano'
        ? 0xef4444
        : level.propType === 'village'
        ? 0xb45309
        : 0x1e293b,
    roughness: 0.65,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  if (level.propType === 'arctic') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      wallMat
    );
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.9, 0.8, 12), roofMat);
    base.position.y = 0.4;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 0.4), windowMat);
    visor.position.set(0, 1.3, 2.15);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), roofMat);
    mast.position.set(1.6, 2.2, 0);
    b.add(dome, base, visor, mast);
  } else if (level.propType === 'city') {
    const h = variant === 0 ? 9.5 : 13.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, h, 4.2), wallMat);
    body.position.y = h * 0.5;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 4.5), roofMat);
    trim.position.y = h + 0.2;
    b.add(body, trim);
    for (let floor = 1.6; floor < h - 0.8; floor += 2.2) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 4.3), windowMat);
      win.position.y = floor;
      b.add(win);
    }
  } else {
    // Green Hills / Village Road / Forest Valley / Desert / Rocky / Volcano houses
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.9, 3.4), wallMat);
    body.position.y = 1.45;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.8;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 3.5), windowMat);
    win.position.y = 1.5;
    b.add(body, roof, win);
  }

  return b;
}
