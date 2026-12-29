import { localTime, localWeekdayTime, msToNextUtcDay, nextUtcDay, nextUtcWeek, utcDay } from '../../src/utils/utcClock';

describe('utcClock', () => {
  it('gives the UTC day, whatever the time zone', () => {
    expect(utcDay(new Date('2026-12-29T23:59:59Z'))).toBe('2026-12-29');
    expect(utcDay(new Date('2026-12-30T00:00:00Z'))).toBe('2026-12-30');
  });

  it('finds the next 00:00 UTC, across months and years', () => {
    expect(nextUtcDay(new Date('2026-12-29T17:40:00Z')).toISOString()).toBe('2026-12-30T00:00:00.000Z');
    expect(nextUtcDay(new Date('2026-12-31T00:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(msToNextUtcDay(new Date('2026-12-29T23:00:00Z'))).toBe(3_600_000);
  });

  it('finds the next Monday 00:00 UTC (a Monday gives the one a week later)', () => {
    expect(nextUtcWeek(new Date('2026-12-29T17:40:00Z')).toISOString()).toBe('2027-01-04T00:00:00.000Z');
    expect(nextUtcWeek(new Date('2027-01-03T23:59:00Z')).toISOString()).toBe('2027-01-04T00:00:00.000Z');
    expect(nextUtcWeek(new Date('2027-01-04T00:00:00Z')).toISOString()).toBe('2027-01-11T00:00:00.000Z');
  });

  it('shows a moment on the player’s own clock', () => {
    const at = new Date('2027-01-04T00:00:00Z');
    const hours = String(at.getHours()).padStart(2, '0');
    const minutes = String(at.getMinutes()).padStart(2, '0');
    expect(localTime(at, 'en')).toBe(`${hours}:${minutes}`);
    expect(localWeekdayTime(at, 'en')).toBe(`${at.toLocaleDateString('en', { weekday: 'short' })} ${hours}:${minutes}`);
  });
});
