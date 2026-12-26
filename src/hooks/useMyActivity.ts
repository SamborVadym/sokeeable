import { useEffect, useState } from 'react';
import { fetchActivity } from '../lib/activity';
import { useAppStore } from '../store/appStore';
import type { DayCounts } from '../utils/activity';
import { useSupabase } from './useSupabase';

/**
 * Results per local day counted by the database over the last 400 days (the app only holds the latest 500 rounds and
 * tests, which cut off a heavy player's older days and long streaks). Read again when a new result arrives. Null
 * until read, when it can't be, or signed out; callers then use the results they hold.
 */
export const useMyActivity = (): DayCounts | null => {
  const client = useSupabase();
  const userId = useAppStore((state) => state.auth.account?.id ?? null);
  // Null until both lists are loaded: the stats wait for them anyway, and reading before would be thrown away.
  const results = useAppStore((state) => (state.rounds && state.tests ? state.rounds.length + state.tests.length : null));
  const version = useAppStore((state) => state.resultsVersion);
  const key = userId === null || results === null ? null : `${userId}:${results}:${version}`;
  const [loaded, setLoaded] = useState<{ key: string; counts: DayCounts | null } | null>(null);

  useEffect(() => {
    if (!client || key === null) return undefined;
    let current = true;
    void fetchActivity(client, Intl.DateTimeFormat().resolvedOptions().timeZone).then((counts) => {
      if (current) setLoaded({ key, counts });
    });
    return () => {
      current = false;
    };
  }, [client, key]);

  // Until the new counts arrive, the last ones of the same player are kept (no flicker back to the partial days).
  return loaded && userId !== null && loaded.key.startsWith(`${userId}:`) ? loaded.counts : null;
};
