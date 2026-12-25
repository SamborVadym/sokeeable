import type { SecondLanguageApi } from '../hooks/useSecondLanguage';
import type { SecondLanguage } from '../types/secondLanguage';
import { SECOND_LANGUAGES } from '../utils/secondLanguage';
import { Alert } from './Alert';
import { Chip } from './Chip';

type Props = {
  language: SecondLanguageApi;
  /** The id of the message shown when Start is pressed with no language. */
  id: string;
  label: string;
  missingText: string;
  /** Each language's name, in the game's texts. */
  name: (lang: SecondLanguage) => string;
};

/** A game's second language (Ukrainian or Spanish): none picked at first; Start asks for one until it is. */
export const LanguagePicker = ({ language, id, label, missingText, name }: Props) => (
  <fieldset aria-describedby={language.missing ? id : undefined} className="flex flex-col gap-2">
    <legend className="mb-2 font-semibold text-slate-100">{label}</legend>
    <div className="flex flex-wrap gap-2">
      {SECOND_LANGUAGES.map((lang) => (
        <Chip key={lang} data-testid={`language-${lang}`} active={language.lang === lang} onClick={() => language.pick(lang)}>
          {name(lang)}
        </Chip>
      ))}
    </div>
    {language.missing && <Alert id={id}>{missingText}</Alert>}
  </fieldset>
);
