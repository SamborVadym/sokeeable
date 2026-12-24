import { MascotLoading } from '../MascotLoading';
import { useDailyBoard } from '../../hooks/useDailyBoard';
import { useI18n } from '../../hooks/useI18n';
import { dailyRankKey } from '../../utils/leaderboard';
import { BoardRows } from './BoardRows';
import { ButtonLink } from '../Button';

type Props = {
  /** How many players to list. */
  limit: number;
  /** Where the card sits, for its heading's id. */
  id: string;
};

/** Today's daily challenge: its number, the best players, your place and a button to play. */
export const DailyBoardCard = ({ limit, id }: Props) => {
  const { t } = useI18n();
  const daily = useDailyBoard(limit);
  // A board that can't be read is left out (on the home page an error box would only be noise).
  if (!daily.available || daily.status === 'failed') return null;
  const { board } = daily;
  const titleId = `daily-board-${id}`;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4 rounded-3xl bg-slate-900/60 p-5 ring-1 ring-amber-400/40">
      <h2 id={titleId} className="text-xl font-extrabold text-slate-100">
        {board ? t('dailyBoard.title', { number: board.number }) : t('dailyBoard.titlePlain')}
      </h2>
      <p className="text-slate-300">{t('dailyBoard.intro')}</p>
      {daily.status === 'loading' && <MascotLoading text={t('stats.loading')} />}
      {board && board.top.length === 0 && <p className="text-slate-400">{t('dailyBoard.empty')}</p>}
      {board && board.top.length > 0 && (
        <BoardRows entries={board.top} avatarOf={daily.avatarOf} scoreLabel={(score) => t('stats.score.word-builder', { score })} />
      )}
      {board && (
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-3" data-testid={`daily-rank-${id}`}>
          <p className={board.me ? 'text-slate-200' : 'text-slate-400'}>
            {t(dailyRankKey(board.me !== null, daily.signedIn), { place: board.me?.place ?? 0, total: board.total })}
          </p>
          {!board.me && (
            <ButtonLink to="/word-builder?play=daily" className="self-start">
              {t('dailyBoard.play')}
            </ButtonLink>
          )}
        </div>
      )}
    </section>
  );
};
