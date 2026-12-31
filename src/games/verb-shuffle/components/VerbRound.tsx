import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { NextButton } from '../../../components/NextButton';
import { UkrainianHelp } from '../../../components/UkrainianHelp';
import { cardClass } from '../../../utils/cardClass';
import type { VerbGame } from '../hooks/useVerbShuffle';
import { useI18n } from '../hooks/useI18n';
import type { Puzzle } from '../types/verbs';
import { freeForms, isFull, splitGap } from '../utils/placing';
import { filled } from '../utils/results';

type Props = { game: VerbGame; puzzle: Puzzle };

const gapClass = (placed: boolean, picked: boolean, mark: boolean | null): string => {
  const base = 'mx-0.5 inline-flex min-h-8 min-w-16 sm:min-h-9 sm:min-w-20 items-center justify-center rounded-lg border-2 px-2 align-middle font-bold leading-tight ';
  if (mark === true) return `${base}border-emerald-400 bg-emerald-400/15 text-emerald-300`;
  if (mark === false) return `${base}border-rose-400 bg-rose-400/15 text-rose-300`;
  if (picked) return `${base}border-amber-300 bg-amber-400 text-slate-900`;
  if (placed) return `${base}border-yellow-300/70 bg-slate-700 text-slate-100 hover:border-amber-400`;
  return `${base}border-dashed border-slate-500 bg-slate-800 text-slate-400 hover:border-amber-400`;
};

const formClass = (picked: boolean): string =>
  `min-h-10 rounded-xl border-2 px-2.5 py-1 text-sm font-bold leading-tight transition-colors sm:min-h-11 sm:px-3 sm:py-1.5 sm:text-base ${
    picked ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-amber-400'
  }`;

/**
 * A puzzle: its place in the round, End game, the verb, the three sentences with their gaps, the forms, and Check. A form
 * goes in by tapping it and then a gap (or a gap and then a form); tapping a filled gap gives its form back. After Check,
 * each gap shows ✓ or ✗ and the right form, and each sentence why, then Next.
 */
export const VerbRound = ({ game, puzzle }: Props) => {
  const { t, language } = useI18n();
  const { state } = game;
  const { placing, reply } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last puzzle is checked; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  const open = !failed && !reply && !state.checking;
  const free = freeForms(puzzle.forms, placing);
  const full = isFull(placing);
  const right = reply?.right ?? state.answered.filter(({ correct }) => correct).length;
  const { picked } = placing;
  const hint = (() => {
    if (picked?.kind === 'form') return t('round.hintForm', { form: picked.form });
    if (picked?.kind === 'gap') return t('round.hintGap', { number: picked.index + 1 });
    return full ? t('round.hintFull') : t('round.hint');
  })();
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-xs text-slate-300 sm:text-sm">
          <span className="font-semibold text-yellow-300">{t('round.progress', { current: puzzle.pos, total: state.total })}</span>
          {' · '}
          <span data-testid="verb-right">
            <span aria-hidden="true">✓ </span>
            {t('round.right', { count: right })}
          </span>
        </p>
        {on && (
          <div className="shrink-0">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        )}
      </div>
      <div className={`${cardClass('panel')} flex flex-col gap-3`}>
        <h2 className="text-slate-300">
          {t('round.verb')}{' '}
          <span lang="en" data-testid="verb-base" className="text-lg font-bold text-yellow-300">
            {puzzle.verb}
          </span>
          <UkrainianHelp>
            <span lang="uk" className="text-slate-400">
              {' '}
              ({puzzle.uk})
            </span>
          </UkrainianHelp>
        </h2>
        <ol data-testid="verb-sentences" className="flex flex-col gap-1.5 sm:gap-2.5">
          {puzzle.sentences.map((sentence, index) => {
            const [before, after] = splitGap(sentence);
            const form = placing.placed[index] ?? null;
            const result = reply?.results[index];
            const label = form === null ? t('round.gapEmpty', { number: index + 1 }) : t('round.gapFilled', { number: index + 1, form });
            return (
              <li key={sentence} className="flex gap-2 text-[15px] leading-8 text-slate-100 sm:text-lg sm:leading-9">
                <span aria-hidden="true" className="font-semibold text-slate-400">
                  {index + 1}.
                </span>
                <span>
                  <span lang="en">{before}</span>
                  <button
                    type="button"
                    lang="en"
                    aria-label={result ? undefined : label}
                    aria-pressed={picked?.kind === 'gap' && picked.index === index}
                    disabled={!open}
                    onClick={() => game.tapGap(index)}
                    className={gapClass(form !== null, picked?.kind === 'gap' && picked.index === index, result ? result.correct : null)}
                  >
                    {result && <span aria-hidden="true" className="mr-1 font-black">{result.correct ? '✓' : '✗'}</span>}
                    {form ?? <span aria-hidden="true">?</span>}
                    {result && <span className="sr-only">{result.correct ? t('round.right1') : t('round.wrong1')}</span>}
                  </button>
                  <span lang="en">{after}</span>
                  {result && !result.correct && (
                    <span className="block text-sm leading-snug text-slate-300">
                      {t('round.rightForm')}{' '}
                      <span lang="en" className="font-bold text-emerald-300">
                        {result.answer}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        {!reply && (
          <div className="flex flex-col gap-2">
            <ul aria-label={t('round.forms')} className="flex min-h-10 flex-wrap gap-1.5 sm:min-h-11 sm:gap-2">
              {free.map((form, index) => (
                <li key={form}>
                  <button
                    type="button"
                    lang="en"
                    aria-pressed={picked?.kind === 'form' && picked.form === form}
                    disabled={!open}
                    onClick={() => game.tapForm(form)}
                    className={formClass(picked?.kind === 'form' && picked.form === form)}
                    data-focus-first={!full && index === 0 ? true : undefined}
                  >
                    {form}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3">
              <output aria-live="polite" data-testid="verb-hint" className="min-h-6 flex-1 text-sm text-slate-400">
                {state.checking ? t('round.checking') : hint}
              </output>
              <Button size="md" disabled={!open || !full} onClick={game.check} data-focus-first={full ? true : undefined}>
                {t('round.check')}
              </Button>
            </div>
          </div>
        )}
        {reply && (
          <output aria-live="polite" data-testid="verb-verdict" className="font-semibold text-slate-100">
            {t('round.verdict', { right: reply.results.filter(({ correct }) => correct).length })}
          </output>
        )}
      </div>
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={game.replay}>{t('round.newRound')}</Button>
        </div>
      )}
      {reply && (
        <div className={`${cardClass('note')} flex flex-col gap-3`}>
          <ol className="flex flex-col gap-2">
            {reply.results.map((result, index) => (
              <li key={puzzle.sentences[index]} className="flex flex-col gap-0.5 text-sm">
                <span lang="en" className="text-slate-100">
                  {index + 1}. {filled(puzzle.sentences[index] ?? '', result.answer)}
                </span>
                <span className="text-slate-300">
                  {t('round.clue')}{' '}
                  <mark lang="en" className="rounded bg-yellow-300/20 px-1 text-yellow-300">
                    {result.clue}
                  </mark>
                </span>
                <span className="text-slate-300">
                  <span lang="en" className="font-semibold">
                    {result.tense}
                  </span>
                  {': '}
                  <span lang={language}>{language === 'uk' ? result.whyUk : result.whyEn}</span>
                </span>
              </li>
            ))}
          </ol>
          <div>
            <NextButton size="md" onClick={game.next}>
              {reply.over ? t('round.finish') : t('round.next')}
            </NextButton>
          </div>
        </div>
      )}
    </section>
  );
};
