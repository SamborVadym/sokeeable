import { Alert } from '../../../components/Alert';
import { Chip } from '../../../components/Chip';
import { useI18n } from '../hooks/useI18n';
import type { SecondLanguageApi } from '../hooks/useSecondLanguage';
import { SECOND_LANGUAGES } from '../utils/language';

type Props = { language: SecondLanguageApi };

/** The language of the translation cards: none picked at first; Start asks for one until it is. */
export const LanguagePicker = ({ language }: Props) => {
  const { t } = useI18n();
  return (
    <fieldset aria-describedby={language.missing ? 'memory-language-missing' : undefined} className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold text-slate-100">{t('language.label')}</legend>
      <div className="flex flex-wrap gap-2">
        {SECOND_LANGUAGES.map((lang) => (
          <Chip key={lang} data-testid={`language-${lang}`} active={language.lang === lang} onClick={() => language.pick(lang)}>
            {t(`language.${lang}`)}
          </Chip>
        ))}
      </div>
      {language.missing && <Alert id="memory-language-missing">{t('language.missing')}</Alert>}
    </fieldset>
  );
};
