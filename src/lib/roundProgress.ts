import type { SupabaseClient } from '@supabase/supabase-js';
import type { RoundProgress } from '../types/rewards';
import { dailyProgress } from '../utils/activity';
import { badgeLevels } from '../utils/rewards';
import { fetchAchievements } from './achievements';
import { fetchActivity } from './activity';
import { fetchMyLeague } from './league';

/**
 * Where the signed-in player stands now: league points this week, streak and results today, badge levels. Read from
 * the same functions the home page and the profile use; null when any of them can't be read.
 */
export const fetchRoundProgress = async (
  client: SupabaseClient,
  userId: string,
  now: Date = new Date(),
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): Promise<RoundProgress | null> => {
  const [league, activity, achievements] = await Promise.all([
    fetchMyLeague(client),
    fetchActivity(client, timeZone),
    fetchAchievements(client, timeZone),
  ]);
  if (!league || !activity || !achievements) return null;
  // The goal itself doesn't matter here: only the streak and today's count are kept.
  const { streak, today } = dailyProgress(activity, now, 1);
  return { userId, week: league.week, points: league.points, streak, today, levels: badgeLevels(achievements) };
};
