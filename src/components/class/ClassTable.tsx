import { useI18n } from '../../hooks/useI18n';
import type { ClassColumns, ClassPlayer } from '../../types/classGame';
import { AwayNote } from '../away/AwayNote';
import { placeMedal, playerLabel, scoreText } from '../../utils/classGame';

type Props = {
  players: readonly ClassPlayer[];
  /** The result table (places, no status) or the teacher's live table (status, scores so far). */
  kind: 'results' | 'live';
  /** The game's names for its two numbers (Word Dice: Points and Words). */
  columns: ClassColumns;
};

/** The students of a class game: places and scores at the end, or who is playing and their scores so far. */
export const ClassTable = ({ players, kind, columns }: Props) => {
  const { t } = useI18n();
  const results = kind === 'results';
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm sm:text-base" data-testid={`class-${kind}`}>
        <caption className="sr-only">{results ? t('classGame.tableCaption', { count: players.length }) : t('classGame.liveCaption')}</caption>
        <thead>
          <tr className="text-xs text-slate-400 sm:text-sm">
            {results && (
              <th scope="col" className="py-2 pr-2 font-semibold">
                {t('classGame.place')}
              </th>
            )}
            <th scope="col" className="py-2 pr-2 font-semibold">
              {t('classGame.student')}
            </th>
            {!results && (
              <th scope="col" className="py-2 pr-2 font-semibold">
                {t('classGame.status')}
              </th>
            )}
            <th scope="col" className="py-2 pr-2 text-right font-semibold">
              {columns.detail}
            </th>
            <th scope="col" className="py-2 text-right font-semibold">
              {columns.score}
            </th>
          </tr>
        </thead>
        <tbody>
          {players.map((player, index) => (
            // Names can repeat; a player's position in the list is stable for one reply.
            // oxlint-disable-next-line react/no-array-index-key
            <tr key={index} className={`border-t border-slate-700 ${player.me ? 'bg-amber-400/10' : ''}`}>
              {results && (
                <td className="py-2 pr-2 whitespace-nowrap tabular-nums">
                  {placeMedal(player.place) && <span aria-hidden="true">{placeMedal(player.place)} </span>}
                  {player.place ?? '–'}
                </td>
              )}
              <th scope="row" className="py-2 pr-2 font-semibold text-slate-100">
                {playerLabel(player, t)}
                {results && player.turn === 'missed' && <span className="font-normal text-slate-400"> · {t('classGame.turn.missed')}</span>}
                <AwayNote away={player.away} live={player.turn === 'playing'} />
              </th>
              {!results && <td className="py-2 pr-2 text-slate-300">{t(`classGame.turn.${player.turn}`)}</td>}
              <td className="py-2 pr-2 text-right text-slate-300 tabular-nums">{player.detail ?? '–'}</td>
              <td className="py-2 text-right font-bold text-slate-100 tabular-nums">{scoreText(player.score, columns.formatScore)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
