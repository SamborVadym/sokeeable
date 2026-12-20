import type { SupabaseClient } from '@supabase/supabase-js';
import type { PlatformSummary } from '../types/stats';

const count = (value: unknown): number | null => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

/** The database's reply as the platform's totals; null when it isn't one. */
export const parseSummary = (raw: unknown): PlatformSummary | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const players = count(value['players']);
  const games = count(value['games']);
  const wordsFound = count(value['words_found']);
  const activeToday = count(value['active_today']);
  if (players === null || games === null || wordsFound === null || activeToday === null) return null;
  return { players, games, wordsFound, activeToday };
};

/** The platform's totals for everyone (signed out too); null when they can't be read. */
export const fetchSummary = async (client: SupabaseClient): Promise<PlatformSummary | null> => {
  try {
    const { data, error } = await client.rpc('platform_summary');
    return error ? null : parseSummary(data);
  } catch {
    return null;
  }
};
