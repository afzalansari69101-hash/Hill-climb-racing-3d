import {
  DayTimeMode,
  LevelId,
  MultiplayerRoomSnapshot,
  PublicRoomSummary,
  RaceStanding,
  RemoteTelemetrySnapshot,
  VehicleId,
  WeatherId,
} from './types';

export interface OutboundTelemetryPayload {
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
}

export interface MultiplayerHandlers {
  onConnectionChange?: (connected: boolean) => void;
  onConnected?: (clientId: string) => void;
  onRoomState?: (room: MultiplayerRoomSnapshot | null, selfId: string | null) => void;
  onTelemetry?: (players: RemoteTelemetrySnapshot[]) => void;
  onCountdown?: (seconds: number) => void;
  onRaceStarted?: (raceTimeLimitSec: number) => void;
  onRaceFinished?: (standings: RaceStanding[], reason: string) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerHandlers = {};
  private selfId: string | null = null;
  private lastTelemetrySentAt = 0;
  private reconnectTimer: number | null = null;
  private intentionallyClosed = false;
  private pendingQueue: Record<string, unknown>[] = [];

  public setHandlers(handlers: MultiplayerHandlers): void {
    this.handlers = handlers;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.intentionallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${window.location.host}/ws`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.addEventListener('open', () => {
        this.handlers.onConnectionChange?.(true);
        while (this.pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
          const msg = this.pendingQueue.shift();
          if (msg) socket.send(JSON.stringify(msg));
        }
      });

      socket.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type: string; [key: string]: unknown };
          switch (msg.type) {
            case 'connected': {
              this.selfId = typeof msg.clientId === 'string' ? msg.clientId : null;
              if (this.selfId) this.handlers.onConnected?.(this.selfId);
              break;
            }
            case 'room:joined':
            case 'room:state': {
              const room = (msg.room as MultiplayerRoomSnapshot | null) ?? null;
              if (typeof msg.selfId === 'string') this.selfId = msg.selfId;
              this.handlers.onRoomState?.(room, this.selfId);
              break;
            }
            case 'room:left': {
              this.handlers.onRoomState?.(null, this.selfId);
              break;
            }
            case 'race:countdown': {
              const sec = Number(msg.seconds) || 0;
              this.handlers.onCountdown?.(sec);
              break;
            }
            case 'race:started': {
              const limit = Number(msg.raceTimeLimitSec) || 90;
              this.handlers.onRaceStarted?.(limit);
              break;
            }
            case 'race:telemetry': {
              const players = Array.isArray(msg.players)
                ? (msg.players as RemoteTelemetrySnapshot[])
                : [];
              this.handlers.onTelemetry?.(players);
              break;
            }
            case 'race:finished': {
              const standings = Array.isArray(msg.standings)
                ? (msg.standings as RaceStanding[])
                : [];
              const reason = typeof msg.reason === 'string' ? msg.reason : 'completed';
              this.handlers.onRaceFinished?.(standings, reason);
              break;
            }
            case 'room:error': {
              const err = typeof msg.message === 'string' ? msg.message : 'Multiplayer error';
              this.handlers.onError?.(err);
              break;
            }
          }
        } catch {
          // Ignore malformed packet
        }
      });

      socket.addEventListener('close', () => {
        this.ws = null;
        this.handlers.onConnectionChange?.(false);
        if (!this.intentionallyClosed) {
          if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => this.connect(), 1800);
        }
      });

      socket.addEventListener('error', () => {
        this.handlers.onConnectionChange?.(false);
      });
    } catch {
      this.handlers.onConnectionChange?.(false);
    }
  }

  public disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingQueue = [];
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.handlers.onConnectionChange?.(false);
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      this.connect();
    }
  }

  public createRoom(params: {
    playerName: string;
    vehicleId: VehicleId;
    customPaintColor: string | null;
    levelId: LevelId;
    weatherId: WeatherId | 'auto';
    dayTimeMode: DayTimeMode;
    isPublic: boolean;
  }): void {
    this.send({ type: 'room:create', ...params });
  }

  public joinRoom(params: {
    code: string;
    playerName: string;
    vehicleId: VehicleId;
    customPaintColor: string | null;
  }): void {
    this.send({ type: 'room:join', ...params });
  }

  public quickMatch(params: {
    playerName: string;
    vehicleId: VehicleId;
    customPaintColor: string | null;
    levelId: LevelId;
    weatherId: WeatherId | 'auto';
    dayTimeMode: DayTimeMode;
  }): void {
    this.send({ type: 'room:quickmatch', ...params });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.handlers.onRoomState?.(null, this.selfId);
  }

  public updatePlayer(params: {
    playerName?: string;
    vehicleId?: VehicleId;
    customPaintColor?: string | null;
    ready?: boolean;
  }): void {
    this.send({ type: 'player:update', ...params });
  }

  public updateRoomSettings(params: {
    levelId?: LevelId;
    weatherId?: WeatherId | 'auto';
    dayTimeMode?: DayTimeMode;
  }): void {
    this.send({ type: 'room:settings', ...params });
  }

  public startRace(): void {
    this.send({ type: 'race:start' });
  }

  public requestRematch(): void {
    this.send({ type: 'room:rematch' });
  }

  public sendTelemetry(snap: OutboundTelemetryPayload, force = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (!force && now - this.lastTelemetrySentAt < 48) return;
    this.lastTelemetrySentAt = now;
    this.ws.send(JSON.stringify({ type: 'player:telemetry', ...snap }));
  }

  public static async fetchPublicRooms(): Promise<PublicRoomSummary[]> {
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return [];
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      return Array.isArray(data.rooms) ? data.rooms : [];
    } catch {
      return [];
    }
  }
}
