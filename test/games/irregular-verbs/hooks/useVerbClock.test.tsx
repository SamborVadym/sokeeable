import { act, renderHook } from '@testing-library/react';
import { useVerbClock } from '../../../../src/games/irregular-verbs/hooks/useVerbClock';

describe('useVerbClock', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('counts down, calls time up once, and stands still when stopped or without a deadline', () => {
    let now = 0;
    const clock = () => now;
    const timeUp = jest.fn();
    const { result, rerender } = renderHook(({ deadline, running }) => useVerbClock(deadline, running, 15, timeUp, clock), {
      initialProps: { deadline: null as number | null, running: false },
    });
    expect(result.current).toEqual({ secondsLeft: 15, share: 1 });
    rerender({ deadline: 15_000, running: true });
    now = 4_500;
    act(() => jest.advanceTimersByTime(200));
    expect(result.current.secondsLeft).toBe(11);
    expect(result.current.share).toBeCloseTo(0.7);
    rerender({ deadline: 15_000, running: false });
    now = 10_000;
    act(() => jest.advanceTimersByTime(1000));
    expect(result.current.secondsLeft).toBe(11);
    rerender({ deadline: 15_000, running: true });
    now = 16_000;
    act(() => jest.advanceTimersByTime(600));
    expect(result.current).toEqual({ secondsLeft: 0, share: 0 });
    expect(timeUp).toHaveBeenCalledTimes(1);
  });
});
