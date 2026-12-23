import { useI18n } from '../hooks/useI18n';
import type { PresentedQuestion } from '../types/quiz';
import { Alert } from '../../../components/Alert';
import { NextButton } from '../../../components/NextButton';
import { AnswerMark } from '../../../components/AnswerMark';

type Props = {
  presented: PresentedQuestion;
  step: number;
  total: number;
  picked: number | null;
  checking: boolean;
  failed: boolean;
  streak: number;
  best: number;
  /** The rule's text, in the language chosen for the level. */
  rule: string | null;
  isLast: boolean;
  onPick: (index: number) => void;
  onNext: () => void;
};

const optionClass = (index: number, picked: number | null, correct: number | null): string => {
  const base = 'w-full rounded-xl border px-4 py-3 text-left transition-colors ';
  if (picked === null) return `${base}border-slate-600 bg-slate-800 text-slate-100 hover:border-violet-400`;
  if (correct === null) return `${base}${index === picked ? 'border-slate-300 bg-slate-700 text-slate-100' : 'border-slate-700 bg-slate-800 text-slate-400'}`;
  if (index === correct) return `${base}border-emerald-400 bg-emerald-400/15 text-emerald-300`;
  if (index === picked) return `${base}border-rose-400 bg-rose-400/15 text-rose-300`;
  return `${base}border-slate-700 bg-slate-800 text-slate-400`;
};

export const QuestionView = ({ presented, step, total, picked, checking, failed, streak, best, rule, isLast, onPick, onNext }: Props) => {
  const { t } = useI18n();
  const { options, correct, question } = presented;
  const answered = picked !== null;
  return (
    <section className="flex flex-col gap-5">
      <p className="text-sm uppercase tracking-wide text-slate-400">{t('question.progress', { current: step + 1, total })}</p>
      <p data-testid="quiz-streak" className="font-semibold text-amber-300">
        {t('streak.now', { count: streak })} · {t('streak.best', { count: best })}
      </p>
      <h2 lang="en" className="text-2xl font-bold text-slate-100">
        {question.prompt}
      </h2>
      <fieldset lang="en" className="flex flex-col gap-3">
        <legend className="sr-only">{t('question.options')}</legend>
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            disabled={answered}
            aria-pressed={picked === index}
            onClick={() => onPick(index)}
            className={optionClass(index, picked, correct)}
          >
            <AnswerMark index={index} picked={picked} correct={correct} />
            {option}
          </button>
        ))}
      </fieldset>
      {checking && <output className="text-slate-400">{t('question.checking')}</output>}
      {failed && (
        <Alert>
          {t('question.failed')}
        </Alert>
      )}
      {rule !== null && correct !== null && (
        <output className="flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-800 p-4">
          <p className={picked === correct ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'}>
            {picked === correct ? t('question.correct') : t('question.wrong', { answer: options[correct] ?? '' })}
          </p>
          <p className="text-slate-300">
            <span className="font-semibold text-slate-100">{t('question.rule')}: </span>
            {rule}
          </p>
          <NextButton onClick={onNext} className="self-start">
            {isLast ? t('question.finish') : t('question.next')}
          </NextButton>
        </output>
      )}
    </section>
  );
};
