import type { GuessFinish } from '../types/guess';

/** The words this tab had lately (shared `recentPicks`), so practice deals new ones first. */
export const RECENT_KEY = 'guess-the-word:recent';

const DAILY_KEY = 'guess-the-word:daily';

/**
 * The end of the word of the day this tab played, so a visitor who isn't signed in sees today's result again instead of
 * playing the word they already know (an account's round comes back from the database). Only today's counts.
 */
export const readDailyResult = (today: string, storage: Storage = sessionStorage): GuessFinish | null => {
  try {
    const value: unknown = JSON.parse(storage.getItem(DAILY_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return null;
    const finish = value as Partial<GuessFinish>;
    return finish.daily === today && typeof finish.word === 'string' && Array.isArray(finish.guesses) ? (finish as GuessFinish) : null;
  } catch {
    return null;
  }
};

export const writeDailyResult = (finish: GuessFinish, storage: Storage = sessionStorage): void => {
  if (finish.daily === null) return;
  try {
    storage.setItem(DAILY_KEY, JSON.stringify(finish));
  } catch {
    // Storage blocked or full: the word of the day can just be played again in this tab.
  }
};
