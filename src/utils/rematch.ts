import type { RematchDuel, StartedRematch } from '../types/rematch';

const positive = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null);

const isId = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** The rematch id from `duel_rematch`; null when there is none. */
export const rematchIdFrom = (data: unknown): string | null => (isId(data) ? data : null);

/** What a `rematch_duel` call gave: the new duel, whose daily duel limit refused it, or null. */
export const startedRematchFrom = (data: unknown, error: { message?: string; details?: string | null } | null): StartedRematch => {
  if (error) {
    const limit = positive(Number(error.details));
    if (limit === null) return null;
    if (error.message === 'daily duel limit') return { limit };
    if (error.message === 'opponent duel limit') return { theirLimit: limit };
    return null;
  }
  return isId(data) ? { id: data } : null;
};

/** The duel is over (decided, or past its deadline) and its opponent still has an account: a rematch can be made. */
export const rematchable = (duel: RematchDuel): boolean =>
  duel !== null && (duel.status === 'done' || duel.status === 'expired') && duel.opponent !== null && !duel.opponent.deleted;

/** The creator's name for "Name started a rematch"; null when there is none to show. */
export const creatorNameOf = (duel: RematchDuel): string | null => (duel?.creator && !duel.creator.deleted ? duel.creator.name : null);
