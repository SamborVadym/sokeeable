import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchRematch, startRematch } from '../../src/lib/rematch';

const clientOf = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('rematch calls', () => {
  it('reads a duel’s rematch', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'd-2', error: null });
    await expect(fetchRematch(clientOf(rpc), 'memory-match', 'd-1')).resolves.toBe('d-2');
    expect(rpc).toHaveBeenCalledWith('duel_rematch', { p_game: 'memory-match', p_duel: 'd-1' });
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(fetchRematch(clientOf(rpc), 'memory-match', 'd-1')).resolves.toBeNull();
    rpc.mockRejectedValue(new Error('offline'));
    await expect(fetchRematch(clientOf(rpc), 'memory-match', 'd-1')).resolves.toBeNull();
  });

  it('starts a rematch', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'd-2', error: null });
    await expect(startRematch(clientOf(rpc), 'swipe-cards', 'd-1')).resolves.toEqual({ id: 'd-2' });
    expect(rpc).toHaveBeenCalledWith('rematch_duel', { p_game: 'swipe-cards', p_duel: 'd-1' });
    rpc.mockRejectedValue(new Error('offline'));
    await expect(startRematch(clientOf(rpc), 'swipe-cards', 'd-1')).resolves.toBeNull();
  });
});
