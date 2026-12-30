import {
  AnswersByCategory,
  Category,
  LetterPoolConfig,
  OnlineRoomSnapshot,
} from '../types/game.ts';

type Listener = (room: OnlineRoomSnapshot | null, error?: string) => void;

export class OnlineRoomClient {
  private ws: WebSocket | null = null;
  private listener: Listener;
  private roomCode: string | null = null;
  private playerId: string;
  private playerName = 'Gracz';
  private closedManually = false;

  constructor(playerId: string, listener: Listener) {
    this.playerId = playerId;
    this.listener = listener;
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private connect(): Promise<WebSocket> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(this.ws);
    }
    this.closedManually = false;
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(this.getWsUrl());
      this.ws = socket;

      socket.onopen = () => resolve(socket);
      socket.onerror = () => reject(new Error('Nie udało się połączyć z serwerem pokoju.'));

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'room:state' && msg.room) {
            this.roomCode = msg.room.code;
            this.listener(msg.room as OnlineRoomSnapshot);
          } else if (msg.type === 'room:joined' && msg.code) {
            this.roomCode = msg.code;
          } else if (msg.type === 'room:error' && typeof msg.message === 'string') {
            this.listener(null, msg.message);
          }
        } catch {
          // Ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (!this.closedManually && this.roomCode) {
          setTimeout(() => {
            if (!this.closedManually && this.roomCode) {
              this.joinRoom(this.roomCode, this.playerName).catch(() => {});
            }
          }, 1500);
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
    const ws = await this.connect();
    ws.send(
      JSON.stringify({
        type: 'room:create',
        playerId: this.playerId,
        ...params,
      })
    );
  }

  async joinRoom(code: string, playerName: string) {
    this.playerName = playerName;
    const ws = await this.connect();
    ws.send(
      JSON.stringify({
        type: 'room:join',
        code: code.trim().toUpperCase(),
        playerId: this.playerId,
        playerName,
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
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
