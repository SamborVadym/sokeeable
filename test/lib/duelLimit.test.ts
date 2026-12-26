import type { SupabaseClient } from '@supabase/supabase-js';
import { createDuelWith } from '../../src/lib/duelLimit';

const clientWith = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('createDuelWith', () => {
  it('passes the game’s function and arguments and gives the new duel', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: 'abc', error: null });
    await expect(createDuelWith(clientWith(rpc), 'create_memory_duel', { p_level: 'easy' })).resolves.toEqual({ id: 'abc' });
    expect(rpc).toHaveBeenCalledWith('create_memory_duel', { p_level: 'easy' });
  });

  it('says when today’s duels are used up', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: null, error: { message: 'daily duel limit', details: '10' } });
    await expect(createDuelWith(clientWith(rpc), 'create_duel')).resolves.toEqual({ limit: 10 });
  });

  it('gives null when the call throws', async () => {
    const rpc = jest.fn().mockRejectedValue(new Error('offline'));
    await expect(createDuelWith(clientWith(rpc), 'create_duel')).resolves.toBeNull();
  });
});
