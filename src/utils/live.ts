import type { DuelGame } from '../types/duelRecord';
import type { LiveSignal } from '../types/live';

const DUEL_GAMES: readonly DuelGame[] = ['word-builder', 'memory-match', 'word-dice', 'swipe-cards'];

/** A player's own topic: news of their duels in every game. */
export const userTopic = (userId: string): string => `user:${userId}`;

/** A class game's topic: the teacher's (with the scores while students play) or the students'. */
export const classTopic = (classId: string, teacher: boolean): string => `class:${classId}${teacher ? ':teacher' : ''}`;

/** Signals that come close together lead to one read at most this often. */
export const LIVE_MIN_GAP_MS = 1000;

/** The duel a signal is about; null when it isn't a duel signal. */
export const duelSignal = (signal: LiveSignal): { game: DuelGame; id: string } | null => {
  if (signal.event !== 'duel') return null;
  const game = DUEL_GAMES.find((value) => value === signal.payload['game']);
  const id = signal.payload['id'];
  return game && typeof id === 'string' && id !== '' ? { game, id } : null;
};
