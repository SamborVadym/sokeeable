import type { SupabaseClient } from '@supabase/supabase-js';
import type { DuelGame } from '../types/duelRecord';
import type { StartedRematch } from '../types/rematch';
import { rematchIdFrom, startedRematchFrom } from '../utils/rematch';

/** The rematch of a duel the viewer played in; null when there is none or it can't be read. */
export const fetchRematch = async (client: SupabaseClient, game: DuelGame, id: string): Promise<string | null> => {
  try {
    const { data, error } = await client.rpc('duel_rematch', { p_game: game, p_duel: id });
    return error ? null : rematchIdFrom(data);
  } catch {
    return null;
  }
};

/** The creator's Rematch: the new duel (the same one when pressed again), or why it wasn't made. */
export const startRematch = async (client: SupabaseClient, game: DuelGame, id: string): Promise<StartedRematch> => {
  try {
    const { data, error } = await client.rpc('rematch_duel', { p_game: game, p_duel: id });
    return startedRematchFrom(data, error);
  } catch {
    return null;
  }
};
