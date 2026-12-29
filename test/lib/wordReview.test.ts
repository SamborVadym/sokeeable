import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchReviewQueue, fetchReviewSummary, sendReview } from '../../src/lib/wordReview';
import { localTimeZone } from '../../src/utils/utcClock';

const client = (answer: () => Promise<unknown>) => ({ rpc: jest.fn(answer) }) as unknown as SupabaseClient & { rpc: jest.Mock };
const refused = () => client(async () => ({ data: null, error: { message: 'no' } }));
const offline = () => client(() => Promise.reject(new Error('offline')));

describe('word review calls', () => {
  it('asks for the words due in the player’s time zone', async () => {
    const supabase = client(async () => ({ data: { due: 1, words: [{ word: 'apple', box: 0, reviews: 0 }] }, error: null }));
    expect(await fetchReviewQueue(supabase, 'Europe/Kyiv', 5)).toEqual({ due: 1, words: [{ word: 'apple', box: 0, reviews: 0 }] });
    expect(supabase.rpc).toHaveBeenCalledWith('review_words', { p_tz: 'Europe/Kyiv', p_limit: 5 });
    await fetchReviewQueue(supabase);
    expect(supabase.rpc).toHaveBeenLastCalledWith('review_words', { p_tz: localTimeZone(), p_limit: 10 });
  });

  it('reads the summary', async () => {
    const supabase = client(async () => ({ data: { due: 2, saved: 4 }, error: null }));
    expect(await fetchReviewSummary(supabase)).toEqual({ due: 2, saved: 4 });
    expect(supabase.rpc).toHaveBeenCalledWith('review_summary', { p_tz: localTimeZone() });
  });

  it('sends one answer', async () => {
    const supabase = client(async () => ({ data: { box: 1 }, error: null }));
    expect(await sendReview(supabase, 'apple', 'good', 'UTC')).toBe(true);
    expect(supabase.rpc).toHaveBeenCalledWith('review_word', { p_word: 'apple', p_grade: 'good', p_tz: 'UTC' });
    expect(await sendReview(supabase, 'apple', 'hard')).toBe(true);
  });

  it('is null or false when the database refuses or cannot be reached', async () => {
    for (const make of [refused, offline]) {
      expect(await fetchReviewQueue(make())).toBeNull();
      expect(await fetchReviewSummary(make())).toBeNull();
      expect(await sendReview(make(), 'apple', 'again')).toBe(false);
    }
  });
});
