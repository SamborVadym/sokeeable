import { useEffect, useState } from 'react';
import { fetchReviewSummary } from '../lib/wordReview';
import { useAppStore } from '../store/appStore';
import type { ReviewSummary } from '../types/review';
import { useSupabase } from './useSupabase';

/** How many saved words are due for review today (and how many are saved). Null signed out, until read, or when it can't be. */
export const useReviewSummary = (): ReviewSummary | null => {
  const client = useSupabase();
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const [loaded, setLoaded] = useState<{ userId: string; summary: ReviewSummary | null } | null>(null);

  useEffect(() => {
    if (!client || userId === null) return undefined;
    let current = true;
    void fetchReviewSummary(client).then((summary) => {
      if (current) setLoaded({ userId, summary });
    });
    return () => {
      current = false;
    };
  }, [client, userId]);

  return loaded && loaded.userId === userId ? loaded.summary : null;
};
