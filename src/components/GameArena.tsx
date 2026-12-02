import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import {
  MatchSettings,
  MathQuestion,
  PlayerState,
  RoundLog,
  RoundPhase,
} from '../types/game';
import { generateQuestion } from '../utils/mathGenerator';
import { PLAYER_COLOR_MAP } from '../utils/playerTheme';
import { soundFX } from '../utils/sound';

interface GameArenaProps {
  initialPlayers: PlayerState[];
  settings: MatchSettings;
  isPaused: boolean;
  onTogglePause: () => void;
  onExitToSetup: () => void;
  onRestartMatch: () => void;
  onMatchComplete: (finalPlayers: PlayerState[], logs: RoundLog[], winner: PlayerState) => void;
}

interface RoundFeedback {
  type: 'correct' | 'wrong' | 'timeout';
  message: string;
  detail: string;
}

export function GameArena({
  initialPlayers,
  settings,
  isPaused,
  onTogglePause,
  onExitToSetup,
  onRestartMatch,
  onMatchComplete,
}: GameArenaProps) {
  const [players, setPlayers] = useState<PlayerState[]>(initialPlayers);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [question, setQuestion] = useState<MathQuestion>(() => generateQuestion(settings.difficulty));
  const [phase, setPhase] = useState<RoundPhase>('OPEN');
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [lockedOutIds, setLockedOutIds] = useState<string[]>([]);
  const [typedAnswer, setTypedAnswer] = useState<string>('');
  const [feedback, setFeedback] = useState<RoundFeedback | null>(null);
  const [logs, setLogs] = useState<RoundLog[]>([]);

  const totalQuestionMs = settings.questionTimerSec * 1000;
  const totalAnswerMs = settings.answerTimerSec * 1000;

  const [timeRemainingMs, setTimeRemainingMs] = useState<number>(totalQuestionMs);
  const questionOpenedAtRef = useRef<number>(performance.now());
  const buzzReactionMsRef = useRef<number | null>(null);
  const lastWholeSecondRef = useRef<number>(settings.questionTimerSec);
  const autoAdvanceTimeoutRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimeoutRef.current !== null) {
      window.clearTimeout(autoAdvanceTimeoutRef.current);
      autoAdvanceTimeoutRef.current = null;
    }
  }, []);

  const advanceToNextRound = useCallback(() => {
    clearAutoAdvance();
    setRoundNumber((prev) => prev + 1);
    setQuestion(generateQuestion(settings.difficulty));
    setPhase('OPEN');
    setActivePlayerId(null);
    setLockedOutIds([]);
    setTypedAnswer('');
    setFeedback(null);
    setTimeRemainingMs(settings.questionTimerSec * 1000);
    questionOpenedAtRef.current = performance.now();
    buzzReactionMsRef.current = null;
    lastWholeSecondRef.current = settings.questionTimerSec;
  }, [clearAutoAdvance, settings.difficulty, settings.questionTimerSec]);

  const scheduleNextRound = useCallback(
    (delayMs: number = 1550) => {
      clearAutoAdvance();
      autoAdvanceTimeoutRef.current = window.setTimeout(() => {
        advanceToNextRound();
      }, delayMs);
    },
    [advanceToNextRound, clearAutoAdvance]
  );

  useEffect(() => {
    return () => clearAutoAdvance();
  }, [clearAutoAdvance]);

  // Focus text input when a player buzzes in using Type mode
  useEffect(() => {
    if (phase === 'BUZZED' && settings.answerMode === 'type' && !isPaused) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(id);
    }
  }, [phase, settings.answerMode, isPaused]);

  const handleRoundTimeout = useCallback(() => {
    if (phase === 'OPEN') {
      soundFX.playWrong();
      const roundEntry: RoundLog = {
        roundNumber,
        expression: question.expression,
        correctAnswer: question.answer,
        winnerPlayerId: null,
        winnerName: null,
        pointsAwarded: 0,
        outcome: 'timeout',
        reactionMs: null,
      };
      setLogs((prev) => [...prev, roundEntry]);
      setPhase('RESULT');
      setFeedback({
        type: 'timeout',
        message: "Time's Up",
        detail: `No one buzzed in. Answer: ${question.answer}`,
      });
      scheduleNextRound(1700);
    } else if (phase === 'BUZZED' && activePlayerId) {
      // Player buzzed in but ran out of answer time
      soundFX.playWrong();
      const penalty = settings.wrongPenalty;
      const updatedPlayers = players.map((p) => {
        if (p.id !== activePlayerId) return p;
        return {
          ...p,
          score: Math.max(0, p.score - penalty),
          wrongCount: p.wrongCount + 1,
          streak: 0,
        };
      });
      setPlayers(updatedPlayers);

      const nextLocked = [...lockedOutIds, activePlayerId];
      const eligibleRemaining = updatedPlayers.filter((p) => !nextLocked.includes(p.id));

      if (settings.allowRebound && eligibleRemaining.length > 0) {
        const activeName = players.find((p) => p.id === activePlayerId)?.name ?? 'Player';
        setLockedOutIds(nextLocked);
        setActivePlayerId(null);
        setTypedAnswer('');
        setPhase('OPEN');
        const reboundMs = Math.min(totalQuestionMs, Math.max(4000, Math.round(totalQuestionMs * 0.6)));
        setTimeRemainingMs(reboundMs);
        lastWholeSecondRef.current = Math.ceil(reboundMs / 1000);
        setFeedback({
          type: 'wrong',
          message: `${activeName} ran out of time${penalty > 0 ? ` (−${penalty} ${penalty === 1 ? 'pt' : 'pts'})` : ''}`,
          detail: 'Rebound open — remaining players can buzz in!',
        });
      } else {
        const roundEntry: RoundLog = {
          roundNumber,
          expression: question.expression,
          correctAnswer: question.answer,
          winnerPlayerId: null,
          winnerName: null,
          pointsAwarded: 0,
          outcome: 'missed',
          reactionMs: buzzReactionMsRef.current,
        };
        setLogs((prev) => [...prev, roundEntry]);
        setPhase('RESULT');
        setActivePlayerId(null);
        setFeedback({
          type: 'timeout',
          message: 'Answer Window Expired',
          detail: `Correct answer: ${question.answer}`,
        });
        scheduleNextRound(1700);
      }
    }
  }, [
    activePlayerId,
    lockedOutIds,
    phase,
    players,
    question.answer,
    question.expression,
    roundNumber,
    scheduleNextRound,
    settings.allowRebound,
    settings.wrongPenalty,
    totalQuestionMs,
  ]);

  // Accurate countdown loop
  useEffect(() => {
    if (isPaused || phase === 'RESULT') return;

    let lastTick = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTick;
      lastTick = now;

      setTimeRemainingMs((prev) => {
        const next = Math.max(0, prev - delta);
        const wholeSec = Math.ceil(next / 1000);
        if (wholeSec !== lastWholeSecondRef.current && wholeSec > 0 && wholeSec <= 3) {
          lastWholeSecondRef.current = wholeSec;
          soundFX.playTick(wholeSec === 1);
        }
        if (next === 0) {
          window.clearInterval(intervalId);
          window.setTimeout(() => handleRoundTimeout(), 0);
        }
        return next;
      });
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [isPaused, phase, handleRoundTimeout]);

  const handleBuzz = useCallback(
    (playerId: string) => {
      if (isPaused || phase !== 'OPEN') return;
      if (lockedOutIds.includes(playerId)) return;

      const playerIndex = players.findIndex((p) => p.id === playerId);
      if (playerIndex === -1) return;

      const reactionMs = Math.max(50, Math.round(performance.now() - questionOpenedAtRef.current));
      buzzReactionMsRef.current = reactionMs;

      soundFX.playBuzz(playerIndex);

      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== playerId) return p;
          return {
            ...p,
            buzzCount: p.buzzCount + 1,
            totalBuzzMs: p.totalBuzzMs + reactionMs,
            fastestBuzzMs: p.fastestBuzzMs === null ? reactionMs : Math.min(p.fastestBuzzMs, reactionMs),
          };
        })
      );

      setActivePlayerId(playerId);
      setPhase('BUZZED');
      setFeedback(null);
      setTypedAnswer('');
      setTimeRemainingMs(totalAnswerMs);
      lastWholeSecondRef.current = settings.answerTimerSec;
    },
    [isPaused, lockedOutIds, phase, players, settings.answerTimerSec, totalAnswerMs]
  );

  const submitAnswerValue = useCallback(
    (numericAnswer: number) => {
      if (isPaused || phase !== 'BUZZED' || !activePlayerId) return;

      const isCorrect = numericAnswer === question.answer;
      const buzzerPlayer = players.find((p) => p.id === activePlayerId);
      if (!buzzerPlayer) return;

      if (isCorrect) {
        soundFX.playCorrect();
        const reactionMs = buzzReactionMsRef.current ?? totalQuestionMs;
        let speedBonus = 0;
        if (settings.speedBonusEnabled && lockedOutIds.length === 0 && reactionMs <= totalQuestionMs * 0.5) {
          speedBonus = 1;
        }
        const earned = settings.pointsPerCorrect + speedBonus;
        const unit = earned === 1 ? 'pt' : 'pts';

        const updatedPlayers = players.map((p) => {
          if (p.id !== activePlayerId) return p;
          return {
            ...p,
            score: p.score + earned,
            correctCount: p.correctCount + 1,
            streak: p.streak + 1,
          };
        });

        const roundEntry: RoundLog = {
          roundNumber,
          expression: question.expression,
          correctAnswer: question.answer,
          winnerPlayerId: activePlayerId,
          winnerName: buzzerPlayer.name,
          pointsAwarded: earned,
          outcome: 'correct',
          reactionMs: buzzReactionMsRef.current,
        };
        const nextLogs = [...logs, roundEntry];
        setPlayers(updatedPlayers);
        setLogs(nextLogs);

        const winner = updatedPlayers.find((p) => p.id === activePlayerId && p.score >= settings.pointCap);
        if (winner) {
          setPhase('RESULT');
          setFeedback({
            type: 'correct',
            message: `${winner.name} wins the match!`,
            detail: `+${earned} ${unit} reached the ${settings.pointCap} pt cap`,
          });
          soundFX.playVictory();
          clearAutoAdvance();
          autoAdvanceTimeoutRef.current = window.setTimeout(() => {
            onMatchComplete(updatedPlayers, nextLogs, winner);
          }, 1100);
          return;
        }

        setPhase('RESULT');
        setFeedback({
          type: 'correct',
          message: `Correct! +${earned} ${unit} for ${buzzerPlayer.name}`,
          detail: speedBonus > 0 ? `Includes +${speedBonus} speed bonus` : `${question.expression} = ${question.answer}`,
        });
        scheduleNextRound(1450);
      } else {
        soundFX.playWrong();
        const penalty = settings.wrongPenalty;
        const updatedPlayers = players.map((p) => {
          if (p.id !== activePlayerId) return p;
          return {
            ...p,
            score: Math.max(0, p.score - penalty),
            wrongCount: p.wrongCount + 1,
            streak: 0,
          };
        });
        setPlayers(updatedPlayers);

        const nextLocked = [...lockedOutIds, activePlayerId];
        const eligibleRemaining = updatedPlayers.filter((p) => !nextLocked.includes(p.id));

        if (settings.allowRebound && eligibleRemaining.length > 0) {
          setLockedOutIds(nextLocked);
          setActivePlayerId(null);
          setTypedAnswer('');
          setPhase('OPEN');
          const reboundMs = Math.min(totalQuestionMs, Math.max(4000, Math.round(totalQuestionMs * 0.6)));
          setTimeRemainingMs(reboundMs);
          lastWholeSecondRef.current = Math.ceil(reboundMs / 1000);
          setFeedback({
            type: 'wrong',
            message: `${buzzerPlayer.name} missed (${numericAnswer})${penalty > 0 ? ` −${penalty} ${penalty === 1 ? 'pt' : 'pts'}` : ''}`,
            detail: 'Rebound open — remaining players can buzz in!',
          });
        } else {
          const roundEntry: RoundLog = {
            roundNumber,
            expression: question.expression,
            correctAnswer: question.answer,
            winnerPlayerId: null,
            winnerName: null,
            pointsAwarded: 0,
            outcome: 'missed',
            reactionMs: buzzReactionMsRef.current,
          };
          setLogs((prev) => [...prev, roundEntry]);
          setPhase('RESULT');
          setActivePlayerId(null);
          setFeedback({
            type: 'wrong',
            message: `Incorrect (${numericAnswer})${penalty > 0 ? ` · −${penalty} ${penalty === 1 ? 'pt' : 'pts'}` : ''}`,
            detail: `Correct answer: ${question.answer}`,
          });
          scheduleNextRound(1650);
        }
      }
    },
    [
      activePlayerId,
      clearAutoAdvance,
      isPaused,
      lockedOutIds,
      logs,
      onMatchComplete,
      phase,
      players,
      question.answer,
      question.expression,
      roundNumber,
      scheduleNextRound,
      settings.allowRebound,
      settings.pointCap,
      settings.pointsPerCorrect,
      settings.speedBonusEnabled,
      settings.wrongPenalty,
      totalQuestionMs,
    ]
  );

  // Global keyboard handler for Buzzers (OPEN), Choice keys 1-4 (BUZZED choice), and Next Round (RESULT)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;

      if (phase === 'OPEN') {
        const matched = players.find((p) => p.keyCode === e.code);
        if (matched && !lockedOutIds.includes(matched.id)) {
          e.preventDefault();
          handleBuzz(matched.id);
        }
        return;
      }

      if (phase === 'BUZZED' && settings.answerMode === 'choice') {
        const keyMap: Record<string, number> = {
          Digit1: 0,
          Numpad1: 0,
          Digit2: 1,
          Numpad2: 1,
          Digit3: 2,
          Numpad3: 2,
          Digit4: 3,
          Numpad4: 3,
        };
        if (e.code in keyMap) {
          const idx = keyMap[e.code];
          const val = question.choices[idx];
          if (val !== undefined) {
            e.preventDefault();
            submitAnswerValue(val);
          }
        }
        return;
      }

      if (phase === 'RESULT' && (e.code === 'Space' || e.code === 'Enter')) {
        const hasWinner = players.some((p) => p.score >= settings.pointCap);
        if (!hasWinner) {
          e.preventDefault();
          advanceToNextRound();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    advanceToNextRound,
    handleBuzz,
    isPaused,
    lockedOutIds,
    phase,
    players,
    question.choices,
    settings.answerMode,
    settings.pointCap,
    submitAnswerValue,
  ]);

  const handleTypedSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (typedAnswer.trim() === '' || typedAnswer.trim() === '-') return;
    const parsed = Number(typedAnswer);
    if (Number.isNaN(parsed)) return;
    submitAnswerValue(parsed);
  };

  const handleKeypadPress = (key: string) => {
    if (phase !== 'BUZZED' || isPaused) return;
    if (key === 'clear') {
      setTypedAnswer('');
    } else if (key === 'back') {
      setTypedAnswer((prev) => prev.slice(0, -1));
    } else if (key === 'neg') {
      setTypedAnswer((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
    } else if (key === 'submit') {
      handleTypedSubmit();
    } else {
      setTypedAnswer((prev) => (prev.length < 10 ? `${prev}${key}` : prev));
    }
  };

  const activePlayer = players.find((p) => p.id === activePlayerId) ?? null;
  const maxMs = phase === 'BUZZED' ? totalAnswerMs : totalQuestionMs;
  const timerRatio = Math.max(0, Math.min(1, timeRemainingMs / maxMs));
  const timerSecondsDisplay = (timeRemainingMs / 1000).toFixed(1);
  const isUrgent = phase !== 'RESULT' && timeRemainingMs <= 3000;

  const buzzerGridCols =
    players.length === 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : players.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : players.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2 lg:grid-cols-4';

  const scoreGridCols =
    players.length === 1
      ? 'grid-cols-1'
      : players.length === 2
        ? 'grid-cols-2'
        : players.length === 3
          ? 'grid-cols-3'
          : 'grid-cols-2 lg:grid-cols-4';

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6">
      {/* Top Arena Metadata & Scoreboard */}
      <section aria-label="Match scoreboard" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono font-bold text-slate-200 tabular-nums">Round {roundNumber}</span>
            <span aria-hidden="true">·</span>
            <span>First to {settings.pointCap} pts</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span>Difficulty Lv. {settings.difficulty.level}/10</span>
              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                {Array.from({ length: 10 }, (_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-1.5 rounded-xs ${
                      idx + 1 <= settings.difficulty.level
                        ? settings.difficulty.level >= 9
                          ? 'bg-rose-500'
                          : settings.difficulty.level >= 7
                            ? 'bg-orange-500'
                            : settings.difficulty.level >= 4
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{settings.answerMode === 'type' ? 'Type Answer' : '4 Choices'}</span>
          </div>

          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#131C2E] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>

        <div className={`grid gap-4 ${scoreGridCols}`}>
          {players.map((player) => {
            const tokens = PLAYER_COLOR_MAP[player.color];
            const progressPct = Math.min(100, Math.round((player.score / settings.pointCap) * 100));
            const isBuzzed = activePlayerId === player.id;
            const isLocked = lockedOutIds.includes(player.id);

            return (
              <div
                key={player.id}
                className={`rounded-xl border bg-[#131C2E] p-4 transition-colors ${
                  isBuzzed
                    ? `${tokens.border} ring-2 ${tokens.ring}`
                    : isLocked
                      ? 'border-white/5 opacity-60'
                      : 'border-white/10'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${tokens.dot}`} />
                      <span className="truncate text-sm font-bold text-white">{player.name}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {isBuzzed
                        ? 'Answering'
                        : isLocked
                          ? 'Locked out'
                          : player.streak >= 2
                            ? `${player.streak} streak`
                            : `Key: ${player.keyLabel}`}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
                      {player.score}
                    </span>
                    <span className="ml-1 font-mono text-xs text-slate-400 tabular-nums">
                      /{settings.pointCap}
                    </span>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B1120]">
                  <div
                    className={`h-full origin-left transition-transform duration-200 ${tokens.progressBar}`}
                    style={{ transform: `scaleX(${progressPct / 100})` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Central Question Stage */}
      <section className="relative rounded-2xl border border-white/10 bg-[#131C2E] p-6 sm:p-8 shadow-xl">
        {/* Timer Strip */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {phase === 'OPEN'
              ? 'Buzz Timer'
              : phase === 'BUZZED'
                ? `${activePlayer?.name ?? 'Player'} Answer Timer`
                : 'Round Complete'}
          </span>

          <div className="flex items-center gap-2">
            {isUrgent && (
              <span className="text-xs font-bold text-rose-400">Hurry</span>
            )}
            <span
              className={`font-mono text-2xl font-extrabold tabular-nums ${
                phase === 'RESULT'
                  ? 'text-slate-400'
                  : isUrgent
                    ? 'text-rose-400'
                    : phase === 'BUZZED'
                      ? 'text-sky-400'
                      : 'text-amber-400'
              }`}
            >
              {phase === 'RESULT' ? '0.0s' : `${timerSecondsDisplay}s`}
            </span>
          </div>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#0B1120]">
          <div
            className={`h-full origin-left transition-colors ${
              phase === 'RESULT'
                ? 'bg-slate-600'
                : isUrgent
                  ? 'bg-rose-500'
                  : phase === 'BUZZED'
                    ? 'bg-sky-400'
                    : 'bg-amber-400'
            }`}
            style={{ transform: `scaleX(${phase === 'RESULT' ? 0 : timerRatio})` }}
          />
        </div>

        {/* Equation Display */}
        <div className="my-8 flex flex-col items-center justify-center text-center">
          <div className="font-mono text-4xl font-extrabold tracking-tight text-white sm:text-6xl tabular-nums">
            {question.expression} <span className="text-amber-400">=</span>{' '}
            <span className="text-slate-400">
              {phase === 'RESULT' ? question.answer : '?'}
            </span>
          </div>

          {feedback && (
            <div
              className={`mt-5 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                feedback.type === 'correct'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {feedback.type === 'correct' ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <X className="h-4 w-4 shrink-0" />
              )}
              <span>
                {feedback.message} — <span className="text-slate-200">{feedback.detail}</span>
              </span>
            </div>
          )}

          {phase === 'OPEN' && !feedback && (
            <p className="mt-4 text-sm text-slate-400">
              Press your buzzer button or keyboard key before the timer runs out.
            </p>
          )}
        </div>

        {/* Answer Input Area (only active when a player has buzzed in) */}
        {phase === 'BUZZED' && activePlayer && (
          <div className="mx-auto max-w-xl border-t border-white/10 pt-6">
            <div className="mb-4 text-center text-sm font-bold text-white">
              <span className={PLAYER_COLOR_MAP[activePlayer.color].text}>{activePlayer.name}</span>{' '}
              buzzed in — enter your answer:
            </div>

            {settings.answerMode === 'type' ? (
              <div className="space-y-4">
                <form onSubmit={handleTypedSubmit} className="flex gap-3">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="numeric"
                    value={typedAnswer}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^-?\d*$/.test(val)) {
                        setTypedAnswer(val);
                      }
                    }}
                    placeholder="Type answer..."
                    aria-label="Type your math answer"
                    className="flex-1 rounded-xl border border-white/20 bg-[#0B1120] px-4 py-3 text-center font-mono text-2xl font-extrabold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Submit
                  </button>
                </form>

                {/* On-screen Quick Keypad for Touch/Mouse */}
                <div className="grid grid-cols-6 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeypadPress(digit)}
                      className="rounded-lg border border-white/10 bg-[#0B1120] py-2.5 font-mono text-base font-bold text-white hover:bg-white/10 active:translate-y-0.5 transition-all"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleKeypadPress('neg')}
                    className="rounded-lg border border-white/10 bg-[#0B1120] py-2.5 font-mono text-base font-bold text-slate-300 hover:bg-white/10 transition-colors"
                    title="Toggle negative sign"
                  >
                    ±
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadPress('back')}
                    className="rounded-lg border border-white/10 bg-[#0B1120] py-2.5 text-xs font-bold text-slate-300 hover:bg-white/10 transition-colors"
                  >
                    Del
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {question.choices.map((choice, idx) => (
                  <button
                    key={`${question.id}-choice-${idx}`}
                    type="button"
                    onClick={() => submitAnswerValue(choice)}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-[#0B1120] px-5 py-4 font-mono text-xl font-extrabold text-white hover:border-amber-400 hover:bg-amber-400/10 active:translate-y-0.5 transition-all"
                  >
                    <span className="text-xs font-bold text-slate-400">[{idx + 1}]</span>
                    <span className="tabular-nums">{choice}</span>
                    <span className="w-5" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {phase === 'RESULT' && !players.some((p) => p.score >= settings.pointCap) && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={advanceToNextRound}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B1120] px-5 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
            >
              <span>Next Question</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Pause Overlay */}
        {isPaused && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl bg-[#0B1120]/95 p-6 backdrop-blur-sm">
            <h2 className="text-2xl font-extrabold text-white">Match Paused</h2>
            <p className="mt-1 text-sm text-slate-400">The current question is hidden while paused.</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume Match</span>
              </button>
              <button
                type="button"
                onClick={onRestartMatch}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#131C2E] px-5 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart Match</span>
              </button>
              <button
                type="button"
                onClick={onExitToSetup}
                className="rounded-xl border border-white/15 bg-transparent px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
              >
                Back to Setup
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Tactile Buzzer Deck */}
      <section aria-label="Player buzzers">
        <div className={`grid gap-4 ${buzzerGridCols}`}>
          {players.map((player) => {
            const tokens = PLAYER_COLOR_MAP[player.color];
            const isBuzzed = activePlayerId === player.id;
            const isLocked = lockedOutIds.includes(player.id);
            const canBuzz = phase === 'OPEN' && !isLocked && !isPaused;

            const statusLabel = isBuzzed
              ? 'BUZZED IN'
              : isLocked
                ? 'LOCKED OUT'
                : phase === 'OPEN'
                  ? 'PRESS TO BUZZ'
                  : 'WAIT';

            return (
              <button
                key={player.id}
                type="button"
                disabled={!canBuzz}
                onClick={() => handleBuzz(player.id)}
                className={`group relative flex flex-col items-center justify-center rounded-2xl px-5 py-6 text-center transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  canBuzz
                    ? `${tokens.buzzerBg} ${tokens.buzzerHover} ${tokens.buzzerShadow} text-white active:translate-y-1 active:shadow-none`
                    : isBuzzed
                      ? `${tokens.surface} border-2 ${tokens.border} text-white`
                      : 'border border-white/10 bg-[#131C2E]/70 text-slate-500 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold tracking-tight">{player.name}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                      canBuzz
                        ? 'bg-black/25 text-white'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {player.keyLabel}
                  </span>
                </div>
                <span className="mt-1.5 font-mono text-xs font-bold tracking-wider opacity-90">
                  {statusLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
