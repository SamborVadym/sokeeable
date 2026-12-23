import { LEVEL_QUESTIONS } from '../../src/data/levelTest';
import { LEVELS } from '../../src/utils/learner';
import {
  levelForScore,
  levelTestResult,
  pickLevelQuestions,
  PER_LEVEL,
  shouldStopEarly,
  showLevelQuestion,
} from '../../src/utils/levelTest';

const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length] as number;
};

describe('pickLevelQuestions', () => {
  it('takes two questions of every level, easy levels first', () => {
    const picked = pickLevelQuestions(LEVEL_QUESTIONS, [], Math.random);
    expect(picked).toHaveLength(PER_LEVEL * LEVELS.length);
    expect(picked.map(({ level }) => level)).toEqual(LEVELS.flatMap((level) => [level, level]));
  });

  it('asks the questions not asked lately first', () => {
    const recent = ['a1-sister', 'a1-cats'];
    const picked = pickLevelQuestions(LEVEL_QUESTIONS, recent, sequence(0.5));
    expect(picked.slice(0, 2).map(({ id }) => id).sort()).toEqual(['a1-coffee', 'a1-from']);
  });
});

describe('showLevelQuestion', () => {
  const [question] = LEVEL_QUESTIONS;
  if (!question) throw new Error('No questions');

  it('shuffles the options and knows where the right one went', () => {
    const shown = showLevelQuestion(question, sequence(0));
    expect([...shown.options].sort()).toEqual([...question.options].sort());
    expect(shown.options[shown.correct]).toBe(question.options[0]);
    expect(shown.correct).not.toBe(0);
  });

  it('can leave the right answer first', () => {
    const shown = showLevelQuestion(question, sequence(0.99));
    expect(shown.options).toEqual(question.options);
    expect(shown.correct).toBe(0);
  });
});

describe('levelForScore', () => {
  it.each([
    [0, 'beginner'],
    [2, 'beginner'],
    [3, 'elementary'],
    [4, 'elementary'],
    [5, 'pre-intermediate'],
    [7, 'intermediate'],
    [8, 'intermediate'],
    [9, 'upper-intermediate'],
    [10, 'upper-intermediate'],
    [11, 'advanced'],
    [12, 'advanced'],
  ])('gives %i right answers of 12 the level %s', (right, level) => {
    expect(levelForScore(right, 12)).toBe(level);
  });

  it('stays in range for odd input', () => {
    expect(levelForScore(20, 12)).toBe('advanced');
    expect(levelForScore(-1, 12)).toBe('beginner');
    expect(levelForScore(0, 0)).toBe('beginner');
  });
});

describe('shouldStopEarly', () => {
  it('stops after three misses among the last four answers', () => {
    expect(shouldStopEarly([false, false])).toBe(false);
    expect(shouldStopEarly([false, true, false, false])).toBe(true);
    expect(shouldStopEarly([true, true, false, true, false])).toBe(false);
    expect(shouldStopEarly([true, true, true, true, false, false, false])).toBe(true);
  });
});

describe('levelTestResult', () => {
  it('counts the questions not reached as not known', () => {
    expect(levelTestResult([true, true, true, false, false, false], 12)).toEqual({
      level: 'elementary',
      right: 3,
      total: 12,
      stoppedEarly: true,
    });
  });

  it('is not early when every question was answered', () => {
    expect(levelTestResult(Array.from({ length: 12 }, () => true), 12)).toEqual({
      level: 'advanced',
      right: 12,
      total: 12,
      stoppedEarly: false,
    });
  });
});
