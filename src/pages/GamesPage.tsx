import { BackButton } from '../components/BackButton';
import { GameList } from '../components/GameList';
import { GAMES } from '../data/games';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { usePinnedFirst } from '../hooks/usePinnedGames';

/** The Games page: every game of the platform. */
export const GamesPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('games.page.title'));
  const games = usePinnedFirst(GAMES);
  return (
    <article className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100">{t('games.page.title')}</h1>
      <p className="max-w-2xl text-slate-300">{t('games.page.intro')} {t('games.pinHint')}</p>
      <GameList games={games} />
      <p className="text-slate-400">{t('games.more')}</p>
    </article>
  );
};
