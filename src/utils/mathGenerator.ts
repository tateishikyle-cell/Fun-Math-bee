import { DifficultyConfig, DifficultyPreset, MathOperation, MathQuestion, RoomSettings } from '../types/game';

export interface DifficultyLevelMeta {
  level: number;
  label: string;
  description: string;
  operations: MathOperation[];
  minNumber: number;
  maxNumber: number;
  allowNegatives: boolean;
}

export interface OperationMeta {
  id: MathOperation;
  label: string;
  shortLabel: string;
  symbol: string;
  example: string;
}

export const OPERATION_CATALOG: OperationMeta[] = [
  { id: 'add', label: 'Addition', shortLabel: 'Add', symbol: '+', example: '24 + 18' },
  { id: 'subtract', label: 'Subtraction', shortLabel: 'Subtract', symbol: '−', example: '63 − 27' },
  { id: 'multiply', label: 'Multiplication', shortLabel: 'Multiply', symbol: '×', example: '14 × 8' },
  { id: 'divide', label: 'Division', shortLabel: 'Divide', symbol: '÷', example: '144 ÷ 12' },
  { id: 'square', label: 'Powers (x² / x³)', shortLabel: 'Powers', symbol: 'x²', example: '15²' },
  { id: 'mixed', label: 'Order of Operations', shortLabel: 'Multi-Step', symbol: '( )', example: '(6 + 5) × 4' },
  { id: 'percent', label: 'Percentages', shortLabel: 'Percent', symbol: '%', example: '25% of 80' },
  { id: 'algebra', label: 'Missing Value (x)', shortLabel: 'Algebra', symbol: 'x', example: '3x + 4 = 25' },
];

export const DIFFICULTY_LEVEL_TABLE: DifficultyLevelMeta[] = [
  {
    level: 1,
    label: 'Warmup',
    description: 'Simple single & low double-digit addition and subtraction',
    operations: ['add', 'subtract'],
    minNumber: 1,
    maxNumber: 15,
    allowNegatives: false,
  },
  {
    level: 2,
    label: 'Easy',
    description: 'Addition, subtraction & times tables up to 25',
    operations: ['add', 'subtract', 'multiply'],
    minNumber: 2,
    maxNumber: 25,
    allowNegatives: false,
  },
  {
    level: 3,
    label: 'Casual',
    description: 'All four basic operations with clean division',
    operations: ['add', 'subtract', 'multiply', 'divide'],
    minNumber: 2,
    maxNumber: 35,
    allowNegatives: false,
  },
  {
    level: 4,
    label: 'Medium',
    description: 'Double-digit arithmetic, percentages & clean division',
    operations: ['add', 'subtract', 'multiply', 'divide', 'percent'],
    minNumber: 4,
    maxNumber: 60,
    allowNegatives: false,
  },
  {
    level: 5,
    label: 'Challenging',
    description: 'Introduces powers, missing-value algebra & negative numbers',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'algebra'],
    minNumber: 6,
    maxNumber: 95,
    allowNegatives: true,
  },
  {
    level: 6,
    label: 'Hard',
    description: '2-digit multiplication, multi-step expressions & negatives',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'mixed'],
    minNumber: 11,
    maxNumber: 150,
    allowNegatives: true,
  },
  {
    level: 7,
    label: 'Very Hard',
    description: '3-digit sums, heavy products, powers & order of operations',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'mixed', 'percent', 'algebra'],
    minNumber: 15,
    maxNumber: 280,
    allowNegatives: true,
  },
  {
    level: 8,
    label: 'Brutal',
    description: '2-digit × 2-digit blitz, cubes & nested multi-step equations',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'mixed', 'percent', 'algebra'],
    minNumber: 22,
    maxNumber: 450,
    allowNegatives: true,
  },
  {
    level: 9,
    label: 'Master',
    description: 'High-speed 3-digit mental math, cubes & 3-step expressions',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'mixed', 'percent', 'algebra'],
    minNumber: 35,
    maxNumber: 700,
    allowNegatives: true,
  },
  {
    level: 10,
    label: 'Extreme',
    description: 'Olympiad-grade arithmetic, huge products, cubes & compound chains',
    operations: ['add', 'subtract', 'multiply', 'divide', 'square', 'mixed', 'percent', 'algebra'],
    minNumber: 50,
    maxNumber: 999,
    allowNegatives: true,
  },
];

export const PRESET_TO_LEVEL: Record<Exclude<DifficultyPreset, 'custom'>, number> = {
  easy: 2,
  medium: 4,
  hard: 7,
  extreme: 10,
};

export function getDifficultyMeta(level: number): DifficultyLevelMeta {
  const clamped = Math.max(1, Math.min(10, Math.round(level)));
  return DIFFICULTY_LEVEL_TABLE[clamped - 1];
}

export function buildDifficultyFromLevel(level: number): DifficultyConfig {
  const meta = getDifficultyMeta(level);
  const matchedPreset = (Object.entries(PRESET_TO_LEVEL).find(([, lv]) => lv === meta.level)?.[0] ??
    'custom') as DifficultyPreset;

  return {
    preset: matchedPreset,
    level: meta.level,
    operations: [...meta.operations],
    minNumber: meta.minNumber,
    maxNumber: meta.maxNumber,
    allowNegatives: meta.allowNegatives,
  };
}

export function buildRoomSettingsFromLevel(level: number, current?: Partial<RoomSettings>): RoomSettings {
  const meta = getDifficultyMeta(level);
  const matchedPreset = (Object.entries(PRESET_TO_LEVEL).find(([, lv]) => lv === meta.level)?.[0] ??
    'custom') as DifficultyPreset;

  return {
    level: meta.level,
    preset: matchedPreset,
    operations: current?.operations && current.operations.length > 0 ? [...current.operations] : [...meta.operations],
    minNumber: meta.minNumber,
    maxNumber: meta.maxNumber,
    allowNegatives: meta.allowNegatives,
    durationSec: current?.durationSec ?? 60,
  };
}

export const DIFFICULTY_PRESETS: Record<Exclude<DifficultyPreset, 'custom'>, DifficultyConfig> = {
  easy: buildDifficultyFromLevel(PRESET_TO_LEVEL.easy),
  medium: buildDifficultyFromLevel(PRESET_TO_LEVEL.medium),
  hard: buildDifficultyFromLevel(PRESET_TO_LEVEL.hard),
  extreme: buildDifficultyFromLevel(PRESET_TO_LEVEL.extreme),
};

function randInt(min: number, max: number): number {
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatOperand(n: number): string {
  return n < 0 ? `(${n})` : `${n}`;
}

function generateChoices(correct: number, allowNegatives: boolean, level: number): number[] {
  const choices = new Set<number>([correct]);
  const hardOffsets =
    level >= 7
      ? [-100, -50, -30, -20, -10, 10, 20, 30, 50, 100, -12, 12, -8, 8, -4, 4]
      : [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10, 4, -4, 6, -6, 12, -12];

  let attempts = 0;
  while (choices.size < 4 && attempts < 70) {
    attempts++;
    let candidate: number;
    if (attempts < 35) {
      candidate = correct + pickRandom(hardOffsets);
    } else {
      const spread = Math.max(10, Math.round(Math.abs(correct) * 0.25));
      candidate = correct + randInt(-spread, spread);
    }
    if (!allowNegatives && candidate < 0) {
      candidate = Math.abs(candidate) + randInt(1, 5);
    }
    if (candidate !== correct) {
      choices.add(candidate);
    }
  }

  let fallback = level >= 6 ? 10 : 1;
  while (choices.size < 4) {
    const cand = correct + fallback;
    if (cand !== correct) choices.add(cand);
    fallback += level >= 6 ? 10 : 1;
  }

  return Array.from(choices).sort(() => Math.random() - 0.5);
}

export function generateQuestion(config: Pick<DifficultyConfig, 'operations' | 'level' | 'minNumber' | 'maxNumber' | 'allowNegatives'>): MathQuestion {
  const ops: MathOperation[] = config.operations.length > 0 ? config.operations : ['add'];
  const op = pickRandom(ops);
  const level = Math.max(1, Math.min(10, config.level || 1));

  const minN = Math.max(1, config.minNumber);
  const maxN = Math.max(minN + 3, config.maxNumber);

  const maybeNeg = (val: number, prob = 0.35): number => {
    if (!config.allowNegatives) return val;
    return Math.random() < prob ? -val : val;
  };

  let expression = '';
  let answer = 0;

  switch (op) {
    case 'add': {
      if (level >= 8) {
        const a = maybeNeg(randInt(minN, maxN));
        const b = maybeNeg(randInt(minN, maxN));
        const c = maybeNeg(randInt(Math.round(minN * 0.5), Math.round(maxN * 0.7)));
        answer = a + b + c;
        expression = `${formatOperand(a)} + ${formatOperand(b)} + ${formatOperand(c)}`;
      } else {
        const a = maybeNeg(randInt(minN, maxN));
        const b = maybeNeg(randInt(minN, maxN));
        answer = a + b;
        expression = `${formatOperand(a)} + ${formatOperand(b)}`;
      }
      break;
    }

    case 'subtract': {
      if (level >= 8) {
        const a = maybeNeg(randInt(minN, maxN));
        const b = maybeNeg(randInt(minN, maxN));
        const c = maybeNeg(randInt(Math.round(minN * 0.4), Math.round(maxN * 0.6)));
        answer = a - b - c;
        expression = `${formatOperand(a)} − ${formatOperand(b)} − ${formatOperand(c)}`;
      } else {
        let a = maybeNeg(randInt(minN, maxN));
        let b = maybeNeg(randInt(minN, maxN));
        if (!config.allowNegatives && b > a) {
          [a, b] = [b, a];
        }
        answer = a - b;
        expression = `${formatOperand(a)} − ${formatOperand(b)}`;
      }
      break;
    }

    case 'multiply': {
      const mulFloor = level >= 7 ? 12 : Math.min(minN, 12);
      const mulMaxA =
        level >= 9
          ? Math.min(125, Math.max(45, Math.round(maxN * 0.14)))
          : level >= 7
            ? Math.min(65, Math.max(25, Math.round(maxN * 0.22)))
            : Math.min(35, Math.max(10, Math.round(maxN * 0.35)));
      const mulMaxB =
        level >= 9
          ? Math.min(85, Math.max(30, Math.round(maxN * 0.1)))
          : level >= 7
            ? Math.min(35, Math.max(18, Math.round(maxN * 0.14)))
            : Math.min(18, Math.max(9, Math.round(maxN * 0.28)));

      const a = maybeNeg(randInt(Math.min(mulFloor, mulMaxA - 2), mulMaxA), 0.28);
      const b = maybeNeg(randInt(level >= 7 ? 11 : 2, Math.max(4, mulMaxB)), 0.22);
      answer = a * b;
      expression = `${formatOperand(a)} × ${formatOperand(b)}`;
      break;
    }

    case 'divide': {
      const divMin = level >= 7 ? 7 : 2;
      const divMax =
        level >= 9
          ? Math.min(48, Math.max(18, Math.round(maxN * 0.06)))
          : level >= 6
            ? Math.min(28, Math.max(12, Math.round(maxN * 0.12)))
            : Math.min(15, Math.max(6, Math.round(maxN * 0.3)));

      const qMax =
        level >= 9
          ? Math.min(95, Math.max(25, Math.round(maxN * 0.12)))
          : level >= 6
            ? Math.min(45, Math.max(15, Math.round(maxN * 0.2)))
            : Math.min(18, Math.max(6, Math.round(maxN * 0.35)));

      const divisor = maybeNeg(randInt(divMin, Math.max(divMin + 2, divMax)), 0.22);
      const quotient = maybeNeg(randInt(level >= 6 ? 11 : 2, Math.max(6, qMax)), 0.28);
      const dividend = divisor * quotient;
      answer = quotient;
      expression = `${formatOperand(dividend)} ÷ ${formatOperand(divisor)}`;
      break;
    }

    case 'square': {
      if (level >= 7 && Math.random() < 0.42) {
        const cubeCap = level >= 9 ? 19 : 13;
        const base = randInt(4, cubeCap);
        answer = base * base * base;
        expression = `${base}³`;
      } else {
        const sqMin = level >= 7 ? 13 : 3;
        const sqCap =
          level >= 9
            ? 55
            : level >= 7
              ? 35
              : Math.min(24, Math.max(8, Math.round(maxN * 0.4)));
        const base = randInt(Math.min(sqMin, sqCap - 2), sqCap);
        answer = base * base;
        expression = `${base}²`;
      }
      break;
    }

    case 'mixed': {
      if (level >= 9) {
        const variant = randInt(1, 3);
        if (variant === 1) {
          const a = randInt(12, 32);
          const b = randInt(6, 19);
          const c = randInt(11, 28);
          const d = randInt(5, 16);
          answer = a * b - c * d;
          expression = `${a} × ${b} − ${c} × ${d}`;
        } else if (variant === 2) {
          const a = randInt(11, 25);
          const b = randInt(8, 22);
          const c = randInt(6, 15);
          const d = randInt(15, 95);
          answer = a * a + b * c - d;
          expression = `${a}² + ${b} × ${c} − ${d}`;
        } else {
          const d = randInt(6, 24);
          const q = randInt(12, 42);
          const target = d * q;
          const a = randInt(8, 24);
          const b = Math.max(2, Math.floor((target - 15) / a));
          const c = target - a * b;
          answer = q;
          expression = `(${a} × ${b} ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}) ÷ ${d}`;
        }
      } else if (level >= 6) {
        const variant = randInt(1, 2);
        if (variant === 1) {
          const a = randInt(8, 28);
          const b = randInt(7, 25);
          const c = randInt(14, 32);
          const d = randInt(3, 12);
          answer = (a + b) * (c - d);
          expression = `(${a} + ${b}) × (${c} − ${d})`;
        } else {
          const a = randInt(9, 22);
          const b = randInt(6, 18);
          const c = randInt(4, 14);
          answer = a * a - b * c;
          expression = `${a}² − ${b} × ${c}`;
        }
      } else {
        const smallCap = Math.min(18, Math.max(7, Math.round(maxN * 0.35)));
        const a = randInt(3, smallCap);
        const b = randInt(3, smallCap);
        const c = randInt(2, Math.min(12, smallCap));
        if (Math.random() < 0.5) {
          answer = (a + b) * c;
          expression = `(${a} + ${b}) × ${c}`;
        } else {
          answer = a * c + b;
          expression = `${a} × ${c} + ${b}`;
        }
      }
      break;
    }

    case 'percent': {
      const easyPercents = [10, 20, 25, 50, 75];
      const mediumPercents = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90];
      const hardPercents = [12, 15, 18, 24, 35, 45, 55, 65, 85, 120, 150];
      const pct =
        level >= 7
          ? pickRandom(hardPercents)
          : level >= 4
            ? pickRandom(mediumPercents)
            : pickRandom(easyPercents);
      // Pick a base so (pct * base) / 100 is always an exact integer
      const step = pct % 25 === 0 ? 4 : pct % 10 === 0 ? 10 : pct % 5 === 0 ? 20 : 25;
      const mult = randInt(level >= 7 ? 3 : 1, level >= 7 ? 24 : 12);
      const base = step * mult;
      answer = Math.round((pct * base) / 100);
      expression = `${pct}% of ${base}`;
      break;
    }

    case 'algebra': {
      // Find x in linear equations scaled by level
      const x = maybeNeg(randInt(level >= 6 ? 4 : 2, level >= 8 ? 35 : level >= 5 ? 20 : 12), 0.25);
      if (level <= 3) {
        const b = randInt(3, 25);
        const rhs = x + b;
        answer = x;
        expression = `x + ${b} = ${rhs}`;
      } else if (level <= 6) {
        const a = randInt(2, 9);
        const b = randInt(2, 24);
        const rhs = a * x + b;
        answer = x;
        expression = `${a}x + ${b} = ${rhs}`;
      } else {
        const a = randInt(4, 15);
        const b = randInt(5, 45);
        const addSign = Math.random() < 0.5;
        const rhs = addSign ? a * x + b : a * x - b;
        answer = x;
        expression = addSign ? `${a}x + ${b} = ${rhs}` : `${a}x − ${b} = ${rhs}`;
      }
      break;
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    expression,
    answer,
    choices: generateChoices(answer, config.allowNegatives || answer < 0, level),
    operation: op,
  };
}
