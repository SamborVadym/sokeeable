import type { SupabaseClient } from '@supabase/supabase-js';
import { useRoundsStore } from '../store/roundsStore';
import type { Round } from '../types/round';
import { fetchRound } from './rounds';
import { RECENT_WORDS_KEY } from '../utils/config';
import { readRecent } from '../../../utils/recentPicks';

/**
 * A round from the database, served from the store when the browser already has it, and kept there when it's new.
 * Null when the database can't give one; the game then uses its bundled words.
 */
export const loadRound = async (client: SupabaseClient | null, day?: string): Promise<Round | null> => {
  if (!client) return null;
  const { rounds, order, keep } = useRoundsStore.getState();
  const reply = await fetchRound(client, order, day, readRecent(RECENT_WORDS_KEY));
  if (reply === null) return null;
  if (reply.kind === 'known') return rounds[reply.bigWord] ?? null;
  keep(reply.round);
  return reply.round;
};
