import { Alert } from '../../../components/Alert';
import { AnswerMark } from '../../../components/AnswerMark';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { NextButton } from '../../../components/NextButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import type { PhrasalGame } from '../hooks/usePhrasalVerbs';
import { useI18n } from '../hooks/useI18n';
import type { PhrasalItem } from '../types/phrasal';
import { GapSentence } from './GapSentence';

type Props = { game: PhrasalGame; item: PhrasalItem };

const optionClass = (index: number, picked: number | null, correct: number | null): string => {
  const base = 'min-h-11 w-full rounded-xl border px-3 py-2 text-center text-lg font-semibold transition-colors ';
  if (picked === null) return `${base}border-slate-600 bg-slate-800 text-slate-100 hover:border-amber-400`;
  if (correct === null) return `${base}${index === picked ? 'border-slate-300 bg-slate-700 text-slate-100' : 'border-slate-700 bg-slate-800 text-slate-400'}`;
  if (index === correct) return `${base}border-emerald-400 bg-emerald-400/15 text-emerald-300`;
  if (index === picked) return `${base}border-rose-400 bg-rose-400/15 text-rose-300`;
  return `${base}border-slate-700 bg-slate-800 text-slate-400`;
};

/**
 * A round: which sentence it is, End game, the sentence with its gap and four options, then the right answer, the whole
 * phrasal verb with its meaning, and Next. Short enough to fit a phone screen.
 */
export const PhrasalRound = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { reply } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last answer is in; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  const picked = state.picked === null ? null : item.options.indexOf(state.picked);
  const correct = reply ? item.options.indexOf(reply.answer) : null;
  const right = reply?.right ?? state.answered.filter((answer) => answer.correct).length;
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-3 sm:gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-pink-300">{t('round.progress', { current: item.pos, total: state.total })}</span>
          {' · '}
          <span data-testid="phrasal-right">
            <span aria-hidden="true">✓ </span>
            {t('round.right', { count: right })}
          </span>
        </p>
        {on && <EndGameButton {...game.end} text={t('end.text')} />}
      </div>
      <div className={`${cardClass('panel')} flex flex-col gap-3 sm:gap-4`}>
        <h2 className="text-xl leading-relaxed font-bold text-slate-100 sm:text-2xl">
          <GapSentence sentence={item.sentence} filled={reply ? reply.answer : null} />
        </h2>
        <fieldset lang="en" className="grid grid-cols-2 gap-2 sm:gap-3">
          <legend className="sr-only">{t('round.options')}</legend>
          {item.options.map((option, index) => (
            <button
              key={option}
              type="button"
              disabled={picked !== null || failed}
              aria-pressed={picked === index}
              onClick={() => game.pick(option)}
              className={optionClass(index, picked, correct)}
              data-focus-first={index === 0 ? true : undefined}
            >
              <AnswerMark index={index} picked={picked} correct={correct} />
              {option}
            </button>
          ))}
        </fieldset>
        <output aria-live="polite" data-testid="phrasal-verdict" className="min-h-6 font-semibold">
          {state.checking && <span className="text-slate-400">{t('round.checking')}</span>}
          {reply?.correct && <span className="text-emerald-400">✓ {t('round.correct')}</span>}
          {reply && !reply.correct && (
            <span className="text-rose-300">
              ✗ {t('round.wrong')}{' '}
              <span lang="en" className="text-slate-100">
                {reply.answer}
              </span>
            </span>
          )}
        </output>
      </div>
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={game.start}>{t('round.newRound')}</Button>
        </div>
      )}
      {reply && (
        <div className={`${cardClass('note')} flex flex-col gap-2`}>
          <p>
            <span lang="en" className="font-bold text-slate-100">
              {reply.phrase}
            </span>
            <span className="text-slate-300">
              {' – '}
              <span lang="en">{reply.meaning}</span>
            </span>
          </p>
          <UkrainianHelp>
            <p className="text-sm text-slate-300">
              {t('round.inUkrainian')} <span lang="uk">{reply.uk}</span>
            </p>
          </UkrainianHelp>
          <div className="mt-1">
            <NextButton size="md" onClick={game.next}>
              {reply.over ? t('round.finish') : t('round.next')}
            </NextButton>
          </div>
        </div>
      )}
    </section>
  );
};
