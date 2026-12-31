import { AwayNote } from '../../../components/away/AwayNote';
import type { DuelAway } from '../../../types/turnAway';
import { awayOf } from '../../../utils/turnAway';
import { Avatar } from '../../../components/Avatar';
import { useI18n } from '../hooks/useI18n';
import type { DuelColumn, DuelView } from '../types/duel';
import { duelColumns, personName } from '../utils/duel';

type Props = { duel: DuelView; avatarOf: (path: string | null) => string | null; away?: DuelAway | null };

/**
 * Both players side by side with their scores and words; words both found are marked. Before the duel is decided the
 * other side says only that it hasn't played yet.
 */
export const DuelResult = ({ duel, avatarOf, away = null }: Props) => {
  const { t } = useI18n();
  const columns = duelColumns(duel);
  const [mine, theirs] = columns;
  const both = new Set((mine.side?.words ?? []).filter((word) => theirs.side?.words.includes(word)));
  const nameOf = (column: DuelColumn) => (column.who === 'me' ? t('duel.you') : personName(column.person, t));

  return (
    <div className="grid w-full grid-cols-2 gap-3" data-testid="duel-result">
      {columns.map((column) => (
        <section
          key={column.who}
          aria-label={nameOf(column)}
          className={`flex flex-col items-center gap-2 rounded-2xl bg-slate-800 p-3 ${column.won ? 'ring-2 ring-amber-400' : ''}`}
        >
          <Avatar url={avatarOf(column.person?.avatar ?? null)} name={column.person?.name ?? ''} className="h-10 w-10 text-sm" />
          <h3 className="font-bold text-slate-100">{nameOf(column)}</h3>
          {column.side?.turn === 'done' ? (
            <>
              <p className="text-3xl font-extrabold text-amber-400">{column.side.score ?? 0}</p>
              <AwayNote away={awayOf(away, duel.me, column.who)} className="items-center text-center" />
              <ul className="flex max-h-48 flex-wrap justify-center gap-1 overflow-y-auto">
                {column.side.words.map((word) => (
                  <li key={word} className={`rounded px-1.5 text-sm ${both.has(word) ? 'bg-slate-700 text-slate-300' : 'text-slate-100'}`}>
                    {word}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-slate-400">{t(duel.status === 'done' ? 'duel.noTurn' : 'duel.notYet')}</p>
          )}
        </section>
      ))}
      {both.size > 0 && <p className="col-span-2 text-sm text-slate-400">{t('duel.bothFound', { count: both.size })}</p>}
    </div>
  );
};
