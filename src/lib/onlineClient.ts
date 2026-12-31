import {
  AnswersByCategory,
  Category,
  LetterPoolConfig,
  OnlineRoomSnapshot,
} from '../types/game.ts';

type Listener = (room: OnlineRoomSnapshot | null, error?: string) => void;

const MAX_RECONNECT_ATTEMPTS = 6;
const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 16000;
const DEFAULT_CONNECT_TIMEOUT_MS = 10000;

export interface WebSocketLike {
  readyState: number;
  onopen: ((ev: unknown) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  send: (data: string) => void;
  close: () => void;
}

export interface OnlineRoomClientOptions {
  connectTimeoutMs?: number;
  wsUrl?: string;
  wsFactory?: (url: string) => WebSocketLike;
  baseReconnectDelayMs?: number;
  maxReconnectAttempts?: number;
}

const WS_READY_CONNECTING = 0;
const WS_READY_OPEN = 1;

export function getConfiguredWsUrl(): string {
  const metaEnv = (import.meta as { env?: Record<string, unknown> }).env;
  const configured = metaEnv?.VITE_WS_URL;
  return typeof configured === 'string' ? configured.trim() : '';
}

export function isStaticHostingWithoutBackend(): boolean {
  if (typeof window === 'undefined') return false;
  if (getConfiguredWsUrl()) return false;
  return window.location.hostname.endsWith('.github.io');
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export class OnlineRoomClient {
  private ws: WebSocketLike | null = null;
  private listener: Listener;
  private roomCode: string | null = null;
  private playerId: string;
  private playerName = 'Gracz';
  private reconnectToken: string | null = null;
  private closedManually = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectPromise: Promise<WebSocketLike> | null = null;
  private reconnectInFlight = false;
  private readonly connectTimeoutMs: number;
  private readonly baseReconnectDelayMs: number;
  private readonly maxReconnectAttempts: number;
  private readonly customWsUrl?: string;
  private readonly wsFactory: (url: string) => WebSocketLike;

  constructor(
    playerId: string,
    listener: Listener,
    options: OnlineRoomClientOptions = {}
  ) {
    this.playerId = playerId;
    this.listener = listener;
    this.connectTimeoutMs = options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
    this.baseReconnectDelayMs =
      options.baseReconnectDelayMs ?? BASE_RECONNECT_DELAY_MS;
    this.maxReconnectAttempts =
      options.maxReconnectAttempts ?? MAX_RECONNECT_ATTEMPTS;
    this.customWsUrl = options.wsUrl;
    this.wsFactory =
      options.wsFactory ?? ((url: string) => new WebSocket(url) as WebSocketLike);
  }

  private getWsUrl(): string {
    if (this.customWsUrl) return this.customWsUrl;
    const configured = getConfiguredWsUrl();
    if (configured) return configured;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearConnectTimer() {
    if (this.connectTimer !== null) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  private detachSocketHandlers(socket: WebSocketLike) {
    socket.onopen = null;
    socket.onerror = null;
    socket.onmessage = null;
    socket.onclose = null;
  }

  private scheduleReconnect() {
    if (
      this.closedManually ||
      !this.roomCode ||
      this.reconnectTimer !== null ||
      this.reconnectInFlight ||
      this.connectPromise !== null
    ) {
      return;
    }
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.listener(null, 'Utracono połączenie z serwerem pokoju.');
      return;
    }
    const delay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      this.baseReconnectDelayMs * Math.pow(2, this.reconnectAttempts)
    );
    this.reconnectAttempts += 1;
    const code = this.roomCode;
    const name = this.playerName;
    const token = this.reconnectToken;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closedManually || !this.roomCode || this.reconnectInFlight) return;
      this.reconnectInFlight = true;
      this.joinRoom(code, name, token ?? undefined)
        .catch(() => {
          this.reconnectInFlight = false;
          this.scheduleReconnect();
        })
        .finally(() => {
          this.reconnectInFlight = false;
        });
    }, delay);
  }

  private connect(): Promise<WebSocketLike> {
    if (!this.customWsUrl && isStaticHostingWithoutBackend()) {
      return Promise.reject(
        new Error(
          'Pokoje online wymagają zewnętrznego serwera WebSocket (zmienna VITE_WS_URL). Na GitHub Pages działają tryby: Solo z botami, Podaj urządzenie i Bluetooth.'
        )
      );
    }
    if (this.ws && this.ws.readyState === WS_READY_OPEN) {
      return Promise.resolve(this.ws);
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.closedManually = false;
    this.clearConnectTimer();

    const promise = new Promise<WebSocketLike>((resolve, reject) => {
      let socket: WebSocketLike;
      try {
        socket = this.wsFactory(this.getWsUrl());
      } catch (err) {
        this.connectPromise = null;
        reject(
          err instanceof Error
            ? err
            : new Error('Nie udało się połączyć z serwerem pokoju.')
        );
        return;
      }

      this.ws = socket;
      let opened = false;
      let settled = false;

      const settleReject = (err: Error) => {
        if (settled) return;
        settled = true;
        this.clearConnectTimer();
        this.connectPromise = null;
        reject(err);
      };

      const settleResolve = () => {
        if (settled) return;
        settled = true;
        this.clearConnectTimer();
        this.connectPromise = null;
        resolve(socket);
      };

      this.connectTimer = setTimeout(() => {
        if (opened || settled) return;
        this.detachSocketHandlers(socket);
        if (this.ws === socket) {
          this.ws = null;
        }
        try {
          if (
            socket.readyState === WS_READY_CONNECTING ||
            socket.readyState === WS_READY_OPEN
          ) {
            socket.close();
          }
        } catch {
          // Ignore close failure on timed-out socket
        }
        settleReject(
          new Error('Przekroczono czas oczekiwania na połączenie z serwerem pokoju.')
        );
      }, this.connectTimeoutMs);

      socket.onopen = () => {
        if (settled || this.closedManually || this.ws !== socket) {
          this.clearConnectTimer();
          return;
        }
        opened = true;
        settleResolve();
      };

      socket.onerror = () => {
        this.clearConnectTimer();
        if (!opened) {
          this.detachSocketHandlers(socket);
          if (this.ws === socket) {
            this.ws = null;
          }
          settleReject(new Error('Nie udało się połączyć z serwerem pokoju.'));
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as unknown;
          if (!isRecord(parsed)) return;
          if (parsed.type === 'room:state' && isRecord(parsed.room)) {
            const room = parsed.room as unknown as OnlineRoomSnapshot;
            if (typeof room.code === 'string') {
              this.roomCode = room.code;
            }
            this.reconnectAttempts = 0;
            this.clearReconnectTimer();
            this.listener(room);
          } else if (
            parsed.type === 'room:joined' &&
            typeof parsed.code === 'string'
          ) {
            this.roomCode = parsed.code;
            if (
              typeof parsed.reconnectToken === 'string' &&
              parsed.reconnectToken
            ) {
              this.reconnectToken = parsed.reconnectToken;
            }
            this.reconnectAttempts = 0;
            this.clearReconnectTimer();
          } else if (
            parsed.type === 'room:error' &&
            typeof parsed.message === 'string'
          ) {
            this.listener(null, parsed.message);
          }
        } catch {
          // Ignore malformed messages
        }
      };

      socket.onclose = () => {
        this.clearConnectTimer();
        this.detachSocketHandlers(socket);
        if (this.ws === socket) {
          this.ws = null;
        }
        if (!opened) {
          settleReject(new Error('Połączenie z serwerem pokoju zostało zamknięte.'));
          return;
        }
        if (!this.closedManually && this.roomCode) {
          this.scheduleReconnect();
        }
      };
    });

    this.connectPromise = promise;
    return promise;
  }

  async createRoom(params: {
    playerName: string;
    rounds: number;
    timeLimitSeconds: number;
    categories: Category[];
    letterConfig: LetterPoolConfig;
  }) {
    this.playerName = params.playerName;
    this.reconnectToken = null;
    this.reconnectAttempts = 0;
    this.clearReconnectTimer();
    const ws = await this.connect();
    if (this.closedManually || ws.readyState !== WS_READY_OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'room:create',
        playerId: this.playerId,
        ...params,
      })
    );
  }

  async joinRoom(code: string, playerName: string, reconnectToken?: string) {
    this.playerName = playerName;
    if (reconnectToken) {
      this.reconnectToken = reconnectToken;
    }
    const ws = await this.connect();
    if (this.closedManually || ws.readyState !== WS_READY_OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'room:join',
        code: code.trim().toUpperCase(),
        playerId: this.playerId,
        playerName,
        ...(this.reconnectToken ? { reconnectToken: this.reconnectToken } : {}),
      })
    );
  }

  updateConfig(params: {
    rounds?: number;
    timeLimitSeconds?: number;
    categories?: Category[];
    letterConfig?: LetterPoolConfig;
  }) {
    this.send({ type: 'room:updateConfig', ...params });
  }

  startGame() {
    this.send({ type: 'room:startGame' });
  }

  submitAnswers(answers: AnswersByCategory) {
    this.send({ type: 'round:submit', answers });
  }

  forceEndRound() {
    this.send({ type: 'round:forceEnd' });
  }

  resolveDispute(overrideKey: string, decision: 'accepted' | 'rejected') {
    this.send({ type: 'dispute:resolve', overrideKey, decision });
  }

  nextRound() {
    this.send({ type: 'round:next' });
  }

  rematch() {
    this.send({ type: 'room:rematch' });
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WS_READY_OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    this.closedManually = true;
    this.roomCode = null;
    this.reconnectToken = null;
    this.reconnectAttempts = 0;
    this.reconnectInFlight = false;
    this.clearReconnectTimer();
    this.clearConnectTimer();
    this.connectPromise = null;
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      this.detachSocketHandlers(socket);
      try {
        socket.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}
