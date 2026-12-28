import type { CardTone } from '../types/card';

/** One radius, background and padding per kind of card, so the same kind of box looks the same everywhere. */
const TONES: Record<CardTone, string> = {
  panel: 'rounded-3xl bg-slate-800 p-5 sm:p-6',
  hero: 'rounded-3xl bg-slate-800 p-5 ring-1 ring-slate-700 sm:p-6',
  board: 'rounded-3xl bg-slate-900/60 p-5 ring-1 ring-slate-800',
  tile: 'rounded-2xl bg-slate-900 p-3',
  soft: 'rounded-2xl bg-slate-900/60 p-4 ring-1 ring-slate-800',
  note: 'rounded-2xl bg-slate-800/60 p-4',
  stat: 'rounded-2xl bg-slate-800 px-2 py-2',
  dice: 'rounded-3xl bg-slate-900/60 p-2.5 ring-1 ring-slate-800 sm:p-4',
  notice: 'rounded-2xl bg-slate-900 p-4 shadow-xl ring-2 ring-amber-400',
};

export const cardClass = (tone: CardTone = 'panel') => TONES[tone];

/**
 * Layout of a number with its label under it (`<dt>` first for screen readers, shown second).
 * The number sits at the top, so numbers in one row line up even when a label wraps onto more lines.
 */
export const statLayout = 'flex flex-col-reverse justify-end';
