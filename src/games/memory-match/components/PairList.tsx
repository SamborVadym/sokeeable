import { useI18n } from '../hooks/useI18n';
import type { SecondLanguage, WordPair } from '../types/memory';
import { cardClass } from '../../../utils/cardClass';

type Props = { pairs: readonly WordPair[]; lang: SecondLanguage };

const COLOUR = { uk: 'text-amber-300', es: 'text-violet-300' } as const;

/** The board's words with their translations, to learn after the round. */
export const PairList = ({ pairs, lang }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-slate-100">{t('results.words')}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {pairs.map((pair) => (
          <li key={pair.en} className={`${cardClass('note')} flex items-baseline justify-between gap-3`}>
            <span lang="en" className="font-semibold text-slate-100">
              {pair.en}
            </span>
            <span lang={lang} className={`text-right ${COLOUR[lang]}`}>
              {pair.tr}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
