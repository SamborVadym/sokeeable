import type { CreatedDuel } from '../types/duelLimit';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const positive = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null);

/**
 * The students' daily duel limit from a duel's view: a join function sets `daily_limit` when the viewer didn't join
 * because today's duels are used up. Null otherwise.
 */
export const dailyLimitOf = (raw: unknown): number | null => (isRecord(raw) ? positive(raw['daily_limit']) : null);

/** What a `create_*duel` call gave: the new duel's id, today's limit used up ('daily duel limit', the limit as detail), or null. */
export const createdDuelFrom = (data: unknown, error: { message?: string; details?: string | null } | null): CreatedDuel => {
  if (error) {
    const limit = error.message === 'daily duel limit' ? positive(Number(error.details)) : null;
    return limit === null ? null : { limit };
  }
  return typeof data === 'string' && data.trim() !== '' ? { id: data } : null;
};
