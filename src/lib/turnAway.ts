import type { SupabaseClient } from '@supabase/supabase-js';
import type { DuelGame } from '../types/duelRecord';
import type { DuelAway, TurnRef } from '../types/turnAway';
import { parseDuelAway } from '../utils/turnAway';

const args = ({ game, kind, id }: TurnRef) => ({ p_game: game, p_kind: kind, p_id: id });

/** Tells the database the player left the game during their turn. Never throws: the game goes on either way. */
export const leaveTurn = async (client: SupabaseClient, turn: TurnRef): Promise<void> => {
  try {
    await client.rpc('leave_turn', args(turn));
  } catch {
    // Nothing to do: a lost message only means this absence isn't counted.
  }
};

/** Tells the database the player came back. Never throws. */
export const backToTurn = async (client: SupabaseClient, turn: TurnRef): Promise<void> => {
  try {
    await client.rpc('back_to_turn', args(turn));
  } catch {
    // As above.
  }
};

/** Both players' time away in a duel, for its players; null when it can't be read. */
export const fetchDuelAway = async (client: SupabaseClient, game: DuelGame, id: string): Promise<DuelAway | null> => {
  try {
    const { data, error } = await client.rpc('duel_away', { p_game: game, p_duel: id });
    return error ? null : parseDuelAway(data);
  } catch {
    return null;
  }
};
