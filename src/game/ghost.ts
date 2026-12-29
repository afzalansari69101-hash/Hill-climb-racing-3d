import { GhostFrame, GhostRunRecord, LevelId, VehicleId } from './types';

const GHOST_STORAGE_KEY = 'pahad_ghost_runs_v1';
const SAMPLE_INTERVAL_SEC = 0.12;
const MAX_FRAMES = 1800;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export class GhostRecorder {
  private frames: GhostFrame[] = [];
  private sampleInterval = SAMPLE_INTERVAL_SEC;
  private nextSampleAt = 0;

  public reset(): void {
    this.frames = [];
    this.sampleInterval = SAMPLE_INTERVAL_SEC;
    this.nextSampleAt = 0;
  }

  public sample(
    elapsedSec: number,
    x: number,
    y: number,
    pitch: number,
    wheelRotFront: number,
    wheelRotRear: number,
    boosting: boolean,
    force = false
  ): void {
    if (!force && elapsedSec < this.nextSampleAt) return;

    this.frames.push({
      t: round2(elapsedSec),
      x: round2(x),
      y: round2(y),
      pitch: round3(pitch),
      wf: round2(wheelRotFront),
      wr: round2(wheelRotRear),
      b: boosting ? 1 : 0,
    });

    this.nextSampleAt = elapsedSec + this.sampleInterval;

    // Compact frame density cleanly if a player drives an exceptionally long marathon run
    if (this.frames.length >= MAX_FRAMES) {
      const compacted: GhostFrame[] = [];
      for (let i = 0; i < this.frames.length; i += 2) {
        compacted.push(this.frames[i]);
      }
      const last = this.frames[this.frames.length - 1];
      if (compacted[compacted.length - 1] !== last) {
        compacted.push(last);
      }
      this.frames = compacted;
      this.sampleInterval *= 2;
    }
  }

  public buildRecord(
    levelId: LevelId,
    vehicleId: VehicleId,
    driverName: string,
    distance: number,
    durationSec: number,
    customPaintColor: string | null
  ): GhostRunRecord | null {
    if (this.frames.length < 3 || distance < 8) return null;
    return {
      levelId,
      vehicleId,
      driverName: (driverName || 'Pahad Racer').slice(0, 20),
      distance: Math.floor(distance),
      durationSec: round2(durationSec),
      customPaintColor,
      recordedAt: Date.now(),
      frames: this.frames,
    };
  }
}

type GhostMap = Partial<Record<LevelId, GhostRunRecord>>;

function readGhostStore(): GhostMap {
  try {
    const raw = localStorage.getItem(GHOST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as GhostMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeGhostStore(map: GhostMap): void {
  try {
    localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // If localStorage is full, prune the oldest recorded ghost stage and retry
    try {
      const entries = Object.entries(map) as [LevelId, GhostRunRecord][];
      if (entries.length > 1) {
        entries.sort((a, b) => (a[1]?.recordedAt ?? 0) - (b[1]?.recordedAt ?? 0));
        delete map[entries[0][0]];
        localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(map));
      }
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function loadGhostRun(levelId: LevelId): GhostRunRecord | null {
  const store = readGhostStore();
  const rec = store[levelId];
  if (!rec || !Array.isArray(rec.frames) || rec.frames.length < 2) return null;
  return rec;
}

export function getAllGhostSummaries(): Partial<
  Record<LevelId, { distance: number; vehicleId: VehicleId; durationSec: number; driverName: string }>
> {
  const store = readGhostStore();
  const out: Partial<
    Record<LevelId, { distance: number; vehicleId: VehicleId; durationSec: number; driverName: string }>
  > = {};
  for (const [lvl, rec] of Object.entries(store) as [LevelId, GhostRunRecord | undefined][]) {
    if (rec && Array.isArray(rec.frames) && rec.frames.length >= 2) {
      out[lvl] = {
        distance: rec.distance,
        vehicleId: rec.vehicleId,
        durationSec: rec.durationSec,
        driverName: rec.driverName,
      };
    }
  }
  return out;
}

export function saveGhostRunIfBest(record: GhostRunRecord): {
  saved: boolean;
  beatGhost: boolean;
  previousBestDist: number;
} {
  const store = readGhostStore();
  const existing = store[record.levelId];
  const previousBestDist = existing?.distance ?? 0;
  const beatGhost = existing ? record.distance > existing.distance : false;

  if (!existing || record.distance >= existing.distance) {
    store[record.levelId] = record;
    writeGhostStore(store);
    return { saved: true, beatGhost, previousBestDist };
  }
  return { saved: false, beatGhost: false, previousBestDist };
}

export async function syncGhostRunToServer(record: GhostRunRecord): Promise<void> {
  try {
    await fetch(`/api/ghosts/${encodeURIComponent(record.levelId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
  } catch {
    // Offline or server unavailable; localStorage already holds player ghost
  }
}

export async function fetchServerGhostRun(levelId: LevelId): Promise<GhostRunRecord | null> {
  try {
    const res = await fetch(`/api/ghosts/${encodeURIComponent(levelId)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { ghost: GhostRunRecord | null };
    if (data?.ghost && Array.isArray(data.ghost.frames) && data.ghost.frames.length >= 2) {
      return data.ghost;
    }
    return null;
  } catch {
    return null;
  }
}

export interface SampledGhostPose {
  x: number;
  y: number;
  pitch: number;
  wheelRotFront: number;
  wheelRotRear: number;
  boosting: boolean;
  finished: boolean;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function sampleGhostAtTime(record: GhostRunRecord, elapsedSec: number): SampledGhostPose {
  const frames = record.frames;
  if (frames.length === 0) {
    return { x: 4, y: 1, pitch: 0, wheelRotFront: 0, wheelRotRear: 0, boosting: false, finished: true };
  }
  const first = frames[0];
  if (elapsedSec <= first.t) {
    return {
      x: first.x,
      y: first.y,
      pitch: first.pitch,
      wheelRotFront: first.wf,
      wheelRotRear: first.wr,
      boosting: first.b === 1,
      finished: false,
    };
  }
  const last = frames[frames.length - 1];
  if (elapsedSec >= last.t) {
    return {
      x: last.x,
      y: last.y,
      pitch: last.pitch,
      wheelRotFront: last.wf,
      wheelRotRear: last.wr,
      boosting: false,
      finished: true,
    };
  }

  // Binary search for index where frames[lo].t <= elapsedSec < frames[lo + 1].t
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= elapsedSec) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const f0 = frames[lo];
  const f1 = frames[lo + 1];
  const span = Math.max(0.0001, f1.t - f0.t);
  const alpha = Math.max(0, Math.min(1, (elapsedSec - f0.t) / span));

  return {
    x: f0.x + (f1.x - f0.x) * alpha,
    y: f0.y + (f1.y - f0.y) * alpha,
    pitch: lerpAngle(f0.pitch, f1.pitch, alpha),
    wheelRotFront: f0.wf + (f1.wf - f0.wf) * alpha,
    wheelRotRear: f0.wr + (f1.wr - f0.wr) * alpha,
    boosting: f0.b === 1 || f1.b === 1,
    finished: false,
  };
}
