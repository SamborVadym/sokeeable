import { useMemo } from 'react';
import { useI18n as useSokeeableI18n } from '../../../hooks/useI18n';
import type { Language, Translate } from '../types/i18n';
import { translator } from '../utils/i18n';

/**
 * `t('key', { count: 3 })` with this game's texts, in Sokeeable's interface language. Why a form fits follows the
 * interface language at every English level (Vadym, 2026-12-31), while the sentences and forms always stay English.
 */
export const useI18n = (): { language: Language; t: Translate } => {
  const { language } = useSokeeableI18n();
  const t = useMemo(() => translator(language), [language]);
  return { language, t };
};
