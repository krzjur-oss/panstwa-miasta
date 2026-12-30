import { POLISH_DICTIONARY } from '../data/polishDictionary.ts';
import {
  AnswersByCategory,
  AnswersByPlayer,
  BotDifficulty,
  Category,
  CategoryReview,
  EvaluatedEntry,
  LetterGroup,
  ManualOverrides,
  Player,
  RoundSummary,
} from '../types/game.ts';

const DIACRITIC_FOLD_MAP: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

export function normalizeWord(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pl-PL');
}

export function foldDiacritics(raw: string): string {
  return normalizeWord(raw)
    .split('')
    .map((ch) => DIACRITIC_FOLD_MAP[ch] ?? ch)
    .join('');
}

export function matchesStartingLetter(
  rawWord: string,
  targetLetter: string,
  strictDiacritics: boolean
): boolean {
  const cleaned = normalizeWord(rawWord);
  if (!cleaned) return false;
  const firstChar = cleaned[0];
  const target = targetLetter.toLocaleLowerCase('pl-PL');
  if (strictDiacritics) {
    return firstChar === target;
  }
  return foldDiacritics(firstChar) === foldDiacritics(target);
}

const INDEXED_DICTIONARY: Record<
  string,
  { exact: Set<string>; folded: Set<string>; list: string[] }
> = Object.create(null);

Object.entries(POLISH_DICTIONARY).forEach(([catId, words]) => {
  INDEXED_DICTIONARY[catId] = {
    exact: new Set(words.map((w) => normalizeWord(w))),
    folded: new Set(words.map((w) => foldDiacritics(w))),
    list: words,
  };
});

export interface ExternalDictionaryBucket {
  exact: Set<string>;
  folded: Set<string>;
  list: string[];
}

export type ExternalDictionaryIndex = Record<string, ExternalDictionaryBucket>;

export function isWordInDictionary(
  category: Category,
  rawWord: string,
  strictDiacritics: boolean,
  externalIndex?: ExternalDictionaryIndex
): boolean {
  const norm = normalizeWord(rawWord);
  if (!norm || norm.length < 2) return false;
  const folded = foldDiacritics(norm);

  // Check IndexedDB dictionary first when provided, then fall back to built-in dictionary and sample words
  if (externalIndex && Object.prototype.hasOwnProperty.call(externalIndex, category.id)) {
    const extBucket = externalIndex[category.id];
    if (extBucket) {
      if (strictDiacritics) {
        if (extBucket.exact.has(norm)) return true;
      } else if (extBucket.exact.has(norm) || extBucket.folded.has(folded)) {
        return true;
      }
    }
  }

  const builtIn = Object.prototype.hasOwnProperty.call(
    INDEXED_DICTIONARY,
    category.id
  )
    ? INDEXED_DICTIONARY[category.id]
    : undefined;
  if (builtIn) {
    if (strictDiacritics ? builtIn.exact.has(norm) : builtIn.exact.has(norm) || builtIn.folded.has(folded)) {
      return true;
    }
  }

  if (category.sampleWords && category.sampleWords.length > 0) {
    return category.sampleWords.some((sample) => {
      return strictDiacritics
        ? normalizeWord(sample) === norm
        : foldDiacritics(sample) === folded;
    });
  }

  return false;
}

export function getOverrideKey(playerId: string, categoryId: string): string {
  return `${playerId}::${categoryId}`;
}

export function evaluateRound(params: {
  roundNumber: number;
  letter: string;
  letterGroup: LetterGroup;
  players: Player[];
  categories: Category[];
  answersByPlayer: AnswersByPlayer;
  manualOverrides: ManualOverrides;
  strictPolishDiacritics: boolean;
  externalDictionary?: ExternalDictionaryIndex;
}): RoundSummary {
  const {
    roundNumber,
    letter,
    letterGroup,
    players,
    categories,
    answersByPlayer,
    manualOverrides,
    strictPolishDiacritics,
    externalDictionary,
  } = params;

  const roundPointsByPlayer: Record<string, number> = {};
  players.forEach((p) => {
    roundPointsByPlayer[p.id] = 0;
  });

  let pendingReviewCount = 0;

  const categoryReviews: CategoryReview[] = categories.map((category) => {
    const rawEntries: Array<Omit<EvaluatedEntry, 'points' | 'isSoleValid' | 'isDuplicate'>> =
      players.map((player) => {
        const rawWord = (answersByPlayer[player.id]?.[category.id] ?? '').trim();
        const norm = normalizeWord(rawWord);

        if (!norm) {
          return {
            playerId: player.id,
            categoryId: category.id,
            rawWord: '',
            normalizedWord: '',
            status: 'auto-empty',
            reason: 'Brak',
            inDictionary: false,
          };
        }

        const startsOk = matchesStartingLetter(rawWord, letter, strictPolishDiacritics);
        if (!startsOk) {
          const override = manualOverrides[getOverrideKey(player.id, category.id)];
          if (override === 'accepted') {
            return {
              playerId: player.id,
              categoryId: category.id,
              rawWord,
              normalizedWord: norm,
              status: 'manual-accepted',
              reason: 'Zatwierdzone',
              inDictionary: false,
            };
          }
          return {
            playerId: player.id,
            categoryId: category.id,
            rawWord,
            normalizedWord: norm,
            status: 'auto-invalid-letter',
            reason: `Zła litera (wym. ${letter})`,
            inDictionary: false,
          };
        }

        const inDict = isWordInDictionary(
          category,
          rawWord,
          strictPolishDiacritics,
          externalDictionary
        );
        const override = manualOverrides[getOverrideKey(player.id, category.id)];

        if (override === 'accepted') {
          return {
            playerId: player.id,
            categoryId: category.id,
            rawWord,
            normalizedWord: norm,
            status: 'manual-accepted',
            reason: 'Zatwierdzone',
            inDictionary: inDict,
          };
        }

        if (override === 'rejected') {
          return {
            playerId: player.id,
            categoryId: category.id,
            rawWord,
            normalizedWord: norm,
            status: 'manual-rejected',
            reason: 'Odrzucone',
            inDictionary: inDict,
          };
        }

        if (inDict) {
          return {
            playerId: player.id,
            categoryId: category.id,
            rawWord,
            normalizedWord: norm,
            status: 'auto-valid',
            reason: 'W słowniku',
            inDictionary: true,
          };
        }

        pendingReviewCount += 1;
        return {
          playerId: player.id,
          categoryId: category.id,
          rawWord,
          normalizedWord: norm,
          status: 'needs-review',
          reason: 'Do weryfikacji',
          inDictionary: false,
        };
      });

    // Determine valid entries (accepted or auto-valid). Pending review entries don't score until accepted.
    const validEntries = rawEntries.filter(
      (e) => e.status === 'auto-valid' || e.status === 'manual-accepted'
    );

    const frequencyByWord: Record<string, number> = Object.create(null);
    validEntries.forEach((entry) => {
      const key = strictPolishDiacritics
        ? entry.normalizedWord
        : foldDiacritics(entry.normalizedWord);
      frequencyByWord[key] = (frequencyByWord[key] ?? 0) + 1;
    });

    const isSoleValidOverall = validEntries.length === 1;

    const evaluatedEntries: EvaluatedEntry[] = rawEntries.map((entry) => {
      const isValid =
        entry.status === 'auto-valid' || entry.status === 'manual-accepted';

      if (!isValid) {
        return {
          ...entry,
          points: 0,
          isSoleValid: false,
          isDuplicate: false,
        };
      }

      const key = strictPolishDiacritics
        ? entry.normalizedWord
        : foldDiacritics(entry.normalizedWord);
      const count = frequencyByWord[key] ?? 1;
      const isDuplicate = count > 1;
      const isSoleValid = isSoleValidOverall && !isDuplicate;

      let points = 10;
      let reason = 'Unikalne';

      if (isDuplicate) {
        points = 5;
        reason =
          entry.status === 'manual-accepted'
            ? 'Zatwierdzone (powtórzone)'
            : 'Powtórzone';
      } else if (isSoleValid && players.length > 1) {
        points = 15;
        reason =
          entry.status === 'manual-accepted'
            ? 'Zatwierdzone (jako jedyny)'
            : 'Jako jedyny';
      } else if (entry.status === 'manual-accepted') {
        points = 10;
        reason = 'Zatwierdzone';
      }

      roundPointsByPlayer[entry.playerId] =
        (roundPointsByPlayer[entry.playerId] ?? 0) + points;

      return {
        ...entry,
        points,
        isSoleValid,
        isDuplicate,
        reason,
      };
    });

    return {
      category,
      entries: evaluatedEntries,
    };
  });

  return {
    roundNumber,
    letter,
    letterGroup,
    answersByPlayer,
    manualOverrides,
    categoryReviews,
    roundPointsByPlayer,
    pendingReviewCount,
  };
}

export function generateBotAnswers(params: {
  letter: string;
  categories: Category[];
  difficulty: BotDifficulty;
  strictPolishDiacritics: boolean;
  externalDictionary?: ExternalDictionaryIndex;
}): AnswersByCategory {
  const { letter, categories, difficulty, strictPolishDiacritics, externalDictionary } =
    params;
  const answers: AnswersByCategory = {};

  const hitRate =
    difficulty === 'latwy' ? 0.58 : difficulty === 'sredni' ? 0.78 : 0.94;

  categories.forEach((cat) => {
    const extList =
      externalDictionary &&
      Object.prototype.hasOwnProperty.call(externalDictionary, cat.id)
        ? externalDictionary[cat.id]?.list
        : undefined;
    const dict = Object.prototype.hasOwnProperty.call(INDEXED_DICTIONARY, cat.id)
      ? INDEXED_DICTIONARY[cat.id]
      : undefined;
    const sourceWords =
      extList && extList.length > 0
        ? extList
        : dict?.list ?? cat.sampleWords ?? [];
    const matching = sourceWords.filter((w) =>
      matchesStartingLetter(w, letter, strictPolishDiacritics)
    );

    if (matching.length === 0 || Math.random() > hitRate) {
      answers[cat.id] = '';
      return;
    }

    // Easier bots pick shorter/earlier common words, harder bots explore the full list
    const pool =
      difficulty === 'latwy'
        ? matching.slice(0, Math.max(1, Math.ceil(matching.length * 0.5)))
        : matching;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    answers[cat.id] = chosen;
  });

  return answers;
}

export const BOT_NAMES = ['Zosia', 'Marek', 'Basia', 'Tomek', 'Kasia', 'Piotrek'];
