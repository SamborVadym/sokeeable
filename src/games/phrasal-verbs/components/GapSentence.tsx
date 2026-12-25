import { useI18n } from '../hooks/useI18n';
import { splitGap } from '../utils/results';

type Props = { sentence: string; /** The word that fills the gap, once it is known; else the gap shows empty. */ filled: string | null };

/** A sentence with its gap: a line to fill while the question is open, the right word once it is answered. */
export const GapSentence = ({ sentence, filled }: Props) => {
  const { t } = useI18n();
  const { before, after } = splitGap(sentence);
  return (
    <span lang="en">
      {before}
      {filled === null ? (
        <span className="inline-block min-w-16 border-b-2 border-pink-300 align-baseline">
          <span className="sr-only">{t('round.gap')}</span>
        </span>
      ) : (
        <span className="font-bold text-pink-300 underline decoration-2 underline-offset-4">{filled}</span>
      )}
      {after}
    </span>
  );
};
