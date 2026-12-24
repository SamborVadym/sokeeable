import type { SupabaseClient } from '@supabase/supabase-js';
import type { MistakeCount, MistakeGame } from '../types/mistakes';

export const MISTAKE_GAMES: readonly MistakeGame[] = ['grammar-quiz', 'english-traps', 'sentence-builder'];

const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** The reply of `my_mistakes`; null when it isn't one. */
export const parseMistakeCount = (raw: unknown): MistakeCount | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const total = count(record['total']);
  const games = MISTAKE_GAMES.map((game) => count(record[game]));
  if (total === null || games.some((value) => value === null)) return null;
  const [grammar, traps, sentences] = games as number[];
  return { total, 'grammar-quiz': grammar as number, 'english-traps': traps as number, 'sentence-builder': sentences as number };
};

/** How many mistakes the signed-in player still has to put right; null when it can't be read. */
export const fetchMistakeCount = async (client: SupabaseClient): Promise<MistakeCount | null> => {
  try {
    const { data, error } = await client.rpc('my_mistakes');
    return error ? null : parseMistakeCount(data);
  } catch {
    return null;
  }
};
