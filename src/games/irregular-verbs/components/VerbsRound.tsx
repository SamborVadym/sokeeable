import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { NextButton } from '../../../components/NextButton';
import { cardClass } from '../../../utils/cardClass';
import type { VerbsGame } from '../hooks/useIrregularVerbs';
import { useI18n } from '../hooks/useI18n';
import { FormField } from './FormField';
import { VerbClock } from './VerbClock';
import { hasNonEnglishLetters } from '../../../utils/englishLetters';

type Props = { game: VerbsGame };

const EMPTY_ID = 'verbs-empty';

const VERDICT = {
  r: { key: 'round.correct', sign: '✓', colour: 'text-emerald-400' },
  h: { key: 'round.half', sign: '½', colour: 'text-amber-300' },
  w: { key: 'round.wrong', sign: '✗', colour: 'text-rose-300' },
  t: { key: 'round.late', sign: '⏱', colour: 'text-rose-300' },
} as const;

/**
 * A round: which verb it is, End game, the clock, the verb with its meaning and translation, the two boxes with Check,
 * then each form marked ✓ or ✗ with the right forms, and Next. Short enough to fit above a phone's keyboard.
 */
export const VerbsRound = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const { reply, item } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last answer is in; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  const locked = reply !== null || failed || state.checking || item === null;
  const position = item?.pos ?? state.answered.length + 1;
  const verdict = reply ? VERDICT[reply.mark] : null;
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-3 sm:gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-purple-300">{t('round.progress', { current: position, total: state.total })}</span>
          {' · '}
          <span data-testid="verbs-right">
            <span aria-hidden="true">✓ </span>
            {t('round.right', { count: reply?.right ?? state.answered.filter(({ mark }) => mark === 'r').length })}
          </span>
        </p>
        {on && (
          <div className="shrink-0">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        )}
      </div>
      <VerbClock game={game} running={!locked} />
      <div className={`${cardClass('panel')} flex flex-col gap-4`}>
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{t('round.verb')}</p>
          {item ? (
            <>
              <p lang="en" data-testid="verbs-base" className="text-4xl font-black text-slate-100 sm:text-5xl">
                {item.base}
              </p>
              <p lang="en" className="text-sm text-slate-400">
                {item.meaning}
              </p>
              <p lang={game.language.lang ?? undefined} className="font-semibold text-slate-200">
                {item.translation}
              </p>
            </>
          ) : (
            <p className="py-6 text-slate-400">{t('round.loadingVerb')}</p>
          )}
        </div>
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            game.check();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField
              id="verbs-past"
              label={t('round.past')}
              value={state.typedPast}
              inputRef={game.pastRef}
              locked={locked}
              invalid={(state.empty && state.typedPast.trim() === '') || (state.notEnglish && hasNonEnglishLetters(state.typedPast))}
              describedBy={state.empty || state.notEnglish ? EMPTY_ID : undefined}
              result={reply ? { right: reply.pastRight, forms: reply.past } : null}
              onText={game.typePast}
              onKeyDown={game.onPastKey}
              focusFirst
            />
            <FormField
              id="verbs-participle"
              label={t('round.participle')}
              value={state.typedParticiple}
              inputRef={game.participleRef}
              locked={locked}
              invalid={(state.empty && state.typedParticiple.trim() === '') || (state.notEnglish && hasNonEnglishLetters(state.typedParticiple))}
              describedBy={state.empty || state.notEnglish ? EMPTY_ID : undefined}
              result={reply ? { right: reply.participleRight, forms: reply.participle } : null}
              onText={game.typeParticiple}
            />
          </div>
          {(state.empty || state.notEnglish) && (
            <p id={EMPTY_ID} role="alert" className="text-sm font-semibold text-rose-300">
              {t(state.empty ? 'round.empty' : 'round.notEnglish')}
            </p>
          )}
          {!reply && (
            <Button type="submit" size="md" fullWidth disabled={locked}>
              {state.checking ? t('round.checking') : t('round.check')}
            </Button>
          )}
        </form>
        <output aria-live="polite" data-testid="verbs-verdict" className="min-h-6 text-center font-semibold empty:hidden">
          {verdict && reply && (
            <span className={verdict.colour}>
              <span aria-hidden="true">{verdict.sign} </span>
              {t(verdict.key)}
              <span lang="en" className="sr-only">
                {' '}
                {t('round.forms')} {item?.base}, {reply.past.join(' / ')}, {reply.participle.join(' / ')}
              </span>
            </span>
          )}
        </output>
        {reply && (
          <NextButton size="md" fullWidth onClick={game.next}>
            {reply.over ? t('round.finish') : t('round.next')}
          </NextButton>
        )}
      </div>
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={game.start}>{t('round.newRound')}</Button>
        </div>
      )}
    </section>
  );
};
