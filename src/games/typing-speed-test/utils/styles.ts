import type { HeatLevel } from '../types/keyboard';
import type { CharState } from '../types/typing';

const CHAR_CLASSES: Record<CharState, string> = {
  correct: 'text-slate-100',
  corrected: 'text-emerald-400 underline decoration-emerald-400/50 underline-offset-4',
  // A wavy underline too, so a wrong letter never rests on red alone (WCAG 1.4.1).
  incorrect: 'text-rose-400 bg-rose-500/20 underline decoration-wavy decoration-rose-400 underline-offset-4',
  pending: 'text-slate-500',
};

export const charClassName = (state: CharState): string => CHAR_CLASSES[state];

export const optionClassName = (isSelected: boolean): string =>
  isSelected
    ? 'rounded-md px-3 py-1 pointer-coarse:py-2.5 text-sm font-medium bg-amber-400 text-slate-900'
    : 'rounded-md px-3 py-1 pointer-coarse:py-2.5 text-sm font-medium text-slate-400 hover:text-slate-100';

const HEAT_CLASSES: Record<HeatLevel, string> = {
  0: 'bg-slate-800 text-slate-500',
  1: 'bg-rose-500/25 text-rose-200',
  2: 'bg-rose-500/55 text-white',
  3: 'bg-rose-500 text-white font-bold',
};

export const heatClassName = (level: HeatLevel): string => HEAT_CLASSES[level];
