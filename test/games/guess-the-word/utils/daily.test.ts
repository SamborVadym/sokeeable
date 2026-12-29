import { msToNextWord, timeLeft, dailyIndex, dayNumber, utcDay } from '../../../../src/games/guess-the-word/utils/daily';

describe('the word of the day', () => {
  it('changes at 00:00 UTC', () => {
    expect(utcDay(new Date('2026-12-22T23:59:00Z'))).toBe('2026-12-22');
    expect(utcDay(new Date('2026-12-23T00:01:00Z'))).toBe('2026-12-23');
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

describe('the next word of the day', () => {
  it('comes at 00:00 UTC, whatever the player’s time zone', () => {
    expect(msToNextWord(new Date('2026-12-23T11:45:00Z'))).toBe((12 * 60 + 15) * 60_000);
    expect(msToNextWord(new Date('2026-12-23T23:59:30Z'))).toBe(30_000);
  });

  it('shows hours and minutes, rounded up to a minute', () => {
    expect(timeLeft((12 * 60 + 15) * 60_000)).toEqual({ hours: 12, minutes: 15 });
    expect(timeLeft(30_000)).toEqual({ hours: 0, minutes: 1 });
    expect(timeLeft(61 * 60_000 - 1)).toEqual({ hours: 1, minutes: 1 });
  });
});
