import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';
import { cardClass } from '../../../utils/cardClass';
import { useCardDrag } from '../hooks/useCardDrag';
import type { SwipeRoundApi } from '../hooks/useSwipeRound';
import { useI18n } from '../hooks/useI18n';
import { useSwipeKeys } from '../hooks/useSwipeKeys';
import { dragLean, dragStyle } from '../utils/drag';
import { formatClock, hurry } from '../utils/format';
import { WordCard } from './WordCard';

/** `end`: the "End game" button under the cards, and what ending means here. */
type Props = { round: SwipeRoundApi; onRetry: () => void; retryLabel: string; end: EndGame; endText: string; leaveText?: string | undefined };

/** The clock and the score above the card stack, the ✗ and ✓ buttons under it, and End game. */
export const SwipeBoard = ({ round, onRetry, retryLabel, end, endText, leaveText }: Props) => {
  const { t } = useI18n();
  const { state } = round;
  const playing = state.phase === 'playing';
  const active = playing && !end.confirming;
  useSwipeKeys(round.answer, active);
  const { dx, handlers } = useCardDrag(round.answer, active);
  if (state.phase === 'loading') return <MascotLoading text={t('board.loading')} />;
  const card = state.cards[state.index];
  const below = state.cards[state.index + 1];
  const { last } = state;
  const flying = last ? state.cards[last.index] : undefined;
  const lean = dragLean(dx);
  return (
    <section aria-label={t('board.label')} className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.time')}</dt>
          <dd data-testid="swipe-time" className={`text-xl font-bold tabular-nums sm:text-2xl ${hurry(round.secondsLeft) ? 'text-rose-400' : 'text-slate-100'}`}>
            {formatClock(round.secondsLeft)}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.right')}</dt>
          <dd data-testid="swipe-right" className="text-xl font-bold text-emerald-400 tabular-nums sm:text-2xl">
            {state.correct}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.wrong')}</dt>
          <dd data-testid="swipe-wrong" className="text-xl font-bold text-rose-400 tabular-nums sm:text-2xl">
            {state.wrong}
          </dd>
        </div>
      </dl>
      {state.phase === 'failed' && (
        <div className="flex flex-wrap items-center gap-3">
          <Alert>{t('board.failed')}</Alert>
          <Button type="button" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
      <p className="text-center text-sm text-slate-400">{t('board.question')}</p>
      <div className="relative mx-auto h-72 w-full max-w-md sm:h-80">
        {below && <WordCard card={below} className="swipe-under absolute inset-0" hidden />}
        {card && (
          <WordCard
            key={state.index}
            card={card}
            className={`swipe-top absolute inset-0 touch-none select-none ${playing ? 'cursor-grab active:cursor-grabbing' : ''} ${lean === 'yes' ? 'ring-4 ring-emerald-400' : ''} ${lean === 'no' ? 'ring-4 ring-rose-400' : ''}`}
            style={dragStyle(dx)}
            label={t('board.card', { number: state.index + 1 })}
            {...handlers}
          />
        )}
        {flying && last && <WordCard key={`out-${last.index}`} card={flying} className={`absolute inset-0 ${last.yes ? 'swipe-out-right' : 'swipe-out-left'}`} hidden />}
        {!card && <p className="absolute inset-0 flex items-center justify-center text-slate-300">{t('board.deckDone')}</p>}
      </div>
      <output data-testid="swipe-feedback" className="block min-h-7 text-center text-lg font-bold">
        {state.phase === 'finishing' && <span className="text-slate-300">{t('board.timeUp')}</span>}
        {state.phase !== 'finishing' && last && (
          <span key={last.index} className={`inline-block ${last.right ? 'swipe-pop text-emerald-400' : 'swipe-shake text-rose-400'}`}>
            {last.right ? t('board.rightAnswer') : t('board.wrongAnswer')}
          </span>
        )}
        {/* The ✗ and ✓ buttons keep the focus, so screen readers hear the next card here. */}
        {state.phase === 'playing' && last && card && (
          <span key={`next-${state.index}`} lang="en" className="sr-only">
            {` ${card.word}: ${card.definition}`}
          </span>
        )}
      </output>
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" size="lg" variant="danger" disabled={!active} onClick={() => round.answer(false)}>
          <span aria-hidden="true">✗</span> {t('board.no')}
        </Button>
        <Button type="button" size="lg" variant="success" disabled={!active} onClick={() => round.answer(true)}>
          {t('board.yes')} <span aria-hidden="true">✓</span>
        </Button>
      </div>
      {(playing || state.phase === 'failed') && (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <p className="hidden text-xs text-slate-500 md:block pointer-coarse:hidden">{t('board.keys')}</p>
          <EndGameButton {...end} text={endText} leaveText={leaveText} />
        </div>
      )}
    </section>
  );
};
