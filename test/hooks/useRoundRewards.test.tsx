import { act, renderHook } from '@testing-library/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { REWARD_CHECKS_MS, useRoundRewards, useRoundStartSync } from '../../src/hooks/useRoundRewards';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';
import { dayKey } from '../../src/utils/activity';
import { progressClient, type ProgressState } from '../mocks/progressRpc';

const wrap = (client: SupabaseClient | null) => ({ children }: { children: ReactNode }) => <SupabaseContext value={client}>{children}</SupabaseContext>;
const today = dayKey(new Date());
const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
const flush = () => act(async () => {});
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe('useRoundStartSync', () => {
  it('notes where the player stands each time a round starts', async () => {
    const state: ProgressState = { points: 10, days: [] };
    const { client, rpc } = progressClient(state);
    signIn();
    renderHook(() => useRoundStartSync(client));
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setRoundOn(true));
    await flush();
    expect(useAppStore.getState().roundStart).toEqual(expect.objectContaining({ userId: 'u1', points: 10 }));
    act(() => useAppStore.getState().setRoundOn(false));
    // The next round starts from scratch.
    state.points = 25;
    act(() => useAppStore.getState().setRoundOn(true));
    expect(useAppStore.getState().roundStart).toBeNull();
    await flush();
    expect(useAppStore.getState().roundStart?.points).toBe(25);
  });

  it('starts from what the last end screen read, once, instead of reading again', async () => {
    const { client, rpc } = progressClient({ points: 40, days: [] });
    signIn();
    renderHook(() => useRoundStartSync(client));
    const progress = { userId: 'u1', week: '2026-12-21', points: 30, streak: 1, today: 1, levels: {} };
    act(() => useAppStore.getState().setRoundEnd({ progress, at: Date.now() }));
    act(() => useAppStore.getState().setRoundOn(true));
    await flush();
    expect(rpc).not.toHaveBeenCalled();
    expect(useAppStore.getState().roundStart).toEqual(progress);
    expect(useAppStore.getState().roundEnd).toBeNull();
    act(() => useAppStore.getState().setRoundOn(false));
    act(() => useAppStore.getState().setRoundOn(true));
    await flush();
    expect(useAppStore.getState().roundStart?.points).toBe(40);
  });

  it('reads nothing signed out or without Supabase, and drops a read that comes too late', async () => {
    const { client, rpc } = progressClient({ points: 10, days: [] });
    renderHook(() => useRoundStartSync(client));
    act(() => useAppStore.getState().setRoundOn(true));
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setRoundOn(false));

    signIn();
    const late = renderHook(() => useRoundStartSync(null));
    act(() => useAppStore.getState().setRoundOn(true));
    expect(useAppStore.getState().roundStart).toBeNull();
    late.unmount();
  });

  it('forgets a read when the round ends before it arrives', async () => {
    const { client } = progressClient({ points: 10, days: [] });
    signIn();
    renderHook(() => useRoundStartSync(client));
    act(() => {
      useAppStore.getState().setRoundOn(true);
      useAppStore.getState().setRoundOn(false);
    });
    await flush();
    expect(useAppStore.getState().roundStart).toBeNull();
  });
});

describe('useRoundRewards', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const started = (points = 10) =>
    act(() => useAppStore.getState().setRoundStart({ userId: 'u1', week: '2026-12-21', points, streak: 0, today: 0, levels: {} }));

  it('shows what changed since the round started', async () => {
    signIn();
    started();
    const { client } = progressClient({ points: 22, days: [{ day: today, count: 1 }] });
    const { result } = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    expect(result.current).toBeNull();
    await advance(REWARD_CHECKS_MS[0]);
    expect(result.current).toEqual(expect.objectContaining({ points: 12, streak: 1 }));
    // The round is counted: the next one starts from this read.
    expect(useAppStore.getState().roundEnd?.progress).toEqual(expect.objectContaining({ userId: 'u1', points: 22 }));
  });

  it('reads once more when the result wasn’t counted yet, then shows what it finds', async () => {
    signIn();
    started();
    const state: ProgressState = { points: 10, days: [] };
    const { client, rpc } = progressClient(state);
    const { result } = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    await advance(REWARD_CHECKS_MS[0]);
    expect(result.current).toBeNull();
    await advance(REWARD_CHECKS_MS[1] - REWARD_CHECKS_MS[0]);
    expect(result.current).toEqual({ points: 0, streak: null, goal: false, badges: [] });
    expect(rpc).toHaveBeenCalledTimes(6);
    // Nothing earned may mean not counted yet: the next round reads afresh.
    expect(useAppStore.getState().roundEnd).toBeNull();
  });

  it('ignores a read that fails, and shows nothing for another player or without a start', async () => {
    signIn();
    const { client, rpc } = progressClient({ points: 10, days: [], broken: 'my_league' });
    const none = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    await advance(5000);
    expect(rpc).not.toHaveBeenCalled();
    none.unmount();

    act(() => useAppStore.getState().setRoundStart({ userId: 'u2', week: '2026-12-21', points: 0, streak: 0, today: 0, levels: {} }));
    const other = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    await advance(5000);
    expect(rpc).not.toHaveBeenCalled();
    other.unmount();

    started();
    const failing = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    await advance(5000);
    expect(failing.result.current).toBeNull();
    failing.unmount();
  });

  it('stops reading when the end screen closes', async () => {
    signIn();
    started();
    const { client, rpc } = progressClient({ points: 10, days: [] });
    const { unmount } = renderHook(() => useRoundRewards(), { wrapper: wrap(client) });
    unmount();
    await advance(5000);
    expect(rpc).not.toHaveBeenCalled();
  });
});
