import { Link } from 'react-router';
import { useHomeGames } from '../hooks/usePinnedGames';
import { useI18n } from '../hooks/useI18n';
import { useVisibleGames } from '../hooks/useVisibleGames';
import { useAppStore } from '../store/appStore';
import { GameList } from './GameList';

/** The home page's games: the pinned ones (or the first few), and a link to the Games page with all of them. */
export const GamesSection = () => {
  const { t } = useI18n();
  const all = useVisibleGames();
  const games = useHomeGames(all);
  const anyPinned = useAppStore((state) => state.pinnedGames.length > 0);
  return (
    <section id="games" aria-labelledby="games-title" className="flex scroll-mt-6 flex-col gap-4 py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="games-title" className="text-2xl font-bold text-slate-100">
          {t(anyPinned ? 'games.yours' : 'games.title')}
        </h2>
        {games.length < all.length && (
          <Link to="/games" className="back-link">
            {t('games.all', { count: all.length })} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <GameList games={games} rowsOnPhone />
    </section>
  );
};
