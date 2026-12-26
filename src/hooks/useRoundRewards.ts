import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { fetchRoundProgress } from '../lib/roundProgress';
import { useAppStore } from '../store/appStore';
import type { RoundRewards } from '../types/rewards';
import { noRewards, reusableRoundEnd, roundRewards } from '../utils/rewards';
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
    // The end screen just read where the player stands, after the last round was counted: no need to read it again.
    const { roundEnd, setRoundEnd } = useAppStore.getState();
    setRoundEnd(null);
    if (roundEnd && reusableRoundEnd(roundEnd, userId, Date.now())) {
      setRoundStart(roundEnd.progress);
      return undefined;
    }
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
  const setRoundEnd = useAppStore((state) => state.setRoundEnd);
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
            // Something was earned, so the round is counted: this is where the next round starts.
            if (!noRewards(found)) setRoundEnd({ progress: after, at: Date.now() });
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
  }, [client, userId, before, goal, setRoundEnd]);

  return rewards;
};
