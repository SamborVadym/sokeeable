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
  const key = `${userId}:${filter}:${game}:${limit}:${offset}`;
  const [loaded, setLoaded] = useState<{ key: string; record: DuelRecord | null } | null>(null);

  useEffect(() => {
    if (!client || !userId) return undefined;
    let current = true;
    void fetchMyDuels(client, { filter, limit, offset, game }).then((record) => {
      if (current) setLoaded({ key, record });
    });
    return () => {
      current = false;
    };
  }, [client, userId, filter, limit, offset, game, key]);

  const fresh = loaded?.key === key;
  return {
    /** Signed in with a backend: the list can be read. */
    available: client !== null && userId !== null,
    loading: client !== null && userId !== null && !fresh,
    record: fresh ? loaded.record : null,
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
  };
};
