import type { EnglishLevel } from '../types/learner';
import type { LevelQuestion, LevelTestResult, ShownLevelQuestion } from '../types/levelTest';
import { LEVELS } from './learner';
import { freshFirst } from './recentPicks';

/** Questions asked for each level, so the whole test is 12 questions. */
export const PER_LEVEL = 2;

/** The tab's questions asked lately, so taking the test again brings other questions while there are any. */
export const LEVEL_TEST_RECENT_KEY = 'level-test:recent';

/** The test ends early after this many wrong (or "I don't know") answers among the last few. */
const STOP_AFTER_MISSES = 3;
const STOP_WINDOW = 4;

/** `PER_LEVEL` questions of each level, easy levels first, the ones not asked lately first. */
export const pickLevelQuestions = (
  bank: readonly LevelQuestion[],
  recent: readonly string[],
  random: () => number,
): LevelQuestion[] =>
  LEVELS.flatMap((level) => {
    const ofLevel = bank.filter((question) => question.level === level);
    const order = freshFirst(
      ofLevel.map(({ id }) => id),
      recent,
      random,
    ).slice(0, PER_LEVEL);
    return order.map((id) => ofLevel.find((question) => question.id === id) as LevelQuestion);
  });

/** The question with its options shuffled (Fisher–Yates). */
export const showLevelQuestion = (question: LevelQuestion, random: () => number): ShownLevelQuestion => {
  const order = question.options.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other] as number, order[index] as number];
  }
  return { question, options: order.map((index) => question.options[index] as string), correct: order.indexOf(0) };
};

/**
 * The level for a number of right answers out of the whole test: every two right answers is one level up, from
 * Beginner at 0-2 to Advanced at 11-12 (the questions go from easy to hard, two of each level).
 */
export const levelForScore = (right: number, total: number): EnglishLevel => {
  const share = total > 0 ? Math.max(0, Math.min(right, total)) / total : 0;
  const index = Math.min(LEVELS.length - 1, Math.max(0, Math.ceil(share * LEVELS.length) - 1));
  return LEVELS[index] as EnglishLevel;
};

/** Stop once the questions are clearly too hard: 3 misses among the last 4 answers. */
export const shouldStopEarly = (answers: readonly boolean[]): boolean =>
  answers.slice(-STOP_WINDOW).filter((right) => !right).length >= STOP_AFTER_MISSES;

/** The suggestion from the answers given so far (questions not reached count as not known). */
export const levelTestResult = (answers: readonly boolean[], total: number): LevelTestResult => {
  const right = answers.filter(Boolean).length;
  return { level: levelForScore(right, total), right, total, stoppedEarly: answers.length < total };
};
