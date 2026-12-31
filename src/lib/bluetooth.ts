import { BluetoothSyncPacket } from '../types/game.ts';
import { normalizePolishLetter } from './letterPool.ts';

// Dokumentowany profil GATT do synchronizacji rundy Państwa Miasta.
export const PM_SERVICE_UUID = '0000ff10-0000-1000-8000-00805f9b34fb';
export const PM_CHARACTERISTIC_UUID = '0000ff11-0000-1000-8000-00805f9b34fb';

// Bezpieczny rozmiar pojedynczego ładunku GATT (uwzględnia narzut nagłówka ATT/BLE).
const BLE_MAX_CHUNK_BYTES = 180;
const BLE_MAX_PACKET_BYTES = 4096;
const MAX_CONCURRENT_CHUNK_BUFFERS = 8;
const CHUNK_PREFIX = 'PM#';
const CHUNK_REASSEMBLY_TIMEOUT_MS = 10000;
const VALID_PACKET_TYPES = new Set([
  'START_ROUND',
  'SUBMIT_ANSWERS',
  'DISPUTE_DECISION',
  'GAME_END',
]);
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_KEY_RE = /^[a-zA-Z0-9_-]{1,48}$/;

export function sanitizeIncomingPacket(raw: unknown): BluetoothSyncPacket | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.type !== 'string' || !VALID_PACKET_TYPES.has(obj.type)) {
    return null;
  }
  if (typeof obj.timestamp !== 'number' || !Number.isFinite(obj.timestamp)) {
    return null;
  }

  const out: BluetoothSyncPacket = {
    type: obj.type as BluetoothSyncPacket['type'],
    timestamp: obj.timestamp,
  };

  if (typeof obj.roundNumber === 'number' && Number.isFinite(obj.roundNumber)) {
    out.roundNumber = Math.max(1, Math.min(20, Math.floor(obj.roundNumber)));
  }
  if (obj.letter !== undefined) {
    const normalized = normalizePolishLetter(obj.letter);
    if (!normalized) return null;
    out.letter = normalized;
  }
  if (obj.letterGroup === 'samogloska' || obj.letterGroup === 'spolgloska') {
    out.letterGroup = obj.letterGroup;
  }
  if (typeof obj.timeLimitSeconds === 'number' && Number.isFinite(obj.timeLimitSeconds)) {
    out.timeLimitSeconds = Math.max(20, Math.min(240, Math.floor(obj.timeLimitSeconds)));
  }
  if (typeof obj.senderName === 'string') {
    out.senderName = obj.senderName.trim().slice(0, 24);
  }
  if (obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)) {
    const cleanAnswers: Record<string, string> = Object.create(null);
    let count = 0;
    for (const [k, v] of Object.entries(obj.answers as Record<string, unknown>)) {
      if (count >= 20) break;
      if (!SAFE_KEY_RE.test(k) || RESERVED_KEYS.has(k) || typeof v !== 'string') continue;
      cleanAnswers[k] = v.trim().slice(0, 60);
      count += 1;
    }
    out.answers = cleanAnswers;
  }
  if (obj.overrideKey !== undefined) {
    if (typeof obj.overrideKey !== 'string') return null;
    const parts = obj.overrideKey.split('::');
    if (
      parts.length !== 2 ||
      !SAFE_KEY_RE.test(parts[0]) ||
      !SAFE_KEY_RE.test(parts[1]) ||
      RESERVED_KEYS.has(parts[0]) ||
      RESERVED_KEYS.has(parts[1])
    ) {
      return null;
    }
    out.overrideKey = obj.overrideKey;
  }
  if (obj.decision !== undefined) {
    if (obj.decision !== 'accepted' && obj.decision !== 'rejected') {
      return null;
    }
    out.decision = obj.decision;
  }

  // Require type-specific payload fields
  if (out.type === 'START_ROUND' && (!out.letter || !out.letterGroup)) {
    return null;
  }
  if (out.type === 'SUBMIT_ANSWERS' && !out.answers) {
    return null;
  }
  if (out.type === 'DISPUTE_DECISION' && (!out.overrideKey || !out.decision)) {
    return null;
  }
  return out;
}

export interface BluetoothSupportStatus {
  supported: boolean;
  reason: string;
}

export function getBluetoothSupport(): BluetoothSupportStatus {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Środowisko bez przeglądarki.' };
  }
  const nav = navigator as Navigator & { bluetooth?: unknown };
  if (!nav.bluetooth) {
    return {
      supported: false,
      reason:
        'Ta przeglądarka nie udostępnia Web Bluetooth (np. iOS Safari lub starszy Firefox).',
    };
  }
  if (!window.isSecureContext) {
    return {
      supported: false,
      reason: 'Web Bluetooth wymaga bezpiecznego połączenia HTTPS.',
    };
  }
  return {
    supported: true,
    reason:
      'Web Bluetooth jest dostępny w trybie Central (łączenie ze zgodnym urządzeniem nadającym usługę GATT).',
  };
}

interface BleGattCharacteristic {
  writeValue: (data: BufferSource) => Promise<void>;
  startNotifications: () => Promise<BleGattCharacteristic>;
  addEventListener: (
    event: string,
    handler: (event: Event & { target: { value?: DataView } }) => void
  ) => void;
}

interface BleDevice {
  name?: string;
  id: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<BleGattCharacteristic>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener: (event: string, handler: () => void) => void;
}

export class BluetoothGameBridge {
  private device: BleDevice | null = null;
  private characteristic: BleGattCharacteristic | null = null;
  private onPacket: ((packet: BluetoothSyncPacket) => void) | null = null;
  private onDisconnect: (() => void) | null = null;
  private chunkBuffers = new Map<
    string,
    { total: number; parts: Array<Uint8Array | null>; timer: ReturnType<typeof setTimeout> }
  >();
  private nextMessageSeq = 0;

  setListeners(
    onPacket: (packet: BluetoothSyncPacket) => void,
    onDisconnect: () => void
  ) {
    this.onPacket = onPacket;
    this.onDisconnect = onDisconnect;
  }

  getDeviceName(): string | null {
    return this.device?.name || (this.device ? 'Urządzenie Bluetooth' : null);
  }

  isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected && this.characteristic);
  }

  private clearChunkBuffers() {
    this.chunkBuffers.forEach((buf) => clearTimeout(buf.timer));
    this.chunkBuffers.clear();
  }

  private handleIncomingBytes(slice: Uint8Array) {
    // Frame format for chunked packets: "PM#<msgId>:<index>/<total>#<raw bytes>"
    if (
      slice.byteLength >= 4 &&
      slice[0] === 80 && // P
      slice[1] === 77 && // M
      slice[2] === 35 // #
    ) {
      let secondHash = -1;
      const limit = Math.min(slice.byteLength, 32);
      for (let i = 3; i < limit; i += 1) {
        if (slice[i] === 35) {
          secondHash = i;
          break;
        }
      }
      if (secondHash > 3) {
        const header = new TextDecoder().decode(slice.subarray(3, secondHash));
        const match = /^([a-zA-Z0-9]+):(\d+)\/(\d+)$/.exec(header);
        if (match) {
          const [, msgId, idxRaw, totalRaw] = match;
          const idx = Number(idxRaw);
          const total = Number(totalRaw);
          if (total >= 1 && total <= 64 && idx >= 0 && idx < total) {
            const payload = slice.slice(secondHash + 1);
            let entry = this.chunkBuffers.get(msgId);
            if (!entry) {
              if (this.chunkBuffers.size >= MAX_CONCURRENT_CHUNK_BUFFERS) {
                const oldestKey = this.chunkBuffers.keys().next().value;
                if (oldestKey !== undefined) {
                  const oldest = this.chunkBuffers.get(oldestKey);
                  if (oldest) clearTimeout(oldest.timer);
                  this.chunkBuffers.delete(oldestKey);
                }
              }
              const timer = setTimeout(() => {
                this.chunkBuffers.delete(msgId);
              }, CHUNK_REASSEMBLY_TIMEOUT_MS);
              entry = { total, parts: new Array<Uint8Array | null>(total).fill(null), timer };
              this.chunkBuffers.set(msgId, entry);
            }
            if (entry.total !== total) return;
            entry.parts[idx] = payload;
            if (entry.parts.every((p) => p !== null)) {
              clearTimeout(entry.timer);
              this.chunkBuffers.delete(msgId);
              const totalLen = entry.parts.reduce(
                (sum, p) => sum + (p ? p.byteLength : 0),
                0
              );
              const merged = new Uint8Array(totalLen);
              let offset = 0;
              for (const part of entry.parts) {
                if (!part) continue;
                merged.set(part, offset);
                offset += part.byteLength;
              }
              this.emitJsonBytes(merged);
            }
            return;
          }
        }
      }
    }

    this.emitJsonBytes(slice);
  }

  private emitJsonBytes(bytes: Uint8Array) {
    try {
      if (bytes.byteLength > BLE_MAX_PACKET_BYTES) return;
      const decoded = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(decoded) as unknown;
      const packet = sanitizeIncomingPacket(parsed);
      if (packet) {
        this.onPacket?.(packet);
      }
    } catch {
      // Ignore malformed packets
    }
  }

  async connect(): Promise<string> {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (options: {
          filters?: Array<{ services: string[] }>;
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<BleDevice>;
      };
    };

    if (!nav.bluetooth) {
      throw new Error('Brak obsługi Web Bluetooth w tej przeglądarce.');
    }

    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [PM_SERVICE_UUID],
    });

    this.device = device;
    device.addEventListener('gattserverdisconnected', () => {
      this.characteristic = null;
      this.clearChunkBuffers();
      this.onDisconnect?.();
    });

    if (!device.gatt) {
      throw new Error('Wybrane urządzenie nie obsługuje profilu GATT.');
    }

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(PM_SERVICE_UUID);
    const char = await service.getCharacteristic(PM_CHARACTERISTIC_UUID);
    this.characteristic = char;

    try {
      await char.startNotifications();
      char.addEventListener('characteristicvaluechanged', (evt) => {
        const value = evt.target?.value;
        if (!value) return;
        const slice = new Uint8Array(
          value.buffer,
          value.byteOffset,
          value.byteLength
        );
        this.handleIncomingBytes(slice);
      });
    } catch {
      // Device may be write-only
    }

    return this.getDeviceName() ?? 'Połączono';
  }

  async sendPacket(packet: BluetoothSyncPacket): Promise<void> {
    if (!this.characteristic) {
      throw new Error('Brak aktywnego połączenia GATT.');
    }
    const encoded = new TextEncoder().encode(JSON.stringify(packet));
    if (encoded.byteLength > BLE_MAX_PACKET_BYTES) {
      throw new Error(
        `Pakiet Bluetooth przekracza maksymalny rozmiar (${BLE_MAX_PACKET_BYTES} B).`
      );
    }

    if (encoded.byteLength <= BLE_MAX_CHUNK_BYTES) {
      await this.characteristic.writeValue(encoded);
      return;
    }

    // Safe UTF-8 byte-level chunking with compact header framing
    const encoder = new TextEncoder();
    this.nextMessageSeq = (this.nextMessageSeq + 1) % 65536;
    const msgId = this.nextMessageSeq.toString(36);
    const maxHeaderLen = encoder.encode(`${CHUNK_PREFIX}${msgId}:64/64#`).byteLength;
    const payloadChunkSize = Math.max(20, BLE_MAX_CHUNK_BYTES - maxHeaderLen);
    const totalChunks = Math.ceil(encoded.byteLength / payloadChunkSize);

    if (totalChunks > 64) {
      throw new Error('Pakiet Bluetooth wymaga zbyt wielu fragmentów do wysłania.');
    }

    for (let idx = 0; idx < totalChunks; idx += 1) {
      const start = idx * payloadChunkSize;
      const chunkPayload = encoded.subarray(start, start + payloadChunkSize);
      const header = encoder.encode(`${CHUNK_PREFIX}${msgId}:${idx}/${totalChunks}#`);
      const frame = new Uint8Array(header.byteLength + chunkPayload.byteLength);
      frame.set(header, 0);
      frame.set(chunkPayload, header.byteLength);
      await this.characteristic.writeValue(frame);
    }
  }

  disconnect() {
    this.clearChunkBuffers();
    if (this.device?.gatt?.connected) {
      this.device.gatt.disconnect();
    }
    this.device = null;
    this.characteristic = null;
  }
}
