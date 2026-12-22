/** The day the word of the day is number 0 (2026-12-23 is number 1), as the database's `guess_day_number`. */
const DAY_ZERO = Date.UTC(2026, 11, 22);
const DAY_MS = 86_400_000;

/** Today in Kyiv ("2026-12-23"), the day the word of the day changes, as the database's `guess_today`. */
export const kyivDay = (now: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(now);

/** The word of the day's number for a day ("2026-12-23" is 1). */
export const dayNumber = (day: string): number => Math.round((Date.parse(`${day}T00:00:00Z`) - DAY_ZERO) / DAY_MS);

/** The index of a day's word in the bundled list (which is in `daily_order`), as the database's `guess_daily_word`. */
export const dailyIndex = (day: string, count: number): number => ((dayNumber(day) % count) + count) % count;
