import { Link } from 'react-router';
import { useI18n } from '../../hooks/useI18n';
import { usePlatformSummary } from '../../hooks/usePlatformSummary';
import { PlatformNumbers } from '../stats/PlatformNumbers';

/** On the home page: the platform's numbers, and a link to Statistics. (A signed-in player's streak and goal are at the top, in `TodayCard`.) */
export const HomeStats = () => {
  const { t } = useI18n();
  const summary = usePlatformSummary();
  if (!summary) return null;
  return (
    <section aria-labelledby="home-stats" className="flex flex-col gap-4 py-6">
      <h2 id="home-stats" className="text-2xl font-extrabold text-slate-100">
        {t('homeStats.title')}
      </h2>
      <PlatformNumbers summary={summary} />
      <Link to="/stats" className="self-start font-bold text-amber-400 underline-offset-4 hover:underline">
        {t('homeStats.more')}
      </Link>
    </section>
  );
};
