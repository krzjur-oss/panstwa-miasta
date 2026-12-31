import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_AVAILABLE_LETTERS,
  ALL_CONSONANTS,
  ALL_VOWELS,
  CLASSIC_POLISH_LETTERS,
  drawNextLetter,
  EASY_LETTERS,
  getLetterGroup,
  sanitizeLetterConfig,
} from '../src/lib/letterPool.ts';
import {
  loadCustomCategories,
  loadLeaderboard,
  loadLetterConfig,
} from '../src/lib/storage.ts';

function withMockLocalStorage(data: Record<string, string>, fn: () => void) {
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) =>
        Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null,
      setItem: (key: string, value: string) => {
        data[key] = value;
      },
      removeItem: (key: string) => {
        delete data[key];
      },
    },
  };
  try {
    fn();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
}

describe('Polski alfabet (letterPool)', () => {
  it('pełny alfabet zawiera dokładnie 32 unikalne litery', () => {
    const expected = [
      'A', 'Ą', 'B', 'C', 'Ć', 'D', 'E', 'Ę',
      'F', 'G', 'H', 'I', 'J', 'K', 'L', 'Ł',
      'M', 'N', 'Ń', 'O', 'Ó', 'P', 'R', 'S',
      'Ś', 'T', 'U', 'W', 'Y', 'Z', 'Ź', 'Ż',
    ];
    assert.equal(ALL_AVAILABLE_LETTERS.length, 32);
    assert.equal(new Set(ALL_AVAILABLE_LETTERS).size, 32);
    assert.deepEqual(ALL_AVAILABLE_LETTERS, expected);
  });

  it('Ą, Ę i Ń są obecne w ALL_AVAILABLE_LETTERS', () => {
    assert.ok(ALL_AVAILABLE_LETTERS.includes('Ą'));
    assert.ok(ALL_AVAILABLE_LETTERS.includes('Ę'));
    assert.ok(ALL_AVAILABLE_LETTERS.includes('Ń'));
  });

  it('wszystkie samogłoski mają grupę samogloska, w tym Ą i Ę', () => {
    const expectedVowels = ['A', 'Ą', 'E', 'Ę', 'I', 'O', 'Ó', 'U', 'Y'];
    assert.equal(ALL_VOWELS.length, 9);
    for (const v of expectedVowels) {
      assert.ok(ALL_VOWELS.includes(v), `Brak samogłoski: ${v}`);
      assert.equal(getLetterGroup(v), 'samogloska');
      assert.equal(getLetterGroup(v.toLocaleLowerCase('pl-PL')), 'samogloska');
    }
  });

  it('wszystkie spółgłoski mają grupę spolgloska, w tym Ń', () => {
    assert.equal(ALL_CONSONANTS.length, 23);
    assert.equal(getLetterGroup('Ń'), 'spolgloska');
    assert.equal(getLetterGroup('ń'), 'spolgloska');
    for (const c of ALL_CONSONANTS) {
      assert.equal(getLetterGroup(c), 'spolgloska');
      assert.equal(getLetterGroup(c.toLocaleLowerCase('pl-PL')), 'spolgloska');
    }
  });

  it('ALL_VOWELS i ALL_CONSONANTS nie mają przecięć i razem tworzą pełny alfabet', () => {
    const vowelSet = new Set(ALL_VOWELS);
    const consSet = new Set(ALL_CONSONANTS);
    for (const v of vowelSet) {
      assert.equal(consSet.has(v), false, `Kolizja samogłoski/spółgłoski: ${v}`);
    }
    const union = new Set([...ALL_VOWELS, ...ALL_CONSONANTS]);
    assert.equal(union.size, 32);
    for (const letter of ALL_AVAILABLE_LETTERS) {
      assert.ok(union.has(letter));
    }
  });

  it('presety CLASSIC_POLISH_LETTERS i EASY_LETTERS pozostały niezmienione', () => {
    assert.equal(EASY_LETTERS.length, 21);
    assert.equal(CLASSIC_POLISH_LETTERS.length, 23);
    assert.ok(CLASSIC_POLISH_LETTERS.includes('Ł'));
    assert.ok(CLASSIC_POLISH_LETTERS.includes('U'));
  });

  it('drawNextLetter respektuje alternating i nie powtarza zużytych liter', () => {
    const draw1 = drawNextLetter(['Ą', 'Ń'], [], 'vowels-only', null);
    assert.equal(draw1.letter, 'Ą');
    assert.equal(draw1.group, 'samogloska');

    const draw2 = drawNextLetter(['Ą', 'Ń'], ['Ą'], 'alternating', 'samogloska');
    assert.equal(draw2.letter, 'Ń');
    assert.equal(draw2.group, 'spolgloska');
  });
});

describe('Walidacja konfiguracji liter i localStorage', () => {
  it('normalizuje małe litery i polskie znaki oraz usuwa duplikaty', () => {
    const cfg = sanitizeLetterConfig({
      enabledLetters: ['a', 'ą', 'A', 'ę', 'ń', 'Ł', 'ł'],
      drawOrder: 'alternating',
      strictPolishDiacritics: true,
    });
    assert.deepEqual(cfg.enabledLetters, ['A', 'Ą', 'Ę', 'Ń', 'Ł']);
    assert.equal(cfg.drawOrder, 'alternating');
    assert.equal(cfg.strictPolishDiacritics, true);
  });

  it('odrzuca emoji, interpunkcję, znaki spoza alfabetu i niepoprawny drawOrder', () => {
    const cfg = sanitizeLetterConfig({
      enabledLetters: ['😀', '!', '?', 'Q', 'V', 'X', '1', 'ab', 'ą', 'ź'],
      drawOrder: 'totally-invalid',
      strictPolishDiacritics: 'yes',
    });
    assert.deepEqual(cfg.enabledLetters, ['Ą', 'Ź']);
    assert.equal(cfg.drawOrder, 'mixed');
    assert.equal(cfg.strictPolishDiacritics, false);
  });

  it('wraca do domyślnej konfiguracji dla pustej tablicy lub samych śmieci', () => {
    const fromEmpty = sanitizeLetterConfig({
      enabledLetters: [],
      drawOrder: 'vowels-only',
      strictPolishDiacritics: true,
    });
    assert.deepEqual(fromEmpty.enabledLetters, CLASSIC_POLISH_LETTERS);
    assert.equal(fromEmpty.drawOrder, 'vowels-only');
    assert.equal(fromEmpty.strictPolishDiacritics, true);

    const fromTrash = sanitizeLetterConfig({
      enabledLetters: ['😀', '!', 'X'],
      drawOrder: 'bad',
    });
    assert.deepEqual(fromTrash.enabledLetters, CLASSIC_POLISH_LETTERS);
    assert.equal(fromTrash.drawOrder, 'mixed');
  });

  it('loadLetterConfig z localStorage daje identyczny wynik jak sanitizeLetterConfig', () => {
    const raw = {
      enabledLetters: ['a', 'ą', '😀', '!', 'a', 'ń'],
      drawOrder: 'bogus',
      strictPolishDiacritics: true,
    };
    withMockLocalStorage(
      { pm_retro_letter_config_v1: JSON.stringify(raw) },
      () => {
        assert.deepEqual(loadLetterConfig(), sanitizeLetterConfig(raw));
      }
    );
  });

  it('loadLeaderboard i loadCustomCategories bezpiecznie filtrują uszkodzone dane', () => {
    withMockLocalStorage(
      {
        pm_retro_leaderboard_v1: JSON.stringify([
          { bad: true },
          {
            id: 'ok1',
            playerName: 'Anna',
            mode: 'solo',
            score: 100,
            rounds: 3,
            avgPerRound: 33.3,
            uniqueWords: 5,
            validWords: 8,
            totalCategories: 18,
            won: true,
            createdAt: '2026-12-30T12:00:00.000Z',
          },
          {
            id: 'badDate',
            playerName: 'Jan',
            mode: 'solo',
            score: 50,
            rounds: 2,
            avgPerRound: 25,
            uniqueWords: 2,
            validWords: 4,
            totalCategories: 12,
            won: false,
            createdAt: 'not-a-date',
          },
        ]),
        pm_retro_custom_categories_v1: JSON.stringify([
          { id: 'bad::id', name: 'Zła', isStandard: false },
          { id: '__proto__', name: 'Proto', isStandard: false },
          { id: 'custom_ok', name: 'Filmy', isStandard: false },
        ]),
      },
      () => {
        const lb = loadLeaderboard();
        assert.equal(lb.length, 1);
        assert.equal(lb[0].id, 'ok1');

        const cats = loadCustomCategories();
        assert.equal(cats.length, 1);
        assert.equal(cats[0].id, 'custom_ok');
      }
    );
  });
});
