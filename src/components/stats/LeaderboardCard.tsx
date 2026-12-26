import { MascotLoading } from '../MascotLoading';
import { useI18n } from '../../hooks/useI18n';
import { useLeaderboard } from '../../hooks/useLeaderboard';
import type { BoardGame } from '../../types/leaderboard';
import { BOARD_PERIODS, boardPlayLink, climbKey, isPointsBoard } from '../../utils/leaderboard';
import { BoardRows } from './BoardRows';
import { ButtonLink } from '../Button';
import { Alert } from '../Alert';
import { Chip } from '../Chip';
import { Select } from '../Field';
import { cardClass } from '../../utils/cardClass';

type Props = { game: BoardGame };

/** One game's leaderboard: period tabs, filters, the top players, your place and a button to climb. */
export const LeaderboardCard = ({ game }: Props) => {
  const { t } = useI18n();
  const board = useLeaderboard(game);
  const { query, filters } = board;
  const me = board.board?.me ?? null;
  const above = me && board.toPass !== null ? me.place - 1 : null;
  const titleId = `board-${game}`;

  return (
    <section aria-labelledby={titleId} className={`${cardClass('board')} flex flex-col gap-4`}>
      <h2 id={titleId} className="text-xl font-extrabold text-slate-100">
        {t(`stats.board.${game}`)}
      </h2>
      {isPointsBoard(game) && <p className="-mt-2 text-sm text-slate-400">{t(`stats.hint.${game}`)}</p>}

      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t('stats.periods')}</legend>
        {BOARD_PERIODS.map((period) => (
          <Chip key={period} active={query.period === period} onClick={() => board.setPeriod(period)}>
            {t(`stats.period.${period}`)}
          </Chip>
        ))}
      </fieldset>

      <div className="flex flex-wrap gap-4 text-sm text-slate-300">
        {(game === 'word-builder' || game === 'typing-test') && (
        <label className="flex items-center gap-2">
          {t(`stats.filter.${game}.a`)}
          <Select tone="raised" value={query.a} onChange={(event) => board.setA(Number(event.target.value))}>
            {filters.a.map((value) => (
              <option key={value} value={value}>
                {t(`stats.filter.${game}.aValue`, { value })}
              </option>
            ))}
          </Select>
        </label>
        )}
        {game === 'word-builder' && (
          <label className="flex items-center gap-2">
            {t('stats.filter.word-builder.b')}
            <Select tone="raised" value={query.b} onChange={(event) => board.setB(Number(event.target.value))}>
              {filters.b.map((value) => (
                <option key={value} value={value}>
                  {t('stats.filter.word-builder.bValue', { value })}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>

      {board.status === 'loading' && <MascotLoading text={t('stats.loading')} />}
      {board.status === 'failed' && (
        <Alert>
          {t('stats.failed')}
        </Alert>
      )}
      {board.board && board.board.top.length === 0 && <p className="text-slate-400">{t('stats.empty')}</p>}
      {board.board && board.board.top.length > 0 && (
        <BoardRows entries={board.board.top} avatarOf={board.avatarOf} scoreLabel={(score) => t(`stats.score.${game}`, { score })} />
      )}

      {board.board && (
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-3" data-testid={`my-rank-${game}`}>
          {me ? (
            <p className="text-slate-200">
              <strong>{t('stats.rank', { place: me.place, total: board.board.total })}</strong>
              {me.change !== null && me.change > 0 && <span className="text-emerald-400"> · {t('stats.rankUp', { count: me.change })}</span>}
              {me.change !== null && me.change < 0 && <span className="text-rose-400"> · {t('stats.rankDown', { count: -me.change })}</span>}
            </p>
          ) : (
            <p className="text-slate-400">{board.signedIn ? t('stats.noResult') : t('stats.signIn')}</p>
          )}
          <ButtonLink to={boardPlayLink(query)} className="self-start">
            {t(climbKey(me !== null, above !== null, game), { count: board.toPass ?? 0, place: above ?? 0 })}
          </ButtonLink>
        </div>
      )}
    </section>
  );
};
