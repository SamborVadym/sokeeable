/** Today in Kyiv ("2026-12-23"): the day of the word of the day and the daily boards, as the database's `guess_today`. */
export const kyivDay = (now: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(now);
