import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { useI18n } from '../hooks/useI18n';
import type { MemoryBoardApi } from '../hooks/useMemoryBoard';
import { formatSeconds, openSameLanguage, openWords, PAIRS, pairsFound } from '../utils/board';
import { MemoryCard } from './MemoryCard';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';
import type { CardBack } from '../utils/backs';
import { cardClass } from '../../../utils/cardClass';

/** `end`: the "End game" button under the cards, and what ending means here. */
type Props = { board: MemoryBoardApi; onRetry: () => void; retryLabel: string; end: EndGame; endText: string; leaveText?: string | undefined; back: CardBack };

/** The clock, the pairs found and the wrong pairs above a 4 × 4 grid of cards that fits a phone screen. */
export const MemoryBoard = ({ board, onRetry, retryLabel, end, endText, leaveText, back }: Props) => {
  const { t, language } = useI18n();
  const { state } = board;
  const sameLanguage = openSameLanguage(state);
  const wrongPair = !sameLanguage && state.open.length === 2;
  if (state.phase === 'loading') return <MascotLoading text={t('board.loading')} />;
  return (
    <section aria-label={t('board.label')} className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.time')}</dt>
          <dd data-testid="memory-time" className="text-xl font-bold text-slate-100 tabular-nums sm:text-2xl">
            {t('board.seconds', { seconds: formatSeconds(board.elapsedMs, language) })}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.pairs')}</dt>
          <dd data-testid="memory-pairs" className="text-xl font-bold text-emerald-400 tabular-nums sm:text-2xl">
            {pairsFound(state)}/{PAIRS}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.wrong')}</dt>
          <dd data-testid="memory-wrong" className="text-xl font-bold text-rose-400 tabular-nums sm:text-2xl">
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
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {state.faces.map((face, index) => (
          <MemoryCard
            // The 16 places never move during a board.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            index={index}
            face={face}
            matched={state.matched[index] === true}
            wrong={wrongPair && state.open.includes(index)}
            pending={state.pending === index}
            back={back}
            onFlip={board.flip}
          />
        ))}
      </div>
      <output className="block min-h-5 text-center text-sm text-slate-400">
        {sameLanguage && t('board.sameLanguage')}
        {!sameLanguage && state.startedAt === null && state.phase === 'playing' && t('board.hint')}
        {/* Screen readers hear each card that turns over, a pair that doesn't match and the pairs found. */}
        <span className="sr-only">
          {openWords(state).join(', ')}
          {wrongPair && ` · ${t('board.notPair')}`}
          {state.startedAt !== null && ` · ${t('board.pairs')}: ${pairsFound(state)}/${PAIRS}`}
        </span>
      </output>
      {(state.phase === 'playing' || state.phase === 'failed') && (
        <div className="flex justify-center">
          <EndGameButton {...end} text={endText} leaveText={leaveText} />
        </div>
      )}
    </section>
  );
};
