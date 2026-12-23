import type { Preferences } from '../types/profile';
import type { GameId } from '../types/game';
import { GAME_IDS } from './totals';

/** The account's preference with the last game opened (`preferences.lastGame`), for "Continue" on the home page. */
export const LAST_GAME_KEY = 'lastGame';

export const isGameId = (value: unknown): value is GameId => GAME_IDS.includes(value as GameId);

/** The last game opened, as saved; null when there is none or the value isn't a game's id. */
export const lastGameOf = (preferences: Preferences | null): GameId | null => {
  const saved = preferences?.[LAST_GAME_KEY];
  return isGameId(saved) ? saved : null;
};
