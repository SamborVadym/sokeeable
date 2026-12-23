import { useI18n } from '../hooks/useI18n';
import type { QuizLevel } from '../types/quiz';
import { QUESTION_COUNT } from '../utils/quiz';
import { Button } from '../../../components/Button';

type Props = {
  level: QuizLevel;
  /** The person's own level: a signed-out visitor never chose one, so it isn't called theirs. */
  ownLevel: boolean;
  loading: boolean;
  onStart: () => void;
};

export const QuizIntro = ({ level, ownLevel, loading, onStart }: Props) => {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-4">
      <p className="text-sm font-semibold uppercase tracking-wide text-violet-300">{t(ownLevel ? 'intro.level' : 'intro.levelSignedOut', { level })}</p>
      <p className="max-w-xl text-slate-300">{t(ownLevel ? 'intro.text' : 'intro.textSignedOut', { count: QUESTION_COUNT })}</p>
      <Button
        type="button"
        disabled={loading}
        onClick={onStart}
      >
        {loading ? t('intro.loading') : t('intro.start')}
      </Button>
    </section>
  );
};
