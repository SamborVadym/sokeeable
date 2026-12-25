import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchMistakeCount, parseMistakeCount } from '../../src/lib/mistakes';

const client = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('the mistakes count', () => {
  it('reads the total and each game, and nothing that is not whole counts', () => {
    const all = { 'grammar-quiz': 1, 'english-traps': 2, 'sentence-builder': 0, 'phrasal-verbs': 3, 'irregular-verbs': 5, 'listen-and-type': 4 };
    expect(parseMistakeCount({ total: 10, ...all })).toEqual({ total: 10, ...all });
    expect(parseMistakeCount({ total: 3, ...all, 'english-traps': -1 })).toBeNull();
    expect(parseMistakeCount({ total: 3, 'grammar-quiz': 1, 'english-traps': 2, 'sentence-builder': 0 })).toMatchObject({ 'phrasal-verbs': 0, 'irregular-verbs': 0, 'listen-and-type': 0 });
    expect(parseMistakeCount({ total: 'many' })).toBeNull();
    expect(parseMistakeCount(null)).toBeNull();
  });

  it('asks my_mistakes, and gives null when it fails', async () => {
    const rpc = jest.fn(async () => ({ data: { total: 0, 'grammar-quiz': 0, 'english-traps': 0, 'sentence-builder': 0, 'phrasal-verbs': 0, 'irregular-verbs': 0, 'listen-and-type': 0 }, error: null }));
    expect(await fetchMistakeCount(client(rpc))).toMatchObject({ total: 0 });
    expect(rpc).toHaveBeenCalledWith('my_mistakes');
    expect(await fetchMistakeCount(client(jest.fn(async () => ({ data: null, error: { message: 'no' } }))))).toBeNull();
    expect(await fetchMistakeCount(client(jest.fn(async () => Promise.reject(new Error('offline')))))).toBeNull();
  });
});
