import { Alert } from '../../../components/Alert';
import { Button } from '../../../components/Button';
import { TextInput } from '../../../components/Field';
import type { MyMistakesGame } from '../hooks/useMyMistakes';
import { useI18n } from '../hooks/useI18n';
import type { MistakeItem } from '../types/mistakes';
import { hasNonEnglishLetters } from '../../../utils/englishLetters';

type Props = { game: MyMistakesGame; item: Extract<MistakeItem, { kind: 'forms' }> };

const FIELD = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
  maxLength: 40,
  lang: 'en',
  className: 'w-full min-w-0',
} as const;

const NOT_ENGLISH_ID = 'mistakes-forms-not-english';

/** Under a box once answered: ✓ or ✗ (never colour alone) and the right forms. */
const FormResult = ({ right, forms }: { right: boolean; forms: readonly string[] }) => {
  const { t } = useI18n();
  return (
    <p data-testid="mistakes-form" className={`text-sm font-semibold ${right ? 'text-emerald-400' : 'text-rose-300'}`}>
      <span aria-hidden="true">{right ? '✓ ' : '✗ '}</span>
      <span className="sr-only">{right ? t('round.formRight') : t('round.formWrong')}: </span>
      <span lang="en">{forms.join(' / ')}</span>
    </p>
  );
};

/**
 * An Irregular Verbs verb, without the game's clock: the verb with its meaning (and the translation picked there), the
 * past simple and past participle boxes, and Check. Enter in the first box moves on to the second while it is empty.
 */
export const FormsQuestion = ({ game, item }: Props) => {
  const { t } = useI18n();
  const { state } = game;
  const locked = state.checking || state.reply !== null;
  const reveal = state.reply?.reveal.kind === 'forms' ? state.reply.reveal : null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 lang="en" className="text-3xl font-black text-slate-100">
          {item.base}
        </h2>
        <p lang="en" className="text-slate-300">
          {item.meaning}
        </p>
        {item.translation !== null && <p className="text-slate-400">{item.translation}</p>}
      </div>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          game.check();
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="mistakes-past" lang="en" className="text-sm font-semibold text-slate-300">
              {t('round.past')}
            </label>
            <TextInput
              {...FIELD}
              id="mistakes-past"
              aria-invalid={state.notEnglish && hasNonEnglishLetters(state.typed)}
              aria-describedby={state.notEnglish ? NOT_ENGLISH_ID : undefined}
              value={state.typed}
              readOnly={locked}
              enterKeyHint="next"
              onChange={(event) => game.type(event.target.value)}
              onKeyDown={game.onPastKey}
              data-focus-first
            />
            {reveal && <FormResult right={reveal.pastRight} forms={reveal.past} />}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="mistakes-participle" lang="en" className="text-sm font-semibold text-slate-300">
              {t('round.participle')}
            </label>
            <TextInput
              {...FIELD}
              id="mistakes-participle"
              aria-invalid={state.notEnglish && hasNonEnglishLetters(state.participle)}
              aria-describedby={state.notEnglish ? NOT_ENGLISH_ID : undefined}
              ref={game.participleRef}
              value={state.participle}
              readOnly={locked}
              enterKeyHint="done"
              onChange={(event) => game.typeParticiple(event.target.value)}
            />
            {reveal && <FormResult right={reveal.participleRight} forms={reveal.participle} />}
          </div>
        </div>
        {state.notEnglish && (
          <Alert id={NOT_ENGLISH_ID} className="text-sm font-semibold">
            {t('round.notEnglish')}
          </Alert>
        )}
        {!state.reply && (
          <Button type="submit" className="self-start" disabled={locked || state.typed.trim() === '' || state.participle.trim() === ''}>
            {t('round.check')}
          </Button>
        )}
      </form>
    </div>
  );
};
