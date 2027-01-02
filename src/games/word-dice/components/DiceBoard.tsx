import { MascotLoading } from '../../../components/MascotLoading';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import type { EndGame } from '../../../types/endGame';
import { cardClass } from '../../../utils/cardClass';
import type { DiceRoundApi } from '../hooks/useDiceRound';
import { useDiceKeys } from '../hooks/useDiceKeys';
import { useI18n } from '../hooks/useI18n';
import { pointsFor } from '../utils/grid';
import { keepFocus } from '../utils/focus';
import { hurry } from '../utils/format';
import { formatClock } from '../utils/round';
import { DiceTile } from './DiceTile';
import { FoundWords } from './FoundWords';

/** `end`: the "End game" button under the board, and what ending means here. */
type Props = { round: DiceRoundApi; onRetry: () => void; retryLabel: string; end: EndGame; endText: string; leaveText?: string | undefined };

/** The clock, the score and the words above the 16 dice, the word being made with Clear, ⌫ and Enter, and the words found. */
export const DiceBoard = ({ round, onRetry, retryLabel, end, endText, leaveText }: Props) => {
  const { t } = useI18n();
  const { state, path, word } = round;
  const playing = state.phase === 'playing';
  useDiceKeys(round, playing && !end.confirming);
  if (state.phase === 'loading') return <MascotLoading text={t('board.loading')} />;
  const { feedback } = state;
  return (
    <section aria-label={t('board.label')} className="mx-auto flex w-full max-w-4xl flex-col gap-3 sm:gap-4">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.time')}</dt>
          <dd data-testid="dice-time" className={`text-lg leading-6 font-bold tabular-nums sm:text-2xl sm:leading-8 ${hurry(round.secondsLeft) ? 'text-rose-400' : 'text-slate-100'}`}>
            {formatClock(round.secondsLeft)}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.score')}</dt>
          <dd data-testid="dice-score" className="text-lg leading-6 font-bold text-teal-300 tabular-nums sm:text-2xl sm:leading-8">
            {state.score}
          </dd>
        </div>
        <div className={cardClass('stat')}>
          <dt className="text-xs text-slate-400">{t('board.words')}</dt>
          <dd data-testid="dice-words" className="text-lg leading-6 font-bold text-slate-100 tabular-nums sm:text-2xl sm:leading-8">
            {state.found.length}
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
      <div className="grid gap-3 sm:gap-5 md:grid-cols-[minmax(0,25rem)_1fr] md:items-start">
        <div className={`${cardClass('dice')} dice-board mx-auto grid w-full grid-cols-4 gap-2 sm:gap-3 md:max-w-none`}>
          {state.tiles.map((tile, index) => (
            <DiceTile
              // The 16 dice never move during a round.
              // oxlint-disable-next-line react/no-array-index-key
              key={index}
              index={index}
              tile={tile}
              order={path.includes(index) ? path.indexOf(index) + 1 : null}
              disabled={!playing}
              onPick={round.pick}
            />
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:gap-3">
          <div className={`${cardClass('soft')} flex min-h-[5.25rem] flex-col sm:min-h-24 items-center justify-center gap-1`}>
            <p className="text-xs text-slate-400 max-sm:sr-only">{t('board.tray')}</p>
            <p data-testid="dice-tray" lang="en" className="min-h-8 text-2xl leading-8 sm:min-h-10 sm:text-4xl sm:leading-10 font-black tracking-[0.2em] text-slate-100 uppercase">
              {word || <span className="text-base font-normal tracking-normal text-slate-500 normal-case">{t('board.trayEmpty')}</span>}
            </p>
            {/* The line is always there, so the box keeps its height when the points show up. */}
            <p data-testid="dice-word-points" className="min-h-4 text-xs leading-4 text-teal-300">
              {word.length >= 3 && t('board.points', { count: pointsFor(word) })}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={!playing || path.length === 0} onMouseDown={keepFocus} onClick={round.clear}>
              {t('board.clear')}
            </Button>
            <Button type="button" variant="secondary" aria-label={t('board.back')} disabled={!playing || path.length === 0} onMouseDown={keepFocus} onClick={round.back}>
              ⌫
            </Button>
            <Button type="button" className="flex-1" disabled={!playing || path.length === 0} onMouseDown={keepFocus} onClick={round.send}>
              {t('board.enter')}
            </Button>
          </div>
          <output data-testid="dice-feedback" className="block min-h-6 text-center font-semibold">
            {state.phase === 'finishing' && <span className="text-slate-300">{t('board.timeUp')}</span>}
            {state.phase !== 'finishing' && state.waiting === 0 && feedback && (
              <span key={feedback.id} className={`inline-block ${feedback.ok ? 'dice-pop text-emerald-400' : 'dice-shake text-rose-400'}`}>
                <span lang="en" className="uppercase">
                  {feedback.word}
                </span>
                {feedback.word && ' · '}
                {feedback.ok ? t('board.points', { count: feedback.points }) : t(`reason.${feedback.reason}`)}
              </span>
            )}
            {state.phase === 'playing' && state.waiting > 0 && <span className="text-slate-400">{t('board.checking')}</span>}
          </output>
          <FoundWords words={state.found} />
        </div>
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
