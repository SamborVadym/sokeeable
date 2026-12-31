import type { DuelAway, TurnAway } from '../types/turnAway';

/** The shortest absence that counts, in seconds (the database uses the same number: `private.turn_away_min_seconds`). */
export const AWAY_MIN_SECONDS = 3;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** A player's time away from the database; null when they never left (or it isn't one). */
export const parseTurnAway = (raw: unknown): TurnAway | null => {
  if (!isRecord(raw)) return null;
  const times = count(raw['times']);
  const seconds = count(raw['seconds']);
  if (times === null || seconds === null || typeof raw['gone'] !== 'boolean') return null;
  return times === 0 && !raw['gone'] ? null : { times, seconds, gone: raw['gone'] };
};

/** Both players' time away in a duel (`duel_away`); null when it can't be read. */
export const parseDuelAway = (raw: unknown): DuelAway | null =>
  isRecord(raw) ? { creator: parseTurnAway(raw['creator']), opponent: parseTurnAway(raw['opponent']) } : null;

/** The whole seconds between two moments in milliseconds. */
export const secondsBetween = (from: number, to: number): number => Math.max(0, Math.floor((to - from) / 1000));

/** Whether an absence of so many seconds counts (shorter ones may be an accident). */
export const awayCounts = (seconds: number): boolean => seconds >= AWAY_MIN_SECONDS;

/**
 * One side's time away in a duel, for the page that lists the players with the viewer first: `who` is 'me' for the
 * viewer (the creator when they aren't in the duel) or 'them' for the other side.
 */
export const awayOf = (away: DuelAway | null, me: 'creator' | 'opponent' | null, who: 'me' | 'them'): TurnAway | null => {
  if (!away) return null;
  const mineIsCreator = me !== 'opponent';
  return (who === 'me') === mineIsCreator ? away.creator : away.opponent;
};
