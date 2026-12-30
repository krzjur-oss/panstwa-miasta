import { Check, Clock, Send, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getLetterGroupLabel } from '../lib/letterPool.ts';
import { matchesStartingLetter } from '../lib/scoring.ts';
import { soundEngine } from '../lib/sound.ts';
import {
  AnswersByCategory,
  Category,
  LetterGroup,
  Player,
} from '../types/game.ts';

interface DrawingViewProps {
  roundNumber: number;
  totalRounds: number;
  finalLetter: string;
  letterGroup: LetterGroup;
  enabledLetters: string[];
  onFinishReveal?: () => void;
}

export function DrawingView({
  roundNumber,
  totalRounds,
  finalLetter,
  letterGroup,
  enabledLetters,
  onFinishReveal,
}: DrawingViewProps) {
  const [displayLetter, setDisplayLetter] = useState(
    enabledLetters[0] || finalLetter
  );
  const [stamped, setStamped] = useState(false);

  const onFinishRevealRef = useRef(onFinishReveal);
  useEffect(() => {
    onFinishRevealRef.current = onFinishReveal;
  }, [onFinishReveal]);

  useEffect(() => {
    const pool = enabledLetters.length > 0 ? enabledLetters : [finalLetter];
    let ticks = 0;
    const maxTicks = 12;
    const interval = setInterval(() => {
      ticks += 1;
      if (ticks < maxTicks) {
        const next = pool[Math.floor(Math.random() * pool.length)];
        setDisplayLetter(next);
        soundEngine.playFlip();
      } else {
        clearInterval(interval);
        setDisplayLetter(finalLetter);
        setStamped(true);
        soundEngine.playStamp();
      }
    }, 95);

    const endTimeout = setTimeout(() => {
      onFinishRevealRef.current?.();
    }, 2200);

    return () => {
      clearInterval(interval);
      clearTimeout(endTimeout);
    };
  }, [finalLetter, enabledLetters]);

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center py-12 text-center animate-sheet-enter">
      <p className="font-mono text-xs font-medium tracking-widest text-[#58606D] uppercase tabular-nums">
        Runda {roundNumber} z {totalRounds} · Losowanie litery
      </p>

      <div
        className={`mt-6 flex h-44 w-44 items-center justify-center rounded-md bg-white stamp-frame transition-transform ${
          stamped ? 'text-[#1E4D8C] animate-stamp' : 'text-[#58606D]'
        }`}
      >
        <span className="font-display text-8xl font-bold leading-none">
          {displayLetter}
        </span>
      </div>

      <p className="mt-6 text-sm font-medium text-[#23272E] min-h-[24px]">
        {stamped
          ? `Wylosowano: ${getLetterGroupLabel(letterGroup)}`
          : 'Losowanie z puli samogłosek i spółgłosek...'}
      </p>
    </div>
  );
}

interface HandoffViewProps {
  nextPlayerName: string;
  roundNumber: number;
  letter: string;
  letterGroup: LetterGroup;
  timeLimitSeconds: number;
  onReady: () => void;
}

export function HandoffView({
  nextPlayerName,
  roundNumber,
  letter,
  letterGroup,
  timeLimitSeconds,
  onReady,
}: HandoffViewProps) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center py-12 text-center animate-sheet-enter">
      <Smartphone className="h-9 w-9 text-[#1E4D8C] mb-4" />
      <p className="font-mono text-xs font-medium text-[#58606D] tabular-nums">
        Runda {roundNumber} · Litera {letter} ({getLetterGroupLabel(letterGroup)})
      </p>
      <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold text-[#23272E] [text-wrap:balance]">
        Przekaż urządzenie graczowi: {nextPlayerName}
      </h2>
      <p className="mt-3 max-w-md text-sm text-[#58606D]">
        Odpowiedzi poprzedniego gracza są ukryte. Po kliknięciu przycisku
        rozpocznie się Twój pełny czas ({timeLimitSeconds} s).
      </p>
      <button
        type="button"
        onClick={onReady}
        className="mt-8 rounded-md bg-[#1E4D8C] px-7 py-3 text-base font-semibold text-white hover:bg-[#173D70] transition-colors"
      >
        Jestem gotowy — start czasu
      </button>
    </div>
  );
}

interface ActiveRoundViewProps {
  roundNumber: number;
  totalRounds: number;
  letter: string;
  letterGroup: LetterGroup;
  playerName: string;
  categories: Category[];
  timeRemainingSeconds: number;
  timeLimitSeconds: number;
  strictPolishDiacritics: boolean;
  answers: AnswersByCategory;
  onChangeAnswer: (categoryId: string, value: string) => void;
  onSubmit: () => void;
  onForceEnd?: () => void;
  isHost?: boolean;
  submittedCountLabel?: string;
}

export function ActiveRoundView({
  roundNumber,
  totalRounds,
  letter,
  letterGroup,
  playerName,
  categories,
  timeRemainingSeconds,
  timeLimitSeconds,
  strictPolishDiacritics,
  answers,
  onChangeAnswer,
  onSubmit,
  onForceEnd,
  isHost = false,
  submittedCountLabel,
}: ActiveRoundViewProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isUrgent = timeRemainingSeconds <= 10;
  const pct = Math.max(
    0,
    Math.min(100, (timeRemainingSeconds / Math.max(1, timeLimitSeconds)) * 100)
  );

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, [roundNumber, playerName]);

  const filledCount = categories.filter(
    (c) => (answers[c.id] ?? '').trim().length > 0
  ).length;

  return (
    <div className="space-y-6 animate-sheet-enter">
      {/* Pasek stanu rundy */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded border-2 border-[#1E4D8C] bg-white font-display text-4xl font-bold text-[#1E4D8C]">
            {letter}
          </div>
          <div>
            <div className="font-mono text-xs text-[#58606D] tabular-nums">
              Runda {roundNumber} z {totalRounds} ·{' '}
              {getLetterGroupLabel(letterGroup)}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#23272E]">
              Arkusz: {playerName}
            </h2>
            <p className="text-xs text-[#58606D] mt-0.5 tabular-nums">
              Wypełniono: {filledCount} / {categories.length}
              {submittedCountLabel ? ` · ${submittedCountLabel}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 min-w-[140px]">
          <div
            className={`inline-flex items-center gap-2 font-mono text-3xl font-semibold tabular-nums ${
              isUrgent ? 'text-[#B9382C]' : 'text-[#23272E]'
            }`}
          >
            <Clock className="h-5 w-5" />
            <span>
              {String(Math.floor(timeRemainingSeconds / 60)).padStart(1, '0')}:
              {String(timeRemainingSeconds % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6DDD0]">
            <div
              className={`h-full transition-transform duration-300 origin-left ${
                isUrgent ? 'bg-[#B9382C]' : 'bg-[#1E4D8C]'
              }`}
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
        </div>
      </div>

      {/* Pola kategorii w kratkę */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          {categories.map((cat, idx) => {
            const val = answers[cat.id] ?? '';
            const trimmed = val.trim();
            const wrongStart =
              trimmed.length > 0 &&
              !matchesStartingLetter(trimmed, letter, strictPolishDiacritics);

            return (
              <div key={cat.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor={`cat-input-${cat.id}`}
                    className="text-sm font-semibold text-[#23272E]"
                  >
                    {idx + 1}. {cat.name}
                  </label>
                  {wrongStart && (
                    <span className="text-xs font-medium text-[#B9382C]">
                      Powinno zaczynać się na „{letter}”
                    </span>
                  )}
                </div>
                <input
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  id={`cat-input-${cat.id}`}
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  maxLength={60}
                  value={val}
                  onChange={(e) => onChangeAnswer(cat.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && idx < categories.length - 1) {
                      e.preventDefault();
                      inputRefs.current[idx + 1]?.focus();
                    }
                  }}
                  placeholder={`Słowo na literę ${letter}...`}
                  className={`notebook-input w-full rounded-t px-3 py-2.5 text-base font-medium text-[#23272E] ${
                    wrongStart ? 'border-b-[#B9382C]' : ''
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(35,39,46,0.12)] pt-5">
          <div className="text-xs text-[#58606D]">
            Wskazówka: klawisz <span className="font-mono">Enter</span> przechodzi
            do kolejnej kategorii.
          </div>
          <div className="flex items-center gap-3">
            {isHost && onForceEnd && (
              <button
                type="button"
                onClick={onForceEnd}
                className="rounded-md border border-[rgba(35,39,46,0.2)] px-4 py-2.5 text-xs font-semibold text-[#58606D] hover:text-[#23272E] hover:bg-[#EFE9DC]"
              >
                Zakończ rundę wszystkim
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#173D70] transition-colors"
            >
              <Send className="h-4 w-4" />
              Zatwierdź odpowiedzi
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface WaitingOthersViewProps {
  players: Player[];
  submittedIds: string[];
  timeRemainingSeconds: number;
  isHost: boolean;
  onForceEnd: () => void;
}

export function WaitingOthersView({
  players,
  submittedIds,
  timeRemainingSeconds,
  isHost,
  onForceEnd,
}: WaitingOthersViewProps) {
  return (
    <div className="flex min-h-[380px] flex-col items-center justify-center py-10 text-center space-y-6 animate-sheet-enter">
      <div className="font-mono text-4xl font-semibold text-[#1E4D8C] tabular-nums">
        {timeRemainingSeconds} s
      </div>
      <div className="space-y-2">
        <h2 className="font-display text-3xl font-bold text-[#23272E]">
          Twoje odpowiedzi zostały wysłane
        </h2>
        <p className="text-sm text-[#58606D]">
          Oczekiwanie na pozostałych graczy lub koniec czasu.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-4 text-sm">
        {players.map((p) => {
          const done = submittedIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={`inline-flex items-center gap-1.5 border-b pb-1 ${
                done
                  ? 'border-[#1D6F4E] text-[#1D6F4E] font-semibold'
                  : 'border-[rgba(35,39,46,0.2)] text-[#58606D]'
              }`}
            >
              {done && <Check className="h-3.5 w-3.5" />}
              <span>{p.name}</span>
              <span className="text-xs">
                {done ? '· gotowe' : '· pisze'}
              </span>
            </div>
          );
        })}
      </div>

      {isHost && (
        <button
          type="button"
          onClick={onForceEnd}
          className="rounded-md border border-[rgba(35,39,46,0.24)] px-4 py-2 text-xs font-semibold text-[#23272E] hover:bg-[#EFE9DC]"
        >
          Przejdź od razu do sprawdzania
        </button>
      )}
    </div>
  );
}
