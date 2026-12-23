import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReviewGrade, ReviewQueue, ReviewSummary } from '../types/review';
import { parseReviewQueue, parseReviewSummary } from '../utils/reviewParse';

/** The player's time zone: the review's days are their local calendar days. */
export const localTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Words due today, for one review session (most overdue first); null when they can't be read. */
export const fetchReviewQueue = async (client: SupabaseClient, timeZone = localTimeZone(), limit = 10): Promise<ReviewQueue | null> => {
  try {
    const { data, error } = await client.rpc('review_words', { p_tz: timeZone, p_limit: limit });
    return error ? null : parseReviewQueue(data);
  } catch {
    return null;
  }
};

/** How many saved words are due today and how many are saved; null when it can't be read. */
export const fetchReviewSummary = async (client: SupabaseClient, timeZone = localTimeZone()): Promise<ReviewSummary | null> => {
  try {
    const { data, error } = await client.rpc('review_summary', { p_tz: timeZone });
    return error ? null : parseReviewSummary(data);
  } catch {
    return null;
  }
};

/** Writes one answer (the database works out when the word comes back). Reports whether it worked. */
export const sendReview = async (client: SupabaseClient, word: string, grade: ReviewGrade, timeZone = localTimeZone()): Promise<boolean> => {
  try {
    const { error } = await client.rpc('review_word', { p_word: word, p_grade: grade, p_tz: timeZone });
    return !error;
  } catch {
    return false;
  }
};
