import { useMemo } from 'react';
import { useI18n as useSokeeableI18n } from '../../../hooks/useI18n';
import type { Language, Translate } from '../types/i18n';
import { translator } from '../utils/i18n';

/** `t('key', { count: 3 })` with this game's texts, in Sokeeable's interface language. */
export const useI18n = (): { language: Language; t: Translate } => {
  const { language } = useSokeeableI18n();
  return { language, t: useMemo(() => translator(language), [language]) };
};
