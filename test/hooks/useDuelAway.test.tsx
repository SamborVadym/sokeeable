import type { SupabaseClient } from '@supabase/supabase-js';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useDuelAway } from '../../src/hooks/useDuelAway';
import { SupabaseContext } from '../../src/hooks/useSupabase';

type Duel = { id: string; me: 'creator' | 'opponent' | null } | null;

const setup = (rpc: jest.Mock, duel: Duel) => {
  const client = { rpc } as unknown as SupabaseClient;
  const wrapper = ({ children }: { children: ReactNode }) => <SupabaseContext.Provider value={client}>{children}</SupabaseContext.Provider>;
  return renderHook(({ value }: { value: Duel }) => useDuelAway('memory-match', value), { wrapper, initialProps: { value: duel } });
};

describe('useDuelAway', () => {
  it('reads both players’ time away for a player, again whenever the duel is read again', async () => {
    const rpc = jest.fn(async () => ({ data: { creator: null, opponent: { times: 1, seconds: 6, gone: false } }, error: null }));
    const { result, rerender } = setup(rpc, { id: 'd-1', me: 'creator' });
    await waitFor(() => expect(result.current).toEqual({ creator: null, opponent: { times: 1, seconds: 6, gone: false } }));
    expect(rpc).toHaveBeenCalledWith('duel_away', { p_game: 'memory-match', p_duel: 'd-1' });
    rerender({ value: { id: 'd-1', me: 'creator' } });
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
  });

  it('reads nothing for a visitor or a missing duel', () => {
    const rpc = jest.fn();
    const visitor = setup(rpc, { id: 'd-1', me: null });
    expect(visitor.result.current).toBeNull();
    const missing = setup(rpc, null);
    expect(missing.result.current).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('never shows one duel’s time away on another', async () => {
    const rpc = jest.fn(async () => ({ data: { creator: { times: 1, seconds: 3, gone: false }, opponent: null }, error: null }));
    const { result, rerender } = setup(rpc, { id: 'd-1', me: 'opponent' });
    await waitFor(() => expect(result.current).not.toBeNull());
    rpc.mockImplementation(() => new Promise(() => undefined));
    rerender({ value: { id: 'd-2', me: 'opponent' } });
    expect(result.current).toBeNull();
  });
});
