import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchSummary, parseSummary } from '../../src/lib/platformStats';

describe('platform summary', () => {
  it('reads the totals, and nothing broken', () => {
    expect(parseSummary({ players: 3, rounds: 10, tests: 2, games: '25', words_found: 40, active_today: 1 })).toEqual({
      players: 3,
      games: 25,
      wordsFound: 40,
      activeToday: 1,
    });
    expect(parseSummary({ players: -1, games: 1, words_found: 1, active_today: 1 })).toBeNull();
    // Before the migration that counts every game, there is no total of games.
    expect(parseSummary({ players: 3, rounds: 10, tests: 2, words_found: 40, active_today: 1 })).toBeNull();
    expect(parseSummary(null)).toBeNull();
  });

  it('is null when the database refuses or the call throws', async () => {
    expect(await fetchSummary({ rpc: async () => ({ data: null, error: { message: 'no' } }) } as unknown as SupabaseClient)).toBeNull();
    expect(await fetchSummary({ rpc: () => Promise.reject(new Error('offline')) } as unknown as SupabaseClient)).toBeNull();
  });
});
