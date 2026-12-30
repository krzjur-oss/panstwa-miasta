import { BluetoothSyncPacket } from '../types/game.ts';

// Dokumentowany profil GATT do synchronizacji rundy Państwa Miasta.
export const PM_SERVICE_UUID = '0000ff10-0000-1000-8000-00805f9b34fb';
export const PM_CHARACTERISTIC_UUID = '0000ff11-0000-1000-8000-00805f9b34fb';

// Bezpieczny rozmiar pojedynczego ładunku GATT (uwzględnia narzut nagłówka ATT/BLE).
const BLE_MAX_CHUNK_BYTES = 180;
const BLE_MAX_PACKET_BYTES = 4096;
const CHUNK_PREFIX = 'PM#';
const CHUNK_REASSEMBLY_TIMEOUT_MS = 10000;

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
      const decoded = new TextDecoder().decode(bytes);
      const packet = JSON.parse(decoded) as BluetoothSyncPacket;
      this.onPacket?.(packet);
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
