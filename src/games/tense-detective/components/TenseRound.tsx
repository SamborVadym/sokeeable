import { Alert } from '../../../components/Alert';
import { AnswerMark } from '../../../components/AnswerMark';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { NextButton } from '../../../components/NextButton';
import { cardClass } from '../../../utils/cardClass';
import { lessonTense, tensesOf } from '../data/lessons';
import type { TenseGame } from '../hooks/useTenseDetective';
import { useI18n } from '../hooks/useI18n';
import type { TenseItem } from '../types/tense';
import { lessonKey, tenseKey, tenseNameKey } from '../utils/keys';
import { MARK_CLASSES, MARK_SIGNS, verdictKey } from '../utils/results';
import { Timeline } from './Timeline';

type Props = { game: TenseGame; item: TenseItem };

const optionClass = (index: number, picked: number | null, correct: number | null): string => {
  const base = 'min-h-11 w-full rounded-xl border px-3 py-1.5 text-left leading-snug font-semibold transition-colors sm:py-2 ';
  if (picked === null) return `${base}border-slate-600 bg-slate-800 text-slate-100 hover:border-amber-400`;
  if (correct === null) return `${base}${index === picked ? 'border-slate-300 bg-slate-700 text-slate-100' : 'border-slate-700 bg-slate-800 text-slate-400'}`;
  if (index === correct) return `${base}border-emerald-400 bg-emerald-400/15 text-emerald-300`;
  if (index === picked) return `${base}border-rose-400 bg-rose-400/15 text-rose-300`;
  return `${base}border-slate-700 bg-slate-800 text-slate-400`;
};

/**
 * A situation: its place in the round, End game, the situation, the meaning question (not in the mixed round), then the
 * two sentences; after the pick, the tense on its timeline, why, and Next.
 */
export const TenseRound = ({ game, item }: Props) => {
  const { t, explain, explainLanguage } = useI18n();
  const { state } = game;
  const { reply, meaning, meaningPicked } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last answer is in; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  const tenses = tensesOf(item.lesson);
  const meaningIndex = meaningPicked === null ? null : tenses.indexOf(meaningPicked);
  const meaningCorrect = meaning ? tenses.indexOf(meaning.tense) : null;
  // Once the meaning is answered, only the one picked and the right one stay, so the sentences fit on a phone.
  const meaningOptions = tenses.map((tense, index) => ({ tense, index })).filter(({ index }) => meaning === null || index === meaningCorrect || index === meaningIndex);
  const sentencesOpen = !item.meaning || meaning !== null;
  const picked = state.picked === null ? null : item.options.indexOf(state.picked);
  const correct = reply ? item.options.indexOf(reply.answer) : null;
  const solved = reply?.right ?? state.answered.filter(({ mark }) => mark === 'r').length;
  const shape = reply ? lessonTense(item.lesson, reply.tense)?.shape : undefined;
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-xs text-slate-300 sm:text-sm">
          <span className="font-semibold text-red-300">{t('round.progress', { current: item.pos, total: state.total })}</span>
          {' · '}
          <span data-testid="tense-solved">
            <span aria-hidden="true">✓ </span>
            {t('round.solved', { count: solved })}
          </span>
        </p>
        {on && (
          <div className="shrink-0">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        )}
      </div>
      <div className={`${cardClass('panel')} flex flex-col gap-2 sm:gap-3`}>
        <h2 className="sr-only text-sm font-semibold text-slate-400 sm:not-sr-only">{t('round.situation')}</h2>
        <p lang="en" data-testid="tense-situation" className="leading-snug text-slate-100 sm:text-lg">
          {item.situation}
        </p>
        {item.meaning && (
          <fieldset className="flex flex-col gap-2">
            <legend lang={explainLanguage} className="mb-1 leading-snug font-semibold text-slate-100 sm:mb-2">
              {t('round.meaningStep', {
                question: explain(lessonKey(item.lesson, 'question')),
              })}
            </legend>
            {meaningOptions.map(({ tense, index }) => (
              <button
                key={tense}
                type="button"
                lang={explainLanguage}
                disabled={meaningPicked !== null || failed}
                aria-pressed={meaningPicked === tense}
                onClick={() => game.chooseMeaning(tense)}
                className={optionClass(index, meaningIndex, meaningCorrect)}
                data-focus-first={meaningPicked === null && index === 0 ? true : undefined}
              >
                <AnswerMark index={index} picked={meaningIndex} correct={meaningCorrect} />
                {explain(tenseKey(item.lesson, 'meaning', tense))}
              </button>
            ))}
          </fieldset>
        )}
        {sentencesOpen && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 leading-snug font-semibold text-slate-100 sm:mb-2">{item.meaning ? t('round.sentenceStep') : t('round.sentenceOnly')}</legend>
            {item.options.map((option, index) => (
              <button
                key={option}
                type="button"
                lang="en"
                disabled={picked !== null || failed}
                aria-pressed={picked === index}
                onClick={() => game.pick(option)}
                className={optionClass(index, picked, correct)}
                data-focus-first={picked === null && index === 0 ? true : undefined}
              >
                <AnswerMark index={index} picked={picked} correct={correct} />
                {option}
              </button>
            ))}
          </fieldset>
        )}
        <output aria-live="polite" data-testid="tense-verdict" className="min-h-6 font-semibold">
          {state.checking && <span className="text-slate-400">{t('round.checking')}</span>}
          {meaning && !reply && (
            <span className={meaning.correct ? 'text-emerald-400' : 'text-rose-300'}>
              {meaning.correct ? `✓ ${t('round.meaningRight')}` : `✗ ${t('round.meaningWrong')} `}
              {!meaning.correct && (
                <span lang={explainLanguage} className="text-slate-100">
                  {explain(tenseKey(item.lesson, 'meaning', meaning.tense))}
                </span>
              )}
            </span>
          )}
          {reply && (
            <span className={MARK_CLASSES[reply.mark]}>
              {`${MARK_SIGNS[reply.mark]} `}
              {t(verdictKey(reply.mark))}
              {reply.mark === 'w' && (
                <>
                  {' '}
                  <span lang="en" className="text-slate-100">
                    {reply.answer}
                  </span>
                </>
              )}
            </span>
          )}
        </output>
      </div>
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={() => game.start(state.lesson)}>{t('round.newRound')}</Button>
        </div>
      )}
      {reply && (
        <div className={`${cardClass('note')} flex flex-col gap-2`}>
          <p lang="en" className="text-lg font-bold text-slate-100">
            {t(tenseNameKey(reply.tense))}
          </p>
          {shape && <Timeline shape={shape} compact />}
          <p className="text-slate-200">
            <span className="font-semibold">{t('round.why')}</span> <span lang={explainLanguage}>{explainLanguage === 'uk' ? reply.whyUk : reply.whyEn}</span>
          </p>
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
