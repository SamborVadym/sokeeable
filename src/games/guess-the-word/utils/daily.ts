/** The day the word of the day is number 0 (2026-12-23 is number 1), as the database's `guess_day_number`. */
const DAY_ZERO = Date.UTC(2026, 11, 22);
const DAY_MS = 86_400_000;

/** Today in UTC ("2026-12-23"), the day the word of the day changes (shared with the home page's Today card). */
export { utcDay } from '../../../utils/utcClock';

/** How long until the next word of the day: it changes at 00:00 UTC, another hour where the player is, so the screen says how long. */
export { msToNextUtcDay as msToNextWord } from '../../../utils/utcClock';

/** Hours and minutes left, rounded up to the next minute ("13 h 5 min"). */
export const timeLeft = (ms: number): { hours: number; minutes: number } => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
};

/** The word of the day's number for a day ("2026-12-23" is 1). */
export const dayNumber = (day: string): number => Math.round((Date.parse(`${day}T00:00:00Z`) - DAY_ZERO) / DAY_MS);

/** The index of a day's word in the bundled list (which is in `daily_order`), as the database's `guess_daily_word`. */
export const dailyIndex = (day: string, count: number): number => ((dayNumber(day) % count) + count) % count;
