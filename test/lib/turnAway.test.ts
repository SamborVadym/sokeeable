import type { SupabaseClient } from '@supabase/supabase-js';
import { backToTurn, fetchDuelAway, leaveTurn } from '../../src/lib/turnAway';

const clientWith = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;
const TURN = { game: 'word-dice', kind: 'duel', id: 'd-1' } as const;

describe('turnAway lib', () => {
  it('tells the database when the player leaves and comes back', async () => {
    const rpc = jest.fn(async () => ({ data: null, error: null }));
    await leaveTurn(clientWith(rpc), TURN);
    await backToTurn(clientWith(rpc), TURN);
    expect(rpc).toHaveBeenNthCalledWith(1, 'leave_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: 'd-1' });
    expect(rpc).toHaveBeenNthCalledWith(2, 'back_to_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: 'd-1' });
  });

  it('never throws when the connection drops', async () => {
    const rpc = jest.fn(async () => {
      throw new Error('offline');
    });
    await expect(leaveTurn(clientWith(rpc), TURN)).resolves.toBeUndefined();
    await expect(backToTurn(clientWith(rpc), TURN)).resolves.toBeUndefined();
    await expect(fetchDuelAway(clientWith(rpc), 'word-dice', 'd-1')).resolves.toBeNull();
  });

  it('reads both players’ time away in a duel', async () => {
    const rpc = jest.fn(async () => ({ data: { creator: { times: 1, seconds: 7, gone: false }, opponent: null }, error: null }));
    await expect(fetchDuelAway(clientWith(rpc), 'swipe-cards', 'd-2')).resolves.toEqual({ creator: { times: 1, seconds: 7, gone: false }, opponent: null });
    expect(rpc).toHaveBeenCalledWith('duel_away', { p_game: 'swipe-cards', p_duel: 'd-2' });
    const failing = jest.fn(async () => ({ data: null, error: { message: 'no' } }));
    await expect(fetchDuelAway(clientWith(failing), 'swipe-cards', 'd-2')).resolves.toBeNull();
  });
});
