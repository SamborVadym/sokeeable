import { useEffect, useState } from 'react';
import { fetchMistakeCount } from '../lib/mistakes';
import { useAppStore } from '../store/appStore';
import type { MistakeCount } from '../types/mistakes';
import { useSupabase } from './useSupabase';

/**
 * The signed-in player's mistakes still to put right (Grammar Quiz, English Traps, Sentence Builder), read each time a
 * page that shows it opens. Null signed out, without a server, until read, or when it can't be read.
 */
export const useMistakeCount = (): MistakeCount | null => {
  const client = useSupabase();
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const [loaded, setLoaded] = useState<{ userId: string; count: MistakeCount | null } | null>(null);

  useEffect(() => {
    if (!client || userId === null) return undefined;
    let current = true;
    void fetchMistakeCount(client).then((count) => {
      if (current) setLoaded({ userId, count });
    });
    return () => {
      current = false;
    };
  }, [client, userId]);

  return loaded && loaded.userId === userId ? loaded.count : null;
};
