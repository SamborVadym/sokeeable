import { useI18n } from '../hooks/useI18n';
import { cardClass } from '../utils/cardClass';
import { clueWords, cluePattern } from '../utils/dictation';
import { UkrainianHelp } from './UkrainianHelp';

type Props = {
  /** The word or sentence the clue is for. */
  text: string;
  /** A word's English meaning and Ukrainian translation; null for a sentence. */
  meaning: string | null;
  uk: string | null;
  /** Show the translation too (lower levels). */
  translationFirst: boolean;
};

/**
 * A dictation's clue (Listen & Type, My Mistakes): every word's first letter with a dot for each other letter, and for a
 * word its meaning (and translation at lower levels).
 */
export const DictationClue = ({ text, meaning, uk, translationFirst }: Props) => {
  const { t } = useI18n();
  return (
    <div data-testid="dictation-clue" className={`${cardClass('tile')} flex flex-col gap-1`}>
      <p className="text-xs text-slate-400">{t('dictation.clueTitle')}</p>
      {/* Screen readers get the letters and lengths in words instead of a row of dots. */}
      <p lang="en" aria-hidden="true" className="font-mono text-lg tracking-widest break-words text-slate-100 sm:text-xl">
        {cluePattern(text)}
      </p>
      <p className="sr-only">
        {t('dictation.clueFirst')}{' '}
        {clueWords(text)
          .map(({ letter, length }) => t('dictation.clueWord', { letter, count: length }))
          .join('; ')}
      </p>
      {meaning !== null && (
        <p className="text-sm text-slate-300">
          {t('dictation.meaning')} <span lang="en">{meaning}</span>
        </p>
      )}
      {translationFirst && uk !== null && (
        <UkrainianHelp>
          <p className="text-sm text-slate-300">
            {t('dictation.inUkrainian')} <span lang="uk">{uk}</span>
          </p>
        </UkrainianHelp>
      )}
    </div>
  );
};
