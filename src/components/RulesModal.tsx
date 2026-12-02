import { X } from 'lucide-react';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RulesModal({ isOpen, onClose }: RulesModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#131C2E] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="rules-modal-title" className="text-xl font-bold text-white">
            How to Play BlitzMath
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-300">
          <div>
            <h3 className="font-semibold text-white">1. Beat the Clock to Buzz In</h3>
            <p className="mt-1 text-slate-400">
              Each round displays a quick math question and starts the adjustable countdown timer. You must press your buzzer before the timer hits zero.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-white">2. Answer Under Pressure</h3>
            <p className="mt-1 text-slate-400">
              Once you buzz in, the arena locks in your turn and starts the answer window. Type the number and press Enter (or tap one of the 4 multiple-choice answers).
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-white">3. Local Competitive Multiplayer</h3>
            <p className="mt-1 text-slate-400">
              Host up to 4 players on the same screen. Everyone gets a dedicated buzzer button and keyboard key (such as A, L, Space, or Enter). If a player misses, remaining players can steal on a rebound.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-white">4. Reach the Point Cap to Win</h3>
            <p className="mt-1 text-slate-400">
              Correct answers earn points (plus optional speed bonuses for fast buzzes). The first player to hit the target point cap wins the match immediately.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
