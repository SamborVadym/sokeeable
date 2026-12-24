import { useAppStore } from '../store/appStore';
import { useMyActivity } from './useMyActivity';
import { useMyTotals } from './useMyTotals';
import { activityDays, countByDay, dailyProgress, mergeCounts, personalRecords, playedOnly, speedChart } from '../utils/activity';

/**
 * The signed-in player's streak, daily goal, records and charts, from the account's results in the store (at most a
 * few hundred rows, so it is simply computed on each render). The totals, records and results per day come from the
 * database, which counts every result, when it can be read. Null when signed out or not loaded yet.
 */
export const useMyStats = (now: () => Date = () => new Date()) => {
  const rounds = useAppStore((state) => state.rounds);
  const tests = useAppStore((state) => state.tests);
  const totals = useMyTotals();
  const days = useMyActivity();
  const goal = useAppStore((state) => state.settings.dailyGoal);
  if (!rounds || !tests) return null;
  const today = now();
  // Per day: the database's counts (they reach back past the loaded rows) with what is loaded (it may be a moment ahead).
  const played = playedOnly(rounds, tests);
  const loaded = countByDay([...played.rounds, ...played.tests]);
  const counts = days ? mergeCounts(days, loaded) : loaded;
  return {
    progress: dailyProgress(counts, today, goal),
    records: totals ?? personalRecords(played.rounds, played.tests),
    activity: activityDays(counts, today),
    speed: speedChart(tests),
  };
};
