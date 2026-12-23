import { BackButton } from '../components/BackButton';
import { DuelList } from '../components/DuelList';
import { useDuelsPage } from '../hooks/useDuelsPage';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { DUEL_FILTERS, DUEL_GAME_EMOJI, DUEL_GAME_FILTERS } from '../utils/duelRecord';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';
import { Chip } from '../components/Chip';

/** "All duels": every duel of the player, filtered by state and by game, a page at a time. */
export const DuelsPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('duelsPage.title'));
  const duels = useDuelsPage();
  const { record } = duels;
  return (
    <article className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100">{t('duelsPage.title')}</h1>
      {!duels.available && <p className="text-slate-400">{t('duelsPage.signIn')}</p>}
      {duels.available && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t('duelsPage.filters')}</legend>
          {DUEL_FILTERS.map((filter) => (
            <Chip key={filter} active={duels.filter === filter} onClick={() => duels.choose(filter)}>
              {t(`duelsPage.filter.${filter}`)}
            </Chip>
          ))}
        </fieldset>
      )}
      {duels.available && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">{t('duelsPage.games')}</legend>
          {DUEL_GAME_FILTERS.map((game) => (
            <Chip key={game} active={duels.game === game} onClick={() => duels.chooseGame(game)}>
              {game === 'all' ? (
                t('duelsPage.game.all')
              ) : (
                <>
                  <span aria-hidden="true">{DUEL_GAME_EMOJI[game]} </span>
                  {t(`game.${game}.title`)}
                </>
              )}
            </Chip>
          ))}
        </fieldset>
      )}
      {duels.loading && <output className="text-slate-400">{t('duelsPage.loading')}</output>}
      {duels.available && !duels.loading && !record && (
        <Alert>
          {t('duelsPage.failed')}
        </Alert>
      )}
      {record && record.items.length === 0 && <p className="text-slate-400">{t('duelsPage.empty')}</p>}
      {record && record.items.length > 0 && <DuelList items={record.items} avatarOf={duels.avatarOf} />}
      {record && duels.pages > 1 && (
        <nav aria-label={t('duelsPage.pages')} className="flex items-center gap-4">
          <Button type="button" disabled={duels.page === 1} onClick={duels.previous} variant="secondary">
            {t('duelsPage.previous')}
          </Button>
          <span className="text-slate-300">{t('duelsPage.page', { page: duels.page, pages: duels.pages })}</span>
          <Button type="button" disabled={duels.page === duels.pages} onClick={duels.next} variant="secondary">
            {t('duelsPage.next')}
          </Button>
        </nav>
      )}
    </article>
  );
};
