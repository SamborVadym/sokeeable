import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useTurnAway } from '../../src/hooks/useTurnAway';

let hidden = false;
const setHidden = (value: boolean) =>
  act(() => {
    hidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
  });

const setup = (client: SupabaseClient | null = ({ rpc: jest.fn(async () => ({ data: null, error: null })) }) as unknown as SupabaseClient) => {
  const wrapper = ({ children }: { children: ReactNode }) => <SupabaseContext.Provider value={client}>{children}</SupabaseContext.Provider>;
  const view = renderHook(({ active, id }: { active: boolean; id: string | null }) => useTurnAway('word-dice', 'duel', id, active), {
    wrapper,
    initialProps: { active: true, id: 'd-1' as string | null },
  });
  return { ...view, rpc: (client as unknown as { rpc: jest.Mock } | null)?.rpc };
};

describe('useTurnAway', () => {
  beforeAll(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  });
  beforeEach(() => {
    hidden = false;
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('tells the database about leaving, and asks after 3 seconds or more away', () => {
    const { result, rpc } = setup();
    setHidden(true);
    setHidden(true);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('leave_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: 'd-1' });
    act(() => jest.advanceTimersByTime(14_000));
    setHidden(false);
    expect(rpc).toHaveBeenLastCalledWith('back_to_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: 'd-1' });
    expect(result.current.seconds).toBe(14);
    expect(result.current.kind).toBe('duel');
    act(() => result.current.dismiss());
    expect(result.current.seconds).toBeNull();
  });

  it('doesn’t ask after a short absence, nor when the page just becomes visible', () => {
    const { result, rpc } = setup();
    setHidden(false);
    expect(rpc).not.toHaveBeenCalled();
    setHidden(true);
    act(() => jest.advanceTimersByTime(2000));
    setHidden(false);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(result.current.seconds).toBeNull();
  });

  it('leaves the absence open when the turn ends while the player is away', () => {
    const { result, rerender, rpc } = setup();
    setHidden(true);
    rerender({ active: false, id: 'd-1' });
    act(() => jest.advanceTimersByTime(30_000));
    setHidden(false);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(result.current.seconds).toBeNull();
  });

  it('drops the question when the turn is over', () => {
    const { result, rerender } = setup();
    setHidden(true);
    act(() => jest.advanceTimersByTime(5000));
    setHidden(false);
    expect(result.current.seconds).toBe(5);
    rerender({ active: false, id: 'd-1' });
    expect(result.current.seconds).toBeNull();
  });

  it('does nothing without a turn or without Supabase', () => {
    const { rerender, rpc } = setup();
    rerender({ active: true, id: null });
    setHidden(true);
    setHidden(false);
    expect(rpc).not.toHaveBeenCalled();
    const offline = setup(null);
    setHidden(true);
    act(() => jest.advanceTimersByTime(5000));
    setHidden(false);
    expect(offline.result.current.seconds).toBeNull();
  });
});
