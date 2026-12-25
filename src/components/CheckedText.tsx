import { useI18n } from '../hooks/useI18n';
import { checkWords } from '../utils/dictation';

type Props = { text: string; typed: string; correct: boolean };

/**
 * A dictation's right text (Listen & Type, My Mistakes), with each word the answer missed or misspelt underlined and
 * marked ✗ (never colour alone).
 */
export const CheckedText = ({ text, typed, correct }: Props) => {
  const { t } = useI18n();
  const words = correct ? text.split(' ').map((word) => ({ word, ok: true })) : checkWords(text, typed);
  return (
    <span lang="en" data-testid="dictation-checked" className="text-xl font-bold text-slate-100">
      {words.map(({ word, ok }, index) => (
        // The same word can come twice in a sentence; its place tells them apart.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index}>
          {index > 0 && ' '}
          {ok ? (
            word
          ) : (
            <span className="text-rose-300 underline decoration-wavy decoration-2 underline-offset-4">
              <span aria-hidden="true">✗</span>
              {word}
              <span className="sr-only"> ({t('dictation.missed')})</span>
            </span>
          )}
        </span>
      ))}
    </span>
  );
};
