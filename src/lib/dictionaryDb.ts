import { STANDARD_CATEGORIES } from '../data/categories.ts';
import { POLISH_DICTIONARY } from '../data/polishDictionary.ts';
import { Category } from '../types/game.ts';

export type DictionaryWordSource = 'built-in' | 'user' | 'imported';
export type DictionaryExportFormat = 'json' | 'csv' | 'txt';
export type DictionaryExportScope = 'all' | 'custom-only';
export type DictionaryImportMode = 'merge' | 'replace-all' | 'replace-custom';

export interface DictionaryEntry {
  id: string; // `${categoryId}::${normalizedWord}`
  categoryId: string;
  word: string;
  normalizedWord: string;
  foldedWord: string;
  firstLetter: string;
  source: DictionaryWordSource;
  createdAt: string;
}

export interface DictionaryCategoryBucket {
  exact: Set<string>;
  folded: Set<string>;
  list: string[];
}

export type DynamicDictionaryIndex = Record<string, DictionaryCategoryBucket>;

export interface DictionaryExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  categories: Array<{
    id: string;
    name: string;
    isStandard: boolean;
    description?: string;
    sampleWords?: string[];
  }>;
  entries: Array<{
    categoryId: string;
    categoryName: string;
    word: string;
    source: DictionaryWordSource;
    createdAt: string;
  }>;
}

export interface ParsedImportEntry {
  categoryId: string;
  categoryName: string;
  word: string;
  source: DictionaryWordSource;
  createdAt: string;
}

export interface DictionaryImportPreview {
  format: DictionaryExportFormat;
  fileName: string;
  totalParsed: number;
  uniqueParsed: number;
  duplicateWithExisting: number;
  newCategories: Category[];
  entries: ParsedImportEntry[];
  warnings: string[];
}

const DB_NAME = 'pm_retro_dictionary_db';
const DB_VERSION = 1;
const STORE_WORDS = 'words';
const STORE_META = 'meta';

const DIACRITIC_MAP: Record<string, string> = {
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

function normWord(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl-PL');
}

function foldWord(raw: string): string {
  return normWord(raw)
    .split('')
    .map((ch) => DIACRITIC_MAP[ch] ?? ch)
    .join('');
}

export function makeEntryId(categoryId: string, word: string): string {
  return `${categoryId}::${normWord(word)}`;
}

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ENTRIES = 20000;
const MAX_WORD_LENGTH = 60;
const SAFE_CAT_ID_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeCategoryId(raw: unknown): raw is string {
  return typeof raw === 'string' && SAFE_CAT_ID_RE.test(raw) && !RESERVED_KEYS.has(raw);
}

function buildEntry(
  categoryId: string,
  rawWord: string,
  source: DictionaryWordSource,
  createdAt?: string
): DictionaryEntry | null {
  if (!isSafeCategoryId(categoryId)) return null;
  const word = rawWord.trim().replace(/\s+/g, ' ').slice(0, MAX_WORD_LENGTH);
  if (word.length < 2) return null;
  const normalizedWord = normWord(word);
  return {
    id: `${categoryId}::${normalizedWord}`,
    categoryId,
    word,
    normalizedWord,
    foldedWord: foldWord(word),
    firstLetter: normalizedWord[0].toLocaleUpperCase('pl-PL'),
    source,
    createdAt: createdAt || new Date().toISOString(),
  };
}

function buildBuiltInEntries(): DictionaryEntry[] {
  const now = new Date().toISOString();
  const map = new Map<string, DictionaryEntry>();
  Object.entries(POLISH_DICTIONARY).forEach(([categoryId, words]) => {
    words.forEach((raw) => {
      const entry = buildEntry(categoryId, raw, 'built-in', now);
      if (entry && !map.has(entry.id)) {
        map.set(entry.id, entry);
      }
    });
  });
  return Array.from(map.values());
}

export function buildDynamicIndex(
  entries: DictionaryEntry[]
): DynamicDictionaryIndex {
  const index: DynamicDictionaryIndex = Object.create(null);
  for (const entry of entries) {
    if (!isSafeCategoryId(entry.categoryId)) continue;
    if (!Object.prototype.hasOwnProperty.call(index, entry.categoryId)) {
      index[entry.categoryId] = {
        exact: new Set<string>(),
        folded: new Set<string>(),
        list: [],
      };
    }
    const bucket = index[entry.categoryId];
    if (!bucket.exact.has(entry.normalizedWord)) {
      bucket.exact.add(entry.normalizedWord);
      bucket.folded.add(entry.foldedWord);
      bucket.list.push(entry.word);
    }
  }
  return index;
}

function getIndexedDbFactory(): IDBFactory | null {
  if (typeof window !== 'undefined' && window.indexedDB) {
    return window.indexedDB;
  }
  if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis) {
    const candidate = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    if (candidate) return candidate;
  }
  return null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = getIndexedDbFactory();
    if (!idb) {
      reject(new Error('Przeglądarka nie obsługuje IndexedDB.'));
      return;
    }
    const req = idb.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WORDS)) {
        const store = db.createObjectStore(STORE_WORDS, { keyPath: 'id' });
        store.createIndex('categoryId', 'categoryId', { unique: false });
        store.createIndex('source', 'source', { unique: false });
        store.createIndex('firstLetter', 'firstLetter', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onblocked = () => {
      reject(
        new Error(
          'Baza słownika jest zablokowana przez inną kartę przeglądarki. Zamknij pozostałe karty i odśwież stronę.'
        )
      );
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };
    req.onerror = () =>
      reject(req.error ?? new Error('Nie udało się otworzyć bazy IndexedDB.'));
  });
}

function readAllWordsFromDb(db: IDBDatabase): Promise<DictionaryEntry[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORDS, 'readonly');
    const req = tx.objectStore(STORE_WORDS).getAll();
    req.onsuccess = () => resolve((req.result as DictionaryEntry[]) || []);
    req.onerror = () => reject(req.error ?? new Error('Nie udało się odczytać słownika.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transakcja odczytu została przerwana.'));
  });
}

function readMeta(db: IDBDatabase, key: string): Promise<unknown> {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve((req.result as { value?: unknown } | undefined)?.value);
    req.onerror = () => resolve(undefined);
    tx.onabort = () => resolve(undefined);
  });
}

function writeMeta(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Nie udało się zapisać metadanych słownika.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transakcja zapisu metadanych została przerwana.'));
  });
}

function putEntriesBatch(
  db: IDBDatabase,
  entries: DictionaryEntry[],
  clearAllFirst = false
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_WORDS, 'readwrite');
    const store = tx.objectStore(STORE_WORDS);
    if (clearAllFirst) {
      store.clear();
    }
    for (const entry of entries) {
      store.put(entry);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Nie udało się zapisać haseł w słowniku.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transakcja zapisu haseł została przerwana.'));
  });
}

const DICT_VERSION_KEY = 'dict_version';
const CURRENT_DICT_VERSION = 2;

export async function initializeDictionaryDb(): Promise<DictionaryEntry[]> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const seeded = await readMeta(db, 'seeded_v1');
    const dictVersion = await readMeta(db, DICT_VERSION_KEY);
    let entries = await readAllWordsFromDb(db);

    if (!seeded && entries.length === 0) {
      const builtIn = buildBuiltInEntries();
      await putEntriesBatch(db, builtIn, false);
      await writeMeta(db, 'seeded_v1', true);
      await writeMeta(db, DICT_VERSION_KEY, CURRENT_DICT_VERSION);
      entries = builtIn;
    } else if (dictVersion !== CURRENT_DICT_VERSION) {
      // Preserve all user-added and imported entries while refreshing built-in words
      const customEntries = entries.filter((e) => e.source !== 'built-in');
      const customIds = new Set(customEntries.map((e) => e.id));
      const builtIn = buildBuiltInEntries().filter((e) => !customIds.has(e.id));
      const merged = [...builtIn, ...customEntries];
      await putEntriesBatch(db, merged, true);
      await writeMeta(db, 'seeded_v1', true);
      await writeMeta(db, DICT_VERSION_KEY, CURRENT_DICT_VERSION);
      entries = merged;
    }

    return entries.sort((a, b) =>
      a.word.localeCompare(b.word, 'pl-PL')
    );
  } catch {
    // Graceful fallback in case IndexedDB is blocked or unavailable
    return buildBuiltInEntries().sort((a, b) =>
      a.word.localeCompare(b.word, 'pl-PL')
    );
  } finally {
    db?.close();
  }
}

export async function addWordToDictionaryDb(
  categoryId: string,
  rawWord: string,
  source: DictionaryWordSource = 'user'
): Promise<{ entry: DictionaryEntry | null; alreadyExists: boolean }> {
  const entry = buildEntry(categoryId, rawWord, source);
  if (!entry) return { entry: null, alreadyExists: false };

  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const exists = await new Promise<boolean>((resolve, reject) => {
      const tx = db!.transaction(STORE_WORDS, 'readonly');
      const req = tx.objectStore(STORE_WORDS).get(entry.id);
      req.onsuccess = () => resolve(Boolean(req.result));
      req.onerror = () => reject(req.error ?? new Error('Nie udało się sprawdzić hasła.'));
      tx.onabort = () => reject(tx.error ?? new Error('Transakcja odczytu została przerwana.'));
    });

    if (exists) {
      return { entry, alreadyExists: true };
    }

    await putEntriesBatch(db, [entry], false);
    return { entry, alreadyExists: false };
  } catch {
    return { entry, alreadyExists: false };
  } finally {
    db?.close();
  }
}

export async function deleteWordFromDictionaryDb(id: string): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(STORE_WORDS, 'readwrite');
      tx.objectStore(STORE_WORDS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Nie udało się usunąć hasła.'));
      tx.onabort = () => reject(tx.error ?? new Error('Transakcja usuwania została przerwana.'));
    });
  } catch {
    // Ignore storage block gracefully
  } finally {
    db?.close();
  }
}

export async function restoreBuiltInWordsDb(): Promise<{
  addedCount: number;
  entries: DictionaryEntry[];
}> {
  const builtIn = buildBuiltInEntries();
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    const existing = await readAllWordsFromDb(db);
    const existingIds = new Set(existing.map((e) => e.id));
    const missing = builtIn.filter((b) => !existingIds.has(b.id));
    if (missing.length > 0) {
      await putEntriesBatch(db, missing, false);
    }
    await writeMeta(db, 'seeded_v1', true);
    await writeMeta(db, DICT_VERSION_KEY, CURRENT_DICT_VERSION);
    const updated = await readAllWordsFromDb(db);
    return {
      addedCount: missing.length,
      entries: updated.sort((a, b) => a.word.localeCompare(b.word, 'pl-PL')),
    };
  } catch {
    return {
      addedCount: 0,
      entries: builtIn.sort((a, b) => a.word.localeCompare(b.word, 'pl-PL')),
    };
  } finally {
    db?.close();
  }
}

// --- Eksport JSON / CSV / TXT ---

function csvEscape(val: string): string {
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  const needsQuotes = /[;"\r\n]/.test(neutralized);
  const safe = neutralized.replace(/"/g, '""');
  return needsQuotes ? `"${safe}"` : safe;
}

export function serializeDictionary(
  entries: DictionaryEntry[],
  allCategories: Category[],
  format: DictionaryExportFormat,
  scope: DictionaryExportScope
): { content: string; mimeType: string; fileName: string } {
  const filtered =
    scope === 'custom-only'
      ? entries.filter((e) => e.source !== 'built-in')
      : entries;

  const catMap = new Map<string, Category>();
  allCategories.forEach((c) => catMap.set(c.id, c));

  const dateTag = new Date().toISOString().slice(0, 10);
  const scopeTag = scope === 'custom-only' ? 'wlasne' : 'pelny';

  if (format === 'json') {
    const usedCatIds = new Set(filtered.map((e) => e.categoryId));
    const categoriesOut = allCategories
      .filter((c) => !c.isStandard || usedCatIds.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        isStandard: c.isStandard,
        description: c.description,
        sampleWords: c.sampleWords,
      }));

    const payload: DictionaryExportPayload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      categories: categoriesOut,
      entries: filtered.map((e) => ({
        categoryId: e.categoryId,
        categoryName: catMap.get(e.categoryId)?.name ?? e.categoryId,
        word: e.word,
        source: e.source,
        createdAt: e.createdAt,
      })),
    };

    return {
      content: JSON.stringify(payload, null, 2),
      mimeType: 'application/json;charset=utf-8',
      fileName: `panstwa-miasta-slownik-${scopeTag}-${dateTag}.json`,
    };
  }

  if (format === 'csv') {
    const header = 'kategoria;slowo;zrodlo';
    const rows = filtered.map((e) => {
      const catName = catMap.get(e.categoryId)?.name ?? e.categoryId;
      return `${csvEscape(catName)};${csvEscape(e.word)};${csvEscape(e.source)}`;
    });
    // UTF-8 BOM ensures Excel opens Polish diacritics cleanly
    return {
      content: `\uFEFF${[header, ...rows].join('\r\n')}`,
      mimeType: 'text/csv;charset=utf-8',
      fileName: `panstwa-miasta-slownik-${scopeTag}-${dateTag}.csv`,
    };
  }

  // TXT format: [Nazwa kategorii] followed by one word per line
  const grouped = new Map<string, string[]>();
  filtered.forEach((e) => {
    const catName = catMap.get(e.categoryId)?.name ?? e.categoryId;
    if (!grouped.has(catName)) grouped.set(catName, []);
    grouped.get(catName)!.push(e.word);
  });

  const blocks: string[] = [];
  grouped.forEach((words, catName) => {
    blocks.push(`[${catName}]`);
    words.forEach((w) => blocks.push(w));
    blocks.push('');
  });

  return {
    content: blocks.join('\n').trimEnd() + '\n',
    mimeType: 'text/plain;charset=utf-8',
    fileName: `panstwa-miasta-slownik-${scopeTag}-${dateTag}.txt`,
  };
}

export function triggerFileDownload(
  content: string,
  mimeType: string,
  fileName: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Import JSON / CSV / TXT ---

const MAX_CAT_ID_LEN = 40;

function slugifyCategoryId(name: string): string {
  const folded = foldWord(name)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = folded ? `custom_${folded}` : 'custom_kategoria';
  return base.slice(0, MAX_CAT_ID_LEN).replace(/_+$/g, '') || 'custom_kategoria';
}

function allocateUniqueCategoryId(baseId: string, usedIds: Set<string>): string {
  const cleanBase =
    (baseId
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, MAX_CAT_ID_LEN)) || 'custom_kategoria';
  const safeBase = RESERVED_KEYS.has(cleanBase) ? 'custom_kategoria' : cleanBase;

  if (!usedIds.has(safeBase)) {
    usedIds.add(safeBase);
    return safeBase;
  }

  for (let counter = 2; counter < 10000; counter += 1) {
    const suffix = `_${counter}`;
    const trimmedBase = safeBase.slice(0, Math.max(1, MAX_CAT_ID_LEN - suffix.length));
    const candidate = `${trimmedBase}${suffix}`;
    if (!usedIds.has(candidate) && !RESERVED_KEYS.has(candidate)) {
      usedIds.add(candidate);
      return candidate;
    }
  }

  const fallback = `custom_${Date.now().toString(36)}`.slice(0, MAX_CAT_ID_LEN);
  usedIds.add(fallback);
  return fallback;
}

function detectCsvDelimiter(content: string): ';' | ',' {
  let inQuotes = false;
  let semis = 0;
  let commas = 0;
  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (ch === '"') {
      if (inQuotes && content[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === '\n' || ch === '\r') break;
      if (ch === ';') semis += 1;
      else if (ch === ',') commas += 1;
    }
  }
  return semis > 0 || commas === 0 ? ';' : ',';
}

/**
 * RFC 4180 compliant CSV parser supporting quoted fields, escaped quotes (""),
 * embedded delimiters, and multiline quoted values. Throws readable Polish errors
 * on unclosed or malformed quotes instead of silently truncating rows.
 */
function parseCsvRecords(content: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let fieldStartedQuoted = false;
  let lineNumber = 1;
  let quoteStartLine = 1;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
          // Reject trailing non-delimiter/non-newline garbage after closing quote
          const next = content[i + 1];
          if (
            next !== undefined &&
            next !== delimiter &&
            next !== '\r' &&
            next !== '\n' &&
            next !== ' ' &&
            next !== '\t'
          ) {
            throw new Error(
              `Nieprawidłowy plik CSV: niepoprawny znak po cudzysłowie w wierszu ${lineNumber}.`
            );
          }
          // Skip optional whitespace between closing quote and delimiter/newline
          let j = i + 1;
          while (content[j] === ' ' || content[j] === '\t') {
            j += 1;
          }
          const afterWs = content[j];
          if (
            afterWs !== undefined &&
            afterWs !== delimiter &&
            afterWs !== '\r' &&
            afterWs !== '\n'
          ) {
            throw new Error(
              `Nieprawidłowy plik CSV: niepoprawny znak po cudzysłowie w wierszu ${lineNumber}.`
            );
          }
          i = j - 1;
        }
      } else {
        if (ch === '\n') lineNumber += 1;
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (currentField.trim().length > 0 || fieldStartedQuoted) {
        throw new Error(
          `Nieprawidłowy plik CSV: niepoprawny znak cudzysłowu w wierszu ${lineNumber}.`
        );
      }
      currentField = '';
      inQuotes = true;
      fieldStartedQuoted = true;
      quoteStartLine = lineNumber;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
      fieldStartedQuoted = false;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && content[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField.trim());
      currentField = '';
      fieldStartedQuoted = false;
      if (currentRow.some((col) => col.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      lineNumber += 1;
      continue;
    }

    currentField += ch;
  }

  if (inQuotes) {
    throw new Error(
      `Nieprawidłowy plik CSV: niedomknięty cudzysłów rozpoczęty w wierszu ${quoteStartLine}.`
    );
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((col) => col.length > 0)) {
    records.push(currentRow);
  }

  return records;
}

function resolveCategoryByNameOrId(
  rawId: string | undefined,
  rawName: string | undefined,
  knownCategories: Category[],
  discoveredNew: Map<string, Category>,
  usedIds: Set<string>,
  importedIdMap: Map<string, Category>
): { categoryId: string; categoryName: string } {
  const cleanId = rawId?.trim() || undefined;
  const searchName = (rawName || cleanId || '').trim();
  const normName = normWord(searchName);
  const foldedName = foldWord(searchName);
  const hasExplicitName = Boolean(rawName && rawName.trim().length > 0);

  // 1. Check existing custom/known categories without wrongly colliding distinct names that share a slug
  const matchKnown = knownCategories.find((c) => {
    if (normName && normWord(c.name) === normName) return true;
    if (cleanId && c.id === cleanId) {
      return !hasExplicitName || normWord(c.name) === normName || foldWord(c.name) === foldedName;
    }
    return false;
  });
  if (matchKnown) {
    return { categoryId: matchKnown.id, categoryName: matchKnown.name };
  }

  // 2. Check standard categories (allows ASCII/diacritic-folded match like "Panstwo" -> "Państwo")
  const stdMatch = STANDARD_CATEGORIES.find((c) => {
    if (normName && (normWord(c.name) === normName || foldWord(c.name) === foldedName)) {
      return true;
    }
    if (cleanId && c.id === cleanId) {
      return !hasExplicitName || normWord(c.name) === normName || foldWord(c.name) === foldedName;
    }
    return false;
  });
  if (stdMatch) {
    return { categoryId: stdMatch.id, categoryName: stdMatch.name };
  }

  // 3. Check previously discovered category in this same import (by exact normalized name or rawId+name)
  const nameKey = normName || 'wlasna';
  const existingNewByName = discoveredNew.get(nameKey);
  if (existingNewByName) {
    if (cleanId) importedIdMap.set(`${cleanId}::${nameKey}`, existingNewByName);
    return { categoryId: existingNewByName.id, categoryName: existingNewByName.name };
  }
  if (cleanId && !hasExplicitName) {
    const byIdMatch = Array.from(discoveredNew.values()).find((c) => c.id === cleanId);
    if (byIdMatch) {
      return { categoryId: byIdMatch.id, categoryName: byIdMatch.name };
    }
  }
  if (cleanId) {
    const mapped = importedIdMap.get(`${cleanId}::${nameKey}`);
    if (mapped) {
      return { categoryId: mapped.id, categoryName: mapped.name };
    }
  }

  // 4. Allocate a strictly unique, safe ID across standard, existing custom, and newly discovered categories
  const displayName = (searchName || 'Własna').slice(0, 28);
  const preferredBase =
    cleanId && cleanId.startsWith('custom_') && isSafeCategoryId(cleanId)
      ? cleanId
      : slugifyCategoryId(displayName);
  const uniqueId = allocateUniqueCategoryId(preferredBase, usedIds);

  const newCat: Category = {
    id: uniqueId,
    name: displayName,
    isStandard: false,
    description: 'Zaimportowana ze słownika',
  };
  discoveredNew.set(nameKey, newCat);
  if (cleanId) {
    importedIdMap.set(`${cleanId}::${nameKey}`, newCat);
  }
  return { categoryId: newCat.id, categoryName: newCat.name };
}

export function parseDictionaryFile(
  fileName: string,
  rawContent: string,
  existingEntries: DictionaryEntry[],
  knownCategories: Category[]
): DictionaryImportPreview {
  const byteSize = new TextEncoder().encode(rawContent).byteLength;
  if (byteSize > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Plik jest zbyt duży (maksymalny rozmiar to 5 MB).');
  }

  const cleaned = rawContent.replace(/^\uFEFF/, '');
  const lowerName = fileName.toLowerCase();
  const trimmedStart = cleaned.trimStart();

  let format: DictionaryExportFormat = 'txt';
  if (lowerName.endsWith('.json')) {
    format = 'json';
  } else if (lowerName.endsWith('.csv')) {
    format = 'csv';
  } else if (lowerName.endsWith('.txt')) {
    format = 'txt';
  } else if (
    trimmedStart.startsWith('{') ||
    (/^\[\s*[\{\["]/.test(trimmedStart) && !/^\[[^\]\n]+\]\s*[\r\n]/.test(trimmedStart))
  ) {
    format = 'json';
  } else if (cleaned.includes(';')) {
    format = 'csv';
  }

  const usedIds = new Set<string>([
    ...STANDARD_CATEGORIES.map((c) => c.id),
    ...knownCategories.map((c) => c.id),
  ]);
  const discoveredNew = new Map<string, Category>();
  const importedIdMap = new Map<string, Category>();
  const parsed: ParsedImportEntry[] = [];
  const warnings: string[] = [];
  const now = new Date().toISOString();

  if (format === 'json') {
    let data: unknown;
    try {
      data = JSON.parse(cleaned) as unknown;
    } catch {
      throw new Error('Nieprawidłowy plik JSON: błąd składni.');
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const obj = data as Partial<DictionaryExportPayload> & Record<string, unknown>;
      // Register custom categories from JSON metadata if present
      if (Array.isArray(obj.categories)) {
        for (const cat of obj.categories.slice(0, 200)) {
          if (!cat || typeof cat !== 'object' || typeof cat.name !== 'string') continue;
          const catName = cat.name.trim();
          if (!catName) continue;
          const catId = typeof cat.id === 'string' ? cat.id.trim() : undefined;
          resolveCategoryByNameOrId(
            catId,
            catName,
            knownCategories,
            discoveredNew,
            usedIds,
            importedIdMap
          );
          const cRef = discoveredNew.get(normWord(catName));
          if (cRef) {
            if (typeof cat.description === 'string') {
              cRef.description = cat.description.slice(0, 80);
            }
            if (Array.isArray(cat.sampleWords)) {
              cRef.sampleWords = cat.sampleWords
                .filter((w): w is string => typeof w === 'string')
                .map((w) => w.trim().slice(0, MAX_WORD_LENGTH))
                .filter((w) => w.length >= 2)
                .slice(0, 20);
            }
          }
        }
      }

      if (Array.isArray(obj.entries)) {
        for (const item of obj.entries) {
          if (parsed.length >= MAX_IMPORT_ENTRIES) {
            warnings.push(`Osiągnięto limit ${MAX_IMPORT_ENTRIES} haseł w jednym imporcie.`);
            break;
          }
          if (!item || typeof item !== 'object') continue;
          const word =
            typeof item.word === 'string'
              ? item.word.trim().slice(0, MAX_WORD_LENGTH)
              : '';
          if (word.length < 2) continue;
          const catId = typeof item.categoryId === 'string' ? item.categoryId : undefined;
          const catName = typeof item.categoryName === 'string' ? item.categoryName : undefined;
          const resolved = resolveCategoryByNameOrId(
            catId,
            catName,
            knownCategories,
            discoveredNew,
            usedIds,
            importedIdMap
          );
          const src: DictionaryWordSource =
            item.source === 'built-in' || item.source === 'user' || item.source === 'imported'
              ? item.source
              : 'imported';
          parsed.push({
            categoryId: resolved.categoryId,
            categoryName: resolved.categoryName,
            word,
            source: src === 'built-in' ? 'built-in' : 'imported',
            createdAt: typeof item.createdAt === 'string' ? item.createdAt : now,
          });
        }
      } else {
        // Support simple map shape: { "panstwo": ["Polska", ...] }
        for (const [catKey, val] of Object.entries(obj)) {
          if (RESERVED_KEYS.has(catKey) || !Array.isArray(val)) continue;
          if (parsed.length >= MAX_IMPORT_ENTRIES) {
            warnings.push(`Osiągnięto limit ${MAX_IMPORT_ENTRIES} haseł w jednym imporcie.`);
            break;
          }
          const resolved = resolveCategoryByNameOrId(
            catKey,
            catKey,
            knownCategories,
            discoveredNew,
            usedIds,
            importedIdMap
          );
          for (const rawWord of val) {
            if (parsed.length >= MAX_IMPORT_ENTRIES) break;
            if (typeof rawWord === 'string' && rawWord.trim().length >= 2) {
              parsed.push({
                categoryId: resolved.categoryId,
                categoryName: resolved.categoryName,
                word: rawWord.trim().slice(0, MAX_WORD_LENGTH),
                source: 'imported',
                createdAt: now,
              });
            }
          }
        }
      }
    } else {
      throw new Error('Nieprawidłowa struktura pliku JSON.');
    }
  } else if (format === 'csv') {
    const trimmed = cleaned.trim();
    if (!trimmed) {
      throw new Error('Plik CSV jest pusty.');
    }
    const delimiter = detectCsvDelimiter(cleaned);
    const rows = parseCsvRecords(cleaned, delimiter);
    if (rows.length === 0) {
      throw new Error('Plik CSV jest pusty.');
    }
    const firstCols = rows[0].map((c) => foldWord(c));
    const hasHeader =
      firstCols.includes('kategoria') || firstCols.includes('slowo') || firstCols.includes('word');
    const startIdx = hasHeader ? 1 : 0;

    for (let i = startIdx; i < rows.length; i += 1) {
      if (parsed.length >= MAX_IMPORT_ENTRIES) {
        warnings.push(`Osiągnięto limit ${MAX_IMPORT_ENTRIES} haseł w jednym imporcie.`);
        break;
      }
      const cols = rows[i];
      if (cols.length < 2) {
        warnings.push(`Pominięto wiersz ${i + 1}: brak separatora.`);
        continue;
      }
      const catRaw = cols[0];
      const wordRaw = cols[1].replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_WORD_LENGTH);
      const srcRaw = cols[2];
      if (!catRaw || wordRaw.length < 2) continue;

      const resolved = resolveCategoryByNameOrId(
        undefined,
        catRaw,
        knownCategories,
        discoveredNew,
        usedIds,
        importedIdMap
      );
      const src: DictionaryWordSource =
        srcRaw === 'built-in' ? 'built-in' : 'imported';
      parsed.push({
        categoryId: resolved.categoryId,
        categoryName: resolved.categoryName,
        word: wordRaw,
        source: src,
        createdAt: now,
      });
    }
  } else {
    // TXT format: [Nazwa kategorii] sections
    const lines = cleaned.split(/\r?\n/);
    let currentCat = resolveCategoryByNameOrId(
      'rzecz',
      'Rzecz',
      knownCategories,
      discoveredNew,
      usedIds,
      importedIdMap
    );
    let sawHeader = false;

    for (const line of lines) {
      if (parsed.length >= MAX_IMPORT_ENTRIES) {
        warnings.push(`Osiągnięto limit ${MAX_IMPORT_ENTRIES} haseł w jednym imporcie.`);
        break;
      }
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) {
        continue;
      }
      const headerMatch = /^\[(.+)\]$/.exec(trimmed);
      if (headerMatch) {
        sawHeader = true;
        currentCat = resolveCategoryByNameOrId(
          undefined,
          headerMatch[1].trim(),
          knownCategories,
          discoveredNew,
          usedIds,
          importedIdMap
        );
        continue;
      }
      // Support "Kategoria: Słowo" single-line TXT entries too
      if (!sawHeader && trimmed.includes(':')) {
        const [catPart, wordPart] = trimmed.split(':', 2);
        if (catPart.trim() && wordPart.trim().length >= 2) {
          const resolved = resolveCategoryByNameOrId(
            undefined,
            catPart.trim(),
            knownCategories,
            discoveredNew,
            usedIds,
            importedIdMap
          );
          parsed.push({
            categoryId: resolved.categoryId,
            categoryName: resolved.categoryName,
            word: wordPart.trim().slice(0, MAX_WORD_LENGTH),
            source: 'imported',
            createdAt: now,
          });
          continue;
        }
      }
      if (trimmed.length >= 2) {
        parsed.push({
          categoryId: currentCat.categoryId,
          categoryName: currentCat.categoryName,
          word: trimmed.slice(0, MAX_WORD_LENGTH),
          source: 'imported',
          createdAt: now,
        });
      }
    }
    if (!sawHeader && parsed.length > 0) {
      warnings.push(
        'Brak nagłówków [Kategoria] — słowa bez prefiksu przypisano domyślnie do kategorii „Rzecz”.'
      );
    }
  }

  // Deduplicate within imported payload
  const uniqueMap = new Map<string, ParsedImportEntry>();
  for (const item of parsed) {
    const id = makeEntryId(item.categoryId, item.word);
    if (!uniqueMap.has(id)) {
      uniqueMap.set(id, item);
    }
  }

  const existingIds = new Set(existingEntries.map((e) => e.id));
  let duplicateWithExisting = 0;
  uniqueMap.forEach((_val, id) => {
    if (existingIds.has(id)) duplicateWithExisting += 1;
  });

  return {
    format,
    fileName,
    totalParsed: parsed.length,
    uniqueParsed: uniqueMap.size,
    duplicateWithExisting,
    newCategories: Array.from(discoveredNew.values()),
    entries: Array.from(uniqueMap.values()),
    warnings,
  };
}

export async function applyDictionaryImport(
  preview: DictionaryImportPreview,
  mode: DictionaryImportMode,
  existingEntries: DictionaryEntry[]
): Promise<{
  entries: DictionaryEntry[];
  addedCount: number;
  skippedCount: number;
}> {
  const newDbEntries: DictionaryEntry[] = [];
  for (const item of preview.entries) {
    const built = buildEntry(
      item.categoryId,
      item.word,
      item.source,
      item.createdAt
    );
    if (built) newDbEntries.push(built);
  }

  let baseEntries: DictionaryEntry[] = [];
  if (mode === 'merge') {
    baseEntries = [...existingEntries];
  } else if (mode === 'replace-custom') {
    baseEntries = existingEntries.filter((e) => e.source === 'built-in');
  } else {
    baseEntries = [];
  }

  const mergedMap = new Map<string, DictionaryEntry>();
  baseEntries.forEach((e) => mergedMap.set(e.id, e));

  let addedCount = 0;
  let skippedCount = 0;
  for (const entry of newDbEntries) {
    if (mergedMap.has(entry.id)) {
      skippedCount += 1;
    } else {
      mergedMap.set(entry.id, entry);
      addedCount += 1;
    }
  }

  const finalEntries = Array.from(mergedMap.values()).sort((a, b) =>
    a.word.localeCompare(b.word, 'pl-PL')
  );

  if (mode === 'merge' && addedCount === 0) {
    return { entries: existingEntries, addedCount: 0, skippedCount };
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await putEntriesBatch(db, finalEntries, true);
    await writeMeta(db, 'seeded_v1', true);
    await writeMeta(db, DICT_VERSION_KEY, CURRENT_DICT_VERSION);
  } catch {
    // Fallback updates memory state cleanly even if IndexedDB is blocked
  } finally {
    db?.close();
  }

  return { entries: finalEntries, addedCount, skippedCount };
}
