import { useI18n } from '../hooks/useI18n';
import type { Language } from '../types/i18n';
import { LANGUAGES } from '../utils/i18n';

type Props = {
  onChange: (language: Language) => void;
  /** The radios' group name. Two switches on one page (the header's and the phone menu's) need different ones. */
  name?: string;
};

/** A compact UA | EN switch. Native radio buttons, so the arrow keys and Tab work as in any radio group. */
export const LanguageToggle = ({ onChange, name = 'language' }: Props) => {
  const { language, t } = useI18n();
  return (
    <div
      role="radiogroup"
      aria-label={t('header.language')}
      className="flex h-11 items-center rounded-full bg-slate-800 p-1 text-sm font-bold has-focus-visible:ring-4 has-focus-visible:ring-amber-300/60"
    >
      {LANGUAGES.map(({ value, label, short }) => (
        <label
          key={value}
          className={`flex h-full min-w-10 cursor-pointer items-center justify-center rounded-full px-3 transition-colors ${
            language === value ? 'bg-amber-400 text-slate-900' : 'text-slate-300 hover:text-slate-100'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={value}
            checked={language === value}
            onChange={() => onChange(value)}
            className="sr-only"
          />
          <span aria-hidden="true">{short}</span>
          <span className="sr-only">{label}</span>
        </label>
      ))}
    </div>
  );
};
