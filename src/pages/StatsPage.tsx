import { BackButton } from '../components/BackButton';
import { LeagueCard } from '../components/LeagueCard';
import { DailyBoardCard } from '../components/stats/DailyBoardCard';
import { LeaderboardCard } from '../components/stats/LeaderboardCard';
import { PlatformNumbers } from '../components/stats/PlatformNumbers';
import { usePlatformSummary } from '../hooks/usePlatformSummary';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { useSupabase } from '../hooks/useSupabase';
import type { BoardGame } from '../types/leaderboard';

const GAMES: readonly BoardGame[] = ['word-builder', 'typing-test', 'english-traps', 'grammar-quiz', 'sentence-builder', 'memory-match', 'word-dice', 'swipe-cards'];

/** The Statistics page: every game's leaderboard. */
export const StatsPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('stats.title'));
  const available = useSupabase() !== null;
  const summary = usePlatformSummary();
  return (
    <article className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100">{t('stats.title')}</h1>
      <p className="max-w-2xl text-slate-300">{t('stats.intro')}</p>
      {summary && <PlatformNumbers summary={summary} />}
      {available && <LeagueCard id="stats" />}
      {available && <DailyBoardCard limit={10} id="stats" />}
      {available ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {GAMES.map((game) => (
            <LeaderboardCard key={game} game={game} />
          ))}
        </div>
      ) : (
        <p className="text-slate-400">{t('stats.unavailable')}</p>
      )}
    </article>
  );
};
