import { useEffect, useState } from 'react';
import { avatarUrl } from '../lib/avatars';
import { fetchMyDuels } from '../lib/duelRecord';
import { useAppStore } from '../store/appStore';
import type { DuelQuery, DuelRecord } from '../types/duelRecord';
import { useSupabase } from './useSupabase';

/** One page of the signed-in player's duels (of one game, or every game's) with their totals; null until it is read, or when it can't be. */
export const useDuelRecord = ({ filter, limit, offset, game = 'all' }: DuelQuery) => {
  const client = useSupabase();
  const userId = useAppStore((state) => state.auth.account?.id ?? null);
  // Right after a page loads, the saved sign-in is still being read: that is loading, not "signed out".
  const authLoading = useAppStore((state) => state.auth.status === 'loading');
  const key = `${userId}:${filter}:${game}:${limit}:${offset}`;
  // Bumped by reload(): the same list is read again.
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; version: number; record: DuelRecord | null } | null>(null);

  useEffect(() => {
    if (!client || !userId) return undefined;
    let current = true;
    void fetchMyDuels(client, { filter, limit, offset, game }).then((record) => {
      if (current) setLoaded({ key, version, record });
    });
    return () => {
      current = false;
    };
  }, [client, userId, filter, limit, offset, game, key, version]);

  // While a reload is on its way, the list keeps showing what it had (deleting one duel doesn't empty the page).
  const shown = loaded?.key === key ? loaded : null;
  return {
    /** Signed in with a backend: the list can be read. */
    available: client !== null && userId !== null,
    loading: client !== null && (userId === null ? authLoading : shown === null),
    record: shown?.record ?? null,
    /** Reads the list again (after duels were deleted). */
    reload: () => setVersion((current) => current + 1),
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
  };
};
