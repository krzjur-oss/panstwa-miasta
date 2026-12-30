import {
  Category,
  DrawOrderMode,
  GameMode,
  LeaderboardEntry,
  LetterPoolConfig,
} from '../types/game.ts';
import { CLASSIC_POLISH_LETTERS } from './letterPool.ts';

const KEYS = {
  leaderboard: 'pm_retro_leaderboard_v1',
  customCategories: 'pm_retro_custom_categories_v1',
  playerName: 'pm_retro_player_name_v1',
  muted: 'pm_retro_muted_v1',
  letterConfig: 'pm_retro_letter_config_v1',
  autoSaveWords: 'pm_retro_auto_save_words_v1',
};

const VALID_GAME_MODES: ReadonlySet<string> = new Set<GameMode>([
  'solo',
  'pass-and-play',
  'online',
  'bluetooth',
]);

const VALID_DRAW_ORDERS: ReadonlySet<string> = new Set<DrawOrderMode>([
  'mixed',
  'alternating',
  'vowels-only',
  'consonants-only',
]);

const SAFE_CAT_ID_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidLeaderboardEntry(value: unknown): value is LeaderboardEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.playerName === 'string' &&
    value.playerName.trim().length > 0 &&
    typeof value.mode === 'string' &&
    VALID_GAME_MODES.has(value.mode) &&
    isFiniteNumber(value.score) &&
    isFiniteNumber(value.rounds) &&
    value.rounds >= 0 &&
    isFiniteNumber(value.avgPerRound) &&
    isFiniteNumber(value.uniqueWords) &&
    isFiniteNumber(value.validWords) &&
    isFiniteNumber(value.totalCategories) &&
    typeof value.won === 'boolean' &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt))
  );
}

function isValidCategory(value: unknown): value is Category {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== 'string' ||
    !SAFE_CAT_ID_RE.test(value.id) ||
    RESERVED_KEYS.has(value.id) ||
    typeof value.name !== 'string' ||
    value.name.trim().length === 0 ||
    typeof value.isStandard !== 'boolean'
  ) {
    return false;
  }
  if (
    value.isDefaultActive !== undefined &&
    typeof value.isDefaultActive !== 'boolean'
  ) {
    return false;
  }
  if (value.description !== undefined && typeof value.description !== 'string') {
    return false;
  }
  if (
    value.sampleWords !== undefined &&
    (!Array.isArray(value.sampleWords) ||
      !value.sampleWords.every((w) => typeof w === 'string'))
  ) {
    return false;
  }
  return true;
}

function getDefaultLetterConfig(): LetterPoolConfig {
  return {
    enabledLetters: [...CLASSIC_POLISH_LETTERS],
    drawOrder: 'mixed',
    strictPolishDiacritics: false,
  };
}

function isValidLetterPoolConfig(value: unknown): value is LetterPoolConfig {
  if (!isRecord(value)) return false;
  if (
    !Array.isArray(value.enabledLetters) ||
    value.enabledLetters.length === 0 ||
    !value.enabledLetters.every(
      (ch) => typeof ch === 'string' && ch.trim().length === 1
    )
  ) {
    return false;
  }
  if (
    typeof value.drawOrder !== 'string' ||
    !VALID_DRAW_ORDERS.has(value.drawOrder)
  ) {
    return false;
  }
  if (typeof value.strictPolishDiacritics !== 'boolean') {
    return false;
  }
  return true;
}

function safeRead(key: string): unknown {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

function safeWrite<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const parsed = safeRead(KEYS.leaderboard);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(isValidLeaderboardEntry)
    .sort((a, b) => b.score - a.score || b.avgPerRound - a.avgPerRound);
}

export function saveLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const existing = loadLeaderboard();
  const next = [entry, ...existing]
    .sort((a, b) => b.score - a.score || b.avgPerRound - a.avgPerRound)
    .slice(0, 100);
  safeWrite(KEYS.leaderboard, next);
  return next;
}

export function clearLeaderboard(): LeaderboardEntry[] {
  safeWrite(KEYS.leaderboard, []);
  return [];
}

export function loadCustomCategories(): Category[] {
  const parsed = safeRead(KEYS.customCategories);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isValidCategory);
}

export function saveCustomCategories(categories: Category[]) {
  safeWrite(KEYS.customCategories, categories);
}

export function loadPlayerName(): string {
  const parsed = safeRead(KEYS.playerName);
  return typeof parsed === 'string' && parsed.trim() ? parsed : 'Gracz';
}

export function savePlayerName(name: string) {
  safeWrite(KEYS.playerName, name.trim() || 'Gracz');
}

export function loadMuted(): boolean {
  const parsed = safeRead(KEYS.muted);
  return typeof parsed === 'boolean' ? parsed : false;
}

export function saveMuted(muted: boolean) {
  safeWrite(KEYS.muted, muted);
}

export function loadLetterConfig(): LetterPoolConfig {
  const parsed = safeRead(KEYS.letterConfig);
  if (!isValidLetterPoolConfig(parsed)) {
    return getDefaultLetterConfig();
  }
  const normalizedLetters = Array.from(
    new Set(parsed.enabledLetters.map((ch) => ch.trim().toLocaleUpperCase('pl-PL')))
  ).filter((ch) => ch.length === 1);
  if (normalizedLetters.length === 0) {
    return getDefaultLetterConfig();
  }
  return {
    enabledLetters: normalizedLetters,
    drawOrder: parsed.drawOrder,
    strictPolishDiacritics: parsed.strictPolishDiacritics,
  };
}

export function saveLetterConfig(config: LetterPoolConfig) {
  safeWrite(KEYS.letterConfig, config);
}

export function loadAutoSaveWords(): boolean {
  const parsed = safeRead(KEYS.autoSaveWords);
  return typeof parsed === 'boolean' ? parsed : false;
}

export function saveAutoSaveWords(enabled: boolean) {
  safeWrite(KEYS.autoSaveWords, enabled);
}
