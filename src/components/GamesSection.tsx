import { GAMES } from '../data/games';
import { useHomeGames } from '../hooks/usePinnedGames';
import { useI18n } from '../hooks/useI18n';
import { ButtonLink } from './Button';
import { GameList } from './GameList';

/** The home page's games: the pinned ones (or the first few), and a button to the Games page with all of them. */
export const GamesSection = () => {
  const { t } = useI18n();
  const games = useHomeGames(GAMES);
  return (
    <section id="games" aria-labelledby="games-title" className="scroll-mt-6">
      <h2 id="games-title" className="mb-5 text-2xl font-bold text-slate-100">
        {t('games.title')}
      </h2>
      <GameList games={games} />
      {games.length < GAMES.length && (
        <div className="mt-6 flex justify-center">
          <ButtonLink to="/games" variant="secondary" size="md">
            {t('games.all', { count: GAMES.length })} <span aria-hidden="true">→</span>
          </ButtonLink>
        </div>
      )}
    </section>
  );
};
