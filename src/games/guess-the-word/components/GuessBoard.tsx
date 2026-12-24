import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';
import type { GuessRoundApi } from '../hooks/useGuessRound';
import { useGuessKeys } from '../hooks/useGuessKeys';
import { useI18n } from '../hooks/useI18n';
import { letterMarks, MAX_TRIES } from '../utils/marks';
import { GuessGrid } from './GuessGrid';
import { GuessKeyboard } from './GuessKeyboard';

type Props = { round: GuessRoundApi; end: EndGame; onRetry: () => void };

/** A round: which word it is and the try, End game, the grid with a line for a turned-down try, and the keyboard. */
export const GuessBoard = ({ round, end, onRetry }: Props) => {
  const { t } = useI18n();
  const { state } = round;
  const playing = state.phase === 'playing';
  useGuessKeys(round, playing && !end.confirming);
  if (state.phase === 'loading') return <MascotLoading text={t('board.loading')} />;
  const { feedback } = state;
  const tries = Math.min(state.guesses.length + 1, MAX_TRIES);
  const last = state.guesses.at(-1);
  return (
    <section aria-label={t('board.label')} className="mx-auto flex w-full max-w-lg flex-col gap-2 sm:gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-cyan-300">{state.number === null ? t('board.practice') : t('board.daily', { number: state.number })}</span>
          {' · '}
          <span data-testid="guess-try">{t('board.try', { count: tries, total: MAX_TRIES })}</span>
        </p>
        {(playing || state.phase === 'failed') && <EndGameButton {...end} text={t('end.text')} />}
      </div>
      {state.phase === 'failed' && (
        <div className="flex flex-wrap items-center gap-3">
          <Alert>{t('board.failed')}</Alert>
          <Button type="button" size="sm" onClick={onRetry}>
            {t('board.newWord')}
          </Button>
        </div>
      )}
      <div className="relative">
        <GuessGrid guesses={state.guesses} typed={playing ? state.typed : ''} shake={feedback?.id ?? null} reveal active={playing} />
        <output data-testid="guess-feedback" aria-live="polite" className="pointer-events-none absolute inset-x-0 -top-11 z-10 flex justify-center sm:-top-12">
          {feedback && (
            <span key={feedback.id} className="dice-pop rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg">
              {t(`reason.${feedback.reason}`)}
            </span>
          )}
          {!feedback && state.checking && <span className="sr-only">{t('board.checking')}</span>}
          {/* Screen readers hear how the latest try was marked; sighted players see it on the tiles. */}
          {!feedback && !state.checking && last && (
            <span key={state.guesses.length} className="sr-only">
              {last.marks.map((mark, slot) => t(`tile.${mark}`, { letter: (last.word[slot] ?? '').toUpperCase() })).join(', ')}
            </span>
          )}
          {state.phase === 'finishing' && <span className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg">{t('board.finishing')}</span>}
        </output>
      </div>
      <GuessKeyboard marks={letterMarks(state.guesses)} disabled={!playing} onLetter={round.type} onBack={round.back} onEnter={round.send} />
      <p className="hidden text-center text-xs text-slate-500 md:block pointer-coarse:hidden">{t('board.keys')}</p>
    </section>
  );
};
