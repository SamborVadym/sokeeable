import { localTimeZone } from '../../src/utils/utcClock';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchAchievements } from '../../src/lib/achievements';

const withRpc = (rpc: () => Promise<unknown>) => ({ rpc }) as unknown as SupabaseClient;

describe('fetchAchievements', () => {
  it('reads the counts from my_achievements', async () => {
    const rpc = jest.fn(async () => ({ data: { results: 1, games: 1, streak: 1, early: 0, night: 0, photo: 0, duel_wins: 0, words: 3, long_word: 3, daily: 0, typing_tests: 0, traps_runs: 0, grammar_runs: 0, typing_wpm: 0, typing_perfect: 0, traps_best: 0, grammar_best: 0, sentences: 0, memory_boards: 0, memory_clean: 0, memory_fastest_ms: null, picture_rounds: 0, picture_perfect: 0, dice_rounds: 0, dice_best: 0, dice_long: 0, swipe_rounds: 0, swipe_best: 0, swipe_clean: 0, guess_solved: 0, guess_sharp: 0, guess_streak: 0, listen_rounds: 0, listen_perfect: 0, listen_sentences: 0, phrasal_rounds: 0, phrasal_perfect: 0, phrasal_right: 0, mistakes_fixed: 0, irregular_rounds: 0, irregular_perfect: 0, irregular_verbs: 0, groups_rounds: 0, groups_perfect: 0, groups_found: 0, tense_rounds: 0, tense_perfect: 0, tense_solved: 0, verb_rounds: 0, verb_perfect: 0, verb_right: 0 }, error: null }));
    await expect(fetchAchievements(withRpc(rpc))).resolves.toEqual(expect.objectContaining({ results: 1, words: 3 }));
    expect(rpc).toHaveBeenCalledWith('my_achievements', { p_tz: localTimeZone() });
  });

  it('gives null when they can’t be read', async () => {
    await expect(fetchAchievements(withRpc(async () => ({ data: null, error: { message: 'no' } })))).resolves.toBeNull();
    await expect(fetchAchievements(withRpc(async () => Promise.reject(new Error('offline'))))).resolves.toBeNull();
  });
});
