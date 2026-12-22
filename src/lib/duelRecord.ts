import type { SupabaseClient } from '@supabase/supabase-js';
import type { DuelQuery, DuelRecord } from '../types/duelRecord';
import { parseDuelRecord } from '../utils/duelRecord';

/** One page of the signed-in player's duels (of one game, or of every game) with their totals; null when it can't be read. */
export const fetchMyDuels = async (client: SupabaseClient, { filter, limit, offset, game = 'all' }: DuelQuery): Promise<DuelRecord | null> => {
  // p_game only when one game is picked, so every other list calls the function as before.
  const args = { p_filter: filter, p_limit: limit, p_offset: offset, ...(game === 'all' ? {} : { p_game: game }) };
  try {
    const { data, error } = await client.rpc('my_duels', args);
    return error ? null : parseDuelRecord(data);
  } catch {
    return null;
  }
};
