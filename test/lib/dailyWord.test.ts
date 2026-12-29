import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchDailyWord } from '../../src/lib/dailyWord';

type Query = { select: jest.Mock; eq: jest.Mock; not: jest.Mock; limit: jest.Mock };

const client = (answer: () => Promise<unknown>) => {
  const query: Query = { select: jest.fn(() => query), eq: jest.fn(() => query), not: jest.fn(() => query), limit: jest.fn(answer) };
  return { supabase: { from: jest.fn(() => query) } as unknown as SupabaseClient, query };
};

describe('fetchDailyWord', () => {
  it('reads the account’s finished word of the day of one day', async () => {
    const { supabase, query } = client(async () => ({ data: [{ solved: true, guesses: ['plate', 'plant'] }], error: null }));
    expect(await fetchDailyWord(supabase, '2026-12-29')).toEqual({ played: true, solved: true, tries: 2 });
    expect(supabase.from).toHaveBeenCalledWith('guess_runs');
    expect(query.select).toHaveBeenCalledWith('solved, guesses');
    expect(query.eq).toHaveBeenCalledWith('daily', '2026-12-29');
    expect(query.not).toHaveBeenCalledWith('finished_at', 'is', null);
  });

  it('says when it isn’t played yet', async () => {
    const { supabase } = client(async () => ({ data: [], error: null }));
    expect(await fetchDailyWord(supabase, '2026-12-29')).toEqual({ played: false });
  });

  it('is null when the reply is refused, odd or can’t be had', async () => {
    const answers = [
      async () => ({ data: null, error: { message: 'no' } }),
      async () => ({ data: [null], error: null }),
      async () => ({ data: [{ solved: 'yes', guesses: [] }], error: null }),
      async () => ({ data: [{ solved: false, guesses: 'plant' }], error: null }),
      () => Promise.reject(new Error('offline')),
    ];
    for (const answer of answers) expect(await fetchDailyWord(client(answer).supabase, '2026-12-29')).toBeNull();
  });
});
