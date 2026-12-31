import {
  Download,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  DictionaryEntry,
  DictionaryExportFormat,
  DictionaryExportScope,
  DictionaryImportMode,
  DictionaryImportPreview,
  DictionaryWordSource,
  MAX_IMPORT_FILE_BYTES,
  parseDictionaryFile,
  serializeDictionary,
  triggerFileDownload,
} from '../lib/dictionaryDb.ts';
import { foldDiacritics, normalizeWord } from '../lib/scoring.ts';
import { Category } from '../types/game.ts';

interface DictionaryViewProps {
  entries: DictionaryEntry[];
  allCategories: Category[];
  autoSaveWords: boolean;
  onToggleAutoSave: (next: boolean) => void;
  onAddWord: (
    categoryId: string,
    word: string
  ) => Promise<{ alreadyExists: boolean }>;
  onDeleteWord: (id: string) => Promise<void>;
  onRestoreBuiltIn: () => Promise<number>;
  onApplyImport: (
    preview: DictionaryImportPreview,
    mode: DictionaryImportMode
  ) => Promise<{ addedCount: number; skippedCount: number }>;
}

const SOURCE_LABELS: Record<DictionaryWordSource, string> = {
  'built-in': 'Wbudowane',
  user: 'Dodane przez graczy',
  imported: 'Zaimportowane',
};

const PAGE_SIZE = 40;

export function DictionaryView({
  entries,
  allCategories,
  autoSaveWords,
  onToggleAutoSave,
  onAddWord,
  onDeleteWord,
  onRestoreBuiltIn,
  onApplyImport,
}: DictionaryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | DictionaryWordSource>('all');
  const [letterFilter, setLetterFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [addCatId, setAddCatId] = useState(allCategories[0]?.id ?? 'panstwo');
  const [addWordText, setAddWordText] = useState('');
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Export & Import state
  const [exportScope, setExportScope] = useState<DictionaryExportScope>('all');
  const [importPreview, setImportPreview] =
    useState<DictionaryImportPreview | null>(null);
  const [importMode, setImportMode] = useState<DictionaryImportMode>('merge');
  const [isDragging, setIsDragging] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [busyImport, setBusyImport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    allCategories.forEach((c) => map.set(c.id, c));
    return map;
  }, [allCategories]);

  const counts = useMemo(() => {
    let builtIn = 0;
    let user = 0;
    let imported = 0;
    entries.forEach((e) => {
      if (e.source === 'built-in') builtIn += 1;
      else if (e.source === 'user') user += 1;
      else imported += 1;
    });
    return { total: entries.length, builtIn, user, imported };
  }, [entries]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(e.firstLetter));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pl-PL'));
  }, [entries]);

  const filtered = useMemo(() => {
    const qNorm = normalizeWord(searchQuery);
    const qFold = foldDiacritics(searchQuery);
    return entries.filter((e) => {
      if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) {
        return false;
      }
      if (sourceFilter !== 'all' && e.source !== sourceFilter) {
        return false;
      }
      if (letterFilter !== 'all' && e.firstLetter !== letterFilter) {
        return false;
      }
      if (qNorm) {
        if (!e.normalizedWord.includes(qNorm) && !e.foldedWord.includes(qFold)) {
          return false;
        }
      }
      return true;
    });
  }, [entries, categoryFilter, sourceFilter, letterFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = addWordText.trim();
    if (trimmed.length < 2) {
      setFeedback({ tone: 'err', text: 'Wpisz co najmniej 2 znaki.' });
      return;
    }
    const res = await onAddWord(addCatId, trimmed);
    if (res.alreadyExists) {
      setFeedback({
        tone: 'err',
        text: `Słowo „${trimmed}” już znajduje się w tej kategorii.`,
      });
    } else {
      setFeedback({
        tone: 'ok',
        text: `Dodano „${trimmed}” do słownika IndexedDB.`,
      });
      setAddWordText('');
    }
  };

  const handleExport = (format: DictionaryExportFormat) => {
    const countToExport =
      exportScope === 'custom-only'
        ? counts.user + counts.imported
        : counts.total;
    if (countToExport === 0) {
      setFeedback({
        tone: 'err',
        text: 'Brak słów w wybranym zakresie do eksportu.',
      });
      return;
    }
    const { content, mimeType, fileName } = serializeDictionary(
      entries,
      allCategories,
      format,
      exportScope
    );
    triggerFileDownload(content, mimeType, fileName);
    setFeedback({
      tone: 'ok',
      text: `Wyeksportowano ${countToExport} haseł do pliku ${fileName}.`,
    });
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setFeedback(null);
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setImportPreview(null);
      setFeedback({
        tone: 'err',
        text: 'Plik jest zbyt duży (maksymalny rozmiar to 5 MB).',
      });
      return;
    }
    try {
      const text = await file.text();
      const preview = parseDictionaryFile(
        file.name,
        text,
        entries,
        allCategories
      );
      if (preview.entries.length === 0) {
        setFeedback({
          tone: 'err',
          text: 'Plik nie zawiera żadnych poprawnych haseł do zaimportowania.',
        });
        setImportPreview(null);
        return;
      }
      setImportPreview(preview);
      setImportMode('merge');
    } catch (err) {
      setImportPreview(null);
      setFeedback({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Nie udało się odczytać wybranego pliku.',
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    setBusyImport(true);
    try {
      const res = await onApplyImport(importPreview, importMode);
      setImportPreview(null);
      setPage(1);
      setFeedback({
        tone: 'ok',
        text: `Import zakończony: dodano ${res.addedCount} haseł, pominięto ${res.skippedCount} duplikatów.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Nie udało się zapisać zaimportowanych haseł.',
      });
    } finally {
      setBusyImport(false);
    }
  };

  const handleRestore = async () => {
    const added = await onRestoreBuiltIn();
    setConfirmRestore(false);
    setFeedback({
      tone: 'ok',
      text:
        added > 0
          ? `Przywrócono ${added} brakujących haseł wbudowanych.`
          : 'Wszystkie hasła wbudowane znajdują się już w bazie.',
    });
  };

  return (
    <div className="space-y-8 animate-sheet-enter">
      {/* Nagłówek i statystyki bazy */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#23272E]">
            Słownik IndexedDB
          </h1>
          <p className="text-sm text-[#58606D] tabular-nums">
            Razem {counts.total} haseł · {counts.builtIn} wbudowane ·{' '}
            {counts.user} dodane przez graczy · {counts.imported} zaimportowane
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-[#23272E] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSaveWords}
            onChange={(e) => onToggleAutoSave(e.target.checked)}
            className="h-4 w-4 accent-[#1E4D8C]"
          />
          Automatycznie zapisuj zatwierdzone słowa z rundy
        </label>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-sm font-medium ${
            feedback.tone === 'ok'
              ? 'border-[#1D6F4E]/30 bg-[#1D6F4E]/8 text-[#1D6F4E]'
              : 'border-[#B9382C]/30 bg-[#B9382C]/8 text-[#B9382C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sekcja Eksport / Import */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Eksport */}
        <div className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/80 p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#23272E]">
              Eksport słownika
            </h2>
            <p className="text-xs text-[#58606D] mt-0.5">
              Zapisz bazę do pliku JSON (pełna kopia z kategoriami), CSV (Excel
              z polskimi znakami) lub prostego TXT.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-md bg-[#EFE9DC] p-1 w-fit">
            <button
              type="button"
              onClick={() => setExportScope('all')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                exportScope === 'all'
                  ? 'bg-white text-[#1E4D8C] font-semibold shadow-sm'
                  : 'text-[#58606D] hover:text-[#23272E]'
              }`}
            >
              Cały słownik ({counts.total})
            </button>
            <button
              type="button"
              onClick={() => setExportScope('custom-only')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                exportScope === 'custom-only'
                  ? 'bg-white text-[#1E4D8C] font-semibold shadow-sm'
                  : 'text-[#58606D] hover:text-[#23272E]'
              }`}
            >
              Własne i import ({counts.user + counts.imported})
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'json', label: 'Eksportuj JSON' },
                { id: 'csv', label: 'Eksportuj CSV' },
                { id: 'txt', label: 'Eksportuj TXT' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleExport(btn.id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1E4D8C] px-3.5 py-2 text-xs font-semibold text-[#1E4D8C] hover:bg-[#1E4D8C] hover:text-white transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Import */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-md border border-dashed p-5 space-y-3 transition-colors ${
            isDragging
              ? 'border-[#1E4D8C] bg-[#1E4D8C]/6'
              : 'border-[rgba(35,39,46,0.28)] bg-white/80'
          }`}
        >
          <div>
            <h2 className="font-display text-lg font-semibold text-[#23272E]">
              Import słownika z pliku
            </h2>
            <p className="text-xs text-[#58606D] mt-0.5">
              Obsługiwane formaty: <span className="font-mono">.json</span>,{' '}
              <span className="font-mono">.csv</span> (kategoria;słowo) oraz{' '}
              <span className="font-mono">.txt</span> ([Kategoria] i jedno słowo
              w linii).
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,.txt,application/json,text/csv,text/plain"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-md bg-[#23272E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a404c] transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              Wybierz plik do importu
            </button>
            <span className="text-xs text-[#58606D]">
              lub przeciągnij plik tutaj
            </span>
          </div>
        </div>
      </section>

      {/* Podgląd przed zatwierdzeniem importu */}
      {importPreview && (
        <section className="rounded-md border-2 border-[#1E4D8C] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#1E4D8C]">
              Podgląd importu: {importPreview.fileName}
            </h3>
            <span className="font-mono text-xs text-[#58606D] uppercase">
              Format: {importPreview.format}
            </span>
          </div>

          <div className="text-sm text-[#23272E] tabular-nums">
            Znaleziono <strong>{importPreview.uniqueParsed}</strong> unikalnych
            haseł (duplikatów z obecną bazą:{' '}
            <strong>{importPreview.duplicateWithExisting}</strong>)
            {importPreview.newCategories.length > 0 && (
              <span>
                {' '}
                · nowe kategorie własne:{' '}
                <strong>
                  {importPreview.newCategories.map((c) => c.name).join(', ')}
                </strong>
              </span>
            )}
          </div>

          {importPreview.warnings.length > 0 && (
            <div className="text-xs text-[#9A6314] space-y-1">
              {importPreview.warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <span className="block text-xs font-semibold text-[#58606D]">
              Wybierz sposób importu:
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'merge', label: 'Scal z obecną bazą (pomiń duplikaty)' },
                  {
                    id: 'replace-custom',
                    label: 'Zastąp tylko własne (zachowaj wbudowane)',
                  },
                  { id: 'replace-all', label: 'Zastąp cały słownik' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setImportMode(opt.id)}
                  className={`rounded border px-3 py-2 text-xs font-medium transition-colors ${
                    importMode === opt.id
                      ? 'border-[#1E4D8C] bg-[#1E4D8C] text-white'
                      : 'border-[rgba(35,39,46,0.2)] text-[#23272E] hover:bg-[#F4EFE3]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={busyImport}
              onClick={handleConfirmImport}
              className="rounded-md bg-[#1D6F4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#16583d] disabled:opacity-50"
            >
              {busyImport ? 'Importowanie...' : 'Zatwierdź import'}
            </button>
            <button
              type="button"
              onClick={() => setImportPreview(null)}
              className="rounded px-3 py-2 text-sm font-medium text-[#58606D] hover:text-[#23272E]"
            >
              Anuluj
            </button>
          </div>
        </section>
      )}

      {/* Szybkie ręczne dodawanie hasła */}
      <form
        onSubmit={handleManualAdd}
        className="flex flex-col sm:flex-row sm:items-end gap-3 border-y border-[rgba(35,39,46,0.12)] py-5"
      >
        <div className="space-y-1 sm:w-56">
          <label
            htmlFor="dict-add-cat"
            className="block text-xs font-semibold text-[#58606D]"
          >
            Kategoria
          </label>
          <select
            id="dict-add-cat"
            value={addCatId}
            onChange={(e) => setAddCatId(e.target.value)}
            className="notebook-input w-full rounded-t px-2.5 py-2 text-sm"
          >
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.isStandard ? '' : ' (własna)'}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1 flex-1">
          <label
            htmlFor="dict-add-word"
            className="block text-xs font-semibold text-[#58606D]"
          >
            Nowe słowo do słownika
          </label>
          <input
            id="dict-add-word"
            type="text"
            maxLength={60}
            value={addWordText}
            onChange={(e) => setAddWordText(e.target.value)}
            placeholder="Wpisz hasło, np. Rzeszów lub Kapibara"
            className="notebook-input w-full rounded-t px-2.5 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1E4D8C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#173D70] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Dodaj hasło
        </button>
      </form>

      {/* Wyszukiwarka i filtry */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#58606D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Szukaj słowa w bazie..."
              className="notebook-input w-full rounded-t py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filtruj po kategorii"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="notebook-input md:col-span-3 rounded-t px-2.5 py-2 text-sm"
          >
            <option value="all">Wszystkie kategorie</option>
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtruj po literze"
            value={letterFilter}
            onChange={(e) => {
              setLetterFilter(e.target.value);
              setPage(1);
            }}
            className="notebook-input md:col-span-2 rounded-t px-2.5 py-2 text-sm"
          >
            <option value="all">Każda litera</option>
            {availableLetters.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtruj po źródle"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value as 'all' | DictionaryWordSource);
              setPage(1);
            }}
            className="notebook-input md:col-span-2 rounded-t px-2.5 py-2 text-sm"
          >
            <option value="all">Każde źródło</option>
            <option value="built-in">Wbudowane</option>
            <option value="user">Od graczy</option>
            <option value="imported">Importowane</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#58606D] tabular-nums">
          <span>
            Znaleziono: {filtered.length} · Strona {safePage} z {totalPages}
          </span>

          {!confirmRestore ? (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="inline-flex items-center gap-1 font-medium text-[#1E4D8C] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Przywróć brakujące wbudowane
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span>Uzupełnić brakujące hasła bazowe?</span>
              <button
                type="button"
                onClick={handleRestore}
                className="rounded bg-[#1E4D8C] px-2.5 py-1 font-semibold text-white"
              >
                Przywróć
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="px-2 py-1 text-[#58606D]"
              >
                Anuluj
              </button>
            </div>
          )}
        </div>

        {/* Tabela haseł */}
        <div className="overflow-x-auto rounded-md border border-[rgba(35,39,46,0.14)] bg-white/85">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[rgba(35,39,46,0.14)] bg-[#F4EFE3] text-xs font-semibold text-[#58606D]">
                <th className="px-4 py-2.5">Słowo</th>
                <th className="px-4 py-2.5">Kategoria</th>
                <th className="px-4 py-2.5">Źródło</th>
                <th className="px-4 py-2.5 text-right w-20">Usuń</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(35,39,46,0.08)]">
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-[#58606D]"
                  >
                    Brak haseł spełniających wybrane kryteria.
                  </td>
                </tr>
              ) : (
                pageItems.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5 font-medium text-[#23272E]">
                      {entry.word}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#58606D]">
                      {categoryMap.get(entry.categoryId)?.name ??
                        entry.categoryId}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#58606D]">
                      {SOURCE_LABELS[entry.source]}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        aria-label={`Usuń ${entry.word}`}
                        onClick={() => onDeleteWord(entry.id)}
                        className="p-1 text-[#58606D] hover:text-[#B9382C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginacja */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-1 text-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[rgba(35,39,46,0.2)] px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Poprzednia
            </button>
            <span className="font-mono tabular-nums text-[#58606D]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[rgba(35,39,46,0.2)] px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Następna
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
