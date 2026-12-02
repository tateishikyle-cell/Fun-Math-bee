import { useEffect, useState } from 'react';
import { RefreshCw, Play, Keyboard } from 'lucide-react';
import {
  DifficultyPreset,
  MatchSettings,
  MathOperation,
  MathQuestion,
  PlayerColor,
  PlayerConfig,
} from '../types/game';
import {
  buildDifficultyFromLevel,
  DIFFICULTY_PRESETS,
  generateQuestion,
  getDifficultyMeta,
} from '../utils/mathGenerator';
import { formatKeyLabel, PLAYER_COLOR_MAP } from '../utils/playerTheme';

interface SetupScreenProps {
  players: PlayerConfig[];
  settings: MatchSettings;
  onUpdatePlayers: (players: PlayerConfig[]) => void;
  onUpdateSettings: (settings: MatchSettings) => void;
  onStartMatch: () => void;
}

const OPERATION_OPTIONS: { id: MathOperation; label: string; symbol: string }[] = [
  { id: 'add', label: 'Addition', symbol: '+' },
  { id: 'subtract', label: 'Subtraction', symbol: '−' },
  { id: 'multiply', label: 'Multiplication', symbol: '×' },
  { id: 'divide', label: 'Division', symbol: '÷' },
  { id: 'square', label: 'Powers', symbol: 'x²/x³' },
  { id: 'mixed', label: 'Multi-Step', symbol: '( )' },
];

const COLOR_OPTIONS: PlayerColor[] = ['crimson', 'sky', 'amber', 'emerald'];

export function SetupScreen({
  players,
  settings,
  onUpdatePlayers,
  onUpdateSettings,
  onStartMatch,
}: SetupScreenProps) {
  const [listeningPlayerId, setListeningPlayerId] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [sampleQuestion, setSampleQuestion] = useState<MathQuestion>(() =>
    generateQuestion(settings.difficulty)
  );

  useEffect(() => {
    setSampleQuestion(generateQuestion(settings.difficulty));
  }, [settings.difficulty]);

  useEffect(() => {
    if (!listeningPlayerId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setListeningPlayerId(null);
        setKeyError(null);
        return;
      }

      if (['Tab', 'MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight'].includes(e.code)) {
        return;
      }

      const conflict = players.find((p) => p.id !== listeningPlayerId && p.keyCode === e.code);
      if (conflict) {
        setKeyError(`"${formatKeyLabel(e.code, e.key)}" is already assigned to ${conflict.name}.`);
        return;
      }

      const label = formatKeyLabel(e.code, e.key);
      onUpdatePlayers(
        players.map((p) =>
          p.id === listeningPlayerId ? { ...p, keyCode: e.code, keyLabel: label } : p
        )
      );
      setListeningPlayerId(null);
      setKeyError(null);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [listeningPlayerId, players, onUpdatePlayers]);

  const handlePlayerCountChange = (count: number) => {
    setListeningPlayerId(null);
    setKeyError(null);
    if (count === players.length) return;

    if (count < players.length) {
      onUpdatePlayers(players.slice(0, count));
      return;
    }

    const defaults: PlayerConfig[] = [
      { id: 'p1', name: 'Player 1', keyCode: 'KeyA', keyLabel: 'A', color: 'crimson' },
      { id: 'p2', name: 'Player 2', keyCode: 'KeyL', keyLabel: 'L', color: 'sky' },
      { id: 'p3', name: 'Player 3', keyCode: 'Space', keyLabel: 'Space', color: 'amber' },
      { id: 'p4', name: 'Player 4', keyCode: 'Enter', keyLabel: 'Enter', color: 'emerald' },
    ];

    const next = [...players];
    for (let i = players.length; i < count; i++) {
      const candidate = defaults[i];
      const usedCodes = new Set(next.map((p) => p.keyCode));
      if (usedCodes.has(candidate.keyCode)) {
        const fallbackKeys = [
          { code: 'KeyG', label: 'G' },
          { code: 'KeyJ', label: 'J' },
          { code: 'KeyQ', label: 'Q' },
          { code: 'KeyP', label: 'P' },
        ];
        const free = fallbackKeys.find((k) => !usedCodes.has(k.code));
        if (free) {
          candidate.keyCode = free.code;
          candidate.keyLabel = free.label;
        }
      }
      next.push(candidate);
    }
    onUpdatePlayers(next);
  };

  const handlePresetSelect = (preset: DifficultyPreset) => {
    if (preset === 'custom') {
      onUpdateSettings({
        ...settings,
        difficulty: { ...settings.difficulty, preset: 'custom' },
      });
      return;
    }
    const base = DIFFICULTY_PRESETS[preset];
    onUpdateSettings({
      ...settings,
      difficulty: {
        ...base,
        operations: [...base.operations],
      },
    });
  };

  const handleLevelChange = (level: number) => {
    onUpdateSettings({
      ...settings,
      difficulty: buildDifficultyFromLevel(level),
    });
  };

  const toggleOperation = (op: MathOperation) => {
    const current = settings.difficulty.operations;
    const exists = current.includes(op);
    if (exists && current.length === 1) return; // keep at least 1 operation active
    const nextOps = exists ? current.filter((item) => item !== op) : [...current, op];
    onUpdateSettings({
      ...settings,
      difficulty: {
        ...settings.difficulty,
        preset: 'custom',
        operations: nextOps,
      },
    });
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl text-balance">
            Quick Math Buzzer Arena
          </h1>
          <p className="mt-2 text-base text-slate-400">
            Configure your countdown timer, point cap, and math difficulty. Play solo or host up to 4 players on one screen with dedicated keyboard buzzers.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartMatch}
          className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-7 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-300 active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{players.length === 1 ? 'Start Solo Match' : `Start ${players.length}-Player Match`}</span>
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Players & Match Rules */}
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#131C2E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div>
              <h2 className="text-lg font-bold text-white">Players & Buzzers</h2>
              <p className="text-sm text-slate-400">Assign names and keyboard buzzer keys</p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#0B1120] p-1 border border-white/10" role="group" aria-label="Player count">
              {[1, 2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => handlePlayerCountChange(count)}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    players.length === count
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {count === 1 ? 'Solo' : `${count} Players`}
                </button>
              ))}
            </div>
          </div>

          {keyError && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {keyError}
            </div>
          )}

          <div className="divide-y divide-white/10">
            {players.map((player, index) => {
              const tokens = PLAYER_COLOR_MAP[player.color];
              const isListening = listeningPlayerId === player.id;

              return (
                <div key={player.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${tokens.surface} ${tokens.text} border ${tokens.border}`}>
                      P{index + 1}
                    </span>
                    <input
                      type="text"
                      value={player.name}
                      maxLength={18}
                      aria-label={`Player ${index + 1} name`}
                      onChange={(e) =>
                        onUpdatePlayers(
                          players.map((p) =>
                            p.id === player.id ? { ...p, name: e.target.value } : p
                          )
                        )
                      }
                      className="w-full min-w-[120px] rounded-lg border border-white/10 bg-[#0B1120] px-3 py-2 text-sm font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1.5" role="radiogroup" aria-label={`${player.name} color`}>
                      {COLOR_OPTIONS.map((colorKey) => {
                        const cTokens = PLAYER_COLOR_MAP[colorKey];
                        const selected = player.color === colorKey;
                        return (
                          <button
                            key={colorKey}
                            type="button"
                            aria-label={cTokens.label}
                            aria-checked={selected}
                            role="radio"
                            onClick={() =>
                              onUpdatePlayers(
                                players.map((p) =>
                                  p.id === player.id ? { ...p, color: colorKey } : p
                                )
                              )
                            }
                            className={`h-5 w-5 rounded-full ${cTokens.dot} transition-transform ${
                              selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#131C2E] scale-110' : 'opacity-50 hover:opacity-90'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setKeyError(null);
                        setListeningPlayerId(isListening ? null : player.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        isListening
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-white/15 bg-[#0B1120] text-slate-200 hover:border-white/30'
                      }`}
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      <span>{isListening ? 'Press a key...' : `Key: ${player.keyLabel}`}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t border-white/10 pt-5 space-y-5">
            <h3 className="text-base font-bold text-white">Scoring & Input Mode</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-medium text-slate-400 mb-2">Answer Input Mode</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B1120] p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, answerMode: 'type' })}
                    className={`rounded-md py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                      settings.answerMode === 'type'
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Type Number
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, answerMode: 'choice' })}
                    className={`rounded-md py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                      settings.answerMode === 'choice'
                        ? 'bg-white text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    4 Choices
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-400 mb-2">Wrong Answer Penalty</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B1120] p-1 border border-white/10">
                  {[0, 1, 2].map((pen) => (
                    <button
                      key={pen}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, wrongPenalty: pen })}
                      className={`rounded-md py-2 font-mono text-xs font-bold transition-colors whitespace-nowrap ${
                        settings.wrongPenalty === pen
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {pen === 0 ? 'None' : `-${pen} pt${pen > 1 ? 's' : ''}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white">Speed Bonus (+1 pt for fast buzz)</span>
                  <p className="text-xs text-slate-400">Award 1 extra point when buzzing within the first half of the timer</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.speedBonusEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, speedBonusEnabled: e.target.checked })
                  }
                  className="h-5 w-5 accent-amber-400 rounded cursor-pointer"
                />
              </label>

              {players.length > 1 && (
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="text-sm font-semibold text-white">Allow Rebound Steals</span>
                    <p className="text-xs text-slate-400">If a player misses, other players can buzz in</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.allowRebound}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, allowRebound: e.target.checked })
                    }
                    className="h-5 w-5 accent-amber-400 rounded cursor-pointer"
                  />
                </label>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Timer, Point Cap & Difficulty */}
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#131C2E] p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white">Timer & Winning Cap</h2>
            <p className="text-sm text-slate-400">Adjust buzzer speed and match target</p>

            <div className="mt-5 space-y-5">
              {/* Buzz Timer */}
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="question-timer-range" className="font-semibold text-white">
                    Buzzer Countdown Timer
                  </label>
                  <span className="font-mono font-bold text-amber-400 tabular-nums">
                    {settings.questionTimerSec} sec
                  </span>
                </div>
                <input
                  id="question-timer-range"
                  type="range"
                  min={3}
                  max={30}
                  step={1}
                  value={settings.questionTimerSec}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, questionTimerSec: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-amber-400 cursor-pointer"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {[5, 8, 10, 15, 20].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, questionTimerSec: sec })}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                        settings.questionTimerSec === sec
                          ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                          : 'border-white/10 bg-[#0B1120] text-slate-400 hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Answer Window */}
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="answer-timer-range" className="font-semibold text-white">
                    Answer Window After Buzz
                  </label>
                  <span className="font-mono font-bold text-sky-400 tabular-nums">
                    {settings.answerTimerSec} sec
                  </span>
                </div>
                <input
                  id="answer-timer-range"
                  type="range"
                  min={3}
                  max={20}
                  step={1}
                  value={settings.answerTimerSec}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, answerTimerSec: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-sky-400 cursor-pointer"
                />
              </div>

              {/* Starting Score & Point Cap */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="starting-score-input" className="font-semibold text-white">
                      Starting Score
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="starting-score-input"
                        type="number"
                        min={0}
                        max={Math.max(0, settings.pointCap - 1)}
                        step={1}
                        value={settings.startingScore}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const val = Number.isNaN(raw) ? 0 : Math.max(0, Math.min(settings.pointCap - 1, raw));
                          onUpdateSettings({ ...settings, startingScore: val });
                        }}
                        className="w-20 rounded-lg border border-white/15 bg-[#0B1120] px-2.5 py-1 text-right font-mono text-sm font-bold text-white tabular-nums focus:border-amber-400 focus:outline-none"
                      />
                      <span className="text-xs text-slate-400">pt</span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    {[0, 1].map((startVal) => (
                      <button
                        key={startVal}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, startingScore: startVal })}
                        className={`rounded-md border px-3 py-1 font-mono text-xs font-bold transition-colors ${
                          settings.startingScore === startVal
                            ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                            : 'border-white/10 bg-[#0B1120] text-slate-400 hover:text-white'
                        }`}
                      >
                        Start at {startVal}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="point-cap-input" className="font-semibold text-white">
                      Win Cap
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="point-cap-input"
                        type="number"
                        min={Math.max(2, settings.startingScore + 1)}
                        max={500}
                        step={1}
                        value={settings.pointCap}
                        onChange={(e) => {
                          const minCap = Math.max(2, settings.startingScore + 1);
                          const val = Math.max(minCap, Math.min(500, Number(e.target.value) || minCap));
                          onUpdateSettings({ ...settings, pointCap: val });
                        }}
                        className="w-20 rounded-lg border border-white/15 bg-[#0B1120] px-2.5 py-1 text-right font-mono text-sm font-bold text-emerald-400 tabular-nums focus:border-amber-400 focus:outline-none"
                      />
                      <span className="text-xs text-slate-400">pts</span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {[10, 25, 50, 100].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, pointCap: cap })}
                        className={`rounded-md border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                          settings.pointCap === cap
                            ? 'border-emerald-400 bg-emerald-400/15 text-emerald-300'
                            : 'border-white/10 bg-[#0B1120] text-slate-400 hover:text-white'
                        }`}
                      >
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Difficulty Level & Rules</h2>
                <p className="text-sm text-slate-400">Slide the difficulty bar (1–10) or customize</p>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B1120] p-1 border border-white/10" role="group" aria-label="Difficulty preset">
                {(['easy', 'medium', 'hard', 'extreme', 'custom'] as DifficultyPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePresetSelect(preset)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-bold capitalize transition-colors whitespace-nowrap shrink-0 ${
                      settings.difficulty.preset === preset
                        ? preset === 'extreme'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty Level Bar (1 - 10) */}
            {(() => {
              const levelMeta = getDifficultyMeta(settings.difficulty.level);
              const barColor =
                settings.difficulty.level >= 9
                  ? 'bg-rose-500'
                  : settings.difficulty.level >= 7
                    ? 'bg-orange-500'
                    : settings.difficulty.level >= 4
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';
              const textColor =
                settings.difficulty.level >= 9
                  ? 'text-rose-400'
                  : settings.difficulty.level >= 7
                    ? 'text-orange-400'
                    : settings.difficulty.level >= 4
                      ? 'text-amber-400'
                      : 'text-emerald-400';

              return (
                <div className="mt-4 rounded-xl border border-white/10 bg-[#0B1120] p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className={`font-mono text-sm font-extrabold tabular-nums ${textColor}`}>
                        Level {settings.difficulty.level} / 10
                      </span>
                      <span className="text-xs font-semibold text-white">
                        · {levelMeta.label}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {settings.difficulty.preset === 'custom' ? 'Custom tuning' : 'Auto-scaled'}
                    </span>
                  </div>

                  {/* Segmented 10-step clickable Difficulty Bar */}
                  <div
                    className="mt-3 grid grid-cols-10 gap-1.5"
                    role="group"
                    aria-label="Difficulty level bar"
                  >
                    {Array.from({ length: 10 }, (_, idx) => {
                      const lv = idx + 1;
                      const filled = lv <= settings.difficulty.level;
                      return (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => handleLevelChange(lv)}
                          aria-label={`Set difficulty level ${lv}`}
                          title={`Level ${lv}: ${getDifficultyMeta(lv).label}`}
                          className={`group flex flex-col items-center gap-1 focus-visible:outline-none`}
                        >
                          <span
                            className={`h-3.5 w-full rounded-sm transition-all ${
                              filled ? barColor : 'bg-white/10 group-hover:bg-white/25'
                            }`}
                          />
                          <span
                            className={`font-mono text-[10px] font-bold tabular-nums ${
                              lv === settings.difficulty.level ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'
                            }`}
                          >
                            {lv}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    id="difficulty-level-slider"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    aria-label="Difficulty level slider"
                    value={settings.difficulty.level}
                    onChange={(e) => handleLevelChange(Number(e.target.value))}
                    className="mt-2 w-full accent-amber-400 cursor-pointer"
                  />

                  <p className="mt-1 text-xs text-slate-400">{levelMeta.description}</p>
                </div>
              );
            })()}

            {/* Operations */}
            <div className="mt-4">
              <span className="block text-xs font-medium text-slate-400 mb-2">Included Operations</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {OPERATION_OPTIONS.map((op) => {
                  const active = settings.difficulty.operations.includes(op.id);
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => toggleOperation(op.id)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-amber-400/60 bg-amber-400/15 text-white'
                          : 'border-white/10 bg-[#0B1120] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{op.label}</span>
                      <span className="font-mono text-sm font-bold text-amber-300">{op.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Number Range */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="min-num-range" className="font-medium text-slate-300">
                    Min Number
                  </label>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {settings.difficulty.minNumber}
                  </span>
                </div>
                <input
                  id="min-num-range"
                  type="range"
                  min={1}
                  max={250}
                  value={settings.difficulty.minNumber}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateSettings({
                      ...settings,
                      difficulty: {
                        ...settings.difficulty,
                        preset: 'custom',
                        minNumber: val,
                        maxNumber: Math.max(val + 5, settings.difficulty.maxNumber),
                      },
                    });
                  }}
                  className="mt-1.5 w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="max-num-range" className="font-medium text-slate-300">
                    Max Number
                  </label>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {settings.difficulty.maxNumber}
                  </span>
                </div>
                <input
                  id="max-num-range"
                  type="range"
                  min={10}
                  max={999}
                  value={settings.difficulty.maxNumber}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateSettings({
                      ...settings,
                      difficulty: {
                        ...settings.difficulty,
                        preset: 'custom',
                        maxNumber: val,
                        minNumber: Math.min(settings.difficulty.minNumber, val - 5),
                      },
                    });
                  }}
                  className="mt-1.5 w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            <label className="mt-4 flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm font-medium text-slate-300">Allow Negative Numbers</span>
              <input
                type="checkbox"
                checked={settings.difficulty.allowNegatives}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    difficulty: {
                      ...settings.difficulty,
                      preset: 'custom',
                      allowNegatives: e.target.checked,
                    },
                  })
                }
                className="h-5 w-5 accent-amber-400 rounded cursor-pointer"
              />
            </label>

            {/* Sample Preview */}
            <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1120] px-4 py-3">
              <div>
                <span className="block text-xs text-slate-400">Sample Question</span>
                <span className="font-mono text-lg font-bold text-white tabular-nums">
                  {sampleQuestion.expression} = {sampleQuestion.answer}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSampleQuestion(generateQuestion(settings.difficulty))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>New Sample</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
