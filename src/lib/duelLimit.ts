import type { SupabaseClient } from '@supabase/supabase-js';
import type { CreatedDuel } from '../types/duelLimit';
import { createdDuelFrom } from '../utils/duelLimit';

/** Makes a duel with a game's `create_*duel` function; says when the students' daily duel limit refused it. */
export const createDuelWith = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<CreatedDuel> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return createdDuelFrom(data, error);
  } catch {
    return null;
  }
};
