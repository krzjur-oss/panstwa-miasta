import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { STANDARD_CATEGORIES } from './src/data/categories.ts';
import { CLASSIC_POLISH_LETTERS, drawNextLetter } from './src/lib/letterPool.ts';
import { evaluateRound } from './src/lib/scoring.ts';
import {
  AnswersByCategory,
  Category,
  LetterPoolConfig,
  OnlineRoomSnapshot,
  Player,
} from './src/types/game.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const MAX_ROOMS = 500;
const MAX_WS_PAYLOAD_BYTES = 32 * 1024;
const MAX_CONNECTIONS_PER_IP = 30;
const WS_RATE_WINDOW_MS = 5000;
const WS_RATE_MAX_MESSAGES = 40;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeId(raw: unknown, maxLen = 48): raw is string {
  return (
    typeof raw === 'string' &&
    raw.length > 0 &&
    raw.length <= maxLen &&
    SAFE_ID_RE.test(raw) &&
    !RESERVED_KEYS.has(raw)
  );
}

interface RoomInternal {
  snapshot: OnlineRoomSnapshot;
  clients: Map<string, WebSocket>;
  reconnectTokens: Map<string, string>;
  roundTimer: ReturnType<typeof setTimeout> | null;
  drawTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

interface ClientMeta {
  roomCode: string | null;
  playerId: string | null;
  msgCount: number;
  windowStart: number;
}

const rooms = new Map<string, RoomInternal>();
const clientMeta = new WeakMap<WebSocket, ClientMeta>();
const activeConnectionsByIp = new Map<string, number>();

function generateReconnectToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function tokensMatch(expected: string | undefined, received: unknown): boolean {
  if (!expected || typeof received !== 'string' || !received) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(received, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = '';
    for (let i = 0; i < 5; i += 1) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `PM${crypto.randomInt(100, 1000)}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Gracz';
  const trimmed = raw.trim().slice(0, 24);
  return trimmed || 'Gracz';
}

function sanitizeCategories(raw: unknown): Category[] {
  if (!Array.isArray(raw)) {
    return STANDARD_CATEGORIES.filter((c) => c.isDefaultActive);
  }
  const result: Category[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, 14)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<Category>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 28) : '';
    const rawId = typeof obj.id === 'string' ? obj.id.trim() : '';
    if (!name || !isSafeId(rawId, 40) || seen.has(rawId)) continue;
    seen.add(rawId);
    result.push({
      id: rawId,
      name,
      isStandard: Boolean(obj.isStandard),
      description: typeof obj.description === 'string' ? obj.description.slice(0, 80) : undefined,
      sampleWords: Array.isArray(obj.sampleWords)
        ? obj.sampleWords
            .filter((w): w is string => typeof w === 'string')
            .map((w) => w.trim().slice(0, 60))
            .filter((w) => w.length >= 2)
            .slice(0, 20)
        : undefined,
    });
  }
  return result.length > 0 ? result : STANDARD_CATEGORIES.filter((c) => c.isDefaultActive);
}

function sanitizeLetterConfig(raw: unknown): LetterPoolConfig {
  const fallback: LetterPoolConfig = {
    enabledLetters: [...CLASSIC_POLISH_LETTERS],
    drawOrder: 'mixed',
    strictPolishDiacritics: false,
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<LetterPoolConfig>;
  const enabled = Array.isArray(obj.enabledLetters)
    ? Array.from(
        new Set(
          obj.enabledLetters
            .filter((l): l is string => typeof l === 'string' && l.trim().length === 1)
            .map((l) => l.toLocaleUpperCase('pl-PL'))
        )
      )
    : fallback.enabledLetters;
  const drawOrder =
    obj.drawOrder === 'alternating' ||
    obj.drawOrder === 'vowels-only' ||
    obj.drawOrder === 'consonants-only' ||
    obj.drawOrder === 'mixed'
      ? obj.drawOrder
      : 'mixed';
  return {
    enabledLetters: enabled.length > 0 ? enabled : fallback.enabledLetters,
    drawOrder,
    strictPolishDiacritics: Boolean(obj.strictPolishDiacritics),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomInternal) {
  room.lastActivity = Date.now();
  const payload = JSON.stringify({ type: 'room:state', room: room.snapshot });
  room.clients.forEach((socket) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    }
  });
}

function clearTimers(room: RoomInternal) {
  if (room.roundTimer) {
    clearTimeout(room.roundTimer);
    room.roundTimer = null;
  }
  if (room.drawTimer) {
    clearTimeout(room.drawTimer);
    room.drawTimer = null;
  }
}

function finalizeCurrentRound(room: RoomInternal) {
  if (room.snapshot.phase !== 'PLAYING') return;
  clearTimers(room);
  room.snapshot.phase = 'ROUND_REVIEW';
  room.snapshot.roundEndsAt = null;
  recomputeAndCommitRound(room);
  broadcastRoom(room);
}

function recomputeAndCommitRound(room: RoomInternal) {
  const { snapshot } = room;
  if (!snapshot.currentLetter || !snapshot.currentLetterGroup) return;

  const evaluation = evaluateRound({
    roundNumber: snapshot.currentRound,
    letter: snapshot.currentLetter,
    letterGroup: snapshot.currentLetterGroup,
    players: snapshot.players,
    categories: snapshot.categories,
    answersByPlayer: snapshot.answersByPlayer,
    manualOverrides: snapshot.manualOverrides,
    strictPolishDiacritics: snapshot.letterConfig.strictPolishDiacritics,
  });

  // Update history idempotently for this round number
  const existingIdx = snapshot.roundHistory.findIndex(
    (h) => h.roundNumber === snapshot.currentRound
  );
  const record = {
    roundNumber: snapshot.currentRound,
    letter: snapshot.currentLetter,
    letterGroup: snapshot.currentLetterGroup,
    pointsByPlayer: evaluation.roundPointsByPlayer,
  };
  if (existingIdx >= 0) {
    snapshot.roundHistory[existingIdx] = record;
  } else {
    snapshot.roundHistory.push(record);
  }

  // Recompute cumulative player scores strictly from history
  snapshot.players = snapshot.players.map((p) => {
    const total = snapshot.roundHistory.reduce(
      (sum, h) => sum + (h.pointsByPlayer[p.id] ?? 0),
      0
    );
    return { ...p, score: total };
  });
}

function startNextRound(room: RoomInternal) {
  clearTimers(room);
  const { snapshot } = room;
  const lastGroup = snapshot.currentLetterGroup;
  const { letter, group } = drawNextLetter(
    snapshot.letterConfig.enabledLetters,
    snapshot.usedLetters,
    snapshot.letterConfig.drawOrder,
    lastGroup
  );

  snapshot.currentRound += 1;
  snapshot.currentLetter = letter;
  snapshot.currentLetterGroup = group;
  snapshot.usedLetters = [...snapshot.usedLetters, letter];
  snapshot.submittedPlayerIds = [];
  snapshot.answersByPlayer = {};
  snapshot.manualOverrides = {};
  snapshot.disputeVotes = {};
  snapshot.phase = 'DRAWING';
  snapshot.roundEndsAt = null;
  broadcastRoom(room);

  // Short synchronized letter stamp reveal before starting equal timer
  room.drawTimer = setTimeout(() => {
    room.drawTimer = null;
    if (snapshot.phase !== 'DRAWING') return;
    snapshot.phase = 'PLAYING';
    snapshot.roundEndsAt = Date.now() + snapshot.timeLimitSeconds * 1000;
    broadcastRoom(room);

    room.roundTimer = setTimeout(() => {
      finalizeCurrentRound(room);
    }, snapshot.timeLimitSeconds * 1000 + 800);
  }, 2400);
}

// Cleanup stale rooms every 15 minutes
const cleanupInterval = setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  rooms.forEach((room, code) => {
    if (room.lastActivity < cutoff) {
      clearTimers(room);
      rooms.delete(code);
    }
  });
}, 15 * 60 * 1000);
cleanupInterval.unref?.();

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'Nie znaleziono pokoju.' });
      return;
    }
    res.json({
      exists: true,
      code,
      phase: room.snapshot.phase,
      playerCount: room.snapshot.players.length,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname === '/ws') {
      // Verify browser Origin matches Host / X-Forwarded-Host when Origin is present
      const origin = req.headers.origin;
      if (typeof origin === 'string' && origin.length > 0) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          const forwardedHost = Array.isArray(req.headers['x-forwarded-host'])
            ? req.headers['x-forwarded-host'][0]
            : req.headers['x-forwarded-host'];
          const expectedHost = (forwardedHost || req.headers.host || '').split(',')[0].trim().toLowerCase();
          if (!expectedHost || originHost !== expectedHost) {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
            socket.destroy();
            return;
          }
        } catch {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      }

      const clientIp = req.socket.remoteAddress || 'unknown';
      const currentCount = activeConnectionsByIp.get(clientIp) ?? 0;
      if (currentCount >= MAX_CONNECTIONS_PER_IP) {
        socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }

    if (!isProduction && pathname === '/__vite_ws') {
      // Handled by Vite's internal WebSocket server attached below
      return;
    }

    socket.destroy();
  });

  if (isProduction) {
    const distPath =
      path.basename(__dirname) === 'dist'
        ? __dirname
        : path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  wss.on('connection', (ws, req) => {
    const clientIp = req.socket.remoteAddress || 'unknown';
    activeConnectionsByIp.set(
      clientIp,
      (activeConnectionsByIp.get(clientIp) ?? 0) + 1
    );
    let ipReleased = false;
    const releaseIp = () => {
      if (ipReleased) return;
      ipReleased = true;
      const next = (activeConnectionsByIp.get(clientIp) ?? 1) - 1;
      if (next <= 0) activeConnectionsByIp.delete(clientIp);
      else activeConnectionsByIp.set(clientIp, next);
    };
    ws.once('close', releaseIp);
    ws.on('error', releaseIp);

    clientMeta.set(ws, {
      roomCode: null,
      playerId: null,
      msgCount: 0,
      windowStart: Date.now(),
    });

    ws.on('message', (data) => {
      const metaState = clientMeta.get(ws);
      if (metaState) {
        const now = Date.now();
        if (now - metaState.windowStart > WS_RATE_WINDOW_MS) {
          metaState.windowStart = now;
          metaState.msgCount = 0;
        }
        metaState.msgCount += 1;
        if (metaState.msgCount > WS_RATE_MAX_MESSAGES) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Zbyt wiele żądań. Odczekaj chwilę i spróbuj ponownie.',
          });
          return;
        }
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Nieprawidłowy format wiadomości.' });
        return;
      }

      const eventType = typeof msg.type === 'string' ? msg.type : '';

      if (eventType === 'room:create') {
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Osiągnięto maksymalną liczbę aktywnych pokojów. Spróbuj później.',
          });
          return;
        }

        const playerId = isSafeId(msg.playerId, 48)
          ? msg.playerId
          : `p_${crypto.randomBytes(6).toString('hex')}`;
        const playerName = sanitizeName(msg.playerName);
        const code = generateRoomCode();
        const reconnectToken = generateReconnectToken();
        const rounds = Math.min(10, Math.max(1, Number(msg.rounds) || 5));
        const timeLimitSeconds = Math.min(
          240,
          Math.max(20, Number(msg.timeLimitSeconds) || 60)
        );
        const categories = sanitizeCategories(msg.categories);
        const letterConfig = sanitizeLetterConfig(msg.letterConfig);

        const hostPlayer: Player = {
          id: playerId,
          name: playerName,
          isHost: true,
          connected: true,
          score: 0,
        };

        const room: RoomInternal = {
          snapshot: {
            code,
            phase: 'LOBBY',
            hostId: playerId,
            players: [hostPlayer],
            rounds,
            currentRound: 0,
            timeLimitSeconds,
            categories,
            letterConfig,
            usedLetters: [],
            currentLetter: null,
            currentLetterGroup: null,
            roundEndsAt: null,
            submittedPlayerIds: [],
            answersByPlayer: {},
            manualOverrides: {},
            roundHistory: [],
            disputeVotes: {},
          },
          clients: new Map([[playerId, ws]]),
          reconnectTokens: new Map([[playerId, reconnectToken]]),
          roundTimer: null,
          drawTimer: null,
          lastActivity: Date.now(),
        };

        rooms.set(code, room);
        const currentMeta = clientMeta.get(ws);
        clientMeta.set(ws, {
          roomCode: code,
          playerId,
          msgCount: currentMeta?.msgCount ?? 1,
          windowStart: currentMeta?.windowStart ?? Date.now(),
        });
        sendJson(ws, { type: 'room:joined', code, playerId, reconnectToken });
        broadcastRoom(room);
        return;
      }

      if (eventType === 'room:join') {
        const code =
          typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Nie znaleziono pokoju o podanym kodzie.',
          });
          return;
        }

        const playerId = isSafeId(msg.playerId, 48)
          ? msg.playerId
          : `p_${crypto.randomBytes(6).toString('hex')}`;
        const playerName = sanitizeName(msg.playerName);

        let issuedToken: string;
        const existing = room.snapshot.players.find((p) => p.id === playerId);
        if (existing) {
          const expectedToken = room.reconnectTokens.get(playerId);
          if (!tokensMatch(expectedToken, msg.reconnectToken)) {
            sendJson(ws, {
              type: 'room:error',
              message: 'Brak uprawnień do ponownego połączenia z tą sesją.',
            });
            return;
          }
          issuedToken = expectedToken!;
          existing.name = playerName;
          existing.connected = true;
        } else {
          if (room.snapshot.phase !== 'LOBBY') {
            sendJson(ws, {
              type: 'room:error',
              message: 'Rozgrywka w tym pokoju już trwa.',
            });
            return;
          }
          if (room.snapshot.players.length >= 12) {
            sendJson(ws, {
              type: 'room:error',
              message: 'Pokój jest pełny (maks. 12 graczy).',
            });
            return;
          }
          issuedToken = generateReconnectToken();
          room.reconnectTokens.set(playerId, issuedToken);
          room.snapshot.players.push({
            id: playerId,
            name: playerName,
            isHost: false,
            connected: true,
            score: 0,
          });
        }

        room.clients.set(playerId, ws);
        const currentMeta = clientMeta.get(ws);
        clientMeta.set(ws, {
          roomCode: code,
          playerId,
          msgCount: currentMeta?.msgCount ?? 1,
          windowStart: currentMeta?.windowStart ?? Date.now(),
        });
        sendJson(ws, {
          type: 'room:joined',
          code,
          playerId,
          reconnectToken: issuedToken,
        });
        broadcastRoom(room);
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta?.roomCode || !meta?.playerId) {
        sendJson(ws, { type: 'room:error', message: 'Najpierw dołącz do pokoju.' });
        return;
      }
      const room = rooms.get(meta.roomCode);
      if (!room) {
        sendJson(ws, { type: 'room:error', message: 'Pokój wygasł.' });
        return;
      }

      const isHost = room.snapshot.hostId === meta.playerId;

      if (eventType === 'room:updateConfig' && isHost && room.snapshot.phase === 'LOBBY') {
        if (msg.rounds !== undefined) {
          room.snapshot.rounds = Math.min(10, Math.max(1, Number(msg.rounds) || 5));
        }
        if (msg.timeLimitSeconds !== undefined) {
          room.snapshot.timeLimitSeconds = Math.min(
            240,
            Math.max(20, Number(msg.timeLimitSeconds) || 60)
          );
        }
        if (msg.categories !== undefined) {
          room.snapshot.categories = sanitizeCategories(msg.categories);
        }
        if (msg.letterConfig !== undefined) {
          room.snapshot.letterConfig = sanitizeLetterConfig(msg.letterConfig);
        }
        broadcastRoom(room);
        return;
      }

      if (eventType === 'room:startGame' && isHost && room.snapshot.phase === 'LOBBY') {
        room.snapshot.currentRound = 0;
        room.snapshot.usedLetters = [];
        room.snapshot.roundHistory = [];
        room.snapshot.players = room.snapshot.players.map((p) => ({ ...p, score: 0 }));
        startNextRound(room);
        return;
      }

      if (eventType === 'round:submit' && room.snapshot.phase === 'PLAYING') {
        const answers: AnswersByCategory = {};
        if (msg.answers && typeof msg.answers === 'object') {
          const raw = msg.answers as Record<string, unknown>;
          room.snapshot.categories.forEach((cat) => {
            const val = raw[cat.id];
            answers[cat.id] = typeof val === 'string' ? val.trim().slice(0, 60) : '';
          });
        }
        room.snapshot.answersByPlayer[meta.playerId] = answers;
        if (!room.snapshot.submittedPlayerIds.includes(meta.playerId)) {
          room.snapshot.submittedPlayerIds.push(meta.playerId);
        }

        const connectedIds = room.snapshot.players
          .filter((p) => p.connected !== false)
          .map((p) => p.id);
        const allSubmitted =
          connectedIds.length > 0 &&
          connectedIds.every((id) => room.snapshot.submittedPlayerIds.includes(id));

        if (allSubmitted) {
          finalizeCurrentRound(room);
        } else {
          broadcastRoom(room);
        }
        return;
      }

      if (eventType === 'round:forceEnd' && isHost && room.snapshot.phase === 'PLAYING') {
        finalizeCurrentRound(room);
        return;
      }

      if (eventType === 'dispute:resolve' && room.snapshot.phase === 'ROUND_REVIEW') {
        const key = typeof msg.overrideKey === 'string' ? msg.overrideKey : '';
        const decision =
          msg.decision === 'accepted' || msg.decision === 'rejected'
            ? msg.decision
            : null;
        if (!key || !decision) return;

        // Validate overrideKey format `${playerId}::${categoryId}` against room entities
        const parts = key.split('::');
        if (parts.length !== 2 || !parts[0] || !parts[1]) return;
        const [targetPlayerId, targetCategoryId] = parts;
        const playerExists = room.snapshot.players.some(
          (p) => p.id === targetPlayerId
        );
        const categoryExists = room.snapshot.categories.some(
          (c) => c.id === targetCategoryId
        );
        if (!playerExists || !categoryExists) return;

        // Track per-player votes and let host confirm decisively
        if (!room.snapshot.disputeVotes[key]) {
          room.snapshot.disputeVotes[key] = {};
        }
        room.snapshot.disputeVotes[key][meta.playerId] = decision;

        let overridesChanged = false;
        if (isHost) {
          overridesChanged = room.snapshot.manualOverrides[key] !== decision;
          room.snapshot.manualOverrides[key] = decision;
        } else {
          const votes = Object.values(room.snapshot.disputeVotes[key]);
          const acceptedCount = votes.filter((v) => v === 'accepted').length;
          const rejectedCount = votes.filter((v) => v === 'rejected').length;
          const connectedCount = room.snapshot.players.filter(
            (p) => p.connected !== false
          ).length;
          const needed = Math.floor(Math.max(1, connectedCount) / 2) + 1;
          if (acceptedCount >= needed) {
            overridesChanged = room.snapshot.manualOverrides[key] !== 'accepted';
            room.snapshot.manualOverrides[key] = 'accepted';
          } else if (rejectedCount >= needed) {
            overridesChanged = room.snapshot.manualOverrides[key] !== 'rejected';
            room.snapshot.manualOverrides[key] = 'rejected';
          }
        }
        if (overridesChanged) {
          recomputeAndCommitRound(room);
        }
        broadcastRoom(room);
        return;
      }

      if (eventType === 'round:next' && isHost && room.snapshot.phase === 'ROUND_REVIEW') {
        recomputeAndCommitRound(room);
        if (room.snapshot.currentRound >= room.snapshot.rounds) {
          room.snapshot.phase = 'GAME_OVER';
          room.snapshot.roundEndsAt = null;
          broadcastRoom(room);
        } else {
          startNextRound(room);
        }
        return;
      }

      if (eventType === 'room:rematch' && isHost) {
        clearTimers(room);
        room.snapshot.phase = 'LOBBY';
        room.snapshot.currentRound = 0;
        room.snapshot.usedLetters = [];
        room.snapshot.currentLetter = null;
        room.snapshot.currentLetterGroup = null;
        room.snapshot.roundEndsAt = null;
        room.snapshot.submittedPlayerIds = [];
        room.snapshot.answersByPlayer = {};
        room.snapshot.manualOverrides = {};
        room.snapshot.disputeVotes = {};
        room.snapshot.roundHistory = [];
        room.snapshot.players = room.snapshot.players.map((p) => ({ ...p, score: 0 }));
        broadcastRoom(room);
        return;
      }
    });

    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      if (!meta?.roomCode || !meta?.playerId) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      // Ignore stale socket close if player already reconnected on a newer socket
      if (room.clients.get(meta.playerId) !== ws) return;

      const player = room.snapshot.players.find((p) => p.id === meta.playerId);
      if (player) {
        player.connected = false;
      }
      room.clients.delete(meta.playerId);
      if (
        room.snapshot.hostId === meta.playerId &&
        room.snapshot.players.some((p) => p.connected !== false)
      ) {
        const nextHost = room.snapshot.players.find((p) => p.connected !== false);
        if (nextHost) {
          room.snapshot.hostId = nextHost.id;
          room.snapshot.players.forEach((p) => {
            p.isHost = p.id === nextHost.id;
          });
        }
      }

      // If all remaining connected players already submitted during PLAYING, finalize round right away
      if (room.snapshot.phase === 'PLAYING') {
        const connectedIds = room.snapshot.players
          .filter((p) => p.connected !== false)
          .map((p) => p.id);
        if (
          connectedIds.length > 0 &&
          connectedIds.every((id) => room.snapshot.submittedPlayerIds.includes(id))
        ) {
          finalizeCurrentRound(room);
          return;
        }
      }

      broadcastRoom(room);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Serwer Państwa Miasta działa na http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Błąd uruchomienia serwera:', err);
  process.exit(1);
});
