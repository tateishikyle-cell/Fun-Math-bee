import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const socket = io();

type Question = {
  text: string;
  answer: number;
};

function generateQuestion(): Question {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * 12) + 2;
  let b = Math.floor(Math.random() * 12) + 2;

  if (op === '-') {
    if (a < b) [a, b] = [b, a];
    return { text: `${a} - ${b}`, answer: a - b };
  }
  if (op === '×') {
    return { text: `${a} × ${b}`, answer: a * b };
  }
  return { text: `${a} + ${b}`, answer: a + b };
}

export default function App() {
  const [screen, setScreen] = useState<'lobby' | 'waiting' | 'playing' | 'gameover'>('lobby');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [opponentConnected, setOpponentConnected] = useState(false);

  const [myScore, setMyScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [question, setQuestion] = useState<Question>(generateQuestion());
  const [inputAnswer, setInputAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    socket.on('player-joined', () => {
      setOpponentConnected(true);
      // Share our name when someone joins
      socket.emit('room-message', {
        roomId: roomCode,
        data: { type: 'intro', name: playerName || 'Player 1' },
      });
    });

    socket.on('room-message', ({ data }) => {
      if (data.type === 'intro') {
        setOpponentName(data.name);
        setOpponentConnected(true);
      } else if (data.type === 'start-game') {
        startMatch();
      } else if (data.type === 'score-update') {
        setOpponentScore(data.score);
      }
    });

    return () => {
      socket.off('player-joined');
      socket.off('room-message');
    };
  }, [roomCode, playerName]);

  // Game countdown timer
  useEffect(() => {
    if (screen !== 'playing') return;
    if (timeLeft <= 0) {
      setScreen('gameover');
      return;
    }
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [screen, timeLeft]);

  const createRoom = () => {
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    setRoomCode(code);
    socket.emit('join-room', code);
    setScreen('waiting');
  };

  const joinRoom = () => {
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) return;
    setRoomCode(cleanCode);
    socket.emit('join-room', cleanCode);
    socket.emit('room-message', {
      roomId: cleanCode,
      data: { type: 'intro', name: playerName || 'Player 2' },
    });
    setOpponentConnected(true);
    setScreen('waiting');
  };

  const handleStartForEveryone = () => {
    socket.emit('room-message', {
      roomId: roomCode,
      data: { type: 'start-game' },
    });
    startMatch();
  };

  const startMatch = () => {
    setMyScore(0);
    setOpponentScore(0);
    setTimeLeft(60);
    setQuestion(generateQuestion());
    setInputAnswer('');
    setScreen('playing');
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleAnswerChange = (val: string) => {
    setInputAnswer(val);
    if (parseInt(val, 10) === question.answer) {
      const nextScore = myScore + 10;
      setMyScore(nextScore);
      setInputAnswer('');
      setQuestion(generateQuestion());
      socket.emit('room-message', {
        roomId: roomCode,
        data: { type: 'score-update', score: nextScore },
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full bg-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700">
        <h1 className="text-3xl font-extrabold text-center text-yellow-400 mb-2">
          ⚡ BlitzMath Bee
        </h1>
        <p className="text-slate-400 text-center text-sm mb-6">
          Real-time multiplayer math showdown
        </p>

        {/* LOBBY SCREEN */}
        {screen === 'lobby' && (
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Your Nickname"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full p-3 rounded-lg bg-slate-700 border border-slate-600 focus:outline-none focus:border-yellow-400"
            />

            <button
              onClick={createRoom}
              className="w-full py-3 rounded-lg bg-yellow-400 text-slate-900 font-bold hover:bg-yellow-300 transition"
            >
              Create New Room
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-600"></div>
              <span className="flex-shrink mx-3 text-slate-400 text-xs uppercase">Or Join Room</span>
              <div className="flex-grow border-t border-slate-600"></div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Room Code (e.g. A7K2)"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={6}
                className="flex-1 p-3 rounded-lg bg-slate-700 border border-slate-600 uppercase tracking-widest focus:outline-none focus:border-yellow-400"
              />
              <button
                onClick={joinRoom}
                className="px-6 py-3 rounded-lg bg-blue-600 font-bold hover:bg-blue-500 transition"
              >
                Join
              </button>
            </div>
          </div>
        )}

        {/* WAITING ROOM SCREEN */}
        {screen === 'waiting' && (
          <div className="text-center space-y-6">
            <div className="bg-slate-700/60 p-4 rounded-xl border border-slate-600">
              <p className="text-xs text-slate-400 uppercase mb-1">Share This Room Code</p>
              <p className="text-4xl font-mono font-black tracking-widest text-yellow-400">
                {roomCode}
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <p className="text-emerald-400 font-semibold">
                ✓ {playerName || 'You'} (Ready)
              </p>
              <p className={opponentConnected ? 'text-emerald-400 font-semibold' : 'text-slate-400 animate-pulse'}>
                {opponentConnected ? `✓ ${opponentName} (Joined!)` : '⏳ Waiting for another player to join...'}
              </p>
            </div>

            <button
              onClick={handleStartForEveryone}
              className="w-full py-3 rounded-lg bg-emerald-500 text-slate-900 font-bold hover:bg-emerald-400 transition"
            >
              Start Match
            </button>
          </div>
        )}

        {/* ACTIVE GAME SCREEN */}
        {screen === 'playing' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-slate-700/60 p-3 rounded-xl">
              <div>
                <p className="text-xs text-slate-400">{playerName || 'You'}</p>
                <p className="text-2xl font-bold text-yellow-400">{myScore}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-slate-400">TIME</p>
                <p className={`text-2xl font-mono font-bold ${timeLeft <= 10 ? 'text-red-400' : 'text-white'}`}>
                  {timeLeft}s
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">{opponentName}</p>
                <p className="text-2xl font-bold text-blue-400">{opponentScore}</p>
              </div>
            </div>

            <div className="text-center py-6 bg-slate-900/50 rounded-xl border border-slate-700">
              <p className="text-5xl font-black tracking-wide mb-4">{question.text}</p>
              <input
                ref={inputRef}
                type="number"
                value={inputAnswer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="?"
                className="w-36 text-center text-3xl font-bold p-2 rounded-lg bg-slate-700 border-2 border-yellow-400 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* GAME OVER SCREEN */}
        {screen === 'gameover' && (
          <div className="text-center space-y-6">
            <h2 className="text-2xl font-bold text-yellow-400">
              {myScore > opponentScore
                ? '🏆 You Won!'
                : myScore < opponentScore
                ? `${opponentName} Won!`
                : "🤝 It's a Tie!"}
            </h2>

            <div className="flex justify-around bg-slate-700/60 p-4 rounded-xl">
              <div>
                <p className="text-sm text-slate-400">{playerName || 'You'}</p>
                <p className="text-3xl font-bold text-yellow-400">{myScore}</p>
              </div>
              <div>
                <p className="text-sm text-slate-400">{opponentName}</p>
                <p className="text-3xl font-bold text-blue-400">{opponentScore}</p>
              </div>
            </div>

            <button
              onClick={handleStartForEveryone}
              className="w-full py-3 rounded-lg bg-yellow-400 text-slate-900 font-bold hover:bg-yellow-300 transition"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
