import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchMistakeCount, parseMistakeCount } from '../../src/lib/mistakes';

const client = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('the mistakes count', () => {
  it('reads the total and each game, and nothing that is not whole counts', () => {
    expect(parseMistakeCount({ total: 3, 'grammar-quiz': 1, 'english-traps': 2, 'sentence-builder': 0 })).toEqual({
      total: 3,
      'grammar-quiz': 1,
      'english-traps': 2,
      'sentence-builder': 0,
    });
    expect(parseMistakeCount({ total: 3, 'grammar-quiz': 1, 'english-traps': -1, 'sentence-builder': 0 })).toBeNull();
    expect(parseMistakeCount({ total: 'many' })).toBeNull();
    expect(parseMistakeCount(null)).toBeNull();
  });

  it('asks my_mistakes, and gives null when it fails', async () => {
    const rpc = jest.fn(async () => ({ data: { total: 0, 'grammar-quiz': 0, 'english-traps': 0, 'sentence-builder': 0 }, error: null }));
    expect(await fetchMistakeCount(client(rpc))).toMatchObject({ total: 0 });
    expect(rpc).toHaveBeenCalledWith('my_mistakes');
    expect(await fetchMistakeCount(client(jest.fn(async () => ({ data: null, error: { message: 'no' } }))))).toBeNull();
    expect(await fetchMistakeCount(client(jest.fn(async () => Promise.reject(new Error('offline')))))).toBeNull();
  });
});
