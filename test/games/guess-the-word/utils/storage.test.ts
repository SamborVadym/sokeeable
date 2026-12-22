import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { readDailyResult, writeDailyResult } from '../../../../src/games/guess-the-word/utils/storage';

const finish = (daily: string | null): GuessFinish => ({
  word: 'plant', meaning: 'A living thing.', uk: 'рослина', solved: true, guesses: [], daily, number: 1, ended: false, counted: false, points: 0,
});

describe('today’s result in the tab', () => {
  beforeEach(() => sessionStorage.clear());

  it('keeps the word of the day’s result for that day only', () => {
    writeDailyResult(finish('2026-12-23'));
    expect(readDailyResult('2026-12-23')?.word).toBe('plant');
    expect(readDailyResult('2026-12-24')).toBeNull();
  });

  it('keeps nothing for practice, and ignores anything broken', () => {
    writeDailyResult(finish(null));
    expect(sessionStorage.length).toBe(0);
    sessionStorage.setItem('guess-the-word:daily', '{bad');
    expect(readDailyResult('2026-12-23')).toBeNull();
    sessionStorage.setItem('guess-the-word:daily', '7');
    expect(readDailyResult('2026-12-23')).toBeNull();
  });

  it('carries on when storage is blocked', () => {
    const blocked = { getItem: () => null, setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(() => writeDailyResult(finish('2026-12-23'), blocked)).not.toThrow();
  });
});
