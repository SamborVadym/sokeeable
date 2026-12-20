import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { Mistake } from '../types/swipe';

type Props = { mistakes: readonly Mistake[] };

/** The cards answered wrong, each with what the card showed and what the word really means, to learn from. */
export const MistakeList = ({ mistakes }: Props) => {
  const { t } = useI18n();
  return (
    <section aria-labelledby="swipe-mistakes" className="flex flex-col gap-3">
      <h2 id="swipe-mistakes" className="text-lg font-bold text-slate-100">
        {t('results.mistakes')}
      </h2>
      {mistakes.length === 0 ? (
        <p className="text-slate-300">{t('results.noMistakes')}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {mistakes.map((mistake) => (
            <li key={mistake.word} className={`${cardClass('tile')} flex flex-col gap-1`}>
              <span lang="en" className="text-lg font-bold text-slate-100">
                {mistake.word}
              </span>
              <span className="text-sm text-slate-400">
                {mistake.yes ? t('results.saidYes') : t('results.saidNo')}{' '}
                <span lang="en" className="text-slate-300">
                  {mistake.shown}
                </span>
              </span>
              {mistake.shown !== mistake.definition && (
                <span className="text-sm text-slate-400">
                  {t('results.means')}{' '}
                  <span lang="en" className="text-emerald-400">
                    {mistake.definition}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
