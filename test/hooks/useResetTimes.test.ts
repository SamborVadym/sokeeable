import { renderHook } from '@testing-library/react';
import { useResetTimes } from '../../src/hooks/useResetTimes';
import { localTime, localWeekdayTime } from '../../src/utils/utcClock';

describe('useResetTimes', () => {
  it('gives the next 00:00 UTC and the next Monday 00:00 UTC on the player’s own clock', () => {
    const { result } = renderHook(() => useResetTimes(() => new Date('2026-12-29T17:40:00Z')));
    expect(result.current).toEqual({
      day: localTime(new Date('2026-12-30T00:00:00Z'), 'en'),
      week: localWeekdayTime(new Date('2027-01-04T00:00:00Z'), 'en'),
    });
  });
});
