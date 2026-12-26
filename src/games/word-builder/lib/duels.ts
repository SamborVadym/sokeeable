import type { SupabaseClient } from '@supabase/supabase-js';
import type { CreatedDuel } from '../../../types/duelLimit';
import { createDuelWith } from '../../../lib/duelLimit';
import type { CheckedStart } from '../types/checked';
import type { DuelView } from '../types/duel';
import type { InviteResult, PlayerSearch } from '../types/invite';
import { parseCheckedStart } from '../utils/checked';
import { parseDuel } from '../utils/duel';
import { parseInvite, parsePlayerSearch } from '../utils/invite';

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<{ ok: boolean; data: unknown }> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return { ok: !error, data: error ? null : data };
  } catch {
    return { ok: false, data: null };
  }
};

/** A new duel: its id, today's duels for a student used up, or null when it can't be made (for example the 20 a day are used). */
export const createDuel = (client: SupabaseClient): Promise<CreatedDuel> => createDuelWith(client, 'create_duel');

/**
 * A duel as the viewer sees it. Signed in, opening it joins it when it has no opponent yet. `missing` when there is
 * no such duel, null when it can't be read.
 */
export const openDuel = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<DuelView | 'missing' | null> => {
  const { ok, data } = await call(client, signedIn ? 'join_duel' : 'get_duel', { p_duel: id });
  if (!ok) return null;
  return data === null ? 'missing' : parseDuel(data);
};

/** Starts (or resumes) the viewer's turn; null when it can't. */
export const startDuelTurn = async (client: SupabaseClient, id: string): Promise<CheckedStart | null> =>
  parseCheckedStart((await call(client, 'start_duel_turn', { p_duel: id })).data);

/** Starts (or picks up) the player's turn in a class game; null when it can't. */
export const startClassTurn = async (client: SupabaseClient, id: string): Promise<CheckedStart | null> =>
  parseCheckedStart((await call(client, 'start_class_word_builder_turn', { p_class: id })).data);


/** A guest's name for their duels (the first-name rule); whether it was saved. */
/** Players whose nickname starts with the text (a few, name and photo only); null when it can't be read. */
export const searchPlayers = async (client: SupabaseClient, query: string): Promise<PlayerSearch | null> => {
  const { ok, data } = await call(client, 'find_players', { p_query: query });
  return ok ? parsePlayerSearch(data) : null;
};

/** Invites the player with this nickname to the viewer's open duel; null when it can't be done at all. */
export const invitePlayer = async (client: SupabaseClient, id: string, nickname: string): Promise<InviteResult | null> => {
  const { ok, data } = await call(client, 'invite_to_duel', { p_duel: id, p_nickname: nickname });
  return ok ? parseInvite(data) : null;
};
