import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STANDARD_CATEGORIES } from '../src/data/categories.ts';
import {
  addWordToDictionaryDb,
  DictionaryEntry,
  initializeDictionaryDb,
  MAX_IMPORT_FILE_BYTES,
  parseDictionaryFile,
  serializeDictionary,
} from '../src/lib/dictionaryDb.ts';
import { Category } from '../src/types/game.ts';

const SAMPLE_CATEGORIES: Category[] = [
  ...STANDARD_CATEGORIES,
  {
    id: 'custom_gry',
    name: 'Gry planszowe',
    isStandard: false,
    description: 'Kategoria użytkownika',
  },
];

const SAMPLE_ENTRIES: DictionaryEntry[] = [
  {
    id: 'panstwo::polska',
    categoryId: 'panstwo',
    word: 'Polska',
    normalizedWord: 'polska',
    foldedWord: 'polska',
    firstLetter: 'P',
    source: 'built-in',
    createdAt: '2026-12-30T10:00:00.000Z',
  },
  {
    id: 'custom_gry::catan',
    categoryId: 'custom_gry',
    word: 'Catan',
    normalizedWord: 'catan',
    foldedWord: 'catan',
    firstLetter: 'C',
    source: 'user',
    createdAt: '2026-12-30T10:05:00.000Z',
  },
];

// Minimal in-memory IndexedDB fake to test open, reopen, v1->v2 migration, abort, blocked & versionchange
function createFakeIndexedDb(options?: {
  simulateBlocked?: boolean;
  abortWrites?: boolean;
}) {
  const stores = new Map<string, Map<string, unknown>>();
  let openHandles = 0;
  let versionChangeFired = 0;
  const liveDbs: Array<{ onversionchange: (() => void) | null; close: () => void }> = [];

  const getStore = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };

  const makeTx = (storeName: string) => {
    const map = getStore(storeName);
    const tx: Record<string, unknown> = {
      error: null,
      oncomplete: null as (() => void) | null,
      onerror: null as (() => void) | null,
      onabort: null as (() => void) | null,
      objectStore: () => ({
        getAll: () => {
          const req: Record<string, unknown> = {
            result: undefined,
            onsuccess: null as (() => void) | null,
            onerror: null as (() => void) | null,
          };
          queueMicrotask(() => {
            req.result = Array.from(map.values());
            (req.onsuccess as (() => void) | null)?.();
            (tx.oncomplete as (() => void) | null)?.();
          });
          return req;
        },
        get: (key: string) => {
          const req: Record<string, unknown> = {
            result: undefined,
            onsuccess: null as (() => void) | null,
            onerror: null as (() => void) | null,
          };
          queueMicrotask(() => {
            req.result = map.get(key);
            (req.onsuccess as (() => void) | null)?.();
            (tx.oncomplete as (() => void) | null)?.();
          });
          return req;
        },
        put: (value: Record<string, unknown>) => {
          if (options?.abortWrites) {
            queueMicrotask(() => {
              tx.error = new Error('Simulated abort');
              (tx.onabort as (() => void) | null)?.();
            });
            return;
          }
          const key = String(value.id ?? value.key);
          map.set(key, value);
          scheduleComplete();
        },
        delete: (key: string) => {
          map.delete(key);
          scheduleComplete();
        },
        clear: () => {
          if (options?.abortWrites) {
            queueMicrotask(() => {
              tx.error = new Error('Simulated abort');
              (tx.onabort as (() => void) | null)?.();
            });
            return;
          }
          map.clear();
          scheduleComplete();
        },
      }),
    };
    let completeScheduled = false;
    const scheduleComplete = () => {
      if (completeScheduled) return;
      completeScheduled = true;
      queueMicrotask(() => {
        if (!options?.abortWrites) {
          (tx.oncomplete as (() => void) | null)?.();
        }
      });
    };
    return tx;
  };

  const factory = {
    open: () => {
      const req: Record<string, unknown> = {
        result: null,
        error: null,
        onupgradeneeded: null as (() => void) | null,
        onblocked: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      queueMicrotask(() => {
        if (options?.simulateBlocked) {
          (req.onblocked as (() => void) | null)?.();
          return;
        }
        let closed = false;
        const db = {
          objectStoreNames: {
            contains: (name: string) => stores.has(name),
          },
          createObjectStore: (name: string) => {
            getStore(name);
            return { createIndex: () => undefined };
          },
          transaction: (name: string) => makeTx(name),
          onversionchange: null as (() => void) | null,
          close: () => {
            if (!closed) {
              closed = true;
              openHandles -= 1;
            }
          },
        };
        openHandles += 1;
        liveDbs.push(db);
        req.result = db;
        (req.onupgradeneeded as (() => void) | null)?.();
        (req.onsuccess as (() => void) | null)?.();
      });
      return req;
    },
  };

  return {
    factory,
    stores,
    getOpenHandles: () => openHandles,
    triggerVersionChange: () => {
      for (const db of liveDbs) {
        if (db.onversionchange) {
          versionChangeFired += 1;
          db.onversionchange();
        }
      }
      return versionChangeFired;
    },
  };
}

describe('Unikalność ID kategorii przy imporcie słownika', () => {
  it('dwie różne nazwy generujące ten sam slug dostają różne ID', () => {
    const csv = ['kategoria;slowo', 'Muzyka!;Gitara', 'Muzyka?;Perkusja'].join('\r\n');
    const preview = parseDictionaryFile('test.csv', csv, [], STANDARD_CATEGORIES);
    assert.equal(preview.newCategories.length, 2);
    const ids = preview.newCategories.map((c) => c.id);
    assert.equal(new Set(ids).size, 2);
    assert.equal(preview.entries[0].categoryId, ids[0]);
    assert.equal(preview.entries[1].categoryId, ids[1]);
  });

  it('nie koliduje z istniejącą kategorią własną o tym samym slugu', () => {
    const json = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-30T12:00:00.000Z',
      categories: [{ id: 'custom_gry', name: 'Gry!' }],
      entries: [{ categoryId: 'custom_gry', categoryName: 'Gry!', word: 'Monopoly' }],
    });
    const preview = parseDictionaryFile('import.json', json, [], SAMPLE_CATEGORIES);
    assert.equal(preview.newCategories.length, 1);
    assert.notEqual(preview.newCategories[0].id, 'custom_gry');
    assert.equal(preview.entries[0].categoryId, preview.newCategories[0].id);
  });
});

describe('Eksport/import round-trip i parser CSV RFC 4180', () => {
  it('round-trip JSON, CSV i TXT zachowuje hasła i kategorie', () => {
    for (const fmt of ['json', 'csv', 'txt'] as const) {
      const exported = serializeDictionary(SAMPLE_ENTRIES, SAMPLE_CATEGORIES, fmt, 'all');
      const preview = parseDictionaryFile(
        exported.fileName,
        exported.content,
        [],
        SAMPLE_CATEGORIES
      );
      assert.equal(preview.format, fmt);
      assert.equal(preview.uniqueParsed, 2, `Format ${fmt} powinien zachować 2 hasła`);
      const words = preview.entries.map((e) => e.word).sort();
      assert.deepEqual(words, ['Catan', 'Polska']);
    }
  });

  it('poprawnie parsuje cudzysłowy, podwójne cudzysłowy, średniki i pola wielowierszowe', () => {
    const csv = [
      'kategoria;slowo;zrodlo',
      '"Rzecz";"Szkło; ""hartowane""";imported',
      '"Rzecz";"Lampka\nbiurkowa";imported',
    ].join('\r\n');
    const preview = parseDictionaryFile('complex.csv', csv, [], STANDARD_CATEGORIES);
    assert.equal(preview.entries.length, 2);
    assert.equal(preview.entries[0].word, 'Szkło; "hartowane"');
    assert.equal(preview.entries[1].word, 'Lampka biurkowa');
  });

  it('obsługuje CSV rozdzielany przecinkiem', () => {
    const csv = 'kategoria,slowo\nPaństwo,Portugalia\nMiasto,"Nowy, Jork"';
    const preview = parseDictionaryFile('comma.csv', csv, [], STANDARD_CATEGORIES);
    assert.equal(preview.entries.length, 2);
    assert.equal(preview.entries[1].word, 'Nowy, Jork');
  });

  it('zgłasza czytelny błąd dla niedomkniętego i błędnego cudzysłowu w CSV', () => {
    assert.throws(
      () => parseDictionaryFile('bad.csv', 'kategoria;slowo\nRzecz;"niedomknięte', [], STANDARD_CATEGORIES),
      /niedomknięty cudzysłów/i
    );
    assert.throws(
      () => parseDictionaryFile('bad2.csv', 'kategoria;slowo\nRzecz;zły"znak', [], STANDARD_CATEGORIES),
      /cudzysłowu/i
    );
  });

  it('odrzuca plik przekraczający 5 MB przed parsowaniem', () => {
    const oversized = 'a'.repeat(MAX_IMPORT_FILE_BYTES + 10);
    assert.throws(
      () => parseDictionaryFile('big.txt', oversized, [], STANDARD_CATEGORIES),
      /5 MB/i
    );
  });
});

describe('Obsługa IndexedDB (cykl życia i migracja)', () => {
  it('inicjalizuje, ponownie otwiera i migruje v1 -> v2 zachowując wpisy użytkownika', async () => {
    const fake = createFakeIndexedDb();
    const prevIdb = (globalThis as { indexedDB?: unknown }).indexedDB;
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.factory;
    try {
      // First seed
      const seeded = await initializeDictionaryDb();
      assert.ok(seeded.length > 3000);
      assert.equal(fake.getOpenHandles(), 0);

      // Add custom user word and imported word, then downgrade meta to simulate v1 DB
      await addWordToDictionaryDb('rzecz', 'MojeWłasneHasło', 'user');
      await addWordToDictionaryDb('panstwo', 'ImportKraj', 'imported');
      fake.stores.get('meta')?.set('dict_version', { key: 'dict_version', value: 1 });
      fake.stores.get('words')?.set('zwierze::listonosz', {
        id: 'zwierze::listonosz',
        categoryId: 'zwierze',
        word: 'Listonosz',
        normalizedWord: 'listonosz',
        foldedWord: 'listonosz',
        firstLetter: 'L',
        source: 'built-in',
        createdAt: '2026-01-01T00:00:00.000Z',
      });

      const migrated = await initializeDictionaryDb();
      assert.equal(fake.getOpenHandles(), 0);
      assert.ok(migrated.some((e) => e.word === 'MojeWłasneHasło' && e.source === 'user'));
      assert.ok(migrated.some((e) => e.word === 'ImportKraj' && e.source === 'imported'));
      assert.equal(migrated.some((e) => e.id === 'zwierze::listonosz'), false);

      // Trigger versionchange handler cleanly
      assert.ok(fake.triggerVersionChange() >= 1);
    } finally {
      if (prevIdb === undefined) {
        delete (globalThis as { indexedDB?: unknown }).indexedDB;
      } else {
        (globalThis as { indexedDB?: unknown }).indexedDB = prevIdb;
      }
    }
  });

  it('bezpiecznie wraca do słownika wbudowanego przy blocked, abort i braku IndexedDB', async () => {
    const prevIdb = (globalThis as { indexedDB?: unknown }).indexedDB;
    try {
      // Blocked
      const blocked = createFakeIndexedDb({ simulateBlocked: true });
      (globalThis as { indexedDB?: unknown }).indexedDB = blocked.factory;
      const fromBlocked = await initializeDictionaryDb();
      assert.ok(fromBlocked.length > 3000);
      assert.equal(blocked.getOpenHandles(), 0);

      // Aborted write transaction
      const aborted = createFakeIndexedDb({ abortWrites: true });
      (globalThis as { indexedDB?: unknown }).indexedDB = aborted.factory;
      const fromAbort = await initializeDictionaryDb();
      assert.ok(fromAbort.length > 3000);
      assert.equal(aborted.getOpenHandles(), 0);

      // No IndexedDB available
      delete (globalThis as { indexedDB?: unknown }).indexedDB;
      const fromMissing = await initializeDictionaryDb();
      assert.ok(fromMissing.length > 3000);
    } finally {
      if (prevIdb === undefined) {
        delete (globalThis as { indexedDB?: unknown }).indexedDB;
      } else {
        (globalThis as { indexedDB?: unknown }).indexedDB = prevIdb;
      }
    }
  });
});
