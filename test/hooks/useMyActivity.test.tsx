import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useMyActivity } from '../../src/hooks/useMyActivity';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';

const wrap = (rpc: jest.Mock) => ({ children }: { children: ReactNode }) => (
  <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>{children}</SupabaseContext>
);

describe('useMyActivity', () => {
  afterEach(() => act(() => useAppStore.getState().setAuth('signedOut', null)));

  it('reads the days for the signed-in player, and nothing when signed out or unreadable', async () => {
    const rpc = jest.fn(async () => ({ data: [{ day: '2026-12-19', count: 4 }], error: null }));
    const signedOut = renderHook(() => useMyActivity(), { wrapper: wrap(rpc) });
    expect(signedOut.result.current).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    signedOut.unmount();

    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
    const { result } = renderHook(() => useMyActivity(), { wrapper: wrap(rpc) });
    // Not before the account's rounds and tests are loaded (the stats wait for them anyway).
    await act(async () => {});
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setRounds([]));
    await act(async () => {});
    expect(rpc).not.toHaveBeenCalled();
    act(() => useAppStore.getState().setTests([]));
    await waitFor(() => expect(result.current).toEqual(new Map([['2026-12-19', 4]])));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('my_activity', { p_tz: expect.any(String) });

    const failing = renderHook(() => useMyActivity(), { wrapper: wrap(jest.fn(async () => ({ data: null, error: { message: 'no' } }))) });
    await act(async () => {});
    expect(failing.result.current).toBeNull();
  });
});
