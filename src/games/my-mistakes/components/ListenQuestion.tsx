import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { DictationClue } from '../../../components/DictationClue';
import { TextInput } from '../../../components/Field';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem } from '../types/mistakes';

type Props = { game: MyMistakesGame; item: Extract<MistakeItem, { kind: 'listen' }> };

const NOT_ENGLISH_ID = 'mistakes-listen-not-english';

/**
 * A Listen & Type word or sentence, as in that game: Listen, Slower and Clue (with no English voice only the clue, open
 * by itself), the box to type in, and Check.
 */
export const ListenQuestion = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { state, noVoice } = game;
  const locked = state.checking || state.reply !== null;
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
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
          <Button size="md" variant="quiet" fullWidth className="px-2" disabled={state.clue || locked} onClick={game.openClue}>
            <span aria-hidden="true" className="mr-2 hidden sm:inline">
              💡
            </span>
            {t('round.clue')}
          </Button>
        </div>
      )}
      {state.clue && <DictationClue text={item.text} meaning={item.meaning} uk={item.uk} translationFirst={game.clueTranslation} />}
      <form
        noValidate
        className="flex flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          game.check();
        }}
      >
        <label htmlFor="mistakes-typed" className="text-sm font-semibold text-slate-300">
          {state.clue && noVoice ? t('round.typeWithClue') : t('round.type')}
        </label>
        <div className="flex gap-2">
          <TextInput
            id="mistakes-typed"
            aria-invalid={state.notEnglish}
            aria-describedby={state.notEnglish ? NOT_ENGLISH_ID : undefined}
            ref={game.inputRef}
            lang="en"
            className="min-w-0 flex-1"
            value={state.typed}
            readOnly={locked}
            maxLength={200}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(event) => game.type(event.target.value)}
            data-focus-first
          />
          <Button type="submit" size="md" disabled={locked || state.typed.trim() === ''}>
            {t('round.check')}
          </Button>
        </div>
        {state.notEnglish && (
          <Alert id={NOT_ENGLISH_ID} className="text-sm font-semibold">
            {t('round.notEnglish')}
          </Alert>
        )}
      </form>
    </div>
  );
};
