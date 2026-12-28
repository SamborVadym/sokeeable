import type { DuelOutcome } from '../types/duelOutcome';

/** The text colour of each outcome, the same on every duel page and on the Duels page: green for a win, red for a loss. */
export const DUEL_OUTCOME_COLOUR: Readonly<Record<DuelOutcome, string>> = {
  won: 'text-emerald-400',
  lost: 'text-rose-400',
  draw: 'text-slate-300',
  other: 'text-slate-100',
};

/** The outcome a game's result key stands for (`duel.won`, `duel.lost`, `duel.draw`; anything else is someone else's result). */
export const duelOutcomeOf = (key: string): DuelOutcome => {
  if (key === 'duel.won') return 'won';
  if (key === 'duel.lost') return 'lost';
  if (key === 'duel.draw') return 'draw';
  return 'other';
};
