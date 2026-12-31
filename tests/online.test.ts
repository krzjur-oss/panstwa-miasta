import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { WebSocket } from 'ws';
import {
  buildProductionCsp,
  createAppServer,
  parseTrustProxy,
  resolveClientIp,
  resolveExpectedHost,
} from '../server.ts';
import { STANDARD_CATEGORIES } from '../src/data/categories.ts';
import { OnlineRoomClient, WebSocketLike } from '../src/lib/onlineClient.ts';
import { OnlineRoomSnapshot } from '../src/types/game.ts';

function connectWs(url: string, headers?: Record<string, string>): Promise<{
  ws: WebSocket;
  messages: Array<Record<string, unknown>>;
  waitFor: (predicate: (msg: Record<string, unknown>) => boolean, timeoutMs?: number) => Promise<Record<string, unknown>>;
}> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { headers });
    const messages: Array<Record<string, unknown>> = [];
    const waiters: Array<{
      predicate: (msg: Record<string, unknown>) => boolean;
      resolve: (msg: Record<string, unknown>) => void;
      timer: ReturnType<typeof setTimeout>;
    }> = [];

    ws.on('message', (data) => {
      const parsed = JSON.parse(String(data)) as Record<string, unknown>;
      messages.push(parsed);
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        if (waiters[i].predicate(parsed)) {
          const w = waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.resolve(parsed);
        }
      }
    });

    ws.once('open', () => {
      resolve({
        ws,
        messages,
        waitFor: (predicate, timeoutMs = 4000) => {
          const existing = messages.find(predicate);
          if (existing) return Promise.resolve(existing);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              const idx = waiters.findIndex((w) => w.timer === timer);
              if (idx >= 0) waiters.splice(idx, 1);
              rej(new Error('Timeout waiting for WebSocket message'));
            }, timeoutMs);
            waiters.push({ predicate, resolve: res, timer });
          });
        },
      });
    });

    ws.once('error', (err) => reject(err));
  });
}

describe('Serwer online — poufność odpowiedzi, CSP, proxy i rate limit', () => {
  it('nie ujawnia treści odpowiedzi gracza A graczowi B przed końcem rundy', async () => {
    const appServer = await createAppServer({
      isProduction: true,
      trustProxy: false,
      drawRevealMs: 25,
    });
    await new Promise<void>((resolve) => appServer.server.listen(0, '127.0.0.1', resolve));
    const addr = appServer.server.address() as { port: number };
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

    let clientA: WebSocket | null = null;
    let clientB: WebSocket | null = null;

    try {
      const a = await connectWs(wsUrl);
      clientA = a.ws;
      const b = await connectWs(wsUrl);
      clientB = b.ws;

      a.ws.send(
        JSON.stringify({
          type: 'room:create',
          playerId: 'playerA',
          playerName: 'Alicja',
          rounds: 2,
          timeLimitSeconds: 60,
          categories: STANDARD_CATEGORIES.slice(0, 2),
          letterConfig: {
            enabledLetters: ['P'],
            drawOrder: 'mixed',
            strictPolishDiacritics: true,
          },
        })
      );

      const joinedA = await a.waitFor((m) => m.type === 'room:joined');
      const code = String(joinedA.code);

      b.ws.send(
        JSON.stringify({
          type: 'room:join',
          code,
          playerId: 'playerB',
          playerName: 'Bartek',
        })
      );
      await b.waitFor((m) => m.type === 'room:joined');
      await a.waitFor(
        (m) => m.type === 'room:state' && (m.room as OnlineRoomSnapshot).players.length === 2
      );

      a.ws.send(JSON.stringify({ type: 'room:startGame' }));
      await b.waitFor(
        (m) => m.type === 'room:state' && (m.room as OnlineRoomSnapshot).phase === 'PLAYING'
      );

      const secretAnswer = 'SekretnaPolskaOdpowiedz987';
      const secretCity = 'SekretnyPoznan987';
      const bMsgCountBefore = b.messages.length;

      a.ws.send(
        JSON.stringify({
          type: 'round:submit',
          answers: {
            panstwo: secretAnswer,
            miasto: secretCity,
          },
        })
      );

      const bUpdate = await b.waitFor(
        (m) =>
          m.type === 'room:state' &&
          (m.room as OnlineRoomSnapshot).phase === 'PLAYING' &&
          (m.room as OnlineRoomSnapshot).submittedPlayerIds.includes('playerA')
      );

      // Verify raw JSON payloads received by B during PLAYING contain ZERO traces of A's answers
      const bPlayingPayloads = b.messages.slice(bMsgCountBefore);
      for (const msg of bPlayingPayloads) {
        const serialized = JSON.stringify(msg);
        assert.equal(serialized.includes(secretAnswer), false, 'Odpowiedź A wyciekła do B!');
        assert.equal(serialized.includes(secretCity), false, 'Miasto A wyciekło do B!');
        if (msg.type === 'room:state') {
          const roomSnap = msg.room as OnlineRoomSnapshot;
          assert.equal(roomSnap.answersByPlayer.playerA, undefined);
        }
      }
      assert.ok((bUpdate.room as OnlineRoomSnapshot).submittedPlayerIds.includes('playerA'));

      // Verify player A can resubmit/update own answer while still in PLAYING
      const updatedAnswer = 'PoprawionaPolska123';
      a.ws.send(
        JSON.stringify({
          type: 'round:submit',
          answers: { panstwo: updatedAnswer, miasto: 'Paryż' },
        })
      );
      await a.waitFor(
        (m) =>
          m.type === 'room:state' &&
          (m.room as OnlineRoomSnapshot).answersByPlayer?.playerA?.panstwo === updatedAnswer
      );
      for (const msg of b.messages) {
        assert.equal(JSON.stringify(msg).includes(updatedAnswer), false);
      }

      // When B submits, round transitions to ROUND_REVIEW and BOTH players see full answers
      b.ws.send(
        JSON.stringify({
          type: 'round:submit',
          answers: { panstwo: 'Portugalia', miasto: 'Praga' },
        })
      );

      const reviewA = await a.waitFor(
        (m) => m.type === 'room:state' && (m.room as OnlineRoomSnapshot).phase === 'ROUND_REVIEW'
      );
      const reviewB = await b.waitFor(
        (m) => m.type === 'room:state' && (m.room as OnlineRoomSnapshot).phase === 'ROUND_REVIEW'
      );

      assert.equal(
        (reviewA.room as OnlineRoomSnapshot).answersByPlayer.playerA.panstwo,
        updatedAnswer
      );
      assert.equal(
        (reviewB.room as OnlineRoomSnapshot).answersByPlayer.playerA.panstwo,
        updatedAnswer
      );
      assert.equal(
        (reviewB.room as OnlineRoomSnapshot).answersByPlayer.playerB.panstwo,
        'Portugalia'
      );
    } finally {
      clientA?.close();
      clientB?.close();
      await appServer.close();
    }
  });

  it('ustawia CSP, nagłówki bezpieczeństwa i nie ufa X-Forwarded-Host bez TRUST_PROXY', async () => {
    const appServer = await createAppServer({
      isProduction: true,
      trustProxy: false,
    });
    await new Promise<void>((resolve) => appServer.server.listen(0, '127.0.0.1', resolve));
    const addr = appServer.server.address() as { port: number };

    try {
      const res = await new Promise<http.IncomingMessage>((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${addr.port}/api/health`, resolve);
        req.on('error', reject);
      });
      res.resume();
      assert.equal(res.headers['x-content-type-options'], 'nosniff');
      assert.equal(res.headers['referrer-policy'], 'strict-origin-when-cross-origin');
      const csp = String(res.headers['content-security-policy'] ?? '');
      assert.ok(csp.includes("frame-ancestors 'none'"));
      assert.ok(csp.includes('https://fonts.googleapis.com'));
      assert.equal(csp.includes('unsafe-eval'), false);
      assert.equal(parseTrustProxy(undefined), false);
      assert.equal(parseTrustProxy('1'), 1);
      assert.ok(buildProductionCsp().includes("object-src 'none'"));

      // Spoofed X-Forwarded-Host must NOT bypass Origin check when trustProxy=false
      const statusCode = await new Promise<number>((resolve) => {
        const req = http.request({
          hostname: '127.0.0.1',
          port: addr.port,
          path: '/ws',
          headers: {
            Connection: 'Upgrade',
            Upgrade: 'websocket',
            'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
            'Sec-WebSocket-Version': '13',
            Origin: 'https://evil.example',
            'X-Forwarded-Host': 'evil.example',
          },
        });
        req.on('response', (r) => {
          r.resume();
          resolve(r.statusCode ?? 0);
        });
        req.on('error', () => resolve(403));
        req.end();
      });
      assert.equal(statusCode, 403);
    } finally {
      await appServer.close();
    }
  });

  it('zamyka nadużywające połączenie po przekroczeniu limitu wiadomości', async () => {
    const appServer = await createAppServer({
      isProduction: true,
      rateWindowMs: 5000,
      rateMaxMessages: 5,
      rateCloseThreshold: 8,
    });
    await new Promise<void>((resolve) => appServer.server.listen(0, '127.0.0.1', resolve));
    const addr = appServer.server.address() as { port: number };
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

    try {
      const spammer = await connectWs(wsUrl);
      const closedPromise = new Promise<number>((resolve) => {
        spammer.ws.once('close', (code) => resolve(code));
      });
      for (let i = 0; i < 12; i += 1) {
        if (spammer.ws.readyState === WebSocket.OPEN) {
          spammer.ws.send(JSON.stringify({ type: 'noop' }));
        }
      }
      const closeCode = await closedPromise;
      assert.equal(closeCode, 1008);
    } finally {
      await appServer.close();
    }
  });
});

describe('TRUST_PROXY — domyślny brak zaufania, liczba hopów, Origin i IP WebSocket', () => {
  it('parsuje bezpieczne wartości i odrzuca true oraz błędne wpisy bez awarii', () => {
    const warnings: string[] = [];
    const warn = (msg: string) => warnings.push(msg);

    assert.equal(parseTrustProxy(undefined, warn), false);
    assert.equal(parseTrustProxy('', warn), false);
    assert.equal(parseTrustProxy('   ', warn), false);
    assert.equal(parseTrustProxy('0', warn), false);
    assert.equal(parseTrustProxy('00', warn), false);
    assert.equal(parseTrustProxy('false', warn), false);
    assert.equal(parseTrustProxy('FALSE', warn), false);
    assert.equal(parseTrustProxy(false, warn), false);
    assert.equal(warnings.length, 0);

    assert.equal(parseTrustProxy('1', warn), 1);
    assert.equal(parseTrustProxy('2', warn), 2);
    assert.equal(parseTrustProxy('10', warn), 10);
    assert.equal(parseTrustProxy(3, warn), 3);
    assert.equal(warnings.length, 0);

    const invalidInputs: Array<string | number | boolean> = [
      true,
      'true',
      'TRUE',
      '-1',
      '1.5',
      '11',
      '999',
      'invalid',
      '192.168.1.999',
      'loopback',
      -2,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ];
    for (const bad of invalidInputs) {
      assert.equal(parseTrustProxy(bad, warn), false, `Powinno odrzucić: ${String(bad)}`);
    }
    assert.equal(warnings.length, invalidInputs.length);
  });

  it('wyznacza IP klienta i oczekiwany Host zgodnie z liczbą zaufanych proxy', () => {
    const fakeReq = (
      remoteAddress: string,
      headers: Record<string, string>
    ) =>
      ({
        socket: { remoteAddress },
        headers,
      }) as unknown as http.IncomingMessage;

    // Default (false): always ignore X-Forwarded-For / X-Forwarded-Host
    assert.equal(
      resolveClientIp(
        fakeReq('::ffff:10.0.0.5', { 'x-forwarded-for': '203.0.113.9' }),
        false
      ),
      '10.0.0.5'
    );
    assert.equal(
      resolveExpectedHost(
        fakeReq('10.0.0.5', {
          host: 'localhost:3000',
          'x-forwarded-host': 'evil.example',
        }),
        false
      ),
      'localhost:3000'
    );

    // 1 trusted proxy: ignore spoofed leftmost IP/host, ignore garbage tokens
    assert.equal(
      resolveClientIp(
        fakeReq('10.0.0.1', { 'x-forwarded-for': '6.6.6.6, 203.0.113.7' }),
        1
      ),
      '203.0.113.7'
    );
    assert.equal(
      resolveClientIp(
        fakeReq('10.0.0.1', { 'x-forwarded-for': 'not-an-ip, ::ffff:198.51.100.10' }),
        1
      ),
      '198.51.100.10'
    );
    assert.equal(
      resolveClientIp(fakeReq('10.0.0.1', { 'x-forwarded-for': 'bogus' }), 1),
      '10.0.0.1'
    );
    assert.equal(
      resolveExpectedHost(
        fakeReq('10.0.0.1', {
          host: 'internal:3000',
          'x-forwarded-host': 'evil.example, app.example.com',
        }),
        1
      ),
      'app.example.com'
    );

    // 2 trusted proxies
    assert.equal(
      resolveClientIp(
        fakeReq('10.0.0.2', { 'x-forwarded-for': '6.6.6.6, 203.0.113.7, 10.0.0.1' }),
        2
      ),
      '203.0.113.7'
    );
  });

  it('uruchamia się bez TRUST_PROXY i nie zawiesza na błędnej wartości', async () => {
    const prev = process.env.TRUST_PROXY;
    delete process.env.TRUST_PROXY;

    const appDefault = await createAppServer({ isProduction: true });
    assert.equal(appDefault.app.get('trust proxy'), false);
    await appDefault.close();

    const appInvalid = await createAppServer({
      isProduction: true,
      trustProxy: 'invalid-proxy-value',
    });
    assert.equal(appInvalid.app.get('trust proxy'), false);
    await appInvalid.close();

    if (prev === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prev;
  });

  it('chroni Origin WebSocket przy włączonym TRUST_PROXY=1 i odrzuca Origin: null', async () => {
    const appServer = await createAppServer({
      isProduction: true,
      trustProxy: 1,
    });
    await new Promise<void>((resolve) => appServer.server.listen(0, '127.0.0.1', resolve));
    const addr = appServer.server.address() as { port: number };

    const upgradeStatus = (headers: Record<string, string>) =>
      new Promise<number>((resolve) => {
        const req = http.request({
          hostname: '127.0.0.1',
          port: addr.port,
          path: '/ws',
          headers: {
            Connection: 'Upgrade',
            Upgrade: 'websocket',
            'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
            'Sec-WebSocket-Version': '13',
            ...headers,
          },
        });
        req.on('upgrade', (_res, sock) => {
          sock.destroy();
          resolve(101);
        });
        req.on('response', (r) => {
          r.resume();
          resolve(r.statusCode ?? 0);
        });
        req.on('error', () => resolve(0));
        req.end();
      });

    try {
      // Valid origin matching rightmost trusted X-Forwarded-Host
      assert.equal(
        await upgradeStatus({
          Origin: 'https://app.example.com',
          'X-Forwarded-Host': 'evil.example, app.example.com',
        }),
        101
      );
      // Spoofed origin matching leftmost untrusted entry must be rejected
      assert.equal(
        await upgradeStatus({
          Origin: 'https://evil.example',
          'X-Forwarded-Host': 'evil.example, app.example.com',
        }),
        403
      );
      // Null and non-http(s) origins must be rejected
      assert.equal(
        await upgradeStatus({
          Origin: 'null',
          'X-Forwarded-Host': 'app.example.com',
        }),
        403
      );
      assert.equal(
        await upgradeStatus({
          Origin: 'javascript:alert(1)',
          'X-Forwarded-Host': 'app.example.com',
        }),
        403
      );
    } finally {
      await appServer.close();
    }
  });
});

describe('OnlineRoomClient — timeout, błędy, połączenie i brak równoległego reconnect', () => {
  function createFakeSocket() {
    let closedCount = 0;
    const sent: string[] = [];
    const sock: WebSocketLike & { getClosedCount: () => number; getSent: () => string[] } = {
      readyState: 0,
      onopen: null,
      onerror: null,
      onmessage: null,
      onclose: null,
      send: (data: string) => sent.push(data),
      close: () => {
        closedCount += 1;
        sock.readyState = 3;
      },
      getClosedCount: () => closedCount,
      getSent: () => sent,
    };
    return sock;
  }

  it('timeout zamyka socket i odrzuca Promise czytelnym błędem', async () => {
    const fake = createFakeSocket();
    const client = new OnlineRoomClient('p1', () => {}, {
      connectTimeoutMs: 40,
      wsUrl: 'ws://test/ws',
      wsFactory: () => fake,
    });
    await assert.rejects(
      () => client.joinRoom('ABCDE', 'Ania'),
      /Przekroczono czas oczekiwania/i
    );
    assert.equal(fake.getClosedCount(), 1);
  });

  it('obsługuje błąd połączenia i nie otwiera równoległych prób', async () => {
    let created = 0;
    const client = new OnlineRoomClient('p1', () => {}, {
      connectTimeoutMs: 500,
      wsUrl: 'ws://test/ws',
      wsFactory: () => {
        created += 1;
        const sock = createFakeSocket();
        queueMicrotask(() => sock.onerror?.({}));
        return sock;
      },
    });
    const p1 = client.joinRoom('ABCDE', 'Ania');
    const p2 = client.joinRoom('ABCDE', 'Ania');
    await assert.rejects(async () => Promise.all([p1, p2]), /Nie udało się połączyć/i);
    assert.equal(created, 1);
  });

  it('łączy się poprawnie, wysyła join i ręczne rozłączenie zatrzymuje reconnect', async () => {
    let created = 0;
    const sockets: ReturnType<typeof createFakeSocket>[] = [];
    const client = new OnlineRoomClient('p1', () => {}, {
      connectTimeoutMs: 500,
      baseReconnectDelayMs: 30,
      wsUrl: 'ws://test/ws',
      wsFactory: () => {
        created += 1;
        const sock = createFakeSocket();
        sockets.push(sock);
        queueMicrotask(() => {
          sock.readyState = 1;
          sock.onopen?.({});
        });
        return sock;
      },
    });
    await client.joinRoom('ABCDE', 'Ania');
    assert.equal(created, 1);
    assert.equal(sockets[0].getSent().length, 1);
    sockets[0].onmessage?.({
      data: JSON.stringify({ type: 'room:joined', code: 'ABCDE', reconnectToken: 'tok1' }),
    });
    client.disconnect();
    // Wait briefly to confirm no reconnect socket is spawned after manual disconnect
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(created, 1);
  });
});
