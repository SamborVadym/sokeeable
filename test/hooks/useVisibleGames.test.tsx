import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useMistakeCount } from '../../src/hooks/useMistakeCount';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useVisibleGames } from '../../src/hooks/useVisibleGames';
import { useAppStore } from '../../src/store/appStore';

const COUNT = { total: 6, 'grammar-quiz': 1, 'english-traps': 0, 'sentence-builder': 3, 'phrasal-verbs': 1, 'irregular-verbs': 0, 'listen-and-type': 1, 'tense-detective': 0, 'verb-shuffle': 0 };

const wrap = (rpc: jest.Mock | null) => ({ children }: { children: ReactNode }) => (
  <SupabaseContext value={rpc ? ({ rpc } as unknown as SupabaseClient) : null}>{children}</SupabaseContext>
);

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));

describe('My mistakes on the home and Games pages', () => {
  afterEach(() => act(() => useAppStore.getState().setAuth('signedOut', null)));

  it('reads how many mistakes are left only for a signed-in player', async () => {
    const rpc = jest.fn(async () => ({ data: COUNT, error: null }));
    const signedOut = renderHook(() => useMistakeCount(), { wrapper: wrap(rpc) });
    expect(signedOut.result.current).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    signedOut.unmount();

    signIn();
    const { result } = renderHook(() => useMistakeCount(), { wrapper: wrap(rpc) });
    await waitFor(() => expect(result.current).toEqual(COUNT));
    expect(rpc).toHaveBeenCalledWith('my_mistakes');

    const failing = renderHook(() => useMistakeCount(), { wrapper: wrap(jest.fn(async () => ({ data: null, error: { message: 'no' } }))) });
    await act(async () => {});
    expect(failing.result.current).toBeNull();
    const noServer = renderHook(() => useMistakeCount(), { wrapper: wrap(null) });
    expect(noServer.result.current).toBeNull();
  });

  it('shows the game only to a signed-in player with mistakes', async () => {
    const ids = (games: readonly { id: string }[]) => games.map(({ id }) => id);
    const signedOut = renderHook(() => useVisibleGames(), { wrapper: wrap(jest.fn(async () => ({ data: COUNT, error: null }))) });
    expect(ids(signedOut.result.current)).not.toContain('my-mistakes');
    expect(signedOut.result.current).toHaveLength(16);

    signIn();
    const none = renderHook(() => useVisibleGames(), { wrapper: wrap(jest.fn(async () => ({ data: { ...COUNT, total: 0 }, error: null }))) });
    await act(async () => {});
    expect(ids(none.result.current)).not.toContain('my-mistakes');

    const some = renderHook(() => useVisibleGames(), { wrapper: wrap(jest.fn(async () => ({ data: COUNT, error: null }))) });
    await waitFor(() => expect(ids(some.result.current)).toContain('my-mistakes'));
    expect(some.result.current).toHaveLength(17);
  });
});
