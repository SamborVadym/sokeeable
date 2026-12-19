import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import { pointsFor } from '../utils/grid';

type Props = { words: readonly string[] };

/** The words found in this round, newest first, each with its points. */
export const FoundWords = ({ words }: Props) => {
  const { t } = useI18n();
  return (
    <section aria-label={t('board.found')} className={`${cardClass('soft')} flex flex-col gap-2`}>
      <h2 className="text-sm font-semibold text-slate-300">{t('board.found')}</h2>
      {words.length === 0 ? (
        <p className="text-sm text-slate-500">{t('board.none')}</p>
      ) : (
        <ul data-testid="dice-found" className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
          {words.map((word) => (
            <li key={word} className="dice-pop flex items-baseline gap-1.5 rounded-xl bg-slate-800 px-2.5 py-1">
              <span lang="en" className="font-bold text-slate-100 uppercase">
                {word}
              </span>
              <span className="text-xs font-semibold text-teal-300 tabular-nums">+{pointsFor(word)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
