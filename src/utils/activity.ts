import type { TypingTestRecord, WordBuilderRound } from '../types/results';
import type { ActivityDay, ActivityWeek, DailyProgress, PersonalRecords, SpeedChart } from '../types/stats';

/** Weeks in the profile's activity chart. */
const ACTIVITY_WEEKS = 12;
/** Shades of the activity chart, from an empty day to the busiest. */
const ACTIVITY_LEVELS = 5;
/** A month's name needs about this many columns of the activity chart. */
const MONTH_LABEL_WEEKS = 3;
/** The speed chart's scale is rounded to this many wpm. */
const SPEED_STEP = 10;

type Played = { playedAt: string };

const pad = (value: number) => String(value).padStart(2, '0');

/** The local calendar day of a moment, as YYYY-MM-DD. */
export const dayKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const shiftDays = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** How many results were played on each local day (YYYY-MM-DD). */
export type DayCounts = ReadonlyMap<string, number>;

/** How many results were played on each local day. */
export const countByDay = (results: readonly Played[]): DayCounts => {
  const counts = new Map<string, number>();
  results.forEach(({ playedAt }) => {
    const key = dayKey(new Date(playedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return counts;
};

/** Per day, the larger of two counts: the database's may be a moment behind a result just played, the loaded rows may not reach back. */
export const mergeCounts = (a: DayCounts, b: DayCounts): DayCounts => {
  const merged = new Map(a);
  b.forEach((count, day) => merged.set(day, Math.max(count, merged.get(day) ?? 0)));
  return merged;
};

/** Results, or the per-day counts the database already made of them. */
const asCounts = (source: readonly Played[] | DayCounts): DayCounts => (source instanceof Map ? source : countByDay(source as readonly Played[]));

/**
 * Days in a row with at least one result, up to today; a streak that reached yesterday still counts until today ends.
 */
export const dailyProgress = (results: readonly Played[] | DayCounts, now: Date, goal: number): DailyProgress => {
  const counts = asCounts(results);
  const today = counts.get(dayKey(now)) ?? 0;
  let streak = 0;
  for (let day = today > 0 ? now : shiftDays(now, -1); counts.has(dayKey(day)); day = shiftDays(day, -1)) streak += 1;
  return { streak, today, goal, playedToday: today > 0 };
};

/** The last `weeks` whole weeks (Monday to Sunday) up to this week, day by day, oldest first. */
export const activityDays = (results: readonly Played[] | DayCounts, now: Date, weeks = ACTIVITY_WEEKS): ActivityDay[] => {
  const counts = asCounts(results);
  const sinceMonday = (now.getDay() + 6) % 7;
  const start = shiftDays(now, -sinceMonday - (weeks - 1) * 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const date = shiftDays(start, index);
    const day = dayKey(date);
    return { day, count: counts.get(day) ?? 0, future: date > now };
  });
};

const bestBy = <T, K extends number>(items: readonly T[], key: (item: T) => K, value: (item: T) => number) => {
  const best = new Map<K, number>();
  items.forEach((item) => best.set(key(item), Math.max(best.get(key(item)) ?? 0, value(item))));
  return [...best.entries()].sort(([a], [b]) => b - a);
};

/**
 * The rounds and tests that count as played, as the database's `played_results` has it: a round with a word, a test
 * with a key pressed, even a wrong one (a round left with End game is never saved from the browser).
 */
export const playedOnly = (rounds: readonly WordBuilderRound[], tests: readonly TypingTestRecord[]) => ({
  rounds: rounds.filter((round) => round.foundWords.length > 0),
  tests: tests.filter((test) => test.rawWpm > 0 || test.mistakes > 0),
});

/**
 * The results that count, and the results per day: the database's counts (`days`, they reach back past the loaded rows)
 * merged with what is loaded (it may be a moment ahead); only what is loaded when the counts aren't read.
 */
export const playedCounts = (rounds: readonly WordBuilderRound[], tests: readonly TypingTestRecord[], days: DayCounts | null) => {
  const played = playedOnly(rounds, tests);
  const loaded = countByDay([...played.rounds, ...played.tests]);
  return { played, counts: days ? mergeCounts(days, loaded) : loaded };
};

/** Best results and totals, from the account's rounds and tests. */
export const personalRecords = (rounds: readonly WordBuilderRound[], tests: readonly TypingTestRecord[]): PersonalRecords => ({
  rounds: rounds.length,
  tests: tests.length,
  wordsFound: rounds.reduce((sum, round) => sum + round.foundWords.length, 0),
  bestWords: bestBy(rounds, (round) => round.durationMinutes, (round) => round.foundWords.length).map(([minutes, words]) => ({ minutes, words })),
  bestWpm: bestBy(tests, (test) => test.durationS, (test) => test.wpm).map(([seconds, wpm]) => ({ seconds, wpm })),
  // Only these two games' rows are held in the browser; the database's totals have every game.
  games: [
    { game: 'word-builder' as const, count: rounds.length },
    { game: 'typing-speed-test' as const, count: tests.length },
  ].filter(({ count }) => count > 0),
  memoryFastestMs: null,
  diceBest: null,
});

/** How bright a day of the activity chart is: 0 (nothing played) to 4 (four results or more). */
export const activityLevel = (count: number): number => Math.min(count, ACTIVITY_LEVELS - 1);

/** The activity chart's days split into weeks (columns), each Monday to Sunday, with the day each week starts. */
export const activityWeeks = (days: readonly ActivityDay[]): ActivityWeek[] =>
  Array.from({ length: Math.ceil(days.length / 7) }, (_, week) => {
    const slice = days.slice(week * 7, week * 7 + 7);
    return { start: slice[0]?.day ?? '', days: slice };
  });

/**
 * The weeks (columns) that start a new month, to put the month's name above them. The first column is labelled only
 * when the next label is far enough away not to overlap it.
 */
export const monthStarts = (weeks: readonly ActivityWeek[]): number[] => {
  const months = weeks.map(({ start }) => start.slice(0, 7));
  const starts = months.flatMap((month, index) => (index > 0 && month !== months[index - 1] ? [index] : []));
  return (starts[0] ?? Number.POSITIVE_INFINITY) >= MONTH_LABEL_WEEKS ? [0, ...starts] : starts;
};

const roundDown = (value: number) => Math.floor(value / SPEED_STEP) * SPEED_STEP;
const roundUp = (value: number) => Math.ceil(value / SPEED_STEP) * SPEED_STEP;

/**
 * The speed chart of the last `limit` tests, oldest first: each test as a point in percent of the plot (x from the
 * left, y from the top), the scale's three lines (top, middle, bottom) and the latest, best and average speed. Null
 * with fewer than two tests, when there is no line to draw.
 */
export const speedChart = (tests: readonly TypingTestRecord[], limit = 20): SpeedChart | null => {
  const last = [...tests].sort((a, b) => Date.parse(a.playedAt) - Date.parse(b.playedAt)).slice(-limit);
  if (last.length < 2) return null;
  const speeds = last.map(({ wpm }) => wpm);
  const sum = speeds.reduce((total, wpm) => total + wpm, 0);
  const bottom = roundDown(Math.min(...speeds));
  const top = Math.max(roundUp(Math.max(...speeds)), bottom + SPEED_STEP);
  const y = (wpm: number) => ((top - wpm) / (top - bottom)) * 100;
  const points = last.map(({ wpm, playedAt }, index) => ({ x: (index / (last.length - 1)) * 100, y: y(wpm), wpm, playedAt }));
  const [first] = points;
  const latest = points.at(-1);
  if (!first || !latest) return null;
  return { points, first, latest, scale: [top, (top + bottom) / 2, bottom], best: Math.max(...speeds), average: Math.round(sum / speeds.length) };
};
