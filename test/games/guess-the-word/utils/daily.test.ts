import { dailyIndex, dayNumber, kyivDay } from '../../../../src/games/guess-the-word/utils/daily';

describe('the word of the day', () => {
  it('changes at midnight in Kyiv', () => {
    expect(kyivDay(new Date('2026-12-22T21:59:00Z'))).toBe('2026-12-22');
    expect(kyivDay(new Date('2026-12-22T22:01:00Z'))).toBe('2026-12-23');
  });

  it('is number 1 on the game’s first day', () => {
    expect(dayNumber('2026-12-23')).toBe(1);
    expect(dayNumber('2027-01-01')).toBe(10);
  });

  it('walks through the list and starts again (days before the first too)', () => {
    expect(dailyIndex('2026-12-23', 5)).toBe(1);
    expect(dailyIndex('2026-12-27', 5)).toBe(0);
    expect(dailyIndex('2026-12-20', 5)).toBe(3);
  });
});
