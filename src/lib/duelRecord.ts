import type { SupabaseClient } from '@supabase/supabase-js';
import type { DuelGame, DuelGameFilter, DuelQuery, DuelRecord } from '../types/duelRecord';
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

/**
 * Deletes one of the player's waiting duels: removed when nobody joined it, declined when it is an invitation, out of
 * the player's own list when the other player joined. Whether it worked.
 */
export const deleteDuel = async (client: SupabaseClient, game: DuelGame, id: string): Promise<boolean> => {
  try {
    const { error } = await client.rpc('delete_duel', { p_game: game, p_duel: id });
    return !error;
  } catch {
    return false;
  }
};

/** Deletes all of the player's waiting duels (of one game, or of every game) the way `deleteDuel` does; how many, or null when it failed. */
export const deleteWaitingDuels = async (client: SupabaseClient, game: DuelGameFilter): Promise<number | null> => {
  try {
    const { data, error } = await client.rpc('delete_waiting_duels', game === 'all' ? {} : { p_game: game });
    return !error && typeof data === 'number' ? data : null;
  } catch {
    return null;
  }
};
