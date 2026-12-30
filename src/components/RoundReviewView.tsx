import { AlertCircle, ArrowRight, BookPlus, Check, X } from 'lucide-react';
import { getLetterGroupLabel } from '../lib/letterPool.ts';
import { getOverrideKey } from '../lib/scoring.ts';
import { Player, RoundSummary } from '../types/game.ts';

interface RoundReviewViewProps {
  summary: RoundSummary;
  players: Player[];
  totalRounds: number;
  isLastRound: boolean;
  canResolveDisputes: boolean;
  canAdvance: boolean;
  disputeVotes?: Record<string, Record<string, 'accepted' | 'rejected'>>;
  autoSaveWords: boolean;
  savedNotice: string | null;
  onToggleAutoSave: (next: boolean) => void;
  onSaveWordToDictionary: (categoryId: string, word: string) => void;
  onResolve: (overrideKey: string, decision: 'accepted' | 'rejected') => void;
  onNext: () => void;
  scoresIncludeCurrentRound?: boolean;
}

export function RoundReviewView({
  summary,
  players,
  totalRounds,
  isLastRound,
  canResolveDisputes,
  canAdvance,
  disputeVotes,
  autoSaveWords,
  savedNotice,
  onToggleAutoSave,
  onSaveWordToDictionary,
  onResolve,
  onNext,
  scoresIncludeCurrentRound = false,
}: RoundReviewViewProps) {
  const sortedPlayers = [...players].sort((a, b) => {
    const aRound = summary.roundPointsByPlayer[a.id] ?? 0;
    const bRound = summary.roundPointsByPlayer[b.id] ?? 0;
    return bRound - aRound;
  });

  return (
    <div className="space-y-6 animate-sheet-enter">
      {/* Nagłówek podsumowania rundy */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border-2 border-[#1E4D8C] bg-white font-display text-3xl font-bold text-[#1E4D8C]">
            {summary.letter}
          </div>
          <div>
            <p className="font-mono text-xs text-[#58606D] tabular-nums">
              Podsumowanie rundy {summary.roundNumber} z {totalRounds} ·{' '}
              {getLetterGroupLabel(summary.letterGroup)}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#23272E]">
              Weryfikacja słów i punktacja
            </h2>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          {summary.pendingReviewCount > 0 && (
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#9A6314]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                {summary.pendingReviewCount}{' '}
                {summary.pendingReviewCount === 1
                  ? 'słowo wymaga decyzji'
                  : 'słów wymaga decyzji'}
              </span>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-medium text-[#58606D] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSaveWords}
              onChange={(e) => onToggleAutoSave(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#1E4D8C]"
            />
            Automatycznie zapisuj zatwierdzone do słownika
          </label>
        </div>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="rounded-md border border-[#1D6F4E]/30 bg-[#1D6F4E]/8 px-4 py-2 text-xs font-medium text-[#1D6F4E]"
        >
          {savedNotice}
        </div>
      )}

      {/* Suma punktów tej rundy */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {sortedPlayers.map((p) => {
          const rPts = summary.roundPointsByPlayer[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/80 px-4 py-3"
            >
              <div className="text-xs text-[#58606D] truncate">
                {p.name}
                {p.isBot ? ' (bot)' : ''}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-xl font-semibold text-[#1E4D8C] tabular-nums">
                  +{rPts} pkt
                </span>
                <span className="font-mono text-xs text-[#58606D] tabular-nums">
                  razem {scoresIncludeCurrentRound ? p.score : p.score + rPts}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabela porównawcza z ręcznym rozstrzyganiem sporów i zapisem do słownika */}
      <div className="overflow-x-auto rounded-md border border-[rgba(35,39,46,0.14)] bg-white/85">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[rgba(35,39,46,0.14)] bg-[#F4EFE3]">
              <th className="px-4 py-3 text-xs font-semibold text-[#58606D] w-40">
                Kategoria
              </th>
              {players.map((p) => (
                <th
                  key={p.id}
                  className="px-4 py-3 text-xs font-semibold text-[#23272E]"
                >
                  {p.name}
                  {p.isBot ? ' (bot)' : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(35,39,46,0.1)]">
            {summary.categoryReviews.map((review) => (
              <tr key={review.category.id} className="align-top">
                <td className="px-4 py-3.5 font-semibold text-[#23272E]">
                  <div>{review.category.name}</div>
                  {!review.category.isStandard && (
                    <div className="text-[11px] font-normal text-[#58606D]">
                      Własna
                    </div>
                  )}
                </td>

                {review.entries.map((entry) => {
                  const key = getOverrideKey(entry.playerId, entry.categoryId);
                  const votes = disputeVotes?.[key];
                  const acceptVotes = votes
                    ? Object.values(votes).filter((v) => v === 'accepted').length
                    : 0;
                  const rejectVotes = votes
                    ? Object.values(votes).filter((v) => v === 'rejected').length
                    : 0;

                  const isPending = entry.status === 'needs-review';
                  const isRejected =
                    entry.status === 'manual-rejected' ||
                    entry.status === 'auto-invalid-letter';
                  const isAccepted =
                    entry.status === 'auto-valid' ||
                    entry.status === 'manual-accepted';

                  const canAddWordToDb =
                    entry.status === 'manual-accepted' &&
                    !entry.inDictionary &&
                    entry.rawWord.length >= 2;

                  return (
                    <td
                      key={entry.playerId}
                      className={`px-4 py-3.5 ${
                        isPending ? 'bg-[#FDF6E7]/70' : ''
                      }`}
                    >
                      {!entry.rawWord ? (
                        <span className="text-xs text-[#9CA3AF]">
                          — brak (0 pkt)
                        </span>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`font-medium break-words ${
                                isRejected
                                  ? 'text-[#B9382C] line-through'
                                  : isAccepted
                                    ? 'text-[#23272E]'
                                    : 'text-[#9A6314]'
                              }`}
                            >
                              {entry.rawWord}
                            </span>
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                                entry.points >= 15
                                  ? 'text-[#1D6F4E]'
                                  : entry.points > 0
                                    ? 'text-[#1E4D8C]'
                                    : isPending
                                      ? 'text-[#9A6314]'
                                      : 'text-[#B9382C]'
                              }`}
                            >
                              {isPending ? '? pkt' : `+${entry.points}`}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-medium ${
                                isPending
                                  ? 'text-[#9A6314]'
                                  : isRejected
                                    ? 'text-[#B9382C]'
                                    : entry.isSoleValid
                                      ? 'text-[#1D6F4E]'
                                      : 'text-[#58606D]'
                              }`}
                            >
                              {entry.reason}
                              {entry.inDictionary &&
                              entry.status === 'manual-accepted'
                                ? ' · w słowniku'
                                : ''}
                              {votes && (acceptVotes > 0 || rejectVotes > 0)
                                ? ` · głosy +${acceptVotes}/-${rejectVotes}`
                                : ''}
                            </span>

                            {canResolveDisputes && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Zatwierdź słowo"
                                  aria-label={`Zatwierdź ${entry.rawWord}`}
                                  onClick={() => onResolve(key, 'accepted')}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                                    entry.status === 'manual-accepted' ||
                                    entry.status === 'auto-valid'
                                      ? 'border-[#1D6F4E] bg-[#1D6F4E] text-white'
                                      : 'border-[rgba(35,39,46,0.2)] text-[#58606D] hover:border-[#1D6F4E] hover:text-[#1D6F4E]'
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Odrzuć słowo"
                                  aria-label={`Odrzuć ${entry.rawWord}`}
                                  onClick={() => onResolve(key, 'rejected')}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                                    entry.status === 'manual-rejected'
                                      ? 'border-[#B9382C] bg-[#B9382C] text-white'
                                      : 'border-[rgba(35,39,46,0.2)] text-[#58606D] hover:border-[#B9382C] hover:text-[#B9382C]'
                                  }`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {canAddWordToDb && (
                            <button
                              type="button"
                              onClick={() =>
                                onSaveWordToDictionary(
                                  entry.categoryId,
                                  entry.rawWord
                                )
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E4D8C] hover:underline"
                            >
                              <BookPlus className="h-3.5 w-3.5" />
                              + Słownik
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stopka z zasadą punktacji i przyciskiem dalej */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(35,39,46,0.12)] pt-5">
        <p className="text-xs text-[#58606D]">
          Punktacja: <span className="font-mono font-semibold">15</span> jako
          jedyny · <span className="font-mono font-semibold">10</span> unikalne
          · <span className="font-mono font-semibold">5</span> powtórzone ·{' '}
          <span className="font-mono font-semibold">0</span> brak lub odrzucone.
        </p>

        {canAdvance ? (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#173D70] transition-colors"
          >
            <span>
              {isLastRound ? 'Zobacz końcowe wyniki' : 'Następna runda'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <p className="text-xs font-medium text-[#58606D]">
            Gospodarz pokoju przejdzie do następnej rundy po rozstrzygnięciu
            sporów.
          </p>
        )}
      </div>
    </div>
  );
}
