import { BackButton } from '../components/BackButton';
import { Chip } from '../components/Chip';
import { GameList } from '../components/GameList';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useGamesPage } from '../hooks/useGamesPage';
import { useI18n } from '../hooks/useI18n';

/** The Games page: every game of the platform on shelves (pinned first), with chips to show one shelf. */
export const GamesPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('games.page.title'), t('seo.games.description'));
  const { filters, filter, setFilter, sections } = useGamesPage();
  return (
    <article className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-slate-100">{t('games.page.title')}</h1>
        <p className="max-w-2xl text-slate-300">{t('games.page.intro')}</p>
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t('games.filter')}</legend>
        {filters.map((id) => (
          <Chip key={id} active={id === filter} onClick={() => setFilter(id)}>
            {t(`games.group.${id}`)}
          </Chip>
        ))}
      </fieldset>
      {sections.map((section) => (
        <section key={section.id} aria-labelledby={`shelf-${section.id}`} className="flex flex-col gap-3">
          <h2 id={`shelf-${section.id}`} className="text-xl font-extrabold text-slate-100">
            {t(`games.group.${section.id}`)} <span className="font-semibold text-slate-400">{section.games.length}</span>
          </h2>
          <GameList games={section.games} rowsOnPhone />
        </section>
      ))}
      <p className="text-slate-400">{t('games.more')}</p>
    </article>
  );
};
