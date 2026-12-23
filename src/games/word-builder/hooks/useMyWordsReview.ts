import { useReviewSummary } from '../../../hooks/useReviewSummary';
import { useSupabase } from '../../../hooks/useSupabase';

/**
 * My words' "Review" line: shown when there are saved words and an account can keep the schedule (with Supabase;
 * signed out, the review asks to sign in). `due` is how many are due today, null while unknown or signed out.
 */
export const useMyWordsReview = (saved: number) => {
  const client = useSupabase();
  const summary = useReviewSummary();
  return { show: client !== null && saved > 0, due: summary?.due ?? null };
};
