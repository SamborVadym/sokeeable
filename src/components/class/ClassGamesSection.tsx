import { useI18n } from '../../hooks/useI18n';
import { useMyClassGames } from '../../hooks/useMyClassGames';
import type { ClassGameEntry } from '../../types/classGame';
import { cardClass } from '../../utils/cardClass';
import { classGameDate, classGamePath } from '../../utils/classGame';
import { DUEL_GAME_EMOJI } from '../../utils/duelRecord';
import { Alert } from '../Alert';
import { ButtonLink } from '../Button';

/** One line under a class game's name: whose class and how many, then the winner or your place, or what is happening. */
const Summary = ({ entry }: { entry: ClassGameEntry }) => {
  const { t, language } = useI18n();
  const parts = [classGameDate(entry.createdAt, language), entry.role === 'teacher' ? t('classGame.listTeacher', { count: entry.count }) : t('classGame.listStudent')];
  if (entry.status === 'done') {
    if (entry.place !== null) parts.push(t('classGame.listPlace', { place: entry.place }));
    if (entry.winner) parts.push(t('classGame.listWinner', { name: entry.winner }));
  } else {
    parts.push(t(`classGame.listStatus.${entry.status}`));
  }
  return <span className="text-sm text-slate-400">{parts.join(' · ')}</span>;
};

/** "Class games" on the Duels page: a teacher's class games (and the ones a student played in), each opening its table. */
export const ClassGamesSection = () => {
  const { t, language } = useI18n();
  const classes = useMyClassGames();
  if (!classes.show) return null;
  return (
    <section aria-labelledby="class-games-title" className="flex flex-col gap-3" data-testid="class-games">
      <h2 id="class-games-title" className="text-xl font-extrabold text-slate-100">
        {t('classGame.listTitle')}
      </h2>
      {classes.failed && <Alert>{t('classGame.listFailed')}</Alert>}
      {!classes.failed && classes.games.length === 0 && <p className="text-slate-400">{t('classGame.listEmpty')}</p>}
      {classes.games.length > 0 && (
        <ul className={`${cardClass('board')} flex flex-col divide-y divide-slate-700 py-1`}>
          {classes.games.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex flex-col">
                <span className="font-semibold text-slate-100">
                  <span aria-hidden="true">{DUEL_GAME_EMOJI[entry.game]} </span>
                  {t(`game.${entry.game}.title`)}
                </span>
                <Summary entry={entry} />
              </span>
              <ButtonLink to={classGamePath(entry)} variant="secondary" size="sm">
                {t('classGame.listOpen')}
                <span className="sr-only">
                  {': '}
                  {t(`game.${entry.game}.title`)}, {classGameDate(entry.createdAt, language)}
                </span>
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
