import { DrawOrderMode, LetterGroup, LetterPoolConfig } from '../types/game.ts';

export const BASIC_VOWELS = ['A', 'E', 'I', 'O', 'U', 'Y'] as const;
export const POLISH_EXTRA_VOWELS = ['Ą', 'Ę', 'Ó'] as const;
export const ALL_VOWELS: string[] = [...BASIC_VOWELS, ...POLISH_EXTRA_VOWELS];

export const BASIC_CONSONANTS = [
  'B',
  'C',
  'D',
  'F',
  'G',
  'H',
  'J',
  'K',
  'L',
  'Ł',
  'M',
  'N',
  'P',
  'R',
  'S',
  'T',
  'W',
  'Z',
] as const;

export const POLISH_EXTRA_CONSONANTS = ['Ć', 'Ń', 'Ś', 'Ź', 'Ż'] as const;
export const ALL_CONSONANTS: string[] = [...BASIC_CONSONANTS, ...POLISH_EXTRA_CONSONANTS];

export const EASY_LETTERS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'R',
  'S',
  'T',
  'W',
  'Z',
];

export const CLASSIC_POLISH_LETTERS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'Ł',
  'M',
  'N',
  'O',
  'P',
  'R',
  'S',
  'T',
  'U',
  'W',
  'Z',
];

// Pełny 32-literowy alfabet polski: A Ą B C Ć D E Ę F G H I J K L Ł M N Ń O Ó P R S Ś T U W Y Z Ź Ż
export const ALL_AVAILABLE_LETTERS: string[] = [
  ...ALL_VOWELS,
  ...ALL_CONSONANTS,
].sort((a, b) => a.localeCompare(b, 'pl-PL'));

export const ALLOWED_LETTER_SET: ReadonlySet<string> = new Set(ALL_AVAILABLE_LETTERS);

const VOWEL_SET: ReadonlySet<string> = new Set(ALL_VOWELS);

export const VALID_DRAW_ORDERS: ReadonlySet<DrawOrderMode> = new Set<DrawOrderMode>([
  'mixed',
  'alternating',
  'vowels-only',
  'consonants-only',
]);

export function normalizePolishLetter(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLocaleUpperCase('pl-PL');
  return ALLOWED_LETTER_SET.has(normalized) ? normalized : null;
}

export function isAllowedLetter(raw: unknown): boolean {
  return normalizePolishLetter(raw) !== null;
}

export function getDefaultLetterConfig(): LetterPoolConfig {
  return {
    enabledLetters: [...CLASSIC_POLISH_LETTERS],
    drawOrder: 'mixed',
    strictPolishDiacritics: false,
  };
}

/**
 * Shared whitelist validator for letter pool config used consistently by
 * client state, localStorage reads, and the WebSocket server.
 */
export function sanitizeLetterConfig(raw: unknown): LetterPoolConfig {
  const fallback = getDefaultLetterConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;

  const seen = new Set<string>();
  const enabled: string[] = [];
  if (Array.isArray(obj.enabledLetters)) {
    for (const item of obj.enabledLetters) {
      const normalized = normalizePolishLetter(item);
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        enabled.push(normalized);
      }
    }
  }

  const drawOrder: DrawOrderMode =
    typeof obj.drawOrder === 'string' && VALID_DRAW_ORDERS.has(obj.drawOrder as DrawOrderMode)
      ? (obj.drawOrder as DrawOrderMode)
      : fallback.drawOrder;

  const strictPolishDiacritics =
    typeof obj.strictPolishDiacritics === 'boolean'
      ? obj.strictPolishDiacritics
      : fallback.strictPolishDiacritics;

  return {
    enabledLetters: enabled.length > 0 ? enabled : fallback.enabledLetters,
    drawOrder,
    strictPolishDiacritics,
  };
}

export function getLetterGroup(letter: string): LetterGroup {
  const upper = letter.trim().toLocaleUpperCase('pl-PL');
  return VOWEL_SET.has(upper) ? 'samogloska' : 'spolgloska';
}

export function getLetterGroupLabel(group: LetterGroup): string {
  return group === 'samogloska' ? 'Samogłoska' : 'Spółgłoska';
}

export function drawNextLetter(
  enabledLetters: string[],
  usedLetters: string[],
  drawOrder: DrawOrderMode,
  lastGroup: LetterGroup | null
): { letter: string; group: LetterGroup } {
  const sanitized = sanitizeLetterConfig({
    enabledLetters,
    drawOrder,
    strictPolishDiacritics: false,
  });
  const safeEnabled = sanitized.enabledLetters;
  const usedSet = new Set(
    usedLetters
      .map((l) => normalizePolishLetter(l))
      .filter((l): l is string => l !== null)
  );

  const vowelsEnabled = safeEnabled.filter((l) => getLetterGroup(l) === 'samogloska');
  const consonantsEnabled = safeEnabled.filter((l) => getLetterGroup(l) === 'spolgloska');

  let pool: string[];

  if (sanitized.drawOrder === 'vowels-only') {
    pool = vowelsEnabled.length > 0 ? vowelsEnabled : safeEnabled;
  } else if (sanitized.drawOrder === 'consonants-only') {
    pool = consonantsEnabled.length > 0 ? consonantsEnabled : safeEnabled;
  } else if (sanitized.drawOrder === 'alternating') {
    const preferVowel = lastGroup === 'spolgloska';
    if (lastGroup === null) {
      pool = safeEnabled;
    } else if (preferVowel && vowelsEnabled.length > 0) {
      const unusedVowels = vowelsEnabled.filter((l) => !usedSet.has(l));
      pool = unusedVowels.length > 0 ? unusedVowels : vowelsEnabled;
    } else if (!preferVowel && consonantsEnabled.length > 0) {
      const unusedCons = consonantsEnabled.filter((l) => !usedSet.has(l));
      pool = unusedCons.length > 0 ? unusedCons : consonantsEnabled;
    } else {
      pool = safeEnabled;
    }
  } else {
    pool = safeEnabled;
  }

  const unused = pool.filter((l) => !usedSet.has(l));
  const candidates = unused.length > 0 ? unused : pool;
  const letter = candidates[Math.floor(Math.random() * candidates.length)];

  return {
    letter,
    group: getLetterGroup(letter),
  };
}
