import {
  ALL_AVAILABLE_LETTERS,
  ALL_CONSONANTS,
  ALL_VOWELS,
  CLASSIC_POLISH_LETTERS,
  EASY_LETTERS,
} from '../lib/letterPool.ts';
import { DrawOrderMode, LetterPoolConfig } from '../types/game.ts';

interface LetterPoolPickerProps {
  config: LetterPoolConfig;
  onChange: (next: LetterPoolConfig) => void;
  disabled?: boolean;
}

const DRAW_MODES: Array<{ id: DrawOrderMode; label: string }> = [
  { id: 'mixed', label: 'Mieszane' },
  { id: 'alternating', label: 'Naprzemiennie' },
  { id: 'vowels-only', label: 'Tylko samogłoski' },
  { id: 'consonants-only', label: 'Tylko spółgłoski' },
];

export function LetterPoolPicker({
  config,
  onChange,
  disabled = false,
}: LetterPoolPickerProps) {
  const toggleLetter = (letter: string) => {
    if (disabled) return;
    const exists = config.enabledLetters.includes(letter);
    if (exists && config.enabledLetters.length <= 1) return;
    const next = exists
      ? config.enabledLetters.filter((l) => l !== letter)
      : [...config.enabledLetters, letter];
    onChange({ ...config, enabledLetters: next });
  };

  const applyPreset = (letters: string[]) => {
    if (disabled) return;
    onChange({ ...config, enabledLetters: [...letters] });
  };

  const activeVowelsCount = config.enabledLetters.filter((l) =>
    ALL_VOWELS.includes(l)
  ).length;
  const activeConsCount = config.enabledLetters.filter((l) =>
    ALL_CONSONANTS.includes(l)
  ).length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#23272E]">
            Pula liter do losowania
          </h3>
          <p className="text-xs text-[#58606D] mt-0.5 tabular-nums">
            Aktywnych: {config.enabledLetters.length} ({activeVowelsCount}{' '}
            samogłosek · {activeConsCount} spółgłosek)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
          <button
            type="button"
            disabled={disabled}
            onClick={() => applyPreset(CLASSIC_POLISH_LETTERS)}
            className="text-[#1E4D8C] hover:underline disabled:opacity-40 whitespace-nowrap"
          >
            Klasyczny
          </button>
          <span className="text-[#9CA3AF]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => applyPreset(EASY_LETTERS)}
            className="text-[#1E4D8C] hover:underline disabled:opacity-40 whitespace-nowrap"
          >
            Łatwe
          </button>
          <span className="text-[#9CA3AF]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => applyPreset(ALL_AVAILABLE_LETTERS)}
            className="text-[#1E4D8C] hover:underline disabled:opacity-40 whitespace-nowrap"
          >
            Pełny z polskimi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
        {/* Samogłoski */}
        <div className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#23272E]">
              Samogłoski
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const allSelected = ALL_VOWELS.every((v) =>
                  config.enabledLetters.includes(v)
                );
                if (allSelected) {
                  const next = config.enabledLetters.filter(
                    (l) => !ALL_VOWELS.includes(l)
                  );
                  if (next.length > 0) {
                    onChange({ ...config, enabledLetters: next });
                  }
                } else {
                  const merged = Array.from(
                    new Set([...config.enabledLetters, ...ALL_VOWELS])
                  );
                  onChange({ ...config, enabledLetters: merged });
                }
              }}
              className="text-xs text-[#1E4D8C] hover:underline disabled:opacity-40"
            >
              Przełącz wszystkie
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_VOWELS.map((letter) => {
              const active = config.enabledLetters.includes(letter);
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleLetter(letter)}
                  aria-pressed={active}
                  className={`h-10 w-10 rounded font-mono text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C] disabled:opacity-50 ${
                    active
                      ? 'bg-[#1E4D8C] text-white border border-[#1E4D8C]'
                      : 'bg-[#F4EFE3] text-[#58606D] border border-[rgba(35,39,46,0.16)] hover:text-[#23272E]'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Spółgłoski */}
        <div className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/75 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#23272E]">
              Spółgłoski
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const allSelected = ALL_CONSONANTS.every((c) =>
                  config.enabledLetters.includes(c)
                );
                if (allSelected) {
                  const next = config.enabledLetters.filter(
                    (l) => !ALL_CONSONANTS.includes(l)
                  );
                  if (next.length > 0) {
                    onChange({ ...config, enabledLetters: next });
                  }
                } else {
                  const merged = Array.from(
                    new Set([...config.enabledLetters, ...ALL_CONSONANTS])
                  );
                  onChange({ ...config, enabledLetters: merged });
                }
              }}
              className="text-xs text-[#1E4D8C] hover:underline disabled:opacity-40"
            >
              Przełącz wszystkie
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CONSONANTS.map((letter) => {
              const active = config.enabledLetters.includes(letter);
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleLetter(letter)}
                  aria-pressed={active}
                  className={`h-9 w-9 rounded font-mono text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C] disabled:opacity-50 ${
                    active
                      ? 'bg-[#23272E] text-white border border-[#23272E]'
                      : 'bg-[#F4EFE3] text-[#58606D] border border-[rgba(35,39,46,0.16)] hover:text-[#23272E]'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1 border-t border-[rgba(35,39,46,0.1)]">
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#EFE9DC] p-1">
          {DRAW_MODES.map((dm) => {
            const active = config.drawOrder === dm.id;
            return (
              <button
                key={dm.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...config, drawOrder: dm.id })}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  active
                    ? 'bg-white text-[#1E4D8C] font-semibold shadow-sm'
                    : 'text-[#58606D] hover:text-[#23272E]'
                }`}
              >
                {dm.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs text-[#58606D] cursor-pointer select-none">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.strictPolishDiacritics}
            onChange={(e) =>
              onChange({ ...config, strictPolishDiacritics: e.target.checked })
            }
            className="h-4 w-4 accent-[#1E4D8C] rounded"
          />
          Ścisłe dopasowanie polskich znaków (np. Ł ≠ L)
        </label>
      </div>
    </section>
  );
}
