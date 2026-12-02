export type MathOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'square' | 'mixed';

export type DifficultyPreset = 'easy' | 'medium' | 'hard' | 'extreme' | 'custom';

export type AnswerMode = 'type' | 'choice';

export type PlayerColor = 'crimson' | 'sky' | 'amber' | 'emerald';

export interface DifficultyConfig {
  preset: DifficultyPreset;
  level: number;
  operations: MathOperation[];
  minNumber: number;
  maxNumber: number;
  allowNegatives: boolean;
}

export interface MatchSettings {
  questionTimerSec: number;
  answerTimerSec: number;
  startingScore: number;
  pointCap: number;
  pointsPerCorrect: number;
  speedBonusEnabled: boolean;
  wrongPenalty: number;
  allowRebound: boolean;
  answerMode: AnswerMode;
  difficulty: DifficultyConfig;
}

export interface PlayerConfig {
  id: string;
  name: string;
  keyCode: string;
  keyLabel: string;
  color: PlayerColor;
}

export interface PlayerState extends PlayerConfig {
  score: number;
  correctCount: number;
  wrongCount: number;
  buzzCount: number;
  fastestBuzzMs: number | null;
  totalBuzzMs: number;
  streak: number;
}

export interface MathQuestion {
  id: string;
  expression: string;
  answer: number;
  choices: number[];
  operation: MathOperation;
}

export type RoundPhase = 'OPEN' | 'BUZZED' | 'RESULT';

export type GameScreen = 'SETUP' | 'PLAYING' | 'GAME_OVER';

export interface RoundLog {
  roundNumber: number;
  expression: string;
  correctAnswer: number;
  winnerPlayerId: string | null;
  winnerName: string | null;
  pointsAwarded: number;
  outcome: 'correct' | 'timeout' | 'missed';
  reactionMs: number | null;
}
