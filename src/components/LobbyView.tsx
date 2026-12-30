import {
  Bluetooth,
  Bot,
  Check,
  Copy,
  Play,
  Plus,
  Smartphone,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { useState } from 'react';
import heroNotebookImg from '../assets/images/hero_retro_notebook_1798635928060.jpg';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { getBluetoothSupport } from '../lib/bluetooth.ts';
import { isStaticHostingWithoutBackend } from '../lib/onlineClient.ts';
import {
  BotDifficulty,
  Category,
  GameConfig,
  GameMode,
  OnlineRoomSnapshot,
} from '../types/game.ts';
import { LetterPoolPicker } from './LetterPoolPicker.tsx';

interface LobbyViewProps {
  config: GameConfig;
  allCategories: Category[];
  onChangeConfig: (next: GameConfig) => void;
  onStartLocalGame: () => void;
  onGoToCategories: () => void;
  // Online controls
  onlineRoom: OnlineRoomSnapshot | null;
  onlinePlayerId: string;
  onlineError: string | null;
  onlineConnecting: boolean;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onLeaveOnlineRoom: () => void;
  onStartOnlineGame: () => void;
  onSyncOnlineConfig: () => void;
  // Bluetooth controls
  btConnectedDevice: string | null;
  btStatusText: string | null;
  btConnecting: boolean;
  onConnectBluetooth: () => void;
  onDisconnectBluetooth: () => void;
  onStartBluetoothSoloRound: () => void;
}

const MODE_OPTIONS: Array<{
  id: GameMode;
  label: string;
  shortDesc: string;
  icon: typeof Bot;
}> = [
  {
    id: 'solo',
    label: 'Solo z botami',
    shortDesc: 'Szybka partia przeciwko komputerowi',
    icon: Bot,
  },
  {
    id: 'pass-and-play',
    label: 'Podaj urządzenie',
    shortDesc: 'Wszyscy grają po kolei na tym ekranie',
    icon: Smartphone,
  },
  {
    id: 'online',
    label: 'Pokój online',
    shortDesc: 'Kod 5 znaków i wspólny minutnik na żywo',
    icon: Wifi,
  },
  {
    id: 'bluetooth',
    label: 'Bluetooth',
    shortDesc: 'Bezpośredni konektor Web Bluetooth GATT',
    icon: Bluetooth,
  },
];

const TIME_PRESETS = [30, 45, 60, 90, 120];
const ROUND_PRESETS = [3, 5, 7, 10];
const DIFFICULTY_OPTIONS: Array<{ id: BotDifficulty; label: string }> = [
  { id: 'latwy', label: 'Łatwy' },
  { id: 'sredni', label: 'Średni' },
  { id: 'trudny', label: 'Trudny' },
];

export function LobbyView({
  config,
  allCategories,
  onChangeConfig,
  onStartLocalGame,
  onGoToCategories,
  onlineRoom,
  onlinePlayerId,
  onlineError,
  onlineConnecting,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onLeaveOnlineRoom,
  onStartOnlineGame,
  onSyncOnlineConfig,
  btConnectedDevice,
  btStatusText,
  btConnecting,
  onConnectBluetooth,
  onDisconnectBluetooth,
  onStartBluetoothSoloRound,
}: LobbyViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const btSupport = getBluetoothSupport();
  const isOnline = useOnlineStatus();
  const onlineUnavailableOnStatic = isStaticHostingWithoutBackend();
  const canUseOnlineRooms = isOnline && !onlineUnavailableOnStatic;

  const toggleCategory = (catId: string) => {
    const exists = config.categoryIds.includes(catId);
    if (exists && config.categoryIds.length <= 1) return;
    const nextIds = exists
      ? config.categoryIds.filter((id) => id !== catId)
      : [...config.categoryIds, catId];
    onChangeConfig({ ...config, categoryIds: nextIds });
  };

  const addPassPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed || config.passAndPlayNames.length >= 8) return;
    onChangeConfig({
      ...config,
      passAndPlayNames: [...config.passAndPlayNames, trimmed],
    });
    setNewPlayerName('');
  };

  const removePassPlayer = (idx: number) => {
    if (config.passAndPlayNames.length <= 2) return;
    onChangeConfig({
      ...config,
      passAndPlayNames: config.passAndPlayNames.filter((_, i) => i !== idx),
    });
  };

  const copyRoomCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const isHostOnline = Boolean(onlineRoom && onlineRoom.hostId === onlinePlayerId);

  return (
    <div className="space-y-8 animate-sheet-enter">
      {/* Górna sekcja powitalna — układ 2 kolumn z wyrównaniem wysokości */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#58606D] tracking-wide">
              Klasyczna gra słowna · Zeszyt w kratkę · Polska pula liter
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-[#23272E] [text-wrap:balance]">
              Państwa Miasta na jednej kartce i na żywo
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#58606D]">
              Wybierz czas rundy równy dla każdego gracza, dopasuj pulę
              samogłosek i spółgłosek, dodaj własne kategorie i graj z botami
              albo ze znajomymi.
            </p>
          </div>

          {/* Wybór trybu gry */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, mode: opt.id })}
                  className={`flex items-start gap-3 rounded-md border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C] ${
                    active
                      ? 'border-[#1E4D8C] bg-white shadow-sm'
                      : 'border-[rgba(35,39,46,0.14)] bg-white/60 hover:bg-white/90'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-[#1E4D8C]' : 'text-[#58606D]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        active ? 'text-[#1E4D8C]' : 'text-[#23272E]'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-xs text-[#58606D] mt-0.5">
                      {opt.shortDesc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Zdjęcie notesu retro w kratkę */}
        <div className="lg:col-span-5">
          <div className="relative h-64 lg:h-full min-h-[240px] w-full overflow-hidden rounded-md border border-[rgba(35,39,46,0.14)] bg-[#E6DDD0]">
            {!heroImgFailed ? (
              <img
                src={heroNotebookImg}
                alt="Klasyczny zeszyt w kratkę z granatowym piórem wiecznym i stoperem na drewnianym biurku"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-[#58606D]">
                <span className="font-display text-4xl font-bold text-[#1E4D8C]">
                  A · B · C
                </span>
                <span className="mt-2 text-sm">Retro notes w kratkę</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pasek kluczowych parametrów partii */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[rgba(35,39,46,0.12)] py-5">
        <div className="space-y-1.5">
          <label
            htmlFor="player-name-input"
            className="block text-xs font-semibold text-[#58606D]"
          >
            Twój pseudonim
          </label>
          <input
            id="player-name-input"
            type="text"
            maxLength={24}
            value={config.playerName}
            onChange={(e) =>
              onChangeConfig({ ...config, playerName: e.target.value })
            }
            placeholder="Np. Kasia"
            className="notebook-input w-full rounded-t px-2.5 py-2 text-sm font-medium text-[#23272E]"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-[#58606D]">
            Czas rundy (równy dla wszystkich)
          </span>
          <div className="flex items-center gap-1">
            {TIME_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() =>
                  onChangeConfig({ ...config, timeLimitSeconds: sec })
                }
                className={`flex-1 rounded px-2 py-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                  config.timeLimitSeconds === sec
                    ? 'bg-[#1E4D8C] text-white'
                    : 'bg-white/75 text-[#58606D] border border-[rgba(35,39,46,0.14)] hover:text-[#23272E]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-[#58606D]">
            Liczba rund
          </span>
          <div className="flex items-center gap-1">
            {ROUND_PRESETS.map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onChangeConfig({ ...config, rounds: cnt })}
                className={`flex-1 rounded px-2 py-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                  config.rounds === cnt
                    ? 'bg-[#1E4D8C] text-white'
                    : 'bg-white/75 text-[#58606D] border border-[rgba(35,39,46,0.14)] hover:text-[#23272E]'
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="custom-time-range"
            className="flex items-center justify-between text-xs font-semibold text-[#58606D]"
          >
            <span>Dokładny czas</span>
            <span className="font-mono tabular-nums text-[#23272E]">
              {config.timeLimitSeconds} s
            </span>
          </label>
          <input
            id="custom-time-range"
            type="range"
            min={20}
            max={240}
            step={5}
            value={config.timeLimitSeconds}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                timeLimitSeconds: Number(e.target.value),
              })
            }
            className="w-full accent-[#1E4D8C] mt-2"
          />
        </div>
      </div>

      {/* Ustawienia specyficzne dla wybranego trybu */}
      {config.mode === 'solo' && (
        <section className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#23272E]">
                Przeciwnicy komputerowi
              </h2>
              <p className="text-xs text-[#58606D] mt-0.5">
                Boty korzystają ze wbudowanego polskiego słownika i losują
                odpowiedzi odpowiednio do poziomu trudności.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#58606D]">
                  Liczba botów:
                </span>
                <div className="flex items-center gap-1 rounded bg-[#EFE9DC] p-1">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() =>
                        onChangeConfig({ ...config, botCount: num })
                      }
                      className={`h-7 w-7 rounded font-mono text-xs font-semibold tabular-nums transition-colors ${
                        config.botCount === num
                          ? 'bg-white text-[#1E4D8C] shadow-sm'
                          : 'text-[#58606D] hover:text-[#23272E]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1 rounded bg-[#EFE9DC] p-1">
                {DIFFICULTY_OPTIONS.map((diff) => (
                  <button
                    key={diff.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig({ ...config, botDifficulty: diff.id })
                    }
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      config.botDifficulty === diff.id
                        ? 'bg-white text-[#1E4D8C] font-semibold shadow-sm'
                        : 'text-[#58606D] hover:text-[#23272E]'
                    }`}
                  >
                    {diff.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {config.mode === 'pass-and-play' && (
        <section className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#23272E]">
              Gracze przy jednym urządzeniu
            </h2>
            <p className="text-xs text-[#58606D] mt-0.5">
              Każdy gracz dostaje identyczny czas na tę samą wylosowaną literę.
              Między turami pojawia się ekran zasłony.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {config.passAndPlayNames.map((name, idx) => (
              <div
                key={`${idx}-${name}`}
                className="flex items-center gap-2 border-b border-[rgba(35,39,46,0.18)] pb-1.5"
              >
                <span className="font-mono text-xs text-[#58606D] tabular-nums w-5">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(e) => {
                    const next = [...config.passAndPlayNames];
                    next[idx] = e.target.value;
                    onChangeConfig({ ...config, passAndPlayNames: next });
                  }}
                  className="flex-1 bg-transparent text-sm font-medium text-[#23272E] focus:outline-none"
                />
                {config.passAndPlayNames.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Usuń gracza ${name}`}
                    onClick={() => removePassPlayer(idx)}
                    className="p-1 text-[#58606D] hover:text-[#B9382C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {config.passAndPlayNames.length < 8 && (
            <div className="flex items-center gap-2 max-w-sm">
              <input
                type="text"
                maxLength={24}
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPassPlayer();
                  }
                }}
                placeholder="Dodaj kolejnego gracza..."
                className="notebook-input flex-1 rounded-t px-2.5 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addPassPlayer}
                className="inline-flex items-center gap-1.5 rounded bg-[#23272E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3a404c] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj
              </button>
            </div>
          )}
        </section>
      )}

      {config.mode === 'online' && (
        <section className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-5 space-y-4">
          {!onlineRoom ? (
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="space-y-1.5 max-w-lg">
                <h2 className="font-display text-lg font-semibold text-[#23272E]">
                  Pokój online na żywo
                </h2>
                <p className="text-xs text-[#58606D] leading-relaxed">
                  Utwórz pokój z krótkim kodem i przekaż go znajomym. Serwer
                  synchronizuje wylosowaną literę, identyczny minutnik,
                  odpowiedzi oraz głosowanie w sporach na wszystkich telefonach
                  i komputerach.
                </p>
                {!isOnline && (
                  <p className="text-xs font-medium text-[#9A6314] pt-1">
                    Brak internetu — pokoje online są chwilowo niedostępne.
                    Możesz grać offline w trybach{' '}
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ ...config, mode: 'solo' })}
                      className="underline font-semibold"
                    >
                      Solo z botami
                    </button>{' '}
                    oraz{' '}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({ ...config, mode: 'pass-and-play' })
                      }
                      className="underline font-semibold"
                    >
                      Podaj urządzenie
                    </button>
                    .
                  </p>
                )}
                {onlineUnavailableOnStatic && (
                  <p className="text-xs font-medium text-[#9A6314] pt-1">
                    Na statycznym hostingu GitHub Pages brak serwera pokojów
                    online. Graj lokalnie w trybach{' '}
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ ...config, mode: 'solo' })}
                      className="underline font-semibold"
                    >
                      Solo z botami
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({ ...config, mode: 'pass-and-play' })
                      }
                      className="underline font-semibold"
                    >
                      Podaj urządzenie
                    </button>{' '}
                    albo{' '}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({ ...config, mode: 'bluetooth' })
                      }
                      className="underline font-semibold"
                    >
                      Bluetooth
                    </button>{' '}
                    (lub ustaw własny serwer WebSocket w zmiennej{' '}
                    <code className="font-mono">VITE_WS_URL</code>).
                  </p>
                )}
                {onlineError && (
                  <p className="text-xs font-medium text-[#B9382C] pt-1">
                    {onlineError}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={onlineConnecting || !canUseOnlineRooms}
                  onClick={onCreateOnlineRoom}
                  className="rounded-md bg-[#1E4D8C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173D70] disabled:opacity-50 whitespace-nowrap"
                >
                  {onlineConnecting ? 'Tworzenie...' : 'Utwórz pokój'}
                </button>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={5}
                    disabled={!canUseOnlineRooms}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="KOD 5"
                    className="notebook-input w-28 rounded-t px-2.5 py-2 font-mono text-sm uppercase tracking-widest text-center disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={
                      onlineConnecting ||
                      !canUseOnlineRooms ||
                      joinCode.trim().length < 4
                    }
                    onClick={() => onJoinOnlineRoom(joinCode)}
                    className="rounded-md border border-[#23272E] px-4 py-2 text-sm font-semibold text-[#23272E] hover:bg-[#EFE9DC] disabled:opacity-40 whitespace-nowrap"
                  >
                    Dołącz
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(35,39,46,0.12)] pb-4">
                <div className="flex flex-wrap items-baseline gap-4">
                  <div>
                    <span className="text-xs text-[#58606D] block">
                      Kod pokoju
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-2xl font-semibold tracking-[0.2em] text-[#1E4D8C] tabular-nums">
                        {onlineRoom.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyRoomCode(onlineRoom.code)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#58606D] hover:bg-[#EFE9DC] hover:text-[#23272E]"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#1D6F4E]" />
                            Skopiowano
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Kopiuj
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-[#58606D] tabular-nums">
                    Rundy: {onlineRoom.rounds} · Czas:{' '}
                    {onlineRoom.timeLimitSeconds} s · Kategorie:{' '}
                    {onlineRoom.categories.length}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isHostOnline && (
                    <button
                      type="button"
                      onClick={onSyncOnlineConfig}
                      className="rounded border border-[rgba(35,39,46,0.2)] px-3 py-1.5 text-xs font-medium text-[#23272E] hover:bg-[#EFE9DC] whitespace-nowrap"
                    >
                      Zapisz ustawienia w pokoju
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLeaveOnlineRoom}
                    className="rounded px-3 py-1.5 text-xs font-medium text-[#B9382C] hover:bg-[#B9382C]/10 whitespace-nowrap"
                  >
                    Opuść pokój
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#58606D]">
                  <Users className="h-3.5 w-3.5" />
                  <span>
                    Gracze w pokoju ({onlineRoom.players.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {onlineRoom.players.map((p) => (
                    <div key={p.id} className="flex items-center gap-1.5">
                      <span
                        className={`font-medium ${
                          p.connected === false
                            ? 'text-[#9CA3AF] line-through'
                            : 'text-[#23272E]'
                        }`}
                      >
                        {p.name}
                      </span>
                      {p.isHost && (
                        <span className="text-xs text-[#1E4D8C]">
                          (gospodarz)
                        </span>
                      )}
                      {p.id === onlinePlayerId && (
                        <span className="text-xs text-[#58606D]">(Ty)</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {isHostOnline ? (
                  <button
                    type="button"
                    onClick={onStartOnlineGame}
                    className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173D70]"
                  >
                    <Play className="h-4 w-4" />
                    Rozpocznij wspólną grę
                  </button>
                ) : (
                  <p className="text-sm text-[#58606D]">
                    Oczekiwanie na gospodarza pokoju, aż rozpocznie pierwszą
                    rundę.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {config.mode === 'bluetooth' && (
        <section className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <h2 className="font-display text-lg font-semibold text-[#23272E]">
                Konektor Web Bluetooth (GATT)
              </h2>
              <p className="text-xs text-[#58606D] leading-relaxed">
                {btSupport.reason} Przeglądarki internetowe pozwalają wyłącznie
                na rolę klienta (Central) — nie pozwalają otwartej karcie stać
                się serwerem GATT dla drugiego telefonu. Jeśli grasz na dwóch
                zwykłych telefonach, najlepiej sprawdzi się{' '}
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, mode: 'online' })}
                  className="font-semibold text-[#1E4D8C] underline"
                >
                  Pokój online
                </button>{' '}
                lub{' '}
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({ ...config, mode: 'pass-and-play' })
                  }
                  className="font-semibold text-[#1E4D8C] underline"
                >
                  Podaj urządzenie
                </button>
                .
              </p>
              {btStatusText && (
                <p className="text-xs font-medium text-[#23272E]">
                  Status: {btStatusText}
                </p>
              )}
              {btConnectedDevice && (
                <p className="text-xs font-semibold text-[#1D6F4E]">
                  Połączono z urządzeniem: {btConnectedDevice}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!btConnectedDevice ? (
                <button
                  type="button"
                  disabled={!btSupport.supported || btConnecting}
                  onClick={onConnectBluetooth}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173D70] disabled:opacity-40 whitespace-nowrap"
                >
                  <Bluetooth className="h-4 w-4" />
                  {btConnecting ? 'Szukanie...' : 'Szukaj urządzenia'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onStartBluetoothSoloRound}
                    className="inline-flex items-center gap-2 rounded-md bg-[#1D6F4E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#16583d] whitespace-nowrap"
                  >
                    <Play className="h-4 w-4" />
                    Rozpocznij rundę BLE
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectBluetooth}
                    className="rounded-md border border-[#B9382C]/40 px-3 py-2 text-xs font-semibold text-[#B9382C] hover:bg-[#B9382C]/10 whitespace-nowrap"
                  >
                    Rozłącz
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Wybór kategorii */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#23272E]">
              Kategorie w tej partii
            </h3>
            <p className="text-xs text-[#58606D] mt-0.5 tabular-nums">
              Wybrano: {config.categoryIds.length} z {allCategories.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToCategories}
            className="text-xs font-semibold text-[#1E4D8C] hover:underline whitespace-nowrap"
          >
            Dodaj lub edytuj własne kategorie
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {allCategories.map((cat) => {
            const active = config.categoryIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C] ${
                  active
                    ? 'border-[#1E4D8C] bg-[#1E4D8C] text-white'
                    : 'border-[rgba(35,39,46,0.16)] bg-white/75 text-[#23272E] hover:bg-white'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                <span>{cat.name}</span>
                {!cat.isStandard && (
                  <span
                    className={`text-[11px] ${
                      active ? 'text-white/80' : 'text-[#58606D]'
                    }`}
                  >
                    (własna)
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Wybór puli samogłosek i spółgłosek */}
      <div className="border-t border-[rgba(35,39,46,0.12)] pt-6">
        <LetterPoolPicker
          config={config.letterConfig}
          onChange={(letterConfig) => onChangeConfig({ ...config, letterConfig })}
        />
      </div>

      {/* Główny przycisk startu dla trybów lokalnych */}
      {(config.mode === 'solo' || config.mode === 'pass-and-play') && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(35,39,46,0.14)] pt-6">
          <div className="text-xs text-[#58606D] tabular-nums">
            {config.rounds}{' '}
            {config.rounds === 1
              ? 'runda'
              : config.rounds < 5
                ? 'rundy'
                : 'rund'}{' '}
            · {config.timeLimitSeconds} s na gracza ·{' '}
            {config.categoryIds.length} kategorii
          </div>
          <button
            type="button"
            onClick={onStartLocalGame}
            className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-7 py-3 text-base font-semibold text-white transition-colors hover:bg-[#173D70] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C]"
          >
            <Play className="h-4 w-4" />
            Rozpocznij grę
          </button>
        </div>
      )}
    </div>
  );
}
