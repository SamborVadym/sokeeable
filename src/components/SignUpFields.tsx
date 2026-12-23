import type { RefObject } from 'react';
import type { SignUpField, SignUpFields as Fields } from '../types/auth';
import { useI18n } from '../hooks/useI18n';
import { LANGUAGES, parseLanguage } from '../utils/i18n';
import { NAME_MAX, NICKNAME_MAX } from '../utils/identity';
import { LEVELS, parseLevel } from '../utils/learner';
import { DAILY_GOALS, parseDailyGoal } from '../utils/settings';
import { RolePicker } from './role/RolePicker';
import { TextInput, Select } from './Field';
import { Button } from './Button';

type Props = {
  fields: Fields;
  onChange: <Field extends keyof Fields>(field: Field, value: Fields[Field]) => void;
  /** The field the form's error is about, and the error's id (for `aria-describedby`). */
  errorField: string | null;
  errorId: string;
  disabled: boolean;
  /** Opens the quick level test in place of the form. */
  onTakeTest: () => void;
  /** The level field, which gets the focus back after the test. */
  levelRef: RefObject<HTMLSelectElement | null>;
};

const NICKNAME_HINT_ID = 'sign-up-nickname-hint';

const LABEL = 'flex flex-col gap-1 font-bold';

/** The profile part of the sign-up form: nickname and names, level, language, daily goal, role and leaderboards. */
export const SignUpFields = ({ fields, onChange, errorField, errorId, disabled, onTakeTest, levelRef }: Props) => {
  const { t } = useI18n();
  const describedBy = (field: SignUpField, hint?: string) =>
    [hint, errorField === field ? errorId : null].filter(Boolean).join(' ') || undefined;
  const text = (field: SignUpField, label: string, autoComplete: string, maxLength: number, hint?: string) => (
    <label className={LABEL}>
      {label}
      <TextInput
        type="text"
        required={field === 'nickname'}
        autoComplete={autoComplete}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={errorField === field}
        aria-describedby={describedBy(field, hint)}
        value={fields[field]}
        onChange={(event) => onChange(field, event.target.value)}
      />
    </label>
  );
  return (
    <>
      {text('nickname', t('identity.nickname'), 'off', NICKNAME_MAX, NICKNAME_HINT_ID)}
      <p id={NICKNAME_HINT_ID} className="-mt-1 text-sm text-slate-400">
        {t('signUp.nicknameHint')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {text('firstName', t('signUp.firstName'), 'given-name', NAME_MAX)}
        {text('lastName', t('identity.lastName'), 'family-name', NAME_MAX)}
      </div>
      <p className="-mt-1 text-sm text-slate-400">{t('signUp.namesHint')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          {t('account.level')}
          <Select
            ref={levelRef}
            value={fields.level}
            disabled={disabled}
            onChange={(event) => onChange('level', parseLevel(event.target.value))}
          >
            {LEVELS.map((value) => (
              <option key={value} value={value}>
                {t(`level.${value}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className={LABEL}>
          {t('profile.language')}
          <Select
            value={fields.language}
            disabled={disabled}
            onChange={(event) => onChange('language', parseLanguage(event.target.value))}
          >
            {LANGUAGES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <Button variant="link" size="sm" disabled={disabled} onClick={onTakeTest} className="-mt-1 -ml-2 self-start">
        {t('levelTest.openSignUp')}
      </Button>
      <label className={LABEL}>
        {t('dailyGoal.label')}
        <Select
          value={fields.dailyGoal}
          disabled={disabled}
          onChange={(event) => onChange('dailyGoal', parseDailyGoal(event.target.value))}
        >
          {DAILY_GOALS.map((goal) => (
            <option key={goal} value={goal}>
              {t(`dailyGoal.${goal}`)}
            </option>
          ))}
        </Select>
      </label>
      <RolePicker legend={t('role.question')} value={fields.role} onChange={(role) => onChange('role', role)} disabled={disabled} />
      <label className="flex cursor-pointer items-start gap-3 font-normal text-slate-300">
        <input
          type="checkbox"
          checked={fields.showOnLeaderboards}
          disabled={disabled}
          onChange={(event) => onChange('showOnLeaderboards', event.target.checked)}
          className="mt-1 size-4 accent-amber-400"
        />
        {t('signUp.leaderboards')}
      </label>
      <p className="text-sm text-slate-400">{t('signUp.photoLater')}</p>
    </>
  );
};
