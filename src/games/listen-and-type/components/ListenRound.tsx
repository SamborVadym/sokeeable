import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { EndGameButton } from '../../../components/EndGameButton';
import { TextInput } from '../../../components/Field';
import { cardClass } from '../../../utils/cardClass';
import type { ListenGame } from '../hooks/useListenAndType';
import type { ListenItem } from '../types/listen';
import { useI18n } from '../hooks/useI18n';
import { DictationClue } from '../../../components/DictationClue';
import { ListenAnswer } from './ListenAnswer';

type Props = { game: ListenGame; item: ListenItem };

const EMPTY_ID = 'listen-empty';

/**
 * A round: which item it is, End game, Listen / Slower / Clue, the box to type in with Check, then the answer and Next.
 * Short enough to fit above a phone's keyboard.
 */
export const ListenRound = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { state, noVoice } = game;
  const { reply } = state;
  const failed = state.phase === 'failed';
  // The round is on until its last answer is in; End game (and the question on leaving) only then.
  const on = !failed && !reply?.over;
  return (
    <section aria-label={t('round.label')} className="mx-auto flex w-full max-w-xl flex-col gap-3 sm:gap-4">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-indigo-300">{t(`round.progress.${state.kind}`, { current: item.pos, total: state.total })}</span>
          {' · '}
          <span data-testid="listen-right">
            <span aria-hidden="true">✓ </span>
            {t('round.right', { count: reply?.right ?? state.answered.filter(({ mark }) => mark !== 'w').length })}
          </span>
        </p>
        {on && <EndGameButton {...game.end} text={t('end.text')} />}
      </div>
      <div className={`${cardClass('panel')} flex flex-col gap-3 sm:gap-4`}>
        {noVoice ? (
          <p className="text-sm text-slate-300">{t('round.noVoice')}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Button size="md" fullWidth className="px-2" onClick={() => game.listen(item.text)}>
              <span aria-hidden="true" className="mr-2 hidden sm:inline">
                🔊
              </span>
              {t('round.listen')}
            </Button>
            <Button size="md" variant="quiet" fullWidth className="px-2" onClick={() => game.listenSlowly(item.text)}>
              <span aria-hidden="true" className="mr-2 hidden sm:inline">
                🐢
              </span>
              {t('round.slower')}
            </Button>
            <Button size="md" variant="quiet" fullWidth className="px-2" disabled={state.clue || reply !== null || failed} onClick={game.openClue}>
              <span aria-hidden="true" className="mr-2 hidden sm:inline">
                💡
              </span>
              {t('round.clue')}
            </Button>
          </div>
        )}
        {state.clue && <DictationClue text={item.text} meaning={item.meaning} uk={item.uk} translationFirst={game.translationFirst} />}
        <form
          noValidate
          className="flex flex-col gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            game.check();
          }}
        >
          <label htmlFor="listen-answer" className="text-sm font-semibold text-slate-300">
            {state.clue && noVoice ? t('round.typeWithClue') : t('round.type')}
          </label>
          <div className="flex gap-2">
            <TextInput
              id="listen-answer"
              ref={game.inputRef}
              lang="en"
              className="min-w-0 flex-1"
              value={state.typed}
              readOnly={reply !== null || failed}
              maxLength={200}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-invalid={state.empty || state.notEnglish}
              aria-describedby={state.empty || state.notEnglish ? EMPTY_ID : undefined}
              onChange={(event) => game.type(event.target.value)}
              data-focus-first
            />
            <Button type="submit" size="md" disabled={state.checking || reply !== null || failed}>
              {t('round.check')}
            </Button>
          </div>
          {(state.empty || state.notEnglish) && (
            <p id={EMPTY_ID} role="alert" className="text-sm font-semibold text-rose-300">
              {t(state.empty ? 'round.empty' : 'round.notEnglish')}
            </p>
          )}
        </form>
        <output aria-live="polite" data-testid="listen-verdict" className="min-h-6 font-semibold">
          {state.checking && <span className="text-slate-400">{t('round.checking')}</span>}
          {reply && reply.mark === 'r' && <span className="text-emerald-400">✓ {t('round.correct')}</span>}
          {reply && reply.mark === 'c' && <span className="text-emerald-400">✓ {t('round.correctClue')}</span>}
          {reply && reply.mark === 'w' && (
            <span className="text-rose-300">
              ✗ {t('round.wrong')}
              <span lang="en" className="sr-only">
                {' '}
                {t('round.answer')} {reply.text}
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
      {reply && <ListenAnswer game={game} reply={reply} typed={state.typed} />}
    </section>
  );
};
