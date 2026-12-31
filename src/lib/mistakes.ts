import type { SupabaseClient } from '@supabase/supabase-js';
import type { MistakeCount, MistakeGame } from '../types/mistakes';

export const MISTAKE_GAMES: readonly MistakeGame[] = ['grammar-quiz', 'english-traps', 'sentence-builder', 'phrasal-verbs', 'irregular-verbs', 'listen-and-type', 'tense-detective', 'verb-shuffle'];

const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** The reply of `my_mistakes`; null when it isn't one. */
export const parseMistakeCount = (raw: unknown): MistakeCount | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const total = count(record['total']);
  // A game the server doesn't list yet (its migration not run) has none.
  const games = MISTAKE_GAMES.map((game) => [game, record[game] === undefined ? 0 : count(record[game])] as const);
  if (total === null || games.some(([, value]) => value === null)) return null;
  return { total, ...(Object.fromEntries(games) as Record<MistakeGame, number>) };
};

const readMistakeCount = async (client: SupabaseClient): Promise<MistakeCount | null> => {
  try {
    const { data, error } = await client.rpc('my_mistakes');
    return error ? null : parseMistakeCount(data);
  } catch {
    return null;
  }
};

/** The read that is on its way, per client: the home page asks for the count twice at once (its top and its games). */
const pending = new WeakMap<SupabaseClient, Promise<MistakeCount | null>>();

/** How many mistakes the signed-in player still has to put right; null when it can't be read. Asking while a read is on its way shares it. */
export const fetchMistakeCount = (client: SupabaseClient): Promise<MistakeCount | null> => {
  const shared = pending.get(client);
  if (shared) return shared;
  const read = readMistakeCount(client).finally(() => pending.delete(client));
  pending.set(client, read);
  return read;
};
