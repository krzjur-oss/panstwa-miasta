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

export function getConfiguredWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL;
  return typeof configured === 'string' ? configured.trim() : '';
}

export function isStaticHostingWithoutBackend(): boolean {
  if (typeof window === 'undefined') return false;
  if (getConfiguredWsUrl()) return false;
  return window.location.hostname.endsWith('.github.io');
}

export class OnlineRoomClient {
  private ws: WebSocket | null = null;
  private listener: Listener;
  private roomCode: string | null = null;
  private playerId: string;
  private playerName = 'Gracz';
  private reconnectToken: string | null = null;
  private closedManually = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(playerId: string, listener: Listener) {
    this.playerId = playerId;
    this.listener = listener;
  }

  private getWsUrl(): string {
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

  private scheduleReconnect() {
    if (this.closedManually || !this.roomCode) return;
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.listener(null, 'Utracono połączenie z serwerem pokoju.');
      return;
    }
    this.clearReconnectTimer();
    const delay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_DELAY_MS * Math.pow(2, this.reconnectAttempts)
    );
    this.reconnectAttempts += 1;
    const code = this.roomCode;
    const name = this.playerName;
    const token = this.reconnectToken;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closedManually || !this.roomCode) return;
      this.joinRoom(code, name, token ?? undefined).catch(() => {
        this.scheduleReconnect();
      });
    }, delay);
  }

  private connect(): Promise<WebSocket> {
    if (isStaticHostingWithoutBackend()) {
      return Promise.reject(
        new Error(
          'Pokoje online wymagają zewnętrznego serwera WebSocket (zmienna VITE_WS_URL). Na GitHub Pages działają tryby: Solo z botami, Podaj urządzenie i Bluetooth.'
        )
      );
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(this.ws);
    }
    this.closedManually = false;
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(this.getWsUrl());
      this.ws = socket;
      let opened = false;

      socket.onopen = () => {
        opened = true;
        resolve(socket);
      };
      socket.onerror = () => {
        if (!opened) {
          reject(new Error('Nie udało się połączyć z serwerem pokoju.'));
        }
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'room:state' && msg.room) {
            this.roomCode = msg.room.code;
            this.reconnectAttempts = 0;
            this.clearReconnectTimer();
            this.listener(msg.room as OnlineRoomSnapshot);
          } else if (msg.type === 'room:joined' && msg.code) {
            this.roomCode = msg.code;
            if (typeof msg.reconnectToken === 'string' && msg.reconnectToken) {
              this.reconnectToken = msg.reconnectToken;
            }
            this.reconnectAttempts = 0;
            this.clearReconnectTimer();
          } else if (msg.type === 'room:error' && typeof msg.message === 'string') {
            this.listener(null, msg.message);
          }
        } catch {
          // Ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (this.ws !== socket) return;
        this.ws = null;
        if (opened && !this.closedManually && this.roomCode) {
          this.scheduleReconnect();
        }
      };
    });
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
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    this.closedManually = true;
    this.roomCode = null;
    this.reconnectToken = null;
    this.reconnectAttempts = 0;
    this.clearReconnectTimer();
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.close();
    }
  }
}
