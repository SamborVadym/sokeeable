import { useEffect, useState } from 'react';
import { fetchTotals } from '../lib/totals';
import { useAppStore } from '../store/appStore';
import type { PersonalRecords } from '../types/stats';
import { useSupabase } from './useSupabase';

/**
 * The player's totals and records counted by the database over every result (the app only holds the latest 500).
 * Read again when a new result arrives. Null until read, when they can't be, or signed out.
 */
export const useMyTotals = (): PersonalRecords | null => {
  const client = useSupabase();
  const userId = useAppStore((state) => state.auth.account?.id ?? null);
  // Null until both lists are loaded: the stats wait for them anyway, and reading before would be thrown away.
  const results = useAppStore((state) => (state.rounds && state.tests ? state.rounds.length + state.tests.length : null));
  const version = useAppStore((state) => state.resultsVersion);
  const key = userId === null || results === null ? null : `${userId}:${results}:${version}`;
  const [loaded, setLoaded] = useState<{ key: string; totals: PersonalRecords | null } | null>(null);

  useEffect(() => {
    if (!client || key === null) return undefined;
    let current = true;
    void fetchTotals(client).then((totals) => {
      if (current) setLoaded({ key, totals });
    });
    return () => {
      current = false;
    };
  }, [client, key]);

  // Until the new count arrives, the last one of the same player is kept (no flicker back to the partial numbers).
  return loaded && userId !== null && loaded.key.startsWith(`${userId}:`) ? loaded.totals : null;
};
