import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { fetchRoundProgress } from '../lib/roundProgress';
import { useAppStore } from '../store/appStore';
import type { RoundRewards } from '../types/rewards';
import { noRewards, roundRewards } from '../utils/rewards';
import { useSupabase } from './useSupabase';

/** When the end screen reads again: the result may still be on its way, so once more a little later if nothing showed. */
export const REWARD_CHECKS_MS = [1200, 4000] as const;

const useSignedInId = () => useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));

/**
 * Notes where the signed-in player stands each time a round starts (its "End game" button shows), for the end screen
 * to compare with. Used once, by the app.
 */
export const useRoundStartSync = (client: SupabaseClient | null): void => {
  const userId = useSignedInId();
  const roundOn = useAppStore((state) => state.roundOn);
  const setRoundStart = useAppStore((state) => state.setRoundStart);

  useEffect(() => {
    if (!roundOn) return undefined;
    setRoundStart(null);
    if (!client || !userId) return undefined;
    let current = true;
    void fetchRoundProgress(client, userId).then((progress) => {
      if (current) setRoundStart(progress);
    });
    return () => {
      current = false;
    };
  }, [client, userId, roundOn, setRoundStart]);
};

/**
 * What the round that just ended earned (league points, streak, daily goal, new badge levels), for its end screen.
 * Null while unknown, signed out, without Supabase, or when the start of the round wasn't read.
 */
export const useRoundRewards = (): RoundRewards | null => {
  const client = useSupabase();
  const userId = useSignedInId();
  const start = useAppStore((state) => state.roundStart);
  const goal = useAppStore((state) => state.settings.dailyGoal);
  const [rewards, setRewards] = useState<RoundRewards | null>(null);
  const before = start !== null && start.userId === userId ? start : null;

  useEffect(() => {
    if (!client || !userId || !before) return undefined;
    let current = true;
    const timers = REWARD_CHECKS_MS.map((delay, i) =>
      setTimeout(() => {
        void fetchRoundProgress(client, userId).then((after) => {
          if (!current || !after) return;
          const found = roundRewards(before, after, goal);
          // The first read may come before the result is counted; the last one shows whatever it finds.
          if (!noRewards(found) || i === REWARD_CHECKS_MS.length - 1) {
            current = false;
            setRewards(found);
            timers.forEach(clearTimeout);
          }
        });
      }, delay),
    );
    return () => {
      current = false;
      timers.forEach(clearTimeout);
    };
  }, [client, userId, before, goal]);

  return rewards;
};
