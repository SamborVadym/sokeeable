import { useMemo } from 'react';
import { useSupabase } from '../../../hooks/useSupabase';
import { loadDictionary } from '../data/words';
import { loadRound } from '../lib/loadRound';
import type { RoundSource } from '../types/round';

/** Rounds from the database when Supabase is set up (bundled words as the fallback); undefined without it. */
export const useRoundSource = (): RoundSource | undefined => {
  const client = useSupabase();
  return useMemo(
    () => (client ? { load: (day?: string, skip?: string | null) => loadRound(client, day, skip ?? null), fallback: loadDictionary } : undefined),
    [client],
  );
};
