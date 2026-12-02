import { GameScreen } from '../types/game';

interface HeaderProps {
  screen: GameScreen;
  isPaused: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onGoSetup: () => void;
  onPrimaryAction: () => void;
}

export function Header({
  screen,
  isPaused,
  isMuted,
  onToggleMute,
  onOpenRules,
  onGoSetup,
  onPrimaryAction,
}: HeaderProps) {
  const primaryLabel =
    screen === 'SETUP'
      ? 'Start Match'
      : screen === 'GAME_OVER'
        ? 'Play Again'
        : isPaused
          ? 'Resume Match'
          : 'Pause Match';

  return (
    <header className="w-full border-b border-white/10 bg-[#0B1120]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={onGoSetup}
          className="text-left text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
        >
          BlitzMath
        </button>

        <nav aria-label="Primary" className="flex items-center gap-6 text-sm font-medium text-slate-300">
          {screen !== 'SETUP' && (
            <button
              type="button"
              onClick={onGoSetup}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
            >
              Match Setup
            </button>
          )}
          <button
            type="button"
            onClick={onOpenRules}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
          >
            {isMuted ? 'Sound Off' : 'Sound On'}
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
