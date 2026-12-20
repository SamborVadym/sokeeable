import type { GameId } from './game';

/** The platform's totals (refreshed every 10 minutes in the database). */
export type PlatformSummary = { players: number; games: number; wordsFound: number; activeToday: number };

/** One day of the activity chart: how many results were played that day, and whether it is still to come this week. */
export type ActivityDay = { day: string; count: number; future: boolean };

/** One column of the activity chart: a week's days, Monday to Sunday, and the day it starts (YYYY-MM-DD). */
export type ActivityWeek = { start: string; days: readonly ActivityDay[] };

/** One test on the speed chart, at `x`/`y` percent of the plot (from the left and from the top). */
type SpeedPoint = { x: number; y: number; wpm: number; playedAt: string };

/** The profile's typing speed chart: the points (oldest first), the scale's lines (top, middle, bottom) and a summary. */
export type SpeedChart = {
  points: readonly SpeedPoint[];
  first: SpeedPoint;
  latest: SpeedPoint;
  scale: readonly [number, number, number];
  best: number;
  average: number;
};

/** The signed-in player's streak and today's progress toward the daily goal. */
export type DailyProgress = { streak: number; today: number; goal: number; playedToday: boolean };

/** The player's best results and totals. */
export type PersonalRecords = {
  rounds: number;
  tests: number;
  wordsFound: number;
  /** Most words in one round, per round length (minutes), longest first. */
  bestWords: ReadonlyArray<{ minutes: number; words: number }>;
  /** Fastest test, per test length (seconds), longest first. */
  bestWpm: ReadonlyArray<{ seconds: number; wpm: number }>;
  /** Finished results of each game played at least once, in the home page's order. */
  games: ReadonlyArray<{ game: GameId; count: number }>;
  /** The fastest Memory Match board at a person's pace, in milliseconds; null if none. */
  memoryFastestMs: number | null;
  /** The best Word Dice round; null if none. */
  diceBest: number | null;
};
