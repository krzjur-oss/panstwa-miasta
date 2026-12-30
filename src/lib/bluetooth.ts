import { BluetoothSyncPacket } from '../types/game.ts';

// Dokumentowany profil GATT do synchronizacji rundy Państwa Miasta.
export const PM_SERVICE_UUID = '0000ff10-0000-1000-8000-00805f9b34fb';
export const PM_CHARACTERISTIC_UUID = '0000ff11-0000-1000-8000-00805f9b34fb';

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
        try {
          const decoded = new TextDecoder().decode(value.buffer);
          const packet = JSON.parse(decoded) as BluetoothSyncPacket;
          this.onPacket?.(packet);
        } catch {
          // Ignore malformed packets
        }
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
    await this.characteristic.writeValue(encoded);
  }

  disconnect() {
    if (this.device?.gatt?.connected) {
      this.device.gatt.disconnect();
    }
    this.device = null;
    this.characteristic = null;
  }
}
