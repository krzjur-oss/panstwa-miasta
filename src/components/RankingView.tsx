import { Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { GameMode, LeaderboardEntry } from '../types/game.ts';

interface RankingViewProps {
  entries: LeaderboardEntry[];
  onClear: () => void;
}

const MODE_LABELS: Record<GameMode, string> = {
  solo: 'Solo z botami',
  'pass-and-play': 'Podaj urządzenie',
  online: 'Online',
  bluetooth: 'Bluetooth',
};

export function RankingView({ entries, onClear }: RankingViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | GameMode>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered =
    filterMode === 'all'
      ? entries
      : entries.filter((e) => e.mode === filterMode);

  const bestScore = filtered.length > 0 ? filtered[0].score : 0;
  const totalGames = entries.length;

  return (
    <div className="space-y-6 animate-sheet-enter">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#23272E]">
            Ranking najlepszych wyników
          </h1>
          <p className="text-sm text-[#58606D] tabular-nums">
            Zapis lokalny na tym urządzeniu · {totalGames}{' '}
            {totalGames === 1 ? 'partia' : totalGames < 5 ? 'partie' : 'partii'}
            {bestScore > 0 ? ` · rekord: ${bestScore} pkt` : ''}
          </p>
        </div>

        {entries.length > 0 && (
          <div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-[#B9382C] hover:bg-[#B9382C]/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Wyczyść historię
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#58606D]">Na pewno?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="rounded bg-[#B9382C] px-2.5 py-1 font-semibold text-white"
                >
                  Usuń
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded px-2 py-1 text-[#58606D] hover:text-[#23272E]"
                >
                  Anuluj
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filtry trybu */}
      <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#EFE9DC] p-1 w-fit">
        {(
          [
            { id: 'all', label: 'Wszystkie' },
            { id: 'solo', label: 'Solo z botami' },
            { id: 'pass-and-play', label: 'Podaj urządzenie' },
            { id: 'online', label: 'Online' },
            { id: 'bluetooth', label: 'Bluetooth' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterMode(tab.id)}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filterMode === tab.id
                ? 'bg-white text-[#1E4D8C] font-semibold shadow-sm'
                : 'text-[#58606D] hover:text-[#23272E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-[rgba(35,39,46,0.12)] bg-white/65 py-16 text-center px-4">
          <Trophy className="h-8 w-8 text-[#9CA3AF] mb-3" />
          <p className="font-display text-xl font-semibold text-[#23272E]">
            Brak zapisanych wyników
          </p>
          <p className="mt-1 text-sm text-[#58606D] max-w-sm">
            Ukończ pierwszą partię, aby pojawić się w tabeli najlepszych graczy
            na tym urządzeniu.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[rgba(35,39,46,0.14)] bg-white/85">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[rgba(35,39,46,0.14)] bg-[#F4EFE3] text-xs font-semibold text-[#58606D]">
                <th className="px-4 py-3 w-14">#</th>
                <th className="px-4 py-3">Gracz</th>
                <th className="px-4 py-3">Tryb</th>
                <th className="px-4 py-3 text-right">Rundy</th>
                <th className="px-4 py-3 text-right">Śr./rundę</th>
                <th className="px-4 py-3 text-right">Wynik</th>
                <th className="px-4 py-3 text-right">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(35,39,46,0.1)]">
              {filtered.map((entry, idx) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#58606D] tabular-nums">
                    {idx + 1}.
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#23272E]">
                    {entry.playerName}
                    {entry.won && (
                      <span className="ml-2 text-xs font-normal text-[#1D6F4E]">
                        (wygrana)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#58606D]">
                    {MODE_LABELS[entry.mode]}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#58606D]">
                    {entry.rounds}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#58606D]">
                    {entry.avgPerRound.toFixed(1)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-[#1E4D8C]">
                    {entry.score} pkt
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#58606D]">
                    {(() => {
                      const d = new Date(entry.createdAt);
                      return Number.isNaN(d.getTime())
                        ? '—'
                        : d.toLocaleDateString('pl-PL');
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
