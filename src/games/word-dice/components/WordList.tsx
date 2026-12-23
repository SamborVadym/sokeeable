import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { FoundWord } from '../types/dice';
import { pointsFor } from '../utils/grid';

type Props = { words: readonly FoundWord[] };

/** The words of the round with their points and Ukrainian translations, to learn after playing. */
export const WordList = ({ words }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-slate-100">{t('results.words')}</h2>
      {words.length === 0 ? (
        <p className="text-slate-400">{t('results.none')}</p>
      ) : (
        <ul data-testid="dice-word-list" className="grid gap-2 sm:grid-cols-2">
          {words.map(({ word, uk }) => (
            <li key={word} className={`${cardClass('note')} flex items-baseline justify-between gap-3`}>
              <span className="flex items-baseline gap-2">
                <span lang="en" className="font-bold text-slate-100 uppercase">
                  {word}
                </span>
                <span className="text-xs font-semibold text-teal-300">+{pointsFor(word)}</span>
              </span>
              {uk && (
                <UkrainianHelp>
                  <span lang="uk" className="text-right text-amber-300">
                    {uk}
                  </span>
                </UkrainianHelp>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
