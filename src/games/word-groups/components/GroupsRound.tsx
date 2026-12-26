import type { CSSProperties } from 'react';
import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { NextButton } from '../../../components/NextButton';
import type { WordGroupsGame } from '../hooks/useWordGroups';
import { useI18n } from '../hooks/useI18n';
import { useTileFlip } from '../hooks/useTileFlip';
import { TRIES } from '../utils/round';
import { GroupCard } from './GroupCard';

type Props = { game: WordGroupsGame };

/** A picked tile is amber; once its group is found it turns the green of the group's bar while it gathers and merges. */
const tileColours = (picked: boolean, found: boolean): string => {
  if (found) return 'border-green-400 bg-green-400/20 text-slate-100';
  return picked ? 'border-amber-300 bg-amber-400 text-slate-900' : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-amber-400';
};

const tileClass = (picked: boolean, found: boolean): string =>
  `flex min-h-14 min-w-0 items-center justify-center rounded-xl border-2 px-0.5 py-2 text-center min-[360px]:px-1 text-sm leading-tight font-bold uppercase tracking-tight [overflow-wrap:anywhere] sm:tracking-wide transition-colors sm:min-h-20 sm:text-base disabled:cursor-default ${tileColours(picked, found)}`;

/**
 * A round: groups found, mistakes left and End game; the found groups in rows, then the board of words, then Shuffle,
 * Clear and Check. When the round is over the groups not found show too, and "See results". Fits a phone screen.
 */
export const GroupsRound = ({ game }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const failed = state.phase === 'failed';
  const on = !failed && !state.over;
  const full = state.selected.length === state.size;
  const gathering = state.motion === 'gather' || state.motion === 'merge';
  const board = useTileFlip(state.words);
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-2xl flex-col gap-3 sm:gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p data-testid="groups-tries" className="text-sm text-slate-300">
          <span className="font-semibold text-green-300">{t('round.tries')}</span>{' '}
          <span aria-hidden="true" className="text-base tracking-widest whitespace-nowrap text-amber-300">
            {'●'.repeat(state.tries)}
            <span className="text-slate-600">{'●'.repeat(Math.max(0, TRIES - state.tries))}</span>
          </span>
          <span className="sr-only">{state.tries}</span>
        </p>
        {on && (
          <div className="shrink-0">
            <EndGameButton {...game.end} text={t('end.text')} />
          </div>
        )}
      </div>
      {(state.found.length > 0 || state.missed.length > 0) && (
        <ul className="flex flex-col gap-2" aria-label={t('round.groups')}>
          {state.found.map((group) => (
            <GroupCard key={group.title} group={group} found />
          ))}
          {state.missed.map((group) => (
            <GroupCard key={group.title} group={group} found={false} />
          ))}
        </ul>
      )}
      {state.words.length > 0 && (
        <fieldset ref={board} lang="en" className={`grid gap-2 ${state.size === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
          <legend className="sr-only">{t('round.board', { count: state.size })}</legend>
          {state.words.map((word, index) => {
            const picked = state.selected.includes(word);
            return (
              <button
                key={word}
                data-word={word}
                type="button"
                aria-pressed={picked}
                disabled={!on || state.checking || (!picked && full)}
                onClick={() => game.toggle(word)}
                className={`group-tile ${tileClass(picked, picked && gathering)}`}
                data-motion={picked && state.motion ? state.motion : undefined}
                style={{ '--chars': word.length, ...(picked && state.motion === 'hop' ? { '--hop': state.selected.indexOf(word) } : {}) } as CSSProperties}
                data-focus-first={index === 0 ? true : undefined}
              >
                <span>{word}</span>
              </button>
            );
          })}
        </fieldset>
      )}
      <output aria-live="polite" data-testid="groups-verdict" className="min-h-6 text-center font-semibold">
        {state.checking && <span className="text-slate-400">{t('round.checking')}</span>}
        {!state.checking && state.last === 'right' && !state.over && <span className="text-green-300">✓ {t('round.right')}</span>}
        {!state.checking && state.last === 'near' && !state.over && <span className="text-amber-300">✗ {t('round.near')}</span>}
        {!state.checking && state.last === 'wrong' && !state.over && <span className="text-rose-300">✗ {t('round.wrong')}</span>}
        {!state.checking && state.last === 'repeat' && <span className="text-slate-300">{t('round.repeat')}</span>}
        {state.over && (
          <span className={state.missed.length === 0 ? 'text-green-300' : 'text-slate-200'}>
            {state.missed.length === 0 ? `✓ ${t('round.solved')}` : t('round.outOfTries')}
          </span>
        )}
      </output>
      {on && (
        <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
          <Button variant="secondary" onClick={game.shuffle} disabled={state.checking}>
            {t('round.shuffle')}
          </Button>
          <Button variant="secondary" onClick={game.clear} disabled={state.checking || state.selected.length === 0}>
            {t('round.clear')}
          </Button>
          <Button onClick={game.check} disabled={state.checking || !full}>
            {t('round.check')}
          </Button>
        </div>
      )}
      {state.over && (
        <div className="flex justify-center">
          <NextButton size="md" onClick={game.finish}>
            {t('round.seeResults')}
          </NextButton>
        </div>
      )}
      {failed && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{t('round.failed')}</Alert>
          <Button onClick={game.start}>{t('round.newRound')}</Button>
        </div>
      )}
    </section>
  );
};
