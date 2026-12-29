import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  DayTimeMode,
  GhostFrame,
  GhostRunRecord,
  LevelId,
  MultiplayerPlayerSnapshot,
  MultiplayerRoomSnapshot,
  PublicRoomSummary,
  RaceStanding,
  RemoteTelemetrySnapshot,
  RoomStatus,
  VehicleId,
  WeatherId,
} from './src/game/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS_PER_ROOM = 6;
const RACE_DURATION_SEC = 90;
const COUNTDOWN_SEC = 3;

const VALID_LEVELS = new Set<LevelId>([
  'countryside',
  'arctic',
  'desert',
  'forest_valley',
  'village_road',
  'mountain',
  'volcano',
  'highway',
]);

const VALID_VEHICLES = new Set<VehicleId>([
  'jeep',
  'monster',
  'motocross',
  'tractor',
  'racing_truck',
  'sports_suv',
  'race_car',
  'heavy_truck',
  'buggy',
  'sports_car',
  'formula',
  'rotator',
  'scooter',
  'bus',
  'rover',
  'tank',
  'hill_climber_mk2',
  'super_diesel',
  'hot_rod',
  'chopper',
  'superbike',
  'snowmobile',
  'tourist_bus',
]);

const VALID_WEATHERS = new Set<WeatherId | 'auto'>([
  'auto',
  'sunny',
  'rain',
  'storm',
  'snow',
  'fog',
  'sandstorm',
]);

const VALID_DAYTIMES = new Set<DayTimeMode>(['auto', 'morning', 'noon', 'sunset', 'night']);

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  name: string;
  vehicleId: VehicleId;
  customPaintColor: string | null;
  ready: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pitch: number;
  wheelRotFront: number;
  wheelRotRear: number;
  boosting: boolean;
  distance: number;
  health: number;
  fuel: number;
  crashed: boolean;
  outOfFuel: boolean;
  joinedAt: number;
}

interface ServerRoom {
  code: string;
  isPublic: boolean;
  hostId: string;
  levelId: LevelId;
  weatherId: WeatherId | 'auto';
  dayTimeMode: DayTimeMode;
  status: RoomStatus;
  countdownSec: number;
  raceTimeLeftSec: number;
  countdownTimer: NodeJS.Timeout | null;
  raceTimer: NodeJS.Timeout | null;
  telemetryTimer: NodeJS.Timeout | null;
  players: Map<string, ServerPlayer>;
  standings: RaceStanding[];
}

const rooms = new Map<string, ServerRoom>();
const socketToClient = new Map<WebSocket, { id: string; roomCode: string | null }>();
const stageGhosts = new Map<LevelId, GhostRunRecord>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Pahad Racer';
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return trimmed.length > 0 ? trimmed : 'Pahad Racer';
}

function sanitizeLevel(raw: unknown): LevelId {
  return typeof raw === 'string' && VALID_LEVELS.has(raw as LevelId)
    ? (raw as LevelId)
    : 'countryside';
}

function sanitizeVehicle(raw: unknown): VehicleId {
  return typeof raw === 'string' && VALID_VEHICLES.has(raw as VehicleId)
    ? (raw as VehicleId)
    : 'jeep';
}

function sanitizeWeather(raw: unknown): WeatherId | 'auto' {
  return typeof raw === 'string' && VALID_WEATHERS.has(raw as WeatherId | 'auto')
    ? (raw as WeatherId | 'auto')
    : 'sunny';
}

function sanitizeDayTime(raw: unknown): DayTimeMode {
  return typeof raw === 'string' && VALID_DAYTIMES.has(raw as DayTimeMode)
    ? (raw as DayTimeMode)
    : 'auto';
}

function sanitizePaint(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : null;
}

function clampFinite(val: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `PK${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: ServerRoom): MultiplayerRoomSnapshot {
  const players: MultiplayerPlayerSnapshot[] = Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    vehicleId: p.vehicleId,
    customPaintColor: p.customPaintColor,
    isHost: p.id === room.hostId,
    ready: p.id === room.hostId ? true : p.ready,
    distance: Math.floor(p.distance),
    crashed: p.crashed,
    outOfFuel: p.outOfFuel,
  }));
  players.sort((a, b) => {
    if (room.status === 'racing' || room.status === 'finished') {
      return b.distance - a.distance;
    }
    return a.isHost === b.isHost ? 0 : a.isHost ? -1 : 1;
  });

  return {
    code: room.code,
    isPublic: room.isPublic,
    hostId: room.hostId,
    levelId: room.levelId,
    weatherId: room.weatherId,
    dayTimeMode: room.dayTimeMode,
    status: room.status,
    countdownSec: room.countdownSec,
    raceTimeLeftSec: room.raceTimeLeftSec,
    players,
  };
}

function broadcastToRoom(room: ServerRoom, payload: unknown): void {
  const serialized = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(serialized);
    }
  }
}

function clearRoomTimers(room: ServerRoom): void {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.raceTimer) {
    clearInterval(room.raceTimer);
    room.raceTimer = null;
  }
  if (room.telemetryTimer) {
    clearInterval(room.telemetryTimer);
    room.telemetryTimer = null;
  }
}

function finishRace(room: ServerRoom, reason: string): void {
  if (room.status === 'finished' || room.status === 'lobby') return;
  clearRoomTimers(room);
  room.status = 'finished';

  const ordered = Array.from(room.players.values()).sort((a, b) => {
    if (Math.floor(b.distance) !== Math.floor(a.distance)) {
      return b.distance - a.distance;
    }
    if (a.crashed !== b.crashed) return a.crashed ? 1 : -1;
    return a.joinedAt - b.joinedAt;
  });

  const multi = ordered.length >= 2;
  const rewardTable = multi ? [450, 250, 150, 100, 80, 60] : [120];
  room.standings = ordered.map((p, idx) => ({
    rank: idx + 1,
    id: p.id,
    name: p.name,
    vehicleId: p.vehicleId,
    distance: Math.floor(p.distance),
    crashed: p.crashed,
    outOfFuel: p.outOfFuel,
    rewardCoins: rewardTable[idx] ?? 50,
  }));

  broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
  broadcastToRoom(room, {
    type: 'race:finished',
    standings: room.standings,
    reason,
  });
}

function resetPlayersForRace(room: ServerRoom): void {
  for (const p of room.players.values()) {
    p.x = 4;
    p.y = 2;
    p.vx = 0;
    p.vy = 0;
    p.pitch = 0;
    p.wheelRotFront = 0;
    p.wheelRotRear = 0;
    p.boosting = false;
    p.distance = 0;
    p.health = 100;
    p.fuel = 100;
    p.crashed = false;
    p.outOfFuel = false;
  }
}

function startRaceCountdown(room: ServerRoom): void {
  if (room.status !== 'lobby') return;
  clearRoomTimers(room);
  resetPlayersForRace(room);
  room.standings = [];
  room.status = 'countdown';
  room.countdownSec = COUNTDOWN_SEC;
  room.raceTimeLeftSec = RACE_DURATION_SEC;

  broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
  broadcastToRoom(room, { type: 'race:countdown', seconds: room.countdownSec });

  room.countdownTimer = setInterval(() => {
    if (!rooms.has(room.code) || room.players.size === 0) {
      clearRoomTimers(room);
      return;
    }
    room.countdownSec -= 1;
    if (room.countdownSec > 0) {
      broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
      broadcastToRoom(room, { type: 'race:countdown', seconds: room.countdownSec });
      return;
    }

    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }
    room.status = 'racing';
    room.countdownSec = 0;
    room.raceTimeLeftSec = RACE_DURATION_SEC;
    broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
    broadcastToRoom(room, {
      type: 'race:started',
      startedAt: Date.now(),
      raceTimeLimitSec: RACE_DURATION_SEC,
    });

    // Authoritative 1Hz race timer
    room.raceTimer = setInterval(() => {
      if (room.status !== 'racing') return;
      room.raceTimeLeftSec = Math.max(0, room.raceTimeLeftSec - 1);
      broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
      if (room.raceTimeLeftSec <= 0) {
        finishRace(room, 'time_limit');
      }
    }, 1000);

    // 20Hz live telemetry broadcast across all racers in the room
    room.telemetryTimer = setInterval(() => {
      if (room.status !== 'racing') return;
      const snapshots: RemoteTelemetrySnapshot[] = Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        vehicleId: p.vehicleId,
        customPaintColor: p.customPaintColor,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        pitch: p.pitch,
        wheelRotFront: p.wheelRotFront,
        wheelRotRear: p.wheelRotRear,
        boosting: p.boosting,
        distance: Math.floor(p.distance),
        crashed: p.crashed,
        outOfFuel: p.outOfFuel,
      }));
      broadcastToRoom(room, { type: 'race:telemetry', players: snapshots });
    }, 50);
  }, 1000);
}

function leaveCurrentRoom(ws: WebSocket, notifySelf = true): void {
  const client = socketToClient.get(ws);
  if (!client || !client.roomCode) return;

  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (notifySelf) sendJson(ws, { type: 'room:left' });
  if (!room) return;

  room.players.delete(client.id);
  if (room.players.size === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.ready = true;
    }
  }

  broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });

  if (room.status === 'racing') {
    const allDone = Array.from(room.players.values()).every((p) => p.crashed || p.outOfFuel);
    if (allDone) {
      finishRace(room, 'all_stopped');
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    let players = 0;
    for (const r of rooms.values()) players += r.players.size;
    res.json({ ok: true, rooms: rooms.size, players });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicRooms: PublicRoomSummary[] = [];
    for (const room of rooms.values()) {
      if (!room.isPublic) continue;
      if (room.status !== 'lobby' && room.status !== 'countdown') continue;
      const host = room.players.get(room.hostId);
      publicRooms.push({
        code: room.code,
        hostName: host?.name ?? 'Host',
        levelId: room.levelId,
        weatherId: room.weatherId,
        playerCount: room.players.size,
        maxPlayers: MAX_PLAYERS_PER_ROOM,
        status: room.status,
      });
    }
    res.json({ rooms: publicRooms });
  });

  app.get('/api/ghosts/:levelId', (req, res) => {
    const lvl = sanitizeLevel(req.params.levelId);
    res.json({ ghost: stageGhosts.get(lvl) ?? null });
  });

  app.post('/api/ghosts/:levelId', (req, res) => {
    const lvl = sanitizeLevel(req.params.levelId);
    const body = req.body as Partial<GhostRunRecord> | undefined;
    if (!body || !Array.isArray(body.frames) || body.frames.length < 3 || body.frames.length > 2500) {
      res.status(400).json({ error: 'Invalid ghost telemetry payload' });
      return;
    }
    const distance = clampFinite(body.distance, 0, 1_000_000, 0);
    const existing = stageGhosts.get(lvl);
    if (existing && existing.distance >= distance) {
      res.json({ saved: false, ghost: existing });
      return;
    }

    const sanitizedFrames: GhostFrame[] = [];
    for (const f of body.frames) {
      if (!f || typeof f !== 'object') continue;
      sanitizedFrames.push({
        t: clampFinite(f.t, 0, 3600, 0),
        x: clampFinite(f.x, -50, 1_000_000, 4),
        y: clampFinite(f.y, -200, 50_000, 1),
        pitch: clampFinite(f.pitch, -500, 500, 0),
        wf: clampFinite(f.wf, -100_000, 100_000, 0),
        wr: clampFinite(f.wr, -100_000, 100_000, 0),
        b: f.b ? 1 : 0,
      });
    }

    if (sanitizedFrames.length < 3) {
      res.status(400).json({ error: 'Insufficient ghost frames' });
      return;
    }

    const record: GhostRunRecord = {
      levelId: lvl,
      vehicleId: sanitizeVehicle(body.vehicleId),
      driverName: sanitizeName(body.driverName),
      distance: Math.floor(distance),
      durationSec: clampFinite(body.durationSec, 0, 3600, 0),
      customPaintColor: sanitizePaint(body.customPaintColor),
      recordedAt: Date.now(),
      frames: sanitizedFrames,
    };
    stageGhosts.set(lvl, record);
    res.json({ saved: true, ghost: record });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname !== '/ws') {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const clientId = randomUUID();
    socketToClient.set(ws, { id: clientId, roomCode: null });
    sendJson(ws, { type: 'connected', clientId });

    ws.on('message', (raw) => {
      let msg: { type?: string; [key: string]: unknown };
      try {
        msg = JSON.parse(raw.toString()) as { type?: string; [key: string]: unknown };
      } catch {
        return;
      }

      const client = socketToClient.get(ws);
      if (!client) return;

      switch (msg.type) {
        case 'ping': {
          sendJson(ws, { type: 'pong', t: msg.t });
          break;
        }

        case 'room:create': {
          leaveCurrentRoom(ws, false);
          const code = generateRoomCode();
          const player: ServerPlayer = {
            id: client.id,
            ws,
            name: sanitizeName(msg.playerName),
            vehicleId: sanitizeVehicle(msg.vehicleId),
            customPaintColor: sanitizePaint(msg.customPaintColor),
            ready: true,
            x: 4,
            y: 2,
            vx: 0,
            vy: 0,
            pitch: 0,
            wheelRotFront: 0,
            wheelRotRear: 0,
            boosting: false,
            distance: 0,
            health: 100,
            fuel: 100,
            crashed: false,
            outOfFuel: false,
            joinedAt: Date.now(),
          };
          const room: ServerRoom = {
            code,
            isPublic: msg.isPublic !== false,
            hostId: client.id,
            levelId: sanitizeLevel(msg.levelId),
            weatherId: sanitizeWeather(msg.weatherId),
            dayTimeMode: sanitizeDayTime(msg.dayTimeMode),
            status: 'lobby',
            countdownSec: 0,
            raceTimeLeftSec: RACE_DURATION_SEC,
            countdownTimer: null,
            raceTimer: null,
            telemetryTimer: null,
            players: new Map([[client.id, player]]),
            standings: [],
          };
          rooms.set(code, room);
          client.roomCode = code;
          sendJson(ws, { type: 'room:joined', room: serializeRoom(room), selfId: client.id });
          break;
        }

        case 'room:join': {
          const code =
            typeof msg.code === 'string' ? msg.code.trim().toUpperCase().slice(0, 8) : '';
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'room:error', message: `Room "${code}" not found.` });
            return;
          }
          if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
            sendJson(ws, { type: 'room:error', message: 'Room is full (max 6 racers).' });
            return;
          }
          if (room.status === 'racing') {
            sendJson(ws, {
              type: 'room:error',
              message: 'Race already in progress. Wait for the round to finish or join another room.',
            });
            return;
          }

          leaveCurrentRoom(ws, false);
          const player: ServerPlayer = {
            id: client.id,
            ws,
            name: sanitizeName(msg.playerName),
            vehicleId: sanitizeVehicle(msg.vehicleId),
            customPaintColor: sanitizePaint(msg.customPaintColor),
            ready: false,
            x: 4,
            y: 2,
            vx: 0,
            vy: 0,
            pitch: 0,
            wheelRotFront: 0,
            wheelRotRear: 0,
            boosting: false,
            distance: 0,
            health: 100,
            fuel: 100,
            crashed: false,
            outOfFuel: false,
            joinedAt: Date.now(),
          };
          room.players.set(client.id, player);
          client.roomCode = room.code;
          sendJson(ws, { type: 'room:joined', room: serializeRoom(room), selfId: client.id });
          broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'room:quickmatch': {
          let targetRoom: ServerRoom | null = null;
          for (const candidate of rooms.values()) {
            if (
              candidate.isPublic &&
              candidate.status === 'lobby' &&
              candidate.players.size < MAX_PLAYERS_PER_ROOM &&
              candidate.code !== client.roomCode
            ) {
              targetRoom = candidate;
              break;
            }
          }

          if (targetRoom) {
            leaveCurrentRoom(ws, false);
            const player: ServerPlayer = {
              id: client.id,
              ws,
              name: sanitizeName(msg.playerName),
              vehicleId: sanitizeVehicle(msg.vehicleId),
              customPaintColor: sanitizePaint(msg.customPaintColor),
              ready: true,
              x: 4,
              y: 2,
              vx: 0,
              vy: 0,
              pitch: 0,
              wheelRotFront: 0,
              wheelRotRear: 0,
              boosting: false,
              distance: 0,
              health: 100,
              fuel: 100,
              crashed: false,
              outOfFuel: false,
              joinedAt: Date.now(),
            };
            targetRoom.players.set(client.id, player);
            client.roomCode = targetRoom.code;
            sendJson(ws, {
              type: 'room:joined',
              room: serializeRoom(targetRoom),
              selfId: client.id,
            });
            broadcastToRoom(targetRoom, { type: 'room:state', room: serializeRoom(targetRoom) });
          } else {
            leaveCurrentRoom(ws, false);
            const code = generateRoomCode();
            const player: ServerPlayer = {
              id: client.id,
              ws,
              name: sanitizeName(msg.playerName),
              vehicleId: sanitizeVehicle(msg.vehicleId),
              customPaintColor: sanitizePaint(msg.customPaintColor),
              ready: true,
              x: 4,
              y: 2,
              vx: 0,
              vy: 0,
              pitch: 0,
              wheelRotFront: 0,
              wheelRotRear: 0,
              boosting: false,
              distance: 0,
              health: 100,
              fuel: 100,
              crashed: false,
              outOfFuel: false,
              joinedAt: Date.now(),
            };
            const room: ServerRoom = {
              code,
              isPublic: true,
              hostId: client.id,
              levelId: sanitizeLevel(msg.levelId),
              weatherId: sanitizeWeather(msg.weatherId),
              dayTimeMode: sanitizeDayTime(msg.dayTimeMode),
              status: 'lobby',
              countdownSec: 0,
              raceTimeLeftSec: RACE_DURATION_SEC,
              countdownTimer: null,
              raceTimer: null,
              telemetryTimer: null,
              players: new Map([[client.id, player]]),
              standings: [],
            };
            rooms.set(code, room);
            client.roomCode = code;
            sendJson(ws, { type: 'room:joined', room: serializeRoom(room), selfId: client.id });
          }
          break;
        }

        case 'room:leave': {
          leaveCurrentRoom(ws, true);
          break;
        }

        case 'player:update': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const player = room.players.get(client.id);
          if (!player) return;

          if (msg.playerName !== undefined) player.name = sanitizeName(msg.playerName);
          if (msg.vehicleId !== undefined) player.vehicleId = sanitizeVehicle(msg.vehicleId);
          if (msg.customPaintColor !== undefined) {
            player.customPaintColor = sanitizePaint(msg.customPaintColor);
          }
          if (typeof msg.ready === 'boolean') player.ready = msg.ready;

          broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'room:settings': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id || room.status !== 'lobby') return;

          if (msg.levelId !== undefined) room.levelId = sanitizeLevel(msg.levelId);
          if (msg.weatherId !== undefined) room.weatherId = sanitizeWeather(msg.weatherId);
          if (msg.dayTimeMode !== undefined) room.dayTimeMode = sanitizeDayTime(msg.dayTimeMode);

          broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'race:start': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.hostId !== client.id || room.status !== 'lobby') return;
          startRaceCountdown(room);
          break;
        }

        case 'room:rematch': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          if (room.hostId !== client.id && room.players.size > 1) {
            sendJson(ws, { type: 'room:error', message: 'Only the host can start a rematch.' });
            return;
          }
          clearRoomTimers(room);
          room.status = 'lobby';
          room.countdownSec = 0;
          room.raceTimeLeftSec = RACE_DURATION_SEC;
          room.standings = [];
          resetPlayersForRace(room);
          for (const p of room.players.values()) {
            p.ready = p.id === room.hostId;
          }
          broadcastToRoom(room, { type: 'room:state', room: serializeRoom(room) });
          break;
        }

        case 'player:telemetry': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || room.status !== 'racing') return;
          const player = room.players.get(client.id);
          if (!player) return;

          player.x = clampFinite(msg.x, -50, 1_000_000, player.x);
          player.y = clampFinite(msg.y, -200, 50_000, player.y);
          player.vx = clampFinite(msg.vx, -200, 200, 0);
          player.vy = clampFinite(msg.vy, -200, 200, 0);
          player.pitch = clampFinite(msg.pitch, -500, 500, 0);
          player.wheelRotFront = clampFinite(msg.wheelRotFront, -100_000, 100_000, 0);
          player.wheelRotRear = clampFinite(msg.wheelRotRear, -100_000, 100_000, 0);
          player.boosting = Boolean(msg.boosting);
          player.distance = Math.max(player.distance, clampFinite(msg.distance, 0, 1_000_000, 0));
          player.health = clampFinite(msg.health, 0, 100, player.health);
          player.fuel = clampFinite(msg.fuel, 0, 100, player.fuel);
          player.crashed = Boolean(msg.crashed);
          player.outOfFuel = Boolean(msg.outOfFuel);

          const allDone = Array.from(room.players.values()).every((p) => p.crashed || p.outOfFuel);
          if (allDone) {
            finishRace(room, 'all_stopped');
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, false);
      socketToClient.delete(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[PROJECT PAHAD] Server + WebSocket listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
