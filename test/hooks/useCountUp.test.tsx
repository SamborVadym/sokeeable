import { act, renderHook } from '@testing-library/react';
import { useCountUp } from '../../src/hooks/useCountUp';

describe('useCountUp', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, 'matchMedia');
    jest.restoreAllMocks();
  });

  it('shows the number at once where nothing may move', () => {
    const { result, rerender } = renderHook(({ n }) => useCountUp(n), { initialProps: { n: 12 } });
    expect(result.current).toBe(12);
    rerender({ n: 14 });
    expect(result.current).toBe(14);
  });

  it('counts up from 0 frame by frame and stops at the number', () => {
    Object.assign(window, { matchMedia: () => ({ matches: false }) });
    const frames: FrameRequestCallback[] = [];
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
    const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const { result, unmount } = renderHook(() => useCountUp(20, 100));
    expect(result.current).toBe(0);
    act(() => frames.shift()?.(1000));
    act(() => frames.shift()?.(1050));
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(20);
    act(() => frames.shift()?.(1100));
    expect(result.current).toBe(20);
    expect(frames).toHaveLength(0);
    unmount();
    expect(cancel).toHaveBeenCalled();
  });
});
