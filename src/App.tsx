import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  Check,
  Copy,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DifficultyAndTopicsPanel } from './components/DifficultyAndTopicsPanel';
import { PostMatchReview } from './components/PostMatchReview';
import {
  MathOperation,
  MathQuestion,
  QuestionReviewItem,
  RoomSettings,
  RoomState,
} from './types/game';
import {
  buildRoomSettingsFromLevel,
  generateQuestion,
  OPERATION_CATALOG,
} from './utils/mathGenerator';
import { soundFX } from './utils/sound';

type Screen = 'lobby' | 'waiting' | 'playing' | 'gameover';

const INITIAL_ROOM_SETTINGS: RoomSettings = buildRoomSettingsFromLevel(4, {
  durationSec: 60,
});

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  if (!socketRef.current) {
    socketRef.current = io();
  }

  const [screen, setScreen] = useState<Screen>('lobby');
  const [isSolo, setIsSolo] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [localSettings, setLocalSettings] = useState<RoomSettings>(INITIAL_ROOM_SETTINGS);

  const [myScore, setMyScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(60);

  const [question, setQuestion] = useState<MathQuestion>(() =>
    generateQuestion(INITIAL_ROOM_SETTINGS)
  );
  const [questionNumber, setQuestionNumber] = useState(1);
  const [inputAnswer, setInputAnswer] = useState('');
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const [reviewItems, setReviewItems] = useState<QuestionReviewItem[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const questionStartedAtRef = useRef<number>(Date.now());
  const prevStatusRef = useRef<string | null>(null);
  const lastSoundSecRef = useRef<number>(-1);

  const activeSettings = !isSolo && roomState ? roomState.settings : localSettings;

  const beginLocalMatchState = useCallback((settingsToUse: RoomSettings, targetEndsAt: number) => {
    setMyScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setQuestionNumber(1);
    setReviewItems([]);
    setInputAnswer('');
    setWrongFlash(null);
    setQuestion(generateQuestion(settingsToUse));
    questionStartedAtRef.current = Date.now();
    lastSoundSecRef.current = -1;
    setEndsAt(targetEndsAt);
    setTimeLeft(Math.max(0, Math.ceil((targetEndsAt - Date.now()) / 1000)));
    setScreen('playing');
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  // Socket listeners
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleRoomState = (nextRoom: RoomState) => {
      setRoomError(null);
      setIsSolo(false);
      setRoomState(nextRoom);
      setLocalSettings(nextRoom.settings);

      const prevStatus = prevStatusRef.current;
      prevStatusRef.current = nextRoom.status;

      if (nextRoom.status === 'waiting') {
        setEndsAt(null);
        setScreen('waiting');
      } else if (nextRoom.status === 'playing') {
        if (prevStatus !== 'playing' && nextRoom.endsAt) {
          beginLocalMatchState(nextRoom.settings, nextRoom.endsAt);
        } else if (nextRoom.endsAt) {
          setEndsAt(nextRoom.endsAt);
        }
      } else if (nextRoom.status === 'gameover') {
        setEndsAt(null);
        setScreen('gameover');
        if (prevStatus === 'playing') {
          soundFX.playVictory();
        }
      }
    };

    const handleRoomError = (payload: { message?: string }) => {
      setRoomError(payload.message || 'Unable to join room.');
    };

    socket.on('room:state', handleRoomState);
    socket.on('room:error', handleRoomError);

    return () => {
      socket.off('room:state', handleRoomState);
      socket.off('room:error', handleRoomError);
    };
  }, [beginLocalMatchState]);

  // Countdown timer synced to endsAt
  useEffect(() => {
    if (screen !== 'playing' || !endsAt) return;

    const updateTick = () => {
      const remainingMs = Math.max(0, endsAt - Date.now());
      const sec = Math.ceil(remainingMs / 1000);
      setTimeLeft(sec);

      if (sec > 0 && sec <= 5 && sec !== lastSoundSecRef.current) {
        lastSoundSecRef.current = sec;
        soundFX.playTick(sec <= 2);
      }

      if (remainingMs <= 0 && isSolo) {
        soundFX.playVictory();
        setScreen('gameover');
      }
    };

    updateTick();
    const intervalId = window.setInterval(updateTick, 150);
    return () => window.clearInterval(intervalId);
  }, [screen, endsAt, isSolo]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundFX.setMuted(next);
  };

  const handleCreateRoom = () => {
    setRoomError(null);
    prevStatusRef.current = null;
    socketRef.current?.emit('room:create', {
      playerName: playerName.trim() || 'Player 1',
      settings: localSettings,
    });
  };

  const handleJoinRoom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setRoomError('Enter a room code to join.');
      return;
    }
    setRoomError(null);
    prevStatusRef.current = null;
    socketRef.current?.emit('room:join', {
      roomId: cleanCode,
      playerName: playerName.trim() || 'Player 2',
    });
  };

  const handleEnterSoloSetup = () => {
    setRoomError(null);
    setRoomState(null);
    prevStatusRef.current = null;
    setIsSolo(true);
    setScreen('waiting');
  };

  const handleSettingsChange = (nextSettings: RoomSettings) => {
    setLocalSettings(nextSettings);
    if (!isSolo && roomState) {
      setRoomState({ ...roomState, settings: nextSettings });
      socketRef.current?.emit('room:update-settings', {
        roomId: roomState.roomId,
        settings: nextSettings,
      });
    }
  };

  const handleStartMatch = () => {
    if (isSolo) {
      const targetEnd = Date.now() + localSettings.durationSec * 1000;
      beginLocalMatchState(localSettings, targetEnd);
      return;
    }
    if (roomState) {
      socketRef.current?.emit('room:start', { roomId: roomState.roomId });
    }
  };

  const handleReturnToWaiting = () => {
    if (isSolo) {
      setScreen('waiting');
      return;
    }
    if (roomState) {
      socketRef.current?.emit('room:return-lobby', { roomId: roomState.roomId });
    }
  };

  const handleLeaveToLobby = () => {
    if (!isSolo && roomState) {
      socketRef.current?.emit('room:leave');
    }
    prevStatusRef.current = null;
    setRoomState(null);
    setIsSolo(false);
    setRoomError(null);
    setScreen('lobby');
  };

  const handleCopyRoomCode = async () => {
    if (!roomState?.roomId) return;
    try {
      await navigator.clipboard.writeText(roomState.roomId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const recordAnswerAndAdvance = (
    status: 'correct' | 'wrong' | 'skipped',
    userVal: number | null
  ) => {
    const elapsedMs = Math.max(150, Date.now() - questionStartedAtRef.current);
    const entry: QuestionReviewItem = {
      id: `${question.id}-${Date.now()}`,
      questionNumber,
      expression: question.expression,
      shortSummary: question.shortSummary,
      unit: question.unit,
      operation: question.operation,
      correctAnswer: question.answer,
      userAnswer: userVal,
      status,
      timeMs: elapsedMs,
    };

    setReviewItems((prev) => [...prev, entry]);

    if (status === 'correct') {
      soundFX.playCorrect();
      const nextScore = myScore + 1;
      const nextCorrect = correctCount + 1;
      const nextStreak = streak + 1;
      setMyScore(nextScore);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setInputAnswer('');
      setWrongFlash(null);
      setQuestionNumber((n) => n + 1);
      setQuestion(generateQuestion(activeSettings));
      questionStartedAtRef.current = Date.now();

      if (!isSolo && roomState) {
        socketRef.current?.emit('room:score', {
          roomId: roomState.roomId,
          score: nextScore,
          correctCount: nextCorrect,
          wrongCount,
          streak: nextStreak,
        });
      }
    } else if (status === 'skipped') {
      setStreak(0);
      setInputAnswer('');
      setWrongFlash(null);
      setQuestionNumber((n) => n + 1);
      setQuestion(generateQuestion(activeSettings));
      questionStartedAtRef.current = Date.now();
      inputRef.current?.focus();

      if (!isSolo && roomState) {
        socketRef.current?.emit('room:score', {
          roomId: roomState.roomId,
          score: myScore,
          correctCount,
          wrongCount,
          streak: 0,
        });
      }
    } else {
      soundFX.playWrong();
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      setStreak(0);
      setWrongFlash(`${userVal} is not right — try again or skip`);
      setInputAnswer('');
      inputRef.current?.focus();

      if (!isSolo && roomState) {
        socketRef.current?.emit('room:score', {
          roomId: roomState.roomId,
          score: myScore,
          correctCount,
          wrongCount: nextWrong,
          streak: 0,
        });
      }
    }
  };

  const handleAnswerInput = (val: string) => {
    if (!/^-?\d*$/.test(val)) return;
    setInputAnswer(val);
    setWrongFlash(null);

    if (val === '' || val === '-') return;
    const parsed = Number(val);
    if (!Number.isNaN(parsed) && parsed === question.answer) {
      recordAnswerAndAdvance('correct', parsed);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputAnswer.trim();
    if (trimmed === '' || trimmed === '-') return;
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) return;

    if (parsed === question.answer) {
      recordAnswerAndAdvance('correct', parsed);
    } else {
      recordAnswerAndAdvance('wrong', parsed);
    }
  };

  const handlePracticeMissedTopics = (missedOps: MathOperation[]) => {
    const updated: RoomSettings = {
      ...activeSettings,
      preset: 'custom',
      operations: missedOps,
    };
    handleSettingsChange(updated);
    if (isSolo) {
      const targetEnd = Date.now() + updated.durationSec * 1000;
      beginLocalMatchState(updated, targetEnd);
    } else if (roomState) {
      socketRef.current?.emit('room:return-lobby', { roomId: roomState.roomId });
    }
  };

  const currentTopicMeta = OPERATION_CATALOG.find((t) => t.id === question.operation);
  const mySocketId = socketRef.current?.id;
  const sortedRoomPlayers = roomState
    ? [...roomState.players].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.correctCount - a.correctCount;
      })
    : [];

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Top 3-Zone Bar */}
      <header className="w-full border-b border-white/10 bg-[#0B1120]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={handleLeaveToLobby}
            className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
          >
            BlitzMath Bee
          </button>

          <nav aria-label="Primary" className="flex items-center gap-6 text-sm font-medium text-slate-300">
            {screen !== 'lobby' && (
              <button
                type="button"
                onClick={handleLeaveToLobby}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Lobby
              </button>
            )}
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{isMuted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </nav>

          <div className="shrink-0">
            {screen === 'lobby' ? (
              <button
                type="button"
                onClick={handleEnterSoloSetup}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                Solo Practice
              </button>
            ) : screen === 'waiting' ? (
              <button
                type="button"
                onClick={handleStartMatch}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                Start Match
              </button>
            ) : screen === 'playing' ? (
              <button
                type="button"
                onClick={handleReturnToWaiting}
                className="rounded-lg border border-white/15 bg-[#131C2E] px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                End Round
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartMatch}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                Play Again
              </button>
            )}
          </div>
        </div>
      </header>

      {/* LOBBY SCREEN */}
      {screen === 'lobby' && (
        <main className="mx-auto max-w-6xl px-6 py-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#131C2E] p-6 sm:p-8 space-y-6">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-white text-balance">
                  Real-Time Math Bee
                </h1>
                <p className="mt-2 text-sm text-slate-400">
                  Race friends in live multiplayer rooms or practice solo. Set your difficulty bar and pick the exact math topics you want to review.
                </p>
              </div>

              <div>
                <label htmlFor="nickname-input" className="block text-xs font-semibold text-slate-300 mb-2">
                  Your Nickname
                </label>
                <input
                  id="nickname-input"
                  type="text"
                  maxLength={20}
                  placeholder="Enter your name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0B1120] px-4 py-3 text-sm font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {roomError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300">
                  {roomError}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors"
                >
                  <Users className="h-4 w-4" />
                  <span>Create Multiplayer Room</span>
                </button>

                <button
                  type="button"
                  onClick={handleEnterSoloSetup}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0B1120] py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors"
                >
                  <Play className="h-4 w-4" />
                  <span>Practice Solo</span>
                </button>
              </div>

              <div className="border-t border-white/10 pt-5">
                <form onSubmit={handleJoinRoom} className="space-y-2.5">
                  <label htmlFor="room-code-input" className="block text-xs font-semibold text-slate-300">
                    Join Existing Room
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="room-code-input"
                      type="text"
                      placeholder="Code (e.g. A7K2)"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      maxLength={6}
                      className="flex-1 rounded-xl border border-white/15 bg-[#0B1120] px-4 py-3 font-mono text-sm font-bold uppercase tracking-widest text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-sky-500 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      Join
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="lg:col-span-7">
              <DifficultyAndTopicsPanel
                settings={localSettings}
                onChange={handleSettingsChange}
              />
            </div>
          </div>
        </main>
      )}

      {/* WAITING ROOM / MATCH SETUP SCREEN */}
      {screen === 'waiting' && (
        <main className="mx-auto max-w-6xl px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                {isSolo ? 'Solo Review Setup' : 'Multiplayer Room Lobby'}
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                {isSolo
                  ? 'Set your difficulty bar and choose which topics you want to review.'
                  : 'Changes to difficulty and review topics sync live for everyone in the room.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleStartMatch}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-7 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Start Match</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {!isSolo && roomState && (
              <aside className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#131C2E] p-6 space-y-5">
                <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4 text-center">
                  <span className="block text-xs font-medium text-slate-400">Share Room Code</span>
                  <div className="mt-2 flex items-center justify-center gap-3">
                    <span className="font-mono text-4xl font-extrabold tracking-widest text-amber-400">
                      {roomState.roomId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyRoomCode}
                      aria-label="Copy room code"
                      className="rounded-lg border border-white/15 p-2 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                    >
                      {copiedCode ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-3">
                    <span>Players in Room ({roomState.players.length})</span>
                    <span>1 pt / correct</span>
                  </div>
                  <div className="divide-y divide-white/10">
                    {roomState.players.map((p) => {
                      const isMe = p.id === mySocketId;
                      return (
                        <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                          <span className="font-bold text-white truncate">
                            {p.name} {isMe ? '(You)' : ''}
                          </span>
                          <span className="text-xs font-semibold text-emerald-400 shrink-0">
                            {p.isHost ? 'Host · Ready' : 'Ready'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {roomState.players.length < 2 && (
                    <p className="mt-3 text-xs text-slate-400">
                      Waiting for another player to join with code <span className="font-mono font-bold text-white">{roomState.roomId}</span>, or start now to play solo.
                    </p>
                  )}
                </div>
              </aside>
            )}

            <div className={!isSolo && roomState ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <DifficultyAndTopicsPanel
                settings={activeSettings}
                onChange={handleSettingsChange}
              />
            </div>
          </div>
        </main>
      )}

      {/* ACTIVE GAME SCREEN */}
      {screen === 'playing' && (
        <main className="mx-auto max-w-4xl px-6 py-8 space-y-6">
          {/* HUD & Difficulty Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-slate-400">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono font-bold text-white tabular-nums">
                Q{questionNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span>Difficulty Lv. {activeSettings.level}/10</span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-1.5 rounded-xs ${
                        idx + 1 <= activeSettings.level
                          ? activeSettings.level >= 9
                            ? 'bg-rose-500'
                            : activeSettings.level >= 7
                              ? 'bg-orange-500'
                              : activeSettings.level >= 4
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSettings.operations.length} review topic{activeSettings.operations.length === 1 ? '' : 's'}</span>
            </div>

            <div className="font-mono text-sm font-extrabold tabular-nums">
              <span className={timeLeft <= 10 ? 'text-rose-400' : 'text-amber-400'}>
                {timeLeft}s remaining
              </span>
            </div>
          </div>

          {/* Scoreboard Strip */}
          {!isSolo && roomState ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {sortedRoomPlayers.map((p) => {
                const isMe = p.id === mySocketId;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 ${
                      isMe
                        ? 'border-amber-400/50 bg-amber-400/10'
                        : 'border-white/10 bg-[#131C2E]'
                    }`}
                  >
                    <div className="truncate text-xs font-semibold text-slate-400">
                      {p.name} {isMe ? '(You)' : ''}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
                        {p.score}
                      </span>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {p.streak >= 2 ? `${p.streak} streak` : `${p.correctCount} right`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 rounded-xl border border-white/10 bg-[#131C2E] p-4 text-center">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                  {myScore}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Streak</div>
                <div className="font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {streak}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Time</div>
                <div
                  className={`font-mono text-2xl font-extrabold tabular-nums ${
                    timeLeft <= 10 ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {timeLeft}s
                </div>
              </div>
            </div>
          )}

          {/* Question Arena Card */}
          <section className="rounded-2xl border border-white/10 bg-[#131C2E] p-6 sm:p-10 text-center">
            <div className="text-xs font-bold tracking-wider uppercase text-amber-400">
              {currentTopicMeta?.label ?? 'Arithmetic'}
            </div>

            {question.promptType === 'word' ? (
              <p className="mx-auto mt-4 max-w-2xl text-lg font-semibold leading-relaxed text-slate-100 sm:text-xl">
                {question.expression}
              </p>
            ) : (
              <div className="mt-4 font-mono text-4xl font-extrabold tracking-tight text-white sm:text-6xl tabular-nums">
                {question.expression}
              </div>
            )}

            <form
              onSubmit={handleManualSubmit}
              className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
            >
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                value={inputAnswer}
                onChange={(e) => handleAnswerInput(e.target.value)}
                placeholder="Answer"
                aria-label="Enter answer"
                className={`flex-1 rounded-xl border-2 bg-[#0B1120] px-4 py-3.5 text-center font-mono text-3xl font-extrabold text-white placeholder-slate-600 focus:outline-none ${
                  wrongFlash
                    ? 'border-rose-500'
                    : 'border-white/20 focus:border-amber-400'
                }`}
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                Check
              </button>
              <button
                type="button"
                onClick={() => recordAnswerAndAdvance('skipped', null)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B1120] px-4 py-3.5 text-sm font-bold text-slate-300 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <SkipForward className="h-4 w-4" />
                <span>Skip</span>
              </button>
            </form>

            {question.unit && (
              <p className="mt-3 text-xs font-medium text-slate-400">
                Enter number in <span className="font-semibold text-slate-200">{question.unit}</span>
              </p>
            )}

            {wrongFlash && (
              <p className="mt-2 text-xs font-semibold text-rose-400">{wrongFlash}</p>
            )}
          </section>
        </main>
      )}

      {/* GAME OVER & REVIEW SCREEN */}
      {screen === 'gameover' && (
        <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
          <section className="rounded-2xl border border-white/10 bg-[#131C2E] p-8 text-center">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/15 text-amber-400">
              <Trophy className="h-7 w-7" />
            </div>

            {!isSolo && sortedRoomPlayers.length > 0 ? (
              <>
                <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">
                  {sortedRoomPlayers.length > 1 &&
                  sortedRoomPlayers[0].score === sortedRoomPlayers[1].score
                    ? "It's a Tie!"
                    : `${sortedRoomPlayers[0].name} Wins!`}
                </h1>
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                  {sortedRoomPlayers.map((p, idx) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-white/10 bg-[#0B1120] p-4 text-left"
                    >
                      <div className="text-xs font-bold text-slate-400">
                        #{idx + 1} · {p.name}
                      </div>
                      <div className="mt-1 font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                        {p.score} {p.score === 1 ? 'pt' : 'pts'}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400 tabular-nums">
                        {p.correctCount} right · {p.wrongCount} wrong
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">
                  Round Complete
                </h1>
                <p className="mt-2 text-base text-slate-400">
                  You scored{' '}
                  <span className="font-mono font-bold text-amber-400 tabular-nums">
                    {myScore}
                  </span>{' '}
                  {myScore === 1 ? 'point' : 'points'} in {activeSettings.durationSec} seconds.
                </p>
              </>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStartMatch}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={handleReturnToWaiting}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B1120] px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Change Difficulty & Review Topics</span>
              </button>
            </div>
          </section>

          <PostMatchReview
            items={reviewItems}
            onPracticeMissedTopics={handlePracticeMissedTopics}
          />
        </main>
      )}
    </div>
  );
}
