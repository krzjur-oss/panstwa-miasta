import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STANDARD_CATEGORIES } from '../src/data/categories.ts';
import { POLISH_DICTIONARY } from '../src/data/polishDictionary.ts';
import {
  BOT_NAMES,
  evaluateRound,
  foldDiacritics,
  isWordInDictionary,
  matchesStartingLetter,
  normalizeWord,
} from '../src/lib/scoring.ts';
import { Category, Player } from '../src/types/game.ts';

describe('Normalizacja i punktacja (scoring)', () => {
  it('poprawnie normalizuje wielkość liter i polskie znaki diakrytyczne', () => {
    assert.equal(normalizeWord('  ŁÓDŹ  '), 'łódź');
    assert.equal(foldDiacritics('Żółć'), 'zolc');
    assert.equal(matchesStartingLetter('Łódź', 'Ł', true), true);
    assert.equal(matchesStartingLetter('Łódź', 'L', true), false);
    assert.equal(matchesStartingLetter('Łódź', 'L', false), true);
  });

  it('nalicza punkty za unikalne, powtórzone, jako jedyny i ręcznie zatwierdzone', () => {
    const players: Player[] = [
      { id: 'p1', name: 'Ania', score: 0 },
      { id: 'p2', name: 'Kuba', score: 0 },
    ];
    const cats: Category[] = [
      STANDARD_CATEGORIES.find((c) => c.id === 'panstwo')!,
      STANDARD_CATEGORIES.find((c) => c.id === 'miasto')!,
      STANDARD_CATEGORIES.find((c) => c.id === 'rzecz')!,
      STANDARD_CATEGORIES.find((c) => c.id === 'kolor')!,
    ];

    const summary = evaluateRound({
      roundNumber: 1,
      letter: 'P',
      letterGroup: 'spolgloska',
      players,
      categories: cats,
      answersByPlayer: {
        p1: {
          panstwo: 'Polska',
          miasto: 'Paryż',
          rzecz: 'Plecak',
          kolor: 'Pomarańcz',
        },
        p2: {
          panstwo: 'polska',
          miasto: '',
          rzecz: 'Pilnikxyz',
          kolor: 'Constructor',
        },
      },
      manualOverrides: {
        'p2::rzecz': 'accepted',
      },
      strictPolishDiacritics: true,
    });

    const panstwoEntries = summary.categoryReviews[0].entries;
    assert.equal(panstwoEntries[0].points, 5);
    assert.equal(panstwoEntries[0].reason, 'Powtórzone');
    assert.equal(panstwoEntries[1].points, 5);

    const miastoEntries = summary.categoryReviews[1].entries;
    assert.equal(miastoEntries[0].points, 15);
    assert.equal(miastoEntries[0].reason, 'Jako jedyny');
    assert.equal(miastoEntries[1].points, 0);

    const rzeczEntries = summary.categoryReviews[2].entries;
    assert.equal(rzeczEntries[0].points, 10);
    assert.equal(rzeczEntries[1].points, 10);
    assert.equal(rzeczEntries[1].reason, 'Zatwierdzone');

    // Prototype-key word like "Constructor" must not break frequency map
    const kolorEntries = summary.categoryReviews[3].entries;
    assert.equal(kolorEntries[0].points, 15);
    assert.equal(kolorEntries[1].status, 'auto-invalid-letter');
  });

  it('sprawdza sampleWords jako fallback nawet dla kategorii z wbudowanym słownikiem', () => {
    const kolor = {
      ...STANDARD_CATEGORIES.find((c) => c.id === 'kolor')!,
      sampleWords: ['IndygoTestowe'],
    };
    assert.equal(isWordInDictionary(kolor, 'indygotestowe', true), true);
  });

  it('zachowuje czytelny powód dla ręcznie zatwierdzonych duplikatów i sole valid', () => {
    const players: Player[] = [
      { id: 'p1', name: 'A', score: 0 },
      { id: 'p2', name: 'B', score: 0 },
    ];
    const cat: Category = { id: 'custom_x', name: 'X', isStandard: false };
    const dupSummary = evaluateRound({
      roundNumber: 1,
      letter: 'A',
      letterGroup: 'samogloska',
      players,
      categories: [cat],
      answersByPlayer: {
        p1: { custom_x: 'Alfa' },
        p2: { custom_x: 'alfa' },
      },
      manualOverrides: {
        'p1::custom_x': 'accepted',
        'p2::custom_x': 'accepted',
      },
      strictPolishDiacritics: false,
    });
    assert.equal(dupSummary.categoryReviews[0].entries[0].reason, 'Zatwierdzone (powtórzone)');
    assert.equal(dupSummary.categoryReviews[0].entries[0].points, 5);

    const soleSummary = evaluateRound({
      roundNumber: 1,
      letter: 'A',
      letterGroup: 'samogloska',
      players,
      categories: [cat],
      answersByPlayer: {
        p1: { custom_x: 'Alfa' },
        p2: { custom_x: '' },
      },
      manualOverrides: { 'p1::custom_x': 'accepted' },
      strictPolishDiacritics: false,
    });
    assert.equal(soleSummary.categoryReviews[0].entries[0].reason, 'Zatwierdzone (jako jedyny)');
    assert.equal(soleSummary.categoryReviews[0].entries[0].points, 15);
  });
});

describe('Integralność wbudowanego słownika (POLISH_DICTIONARY)', () => {
  it('klucze słownika pokrywają dokładnie STANDARD_CATEGORIES', () => {
    const stdIds = STANDARD_CATEGORIES.map((c) => c.id).sort();
    const dictIds = Object.keys(POLISH_DICTIONARY).sort();
    assert.deepEqual(dictIds, stdIds);
  });

  it('brak duplikatów po normalizacji i ścisła kolejność alfabetyczna pl-PL', () => {
    for (const [catId, words] of Object.entries(POLISH_DICTIONARY)) {
      const seen = new Set<string>();
      for (const word of words) {
        const norm = normalizeWord(word);
        assert.equal(seen.has(norm), false, `Duplikat w ${catId}: ${word}`);
        seen.add(norm);
      }
      const sorted = [...words].sort((a, b) => a.localeCompare(b, 'pl-PL'));
      assert.deepEqual(words, sorted, `Kolejność pl-PL niepoprawna w kategorii ${catId}`);
    }
  });

  it('wszystkie sampleWords i imiona botów przechodzą weryfikację', () => {
    for (const cat of STANDARD_CATEGORIES) {
      for (const sample of cat.sampleWords ?? []) {
        assert.equal(
          isWordInDictionary(cat, sample, true),
          true,
          `Brak sampleWord "${sample}" w ${cat.id}`
        );
      }
    }
    const imieCat = STANDARD_CATEGORIES.find((c) => c.id === 'imie')!;
    for (const name of BOT_NAMES) {
      assert.equal(isWordInDictionary(imieCat, name, true), true, `Brak imienia bota: ${name}`);
    }
  });
});
