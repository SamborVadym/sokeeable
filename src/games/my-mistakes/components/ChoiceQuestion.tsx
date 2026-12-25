import { AnswerMark } from '../../../components/AnswerMark';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem } from '../types/mistakes';

type Props = { game: MyMistakesGame; item: Extract<MistakeItem, { kind: 'choice' }> };

const optionClass = (option: string, picked: string | null, correct: string | null): string => {
  const base = 'w-full rounded-xl border px-4 py-3 text-left transition-colors ';
  if (picked === null) return `${base}border-slate-600 bg-slate-800 text-slate-100 hover:border-blue-400`;
  if (correct === null) return `${base}${option === picked ? 'border-slate-300 bg-slate-700 text-slate-100' : 'border-slate-700 bg-slate-800 text-slate-400'}`;
  if (option === correct) return `${base}border-emerald-400 bg-emerald-400/15 text-emerald-300`;
  if (option === picked) return `${base}border-rose-400 bg-rose-400/15 text-rose-300`;
  return `${base}border-slate-700 bg-slate-800 text-slate-400`;
};

/** A Grammar Quiz or English Traps question (the prompt and its four answers) or a Swipe Cards word (its three definitions); picking one answers it. */
export const ChoiceQuestion = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { picked, reply } = game.state;
  const correct = reply?.reveal.kind === 'choice' ? reply.reveal.answer : null;
  const pickedIndex = picked === null ? null : item.options.indexOf(picked);
  const correctIndex = correct === null ? null : item.options.indexOf(correct);
  return (
    <div className="flex flex-col gap-4">
      {item.game === 'swipe-cards' && <p className="text-slate-300">{t('round.pickMeaning')}</p>}
      <h2 lang="en" className="text-2xl font-bold text-slate-100">
        {item.prompt}
      </h2>
      <fieldset lang="en" className="flex flex-col gap-3">
        <legend className="sr-only">{t('round.options')}</legend>
        {item.options.map((option, index) => (
          <button
            key={option}
            type="button"
            disabled={picked !== null}
            aria-pressed={picked === option}
            onClick={() => game.choose(option)}
            className={optionClass(option, picked, correct)}
            data-focus-first
          >
            <AnswerMark index={index} picked={pickedIndex} correct={correctIndex} />
            {option}
          </button>
        ))}
      </fieldset>
    </div>
  );
};
