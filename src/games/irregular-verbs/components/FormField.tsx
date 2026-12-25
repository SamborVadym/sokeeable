import type { KeyboardEventHandler, RefObject } from 'react';
import { TextInput } from '../../../components/Field';
import { useI18n } from '../hooks/useI18n';

type Props = {
  id: string;
  label: string;
  value: string;
  inputRef: RefObject<HTMLInputElement | null>;
  locked: boolean;
  invalid: boolean;
  describedBy: string | undefined;
  /** Once answered: whether this form was right, and the right forms. */
  result: { right: boolean; forms: readonly string[] } | null;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  /** Gets the box's new text. */
  onText: (text: string) => void;
  focusFirst?: boolean;
};

/** One form's box (past simple or past participle) and, once answered, ✓ or ✗ with the right forms under it. */
export const FormField = ({ id, label, value, inputRef, locked, invalid, describedBy, result, onText, onKeyDown, focusFirst }: Props) => {
  const { t } = useI18n();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} lang="en" className="text-sm font-semibold text-slate-300">
        {label}
      </label>
      <TextInput
        id={id}
        ref={inputRef}
        lang="en"
        className="w-full min-w-0"
        value={value}
        readOnly={locked}
        maxLength={40}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint={focusFirst ? 'next' : 'done'}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => onText(event.target.value)}
        onKeyDown={onKeyDown}
        data-focus-first={focusFirst ? true : undefined}
      />
      {result && (
        <p className={`text-sm font-semibold ${result.right ? 'text-emerald-400' : 'text-rose-300'}`}>
          <span aria-hidden="true">{result.right ? '✓ ' : '✗ '}</span>
          <span className="sr-only">{result.right ? t('round.formRight') : t('round.formWrong')}: </span>
          <span lang="en">{result.forms.join(' / ')}</span>
        </p>
      )}
    </div>
  );
};
