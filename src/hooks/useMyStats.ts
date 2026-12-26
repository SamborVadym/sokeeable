import { useAppStore } from '../store/appStore';
import { useMyActivity } from './useMyActivity';
import { useMyTotals } from './useMyTotals';
import { activityDays, dailyProgress, personalRecords, playedCounts, speedChart } from '../utils/activity';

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
  const { played, counts } = playedCounts(rounds, tests, days);
  return {
    progress: dailyProgress(counts, today, goal),
    records: totals ?? personalRecords(played.rounds, played.tests),
    activity: activityDays(counts, today),
    speed: speedChart(tests),
  };
};

/** Only the streak and today's goal (the home page): the same as `useMyStats().progress`, without reading the totals it doesn't show. */
export const useMyProgress = (now: () => Date = () => new Date()) => {
  const rounds = useAppStore((state) => state.rounds);
  const tests = useAppStore((state) => state.tests);
  const days = useMyActivity();
  const goal = useAppStore((state) => state.settings.dailyGoal);
  if (!rounds || !tests) return null;
  return dailyProgress(playedCounts(rounds, tests, days).counts, now(), goal);
};
