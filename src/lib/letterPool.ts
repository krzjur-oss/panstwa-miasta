import { DrawOrderMode, LetterGroup } from '../types/game.ts';

export const BASIC_VOWELS = ['A', 'E', 'I', 'O', 'U', 'Y'] as const;
export const POLISH_EXTRA_VOWELS = ['Ó'] as const;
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

export const POLISH_EXTRA_CONSONANTS = ['Ć', 'Ś', 'Ź', 'Ż'] as const;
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

export const ALL_AVAILABLE_LETTERS = [...ALL_VOWELS, ...ALL_CONSONANTS];

export function getLetterGroup(letter: string): LetterGroup {
  const upper = letter.toLocaleUpperCase('pl-PL');
  return ALL_VOWELS.includes(upper) ? 'samogloska' : 'spolgloska';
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
  const safeEnabled =
    enabledLetters.length > 0 ? enabledLetters : [...CLASSIC_POLISH_LETTERS];

  const vowelsEnabled = safeEnabled.filter((l) => getLetterGroup(l) === 'samogloska');
  const consonantsEnabled = safeEnabled.filter((l) => getLetterGroup(l) === 'spolgloska');

  let pool: string[];

  if (drawOrder === 'vowels-only') {
    pool = vowelsEnabled.length > 0 ? vowelsEnabled : safeEnabled;
  } else if (drawOrder === 'consonants-only') {
    pool = consonantsEnabled.length > 0 ? consonantsEnabled : safeEnabled;
  } else if (drawOrder === 'alternating') {
    const preferVowel = lastGroup === 'spolgloska';
    if (lastGroup === null) {
      pool = safeEnabled;
    } else if (preferVowel && vowelsEnabled.length > 0) {
      const unusedVowels = vowelsEnabled.filter((l) => !usedLetters.includes(l));
      pool = unusedVowels.length > 0 ? unusedVowels : vowelsEnabled;
    } else if (!preferVowel && consonantsEnabled.length > 0) {
      const unusedCons = consonantsEnabled.filter((l) => !usedLetters.includes(l));
      pool = unusedCons.length > 0 ? unusedCons : consonantsEnabled;
    } else {
      pool = safeEnabled;
    }
  } else {
    pool = safeEnabled;
  }

  const unused = pool.filter((l) => !usedLetters.includes(l));
  const candidates = unused.length > 0 ? unused : pool;
  const letter = candidates[Math.floor(Math.random() * candidates.length)];

  return {
    letter,
    group: getLetterGroup(letter),
  };
}
