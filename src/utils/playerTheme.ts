import { PlayerColor } from '../types/game';

export interface PlayerColorTokens {
  label: string;
  text: string;
  border: string;
  surface: string;
  progressBar: string;
  buzzerBg: string;
  buzzerHover: string;
  buzzerShadow: string;
  ring: string;
  dot: string;
}

export const PLAYER_COLOR_MAP: Record<PlayerColor, PlayerColorTokens> = {
  crimson: {
    label: 'Red',
    text: 'text-rose-400',
    border: 'border-rose-500/40',
    surface: 'bg-rose-500/10',
    progressBar: 'bg-rose-500',
    buzzerBg: 'bg-rose-600',
    buzzerHover: 'hover:bg-rose-500',
    buzzerShadow: 'shadow-[0_6px_0_0_#9f1239]',
    ring: 'ring-rose-400',
    dot: 'bg-rose-500',
  },
  sky: {
    label: 'Blue',
    text: 'text-sky-400',
    border: 'border-sky-500/40',
    surface: 'bg-sky-500/10',
    progressBar: 'bg-sky-500',
    buzzerBg: 'bg-sky-600',
    buzzerHover: 'hover:bg-sky-500',
    buzzerShadow: 'shadow-[0_6px_0_0_#075985]',
    ring: 'ring-sky-400',
    dot: 'bg-sky-500',
  },
  amber: {
    label: 'Amber',
    text: 'text-amber-400',
    border: 'border-amber-500/40',
    surface: 'bg-amber-500/10',
    progressBar: 'bg-amber-500',
    buzzerBg: 'bg-amber-500 text-slate-950',
    buzzerHover: 'hover:bg-amber-400',
    buzzerShadow: 'shadow-[0_6px_0_0_#b45309]',
    ring: 'ring-amber-400',
    dot: 'bg-amber-500',
  },
  emerald: {
    label: 'Green',
    text: 'text-emerald-400',
    border: 'border-emerald-500/40',
    surface: 'bg-emerald-500/10',
    progressBar: 'bg-emerald-500',
    buzzerBg: 'bg-emerald-600',
    buzzerHover: 'hover:bg-emerald-500',
    buzzerShadow: 'shadow-[0_6px_0_0_#065f46]',
    ring: 'ring-emerald-400',
    dot: 'bg-emerald-500',
  },
};

export const DEFAULT_PLAYERS_TEMPLATE = [
  { id: 'p1', name: 'Player 1', keyCode: 'KeyA', keyLabel: 'A', color: 'crimson' as PlayerColor },
  { id: 'p2', name: 'Player 2', keyCode: 'KeyL', keyLabel: 'L', color: 'sky' as PlayerColor },
  { id: 'p3', name: 'Player 3', keyCode: 'Space', keyLabel: 'Space', color: 'amber' as PlayerColor },
  { id: 'p4', name: 'Player 4', keyCode: 'Enter', keyLabel: 'Enter', color: 'emerald' as PlayerColor },
];

export function formatKeyLabel(code: string, key: string): string {
  if (code === 'Space') return 'Space';
  if (code === 'Enter' || code === 'NumpadEnter') return 'Enter';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  return key.length === 1 ? key.toUpperCase() : code;
}
