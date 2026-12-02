import { useState } from 'react';
import { GameArena } from './components/GameArena';
import { GameOverScreen } from './components/GameOverScreen';
import { Header } from './components/Header';
import { RulesModal } from './components/RulesModal';
import { SetupScreen } from './components/SetupScreen';
import {
  GameScreen,
  MatchSettings,
  PlayerConfig,
  PlayerState,
  RoundLog,
} from './types/game';
import { DIFFICULTY_PRESETS } from './utils/mathGenerator';
import { DEFAULT_PLAYERS_TEMPLATE } from './utils/playerTheme';
import { soundFX } from './utils/sound';

const INITIAL_SETTINGS: MatchSettings = {
  questionTimerSec: 10,
  answerTimerSec: 6,
  startingScore: 1,
  pointCap: 50,
  pointsPerCorrect: 1,
  speedBonusEnabled: false,
  wrongPenalty: 0,
  allowRebound: true,
  answerMode: 'type',
  difficulty: {
    ...DIFFICULTY_PRESETS.easy,
  },
};

function createInitialPlayerStates(configs: PlayerConfig[], startingScore: number): PlayerState[] {
  return configs.map((c, idx) => ({
    ...c,
    name: c.name.trim() || `Player ${idx + 1}`,
    score: startingScore,
    correctCount: 0,
    wrongCount: 0,
    buzzCount: 0,
    fastestBuzzMs: null,
    totalBuzzMs: 0,
    streak: 0,
  }));
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('SETUP');
  const [playersConfig, setPlayersConfig] = useState<PlayerConfig[]>(
    DEFAULT_PLAYERS_TEMPLATE.slice(0, 2)
  );
  const [settings, setSettings] = useState<MatchSettings>(INITIAL_SETTINGS);
  const [matchKey, setMatchKey] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);

  const [finalPlayers, setFinalPlayers] = useState<PlayerState[]>([]);
  const [finalLogs, setFinalLogs] = useState<RoundLog[]>([]);
  const [winner, setWinner] = useState<PlayerState | null>(null);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundFX.setMuted(next);
  };

  const startNewMatch = () => {
    setMatchKey((prev) => prev + 1);
    setIsPaused(false);
    setFinalPlayers([]);
    setFinalLogs([]);
    setWinner(null);
    setScreen('PLAYING');
  };

  const handlePrimaryHeaderAction = () => {
    if (screen === 'SETUP' || screen === 'GAME_OVER') {
      startNewMatch();
    } else {
      setIsPaused((prev) => !prev);
    }
  };

  const handleMatchComplete = (
    completedPlayers: PlayerState[],
    completedLogs: RoundLog[],
    matchWinner: PlayerState
  ) => {
    setFinalPlayers(completedPlayers);
    setFinalLogs(completedLogs);
    setWinner(matchWinner);
    setIsPaused(false);
    setScreen('GAME_OVER');
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <Header
        screen={screen}
        isPaused={isPaused}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onOpenRules={() => setIsRulesOpen(true)}
        onGoSetup={() => {
          setIsPaused(false);
          setScreen('SETUP');
        }}
        onPrimaryAction={handlePrimaryHeaderAction}
      />

      {screen === 'SETUP' && (
        <SetupScreen
          players={playersConfig}
          settings={settings}
          onUpdatePlayers={setPlayersConfig}
          onUpdateSettings={setSettings}
          onStartMatch={startNewMatch}
        />
      )}

      {screen === 'PLAYING' && (
        <GameArena
          key={matchKey}
          initialPlayers={createInitialPlayerStates(playersConfig, settings.startingScore)}
          settings={settings}
          isPaused={isPaused}
          onTogglePause={() => setIsPaused((prev) => !prev)}
          onExitToSetup={() => {
            setIsPaused(false);
            setScreen('SETUP');
          }}
          onRestartMatch={startNewMatch}
          onMatchComplete={handleMatchComplete}
        />
      )}

      {screen === 'GAME_OVER' && winner && (
        <GameOverScreen
          players={finalPlayers}
          logs={finalLogs}
          winner={winner}
          settings={settings}
          onPlayAgain={startNewMatch}
          onBackToSetup={() => setScreen('SETUP')}
        />
      )}

      <RulesModal isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} />
    </div>
  );
}
