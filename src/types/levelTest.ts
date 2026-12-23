import type { EnglishLevel } from './learner';

/** One question of the level test: a sentence with a gap (`___`) and four ways to fill it, the right one first. */
export type LevelQuestion = {
  id: string;
  level: EnglishLevel;
  text: string;
  /** The right answer is always the first one here; the test shows them in a random order. */
  options: readonly [string, string, string, string];
};

/** A question as shown: its options in the order on the screen, and where the right one went. */
export type ShownLevelQuestion = {
  question: LevelQuestion;
  options: readonly string[];
  correct: number;
};

/** What the test suggests, once it is over. */
export type LevelTestResult = {
  level: EnglishLevel;
  right: number;
  total: number;
  /** It ended before the last question because the questions had become too hard. */
  stoppedEarly: boolean;
};
