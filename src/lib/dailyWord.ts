import type { SupabaseClient } from '@supabase/supabase-js';
import type { DailyWordResult } from '../types/dailyWord';

export type DailyWordRead = { played: false } | ({ played: true } & DailyWordResult);

/**
 * Whether the signed-in player already finished the word of the day of `day` (on any device), from their own
 * `guess_runs` (row level security shows only theirs; the word itself is never readable). Null when it can't be read.
 */
export const fetchDailyWord = async (client: SupabaseClient, day: string): Promise<DailyWordRead | null> => {
  try {
    const { data, error } = await client
      .from('guess_runs')
      .select('solved, guesses')
      .eq('daily', day)
      .not('finished_at', 'is', null)
      .limit(1);
    if (error || !Array.isArray(data)) return null;
    const row: unknown = data[0];
    if (row === undefined) return { played: false };
    if (typeof row !== 'object' || row === null) return null;
    const { solved, guesses } = row as { solved?: unknown; guesses?: unknown };
    if (typeof solved !== 'boolean' || !Array.isArray(guesses)) return null;
    return { played: true, solved, tries: guesses.length };
  } catch {
    return null;
  }
};
