import { RotateCcw, SlidersHorizontal, Trophy } from 'lucide-react';
import { MatchSettings, PlayerState, RoundLog } from '../types/game';
import { PLAYER_COLOR_MAP } from '../utils/playerTheme';

interface GameOverScreenProps {
  players: PlayerState[];
  logs: RoundLog[];
  winner: PlayerState;
  settings: MatchSettings;
  onPlayAgain: () => void;
  onBackToSetup: () => void;
}

export function GameOverScreen({
  players,
  logs,
  winner,
  settings,
  onPlayAgain,
  onBackToSetup,
}: GameOverScreenProps) {
  const sortedPlayers = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.correctCount - a.correctCount;
  });

  const winnerTokens = PLAYER_COLOR_MAP[winner.color];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
      {/* Winner Hero Card */}
      <section className="rounded-2xl border border-white/10 bg-[#131C2E] p-8 text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400 border border-amber-400/30">
          <Trophy className="h-7 w-7" />
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl text-balance">
          <span className={winnerTokens.text}>{winner.name}</span> Wins the Match!
        </h1>
        <p className="mt-2 text-base text-slate-400">
          Reached <span className="font-mono font-bold text-white tabular-nums">{winner.score}</span> points (Target: {settings.pointCap} pts) across{' '}
          <span className="font-mono font-bold text-white tabular-nums">{logs.length}</span> rounds.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onBackToSetup}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B1120] px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Change Settings</span>
          </button>
        </div>
      </section>

      {/* Standings Table */}
      <section className="rounded-2xl border border-white/10 bg-[#131C2E] p-6">
        <h2 className="text-lg font-bold text-white">Final Standings & Speed Metrics</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-semibold text-slate-400">
                <th className="py-3 pr-4">Rank</th>
                <th className="py-3 pr-4">Player</th>
                <th className="py-3 px-4 text-right">Score</th>
                <th className="py-3 px-4 text-right">Correct</th>
                <th className="py-3 px-4 text-right">Missed</th>
                <th className="py-3 pl-4 text-right">Fastest Buzz</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {sortedPlayers.map((player, idx) => {
                const tokens = PLAYER_COLOR_MAP[player.color];
                return (
                  <tr key={player.id} className="text-slate-200">
                    <td className="py-3.5 pr-4 font-mono font-bold text-slate-400 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span className={`h-2.5 w-2.5 rounded-full ${tokens.dot}`} />
                        <span className="font-bold text-white">{player.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-amber-400 tabular-nums">
                      {player.score}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-emerald-400 tabular-nums">
                      {player.correctCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-rose-400 tabular-nums">
                      {player.wrongCount}
                    </td>
                    <td className="py-3.5 pl-4 text-right font-mono text-slate-300 tabular-nums">
                      {player.fastestBuzzMs !== null ? `${(player.fastestBuzzMs / 1000).toFixed(2)}s` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Round Recap */}
      {logs.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-[#131C2E] p-6">
          <h2 className="text-lg font-bold text-white">Round Recap</h2>
          <div className="mt-4 divide-y divide-white/10 max-h-80 overflow-y-auto pr-1">
            {logs.map((item) => (
              <div
                key={item.roundNumber}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                    R{item.roundNumber}
                  </span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {item.expression} = {item.correctAnswer}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  {item.outcome === 'correct' && item.winnerName ? (
                    <span className="font-semibold text-emerald-400">
                      {item.winnerName} (+{item.pointsAwarded} {item.pointsAwarded === 1 ? 'pt' : 'pts'}
                      {item.reactionMs !== null ? ` · ${(item.reactionMs / 1000).toFixed(2)}s` : ''})
                    </span>
                  ) : item.outcome === 'timeout' ? (
                    <span className="text-slate-400">Time expired</span>
                  ) : (
                    <span className="text-rose-400">Missed</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
