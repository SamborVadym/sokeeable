/** The day the word of the day is number 0 (2026-12-23 is number 1), as the database's `guess_day_number`. */
const DAY_ZERO = Date.UTC(2026, 11, 22);
const DAY_MS = 86_400_000;

/** Today in Kyiv ("2026-12-23"), the day the word of the day changes, as the database's `guess_today`. */
export const kyivDay = (now: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(now);

/**
 * How long until the next word of the day: it changes at midnight in Kyiv, which is another hour where the player is
 * (23:00 in Warsaw), so the screen says how long rather than "tomorrow".
 */
export const msToNextWord = (now: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(now);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  const passed = ((part('hour') * 60 + part('minute')) * 60 + part('second')) * 1000 + now.getMilliseconds();
  return DAY_MS - passed;
};

/** Hours and minutes left, rounded up to the next minute ("13 h 5 min"). */
export const timeLeft = (ms: number): { hours: number; minutes: number } => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
};

/** The word of the day's number for a day ("2026-12-23" is 1). */
export const dayNumber = (day: string): number => Math.round((Date.parse(`${day}T00:00:00Z`) - DAY_ZERO) / DAY_MS);

/** The index of a day's word in the bundled list (which is in `daily_order`), as the database's `guess_daily_word`. */
export const dailyIndex = (day: string, count: number): number => ((dayNumber(day) % count) + count) % count;
