import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useDailyWord } from '../../src/hooks/useDailyWord';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';

const wrapper = (client: SupabaseClient | null) => ({ children }: { children: ReactNode }) => (
  <SupabaseContext.Provider value={client}>{children}</SupabaseContext.Provider>
);

type Query = { select: () => Query; eq: jest.Mock; not: () => Query; limit: () => Promise<unknown> };

const clientWith = (rows: unknown[]) => {
  const query: Query = { select: () => query, eq: jest.fn(() => query), not: () => query, limit: async () => ({ data: rows, error: null }) };
  return { client: { from: () => query } as unknown as SupabaseClient, query };
};

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));

describe('useDailyWord', () => {
  it('reads today’s (UTC) finished word of the day once signed in, and forgets it on sign-out', async () => {
    const { client, query } = clientWith([{ solved: false, guesses: ['a', 'b', 'c', 'd', 'e', 'f'] }]);
    const { result } = renderHook(() => useDailyWord(() => new Date('2026-12-29T22:30:00Z')), { wrapper: wrapper(client) });
    expect(result.current).toBeNull();
    signIn();
    await waitFor(() => expect(result.current).toEqual({ solved: false, tries: 6 }));
    // 22:30 UTC is still the 29th (in Kyiv it is already the 30th).
    expect(query.eq).toHaveBeenCalledWith('daily', '2026-12-29');
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(result.current).toBeNull();
  });

  it('stays null while the word isn’t played, and without Supabase', async () => {
    const { client, query } = clientWith([]);
    signIn();
    const { result } = renderHook(() => useDailyWord(), { wrapper: wrapper(client) });
    await waitFor(() => expect(query.eq).toHaveBeenCalled());
    expect(result.current).toBeNull();
    expect(renderHook(() => useDailyWord(), { wrapper: wrapper(null) }).result.current).toBeNull();
  });
});
