import { RotateCcw, Settings, Trophy } from 'lucide-react';
import { getLetterGroupLabel } from '../lib/letterPool.ts';
import { LetterGroup, Player } from '../types/game.ts';

interface GameOverViewProps {
  players: Player[];
  roundHistory: Array<{
    roundNumber: number;
    letter: string;
    letterGroup: LetterGroup;
    pointsByPlayer: Record<string, number>;
  }>;
  savedToRanking: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onViewRanking: () => void;
}

export function GameOverView({
  players,
  roundHistory,
  savedToRanking,
  onPlayAgain,
  onBackToLobby,
  onViewRanking,
}: GameOverViewProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const winner = sorted[0];

  return (
    <div className="space-y-8 animate-sheet-enter">
      <div className="text-center space-y-3 py-4">
        <Trophy className="mx-auto h-10 w-10 text-[#9A6314]" />
        <p className="font-mono text-xs text-[#58606D] uppercase tracking-widest">
          Koniec rozgrywki · {roundHistory.length}{' '}
          {roundHistory.length === 1
            ? 'runda'
            : roundHistory.length < 5
              ? 'rundy'
              : 'rund'}
        </p>
        <h2 className="font-display text-4xl font-bold text-[#23272E] [text-wrap:balance]">
          Zwycięzca: {winner?.name} ({winner?.score ?? 0} pkt)
        </h2>
        {savedToRanking && (
          <p className="text-xs font-medium text-[#1D6F4E]">
            Wynik został zapisany w lokalnym rankingu na tym urządzeniu.
          </p>
        )}
      </div>

      {/* Tabela końcowa z przebiegiem rund */}
      <div className="overflow-x-auto rounded-md border border-[rgba(35,39,46,0.14)] bg-white/85">
        <table className="w-full min-w-[540px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[rgba(35,39,46,0.14)] bg-[#F4EFE3]">
              <th className="px-4 py-3 text-xs font-semibold text-[#58606D] w-16">
                Miejsce
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-[#23272E]">
                Gracz
              </th>
              {roundHistory.map((h) => (
                <th
                  key={h.roundNumber}
                  className="px-3 py-3 text-center text-xs font-semibold text-[#58606D]"
                  title={getLetterGroupLabel(h.letterGroup)}
                >
                  <span className="font-mono">{h.letter}</span>
                </th>
              ))}
              <th className="px-4 py-3 text-right text-xs font-semibold text-[#23272E]">
                Suma
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(35,39,46,0.1)]">
            {sorted.map((p, idx) => (
              <tr
                key={p.id}
                className={idx === 0 ? 'bg-[#FBF6E9]' : undefined}
              >
                <td className="px-4 py-3 font-mono text-sm font-semibold tabular-nums text-[#58606D]">
                  {idx + 1}.
                </td>
                <td className="px-4 py-3 font-semibold text-[#23272E]">
                  {p.name}
                  {p.isBot && (
                    <span className="ml-1.5 text-xs font-normal text-[#58606D]">
                      (bot)
                    </span>
                  )}
                </td>
                {roundHistory.map((h) => (
                  <td
                    key={h.roundNumber}
                    className="px-3 py-3 text-center font-mono text-xs tabular-nums text-[#58606D]"
                  >
                    {h.pointsByPlayer[p.id] ?? 0}
                  </td>
                ))}
                <td className="px-4 py-3 text-right font-mono text-base font-bold tabular-nums text-[#1E4D8C]">
                  {p.score} pkt
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onPlayAgain}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#173D70] transition-colors"
        >
          <RotateCcw className="h-4 w-4" />
          Zagraj ponownie
        </button>
        <button
          type="button"
          onClick={onViewRanking}
          className="rounded-md border border-[#1E4D8C] px-5 py-3 text-sm font-semibold text-[#1E4D8C] hover:bg-[#1E4D8C]/5 transition-colors"
        >
          Zobacz ranking
        </button>
        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-1.5 rounded-md border border-[rgba(35,39,46,0.2)] px-5 py-3 text-sm font-medium text-[#23272E] hover:bg-[#EFE9DC] transition-colors"
        >
          <Settings className="h-4 w-4" />
          Zmień ustawienia
        </button>
      </div>
    </div>
  );
}
