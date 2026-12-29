import type { SupabaseClient } from '@supabase/supabase-js';
import type { DailyBoard } from '../types/dailyBoard';
import { parseDailyBoard } from '../utils/leaderboard';

/** The daily challenge's board (today in UTC unless `day` is given); null when it can't be read. */
export const fetchDailyBoard = async (client: SupabaseClient, limit: number, day?: string): Promise<DailyBoard | null> => {
  try {
    const { data, error } = await client.rpc('daily_board', { p_day: day ?? null, p_limit: limit });
    return error ? null : parseDailyBoard(data);
  } catch {
    return null;
  }
};
