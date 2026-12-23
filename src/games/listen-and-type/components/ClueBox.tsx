import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import { useI18n } from '../hooks/useI18n';
import type { ListenItem } from '../types/listen';
import { clueWords, cluePattern } from '../utils/check';

type Props = { item: ListenItem; translationFirst: boolean };

/** The clue: every word's first letter with a dot for each other letter, and for a word its meaning (and translation at lower levels). */
export const ClueBox = ({ item, translationFirst }: Props) => {
  const { t } = useI18n();
  return (
    <div data-testid="listen-clue" className={`${cardClass('tile')} flex flex-col gap-1`}>
      <p className="text-xs text-slate-400">{t('round.clueTitle')}</p>
      {/* Screen readers get the letters and lengths in words instead of a row of dots. */}
      <p lang="en" aria-hidden="true" className="font-mono text-lg tracking-widest break-words text-slate-100 sm:text-xl">
        {cluePattern(item.text)}
      </p>
      <p className="sr-only">
        {t('round.clueFirst')}{' '}
        {clueWords(item.text)
          .map(({ letter, length }) => t('round.clueWord', { letter, count: length }))
          .join('; ')}
      </p>
      {item.meaning !== null && (
        <p className="text-sm text-slate-300">
          {t('round.meaning')} <span lang="en">{item.meaning}</span>
        </p>
      )}
      {translationFirst && item.uk !== null && (
        <UkrainianHelp>
          <p className="text-sm text-slate-300">
            {t('round.inUkrainian')} <span lang="uk">{item.uk}</span>
          </p>
        </UkrainianHelp>
      )}
    </div>
  );
};
