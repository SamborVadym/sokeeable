import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useMyTotals } from '../../src/hooks/useMyTotals';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';

const TOTALS = { rounds: 600, tests: 12, words_found: 9000, best_words: [], best_wpm: [], games: { 'word-builder': 600 }, memory_fastest_ms: null, dice_best: null };

const wrap = (rpc: jest.Mock) => ({ children }: { children: ReactNode }) => (
  <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>{children}</SupabaseContext>
);

describe('useMyTotals', () => {
  afterEach(() => act(() => useAppStore.getState().setAuth('signedOut', null)));

  it('reads the totals for the signed-in player, and nothing when signed out or unreadable', async () => {
    const rpc = jest.fn(async () => ({ data: TOTALS, error: null }));
    const signedOut = renderHook(() => useMyTotals(), { wrapper: wrap(rpc) });
    expect(signedOut.result.current).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    signedOut.unmount();

    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
    const { result } = renderHook(() => useMyTotals(), { wrapper: wrap(rpc) });
    // Not before the account's rounds and tests are loaded (the stats wait for them anyway).
    await act(async () => {});
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setRounds([]));
    await act(async () => {});
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setTests([]));
    await waitFor(() => expect(result.current).toMatchObject({ rounds: 600, wordsFound: 9000 }));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('my_totals');

    const failing = renderHook(() => useMyTotals(), { wrapper: wrap(jest.fn(async () => ({ data: null, error: { message: 'no' } }))) });
    await act(async () => {});
    expect(failing.result.current).toBeNull();
    const thrown = renderHook(() => useMyTotals(), { wrapper: wrap(jest.fn(async () => Promise.reject(new Error('offline')))) });
    await act(async () => {});
    expect(thrown.result.current).toBeNull();
  });
});
