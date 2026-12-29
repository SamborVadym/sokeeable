/**
 * Sokeeable's clock (Vadym, 2026-12-29): every day changes at 00:00 UTC and every league week on Monday at 00:00 UTC,
 * for everyone, as the database's `utc_today()` and `utc_week()`. The app shows those moments in the player's own time.
 */

/** The player's own time zone ("Europe/Warsaw"): for what is counted on their own clock (streaks, reviews, badges by the hour). */
export const localTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Today in UTC ("2026-12-23"): the day of the word of the day, the daily challenge and the daily boards. */
export const utcDay = (now: Date): string => now.toISOString().slice(0, 10);

/** The next 00:00 UTC after `now`: when the next day starts. */
export const nextUtcDay = (now: Date): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));

/** The next Monday 00:00 UTC after `now`: when the league week ends. */
export const nextUtcWeek = (now: Date): Date => {
  const daysToMonday = ((8 - now.getUTCDay()) % 7) || 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToMonday));
};

/** How long until the next day starts, in milliseconds. */
export const msToNextUtcDay = (now: Date): number => nextUtcDay(now).getTime() - now.getTime();

/** A moment as the time on the player's own clock, in the interface language ("02:00"). */
export const localTime = (at: Date, language: string): string =>
  at.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** A moment as the weekday and time on the player's own clock ("Mon 02:00"). */
export const localWeekdayTime = (at: Date, language: string): string =>
  `${at.toLocaleDateString(language, { weekday: 'short' })} ${localTime(at, language)}`;

