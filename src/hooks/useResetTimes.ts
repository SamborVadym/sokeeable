import { useState } from 'react';
import { localTime, localWeekdayTime, nextUtcDay, nextUtcWeek } from '../utils/utcClock';
import { useI18n } from './useI18n';

/**
 * When the next day (00:00 UTC) and the next league week (Monday 00:00 UTC) start, on the player's own clock and in
 * the interface language: `day` "02:00", `week` "Mon 02:00".
 */
export const useResetTimes = (now: () => Date = () => new Date()): { day: string; week: string } => {
  const { language } = useI18n();
  const [at] = useState(now);
  return { day: localTime(nextUtcDay(at), language), week: localWeekdayTime(nextUtcWeek(at), language) };
};
