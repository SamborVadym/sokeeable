import type { SupabaseClient } from '@supabase/supabase-js';
import type { AchievementProgress } from '../types/achievements';
import { parseAchievements } from '../utils/achievements';
import { localTimeZone } from '../utils/utcClock';

/**
 * The signed-in player's achievement counts (`my_achievements`); null signed out or when they can't be read. Badges by
 * the hour and days in a row are counted on the player's own clock.
 */
export const fetchAchievements = async (client: SupabaseClient, timeZone = localTimeZone()): Promise<AchievementProgress | null> => {
  try {
    const { data, error } = await client.rpc('my_achievements', { p_tz: timeZone });
    return error ? null : parseAchievements(data);
  } catch {
    return null;
  }
};
