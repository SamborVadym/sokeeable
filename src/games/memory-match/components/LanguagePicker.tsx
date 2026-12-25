import { LanguagePicker as SharedPicker } from '../../../components/LanguagePicker';
import { useI18n } from '../hooks/useI18n';
import type { SecondLanguageApi } from '../hooks/useSecondLanguage';

type Props = { language: SecondLanguageApi };

/** The language of the translation cards (the shared picker): none picked at first; Start asks for one until it is. */
export const LanguagePicker = ({ language }: Props) => {
  const { t } = useI18n();
  return (
    <SharedPicker
      language={language}
      id="memory-language-missing"
      label={t('language.label')}
      missingText={t('language.missing')}
      name={(lang) => t(`language.${lang}`)}
    />
  );
};
