import { MascotLoading } from '../components/MascotLoading';
import { BackButton } from '../components/BackButton';
import { DuelList } from '../components/DuelList';
import { ClassGamesSection } from '../components/class/ClassGamesSection';
import { useDuelsPage } from '../hooks/useDuelsPage';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useI18n } from '../hooks/useI18n';
import { DUEL_FILTERS, DUEL_GAME_EMOJI, DUEL_GAME_FILTERS } from '../utils/duelRecord';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';
import { Chip } from '../components/Chip';
import { DeleteQuestion } from '../components/DeleteQuestion';
import { useFocusRescue } from '../hooks/useFocusRescue';

/** "All duels": every duel of the player, filtered by state and by game, a page at a time. */
export const DuelsPage = () => {
  const { t } = useI18n();
  useDocumentTitle(t('duelsPage.title'));
  const duels = useDuelsPage();
  const { record, deleteAll } = duels;
  // Deleting a duel takes its button (and the focus) away: focus goes to the page's heading instead of the top of the page.
  const boxRef = useFocusRescue<HTMLElement>();
  return (
    <article ref={boxRef} className="flex flex-col gap-6 py-8">
      <div className="self-start">
        <BackButton />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100">{t('duelsPage.title')}</h1>
      {!duels.available && !duels.loading && <p className="text-slate-400">{t('duelsPage.signIn')}</p>}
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
      {duels.canDeleteAll && (
        <div className="flex">
          <Button type="button" variant="danger-soft" size="sm" onClick={deleteAll.ask}>
            {t('duelDelete.all')}
          </Button>
        </div>
      )}
      {deleteAll.asking && (
        <DeleteQuestion
          title={t('duelDelete.allTitle')}
          text={duels.game === 'all' ? t('duelDelete.allText') : `${t('duelDelete.allText')} ${t('duelDelete.allGame', { game: t(`game.${duels.game}.title`) })}`}
          busy={deleteAll.busy}
          error={deleteAll.failed ? t('duelDelete.allFailed') : null}
          onConfirm={deleteAll.confirm}
          onCancel={deleteAll.cancel}
        />
      )}
      <output className="text-slate-300 empty:hidden">
        {duels.deleted?.kind === 'one' && t('duelDelete.done')}
        {duels.deleted?.kind === 'all' && t('duelDelete.allDone', { count: duels.deleted.count })}
      </output>
      {duels.loading && <MascotLoading text={t('duelsPage.loading')} />}
      {duels.available && !duels.loading && !record && (
        <Alert>
          {t('duelsPage.failed')}
        </Alert>
      )}
      {record && record.items.length === 0 && <p className="text-slate-400">{t('duelsPage.empty')}</p>}
      {record && record.items.length > 0 && <DuelList items={record.items} avatarOf={duels.avatarOf} onDeleted={duels.deletedOne} />}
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
      <ClassGamesSection />
    </article>
  );
};
