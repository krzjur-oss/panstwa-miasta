import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BluetoothGameBridge, sanitizeIncomingPacket } from '../src/lib/bluetooth.ts';
import { BluetoothSyncPacket } from '../src/types/game.ts';

describe('Walidacja i transport pakietów Bluetooth', () => {
  it('akceptuje poprawne pakiety i normalizuje polskie litery', () => {
    const start = sanitizeIncomingPacket({
      type: 'START_ROUND',
      roundNumber: 2,
      letter: 'ą',
      letterGroup: 'samogloska',
      timeLimitSeconds: 60,
      timestamp: Date.now(),
    });
    assert.ok(start);
    assert.equal(start.letter, 'Ą');

    const submit = sanitizeIncomingPacket({
      type: 'SUBMIT_ANSWERS',
      answers: {
        panstwo: '  Polska ',
        __proto__: 'evil',
      },
      timestamp: Date.now(),
    });
    assert.ok(submit);
    assert.equal(submit.answers?.panstwo, 'Polska');
  });

  it('odrzuca niepoprawne litery, błędne overrideKey i brakujące pola', () => {
    assert.equal(
      sanitizeIncomingPacket({
        type: 'START_ROUND',
        letter: '😀',
        letterGroup: 'samogloska',
        timestamp: Date.now(),
      }),
      null
    );
    assert.equal(
      sanitizeIncomingPacket({
        type: 'DISPUTE_DECISION',
        overrideKey: 'p1::cat::extra',
        decision: 'accepted',
        timestamp: Date.now(),
      }),
      null
    );
    assert.equal(
      sanitizeIncomingPacket({
        type: 'DISPUTE_DECISION',
        overrideKey: '__proto__::panstwo',
        decision: 'accepted',
        timestamp: Date.now(),
      }),
      null
    );
    assert.equal(
      sanitizeIncomingPacket({
        type: 'SUBMIT_ANSWERS',
        timestamp: Date.now(),
      }),
      null
    );
  });

  it('dekoduje wyłącznie wycinek DataView z niezerowym byteOffset', () => {
    const bridge = new BluetoothGameBridge();
    const received: BluetoothSyncPacket[] = [];
    bridge.setListeners((p) => received.push(p), () => {});

    const payloadJson = JSON.stringify({
      type: 'GAME_END',
      timestamp: 12345,
    });
    const encoded = new TextEncoder().encode(payloadJson);
    const backing = new Uint8Array(encoded.byteLength + 12);
    backing.fill(88); // garbage prefix/suffix bytes
    backing.set(encoded, 5);
    const view = new DataView(backing.buffer, 5, encoded.byteLength);

    // Invoke internal incoming bytes handler using the exact slice pattern from connect()
    const slice = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    (bridge as unknown as { handleIncomingBytes: (s: Uint8Array) => void }).handleIncomingBytes(slice);

    assert.equal(received.length, 1);
    assert.equal(received[0].type, 'GAME_END');
    assert.equal(received[0].timestamp, 12345);
  });

  it('fragmentuje i składa duży pakiet UTF-8 z polskimi znakami', async () => {
    const bridge = new BluetoothGameBridge();
    const frames: Uint8Array[] = [];
    const received: BluetoothSyncPacket[] = [];
    bridge.setListeners((p) => received.push(p), () => {});

    const fakeChar = {
      writeValue: async (data: BufferSource) => {
        const view = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
        frames.push(view.slice());
      },
      startNotifications: async () => fakeChar,
      addEventListener: () => {},
    };
    (bridge as unknown as { characteristic: typeof fakeChar }).characteristic = fakeChar;

    const largePacket: BluetoothSyncPacket = {
      type: 'SUBMIT_ANSWERS',
      senderName: 'Łukasz',
      answers: {
        panstwo: 'Wybrzeże Kości Słoniowej',
        miasto: 'Ostrowiec Świętokrzyski',
        roslina: 'Niezapominajka żółta',
        zwierze: 'Niedźwiedź brunatny',
        rzecz: 'Śrubokręt krzyżakowy',
        imie: 'Przemysław',
        zawod: 'Fizjoterapeutka',
      },
      timestamp: 99999,
    };

    await bridge.sendPacket(largePacket);
    assert.ok(frames.length > 1, 'Duży pakiet powinien być podzielony na fragmenty');
    for (const frame of frames) {
      assert.ok(frame.byteLength <= 180, `Fragment przekroczył 180 B: ${frame.byteLength}`);
      (bridge as unknown as { handleIncomingBytes: (s: Uint8Array) => void }).handleIncomingBytes(frame);
    }

    assert.equal(received.length, 1);
    assert.equal(received[0].answers?.miasto, 'Ostrowiec Świętokrzyski');
    assert.equal(received[0].answers?.imie, 'Przemysław');
  });
});
