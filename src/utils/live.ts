import type { DuelGame } from '../types/duelRecord';
import type { LiveSignal } from '../types/live';

const DUEL_GAMES: readonly DuelGame[] = ['word-builder', 'memory-match', 'word-dice', 'swipe-cards'];

/** A player's own topic: news of their duels in every game. */
export const userTopic = (userId: string): string => `user:${userId}`;

/** A class game's topic: the teacher's (with the scores while students play) or the students'. */
export const classTopic = (classId: string, teacher: boolean): string => `class:${classId}${teacher ? ':teacher' : ''}`;

/** How often a duel page waiting for the other player reads the duel again: while live signals are down, and while they are up (a backup). */
export const DUEL_PAGE_POLL_MS = 15_000;
export const DUEL_PAGE_LIVE_POLL_MS = 120_000;

/** Whether a duel page waits for the other player: the viewer's turn is played and the duel isn't decided yet. */
export const waitsForOther = (duel: { mine: { turn: string } | null; status: string } | null): boolean =>
  duel?.mine?.turn === 'done' && duel.status !== 'done' && duel.status !== 'expired';

/** How long after a failed read a duel page asks again. */
export const DUEL_RETRY_MS = 4000;

/** Signals that come close together lead to one read at most this often. */
export const LIVE_MIN_GAP_MS = 1000;

/** The duel a signal is about; null when it isn't a duel signal. */
export const duelSignal = (signal: LiveSignal): { game: DuelGame; id: string } | null => {
  if (signal.event !== 'duel') return null;
  const game = DUEL_GAMES.find((value) => value === signal.payload['game']);
  const id = signal.payload['id'];
  return game && typeof id === 'string' && id !== '' ? { game, id } : null;
};
