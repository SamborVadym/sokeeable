import { useEffect, useState } from 'react';
import { fetchDailyWord } from '../lib/dailyWord';
import { useAppStore } from '../store/appStore';
import type { DailyWordResult } from '../types/dailyWord';
import { kyivDay } from '../utils/kyivDay';
import { useSupabase } from './useSupabase';

/**
 * Today's word of the day for the signed-in player, read from the account so it is right on every device: its result
 * once finished, else null (also signed out, until read, or when it can't be read).
 */
export const useDailyWord = (now: () => Date = () => new Date()): DailyWordResult | null => {
  const client = useSupabase();
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const [day] = useState(() => kyivDay(now()));
  const [loaded, setLoaded] = useState<{ userId: string; result: DailyWordResult | null } | null>(null);

  useEffect(() => {
    if (!client || userId === null) return undefined;
    let current = true;
    void fetchDailyWord(client, day).then((read) => {
      if (current) setLoaded({ userId, result: read?.played ? { solved: read.solved, tries: read.tries } : null });
    });
    return () => {
      current = false;
    };
  }, [client, day, userId]);

  return loaded && loaded.userId === userId ? loaded.result : null;
};
