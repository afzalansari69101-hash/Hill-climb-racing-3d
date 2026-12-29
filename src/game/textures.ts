import * as THREE from 'three';
import { LevelConfig } from './types';

export function createTerrainTexture(level: LevelConfig, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base terrain fill
  ctx.fillStyle = level.groundColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle organic grain
  for (let i = 0; i < 2400; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 3, 3);
  }

  // Central driving road strip (V = 0.42 .. 0.58 corresponds to Z in [-2.6, 2.6], center y=256 -> Z=0)
  const roadTop = 215;
  const roadHeight = 82;
  ctx.fillStyle = level.roadStripColor;
  ctx.fillRect(0, roadTop, 512, roadHeight);

  // Road edge shoulders
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(0, roadTop, 512, 6);
  ctx.fillRect(0, roadTop + roadHeight - 6, 512, 6);

  if (level.id === 'highway') {
    // Crisp highway dashed centerline & white edge lines
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, roadTop + 7, 512, 3);
    ctx.fillRect(0, roadTop + roadHeight - 10, 512, 3);

    ctx.fillStyle = '#facc15';
    for (let x = 16; x < 512; x += 64) {
      ctx.fillRect(x, 254, 34, 4);
    }
  } else {
    // Clear dual tire tracks flanking the vehicle center (y = 256)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 232, 512, 12);
    ctx.fillRect(0, 268, 512, 12);
  }

  if (level.id === 'volcano') {
    // Glowing magma cracks outside the road
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const sx = (i * 47) % 512;
      const sy = i % 2 === 0 ? 40 + i * 11 : 340 + i * 12;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 25, sy + 18);
      ctx.lineTo(sx + 10, sy + 38);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#27272a';
  for (let x = 0; x < 256; x += 24) {
    ctx.fillRect(x, 8, 12, 48);
    ctx.fillRect((x + 12) % 256, 72, 12, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyTexture(level: LevelConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, level.skyTopColor);
  grad.addColorStop(0.65, level.skyBottomColor);
  grad.addColorStop(1, level.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (level.id === 'arctic' || level.id === 'highway' || level.id === 'volcano') {
    const starCount = 85;
    for (let i = 0; i < starCount; i++) {
      const sx = Math.abs(Math.sin(i * 41.3) * 43758.5) % 512;
      const sy = (Math.abs(Math.cos(i * 19.7) * 19283.1) % 280);
      const r = i % 7 === 0 ? 2 : 1.1;
      ctx.fillStyle = `rgba(255,255,255,${0.45 + (i % 5) * 0.1})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  return new THREE.CanvasTexture(canvas);
}
