import { Category, LeaderboardEntry, LetterPoolConfig } from '../types/game.ts';
import { CLASSIC_POLISH_LETTERS } from './letterPool.ts';

const KEYS = {
  leaderboard: 'pm_retro_leaderboard_v1',
  customCategories: 'pm_retro_custom_categories_v1',
  playerName: 'pm_retro_player_name_v1',
  muted: 'pm_retro_muted_v1',
  letterConfig: 'pm_retro_letter_config_v1',
  autoSaveWords: 'pm_retro_auto_save_words_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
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
  const entries = safeRead<LeaderboardEntry[]>(KEYS.leaderboard, []);
  return [...entries].sort((a, b) => b.score - a.score || b.avgPerRound - a.avgPerRound);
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
  return safeRead<Category[]>(KEYS.customCategories, []);
}

export function saveCustomCategories(categories: Category[]) {
  safeWrite(KEYS.customCategories, categories);
}

export function loadPlayerName(): string {
  return safeRead<string>(KEYS.playerName, 'Gracz');
}

export function savePlayerName(name: string) {
  safeWrite(KEYS.playerName, name.trim() || 'Gracz');
}

export function loadMuted(): boolean {
  return safeRead<boolean>(KEYS.muted, false);
}

export function saveMuted(muted: boolean) {
  safeWrite(KEYS.muted, muted);
}

export function loadLetterConfig(): LetterPoolConfig {
  return safeRead<LetterPoolConfig>(KEYS.letterConfig, {
    enabledLetters: [...CLASSIC_POLISH_LETTERS],
    drawOrder: 'mixed',
    strictPolishDiacritics: false,
  });
}

export function saveLetterConfig(config: LetterPoolConfig) {
  safeWrite(KEYS.letterConfig, config);
}

export function loadAutoSaveWords(): boolean {
  return safeRead<boolean>(KEYS.autoSaveWords, false);
}

export function saveAutoSaveWords(enabled: boolean) {
  safeWrite(KEYS.autoSaveWords, enabled);
}
