import { act, renderHook } from '@testing-library/react';
import { useDuelCreation } from '../../src/hooks/useDuelCreation';

describe('useDuelCreation', () => {
  it('opens a new duel', async () => {
    const open = jest.fn();
    const { result } = renderHook(() => useDuelCreation());
    await act(() => result.current.create(() => Promise.resolve({ id: 'abc' }), open));
    expect(open).toHaveBeenCalledWith('abc');
    expect(result.current.state).toBe('idle');
  });

  it('says when today’s duels are used up, and when the duel couldn’t be made', async () => {
    const open = jest.fn();
    const { result } = renderHook(() => useDuelCreation());
    await act(() => result.current.create(() => Promise.resolve({ limit: 10 }), open));
    expect(result.current).toMatchObject({ state: 'limit', limit: 10 });
    await act(() => result.current.create(() => Promise.resolve(null), open));
    expect(result.current.state).toBe('failed');
    expect(open).not.toHaveBeenCalled();
  });
});
