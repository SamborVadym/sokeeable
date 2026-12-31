import { useMemo } from 'react';
import { useI18n as useSokeeableI18n } from '../../../hooks/useI18n';
import type { Language, Translate } from '../types/i18n';
import { translator } from '../utils/i18n';

/**
 * `t('key', { count: 3 })` with this game's texts, in Sokeeable's interface language. `explain` (the rules, the meaning
 * question, the notes, why) and `explainLanguage` are kept apart from `t` because they go with `lang` on the page: they
 * follow the interface language at every English level (Vadym, 2026-12-31: a grammar lesson in English was left
 * untranslated in the Ukrainian interface), while the situations, sentences and examples always stay English.
 */
export const useI18n = (): { language: Language; t: Translate; explain: Translate; explainLanguage: Language } => {
  const { language } = useSokeeableI18n();
  const t = useMemo(() => translator(language), [language]);
  return { language, t, explain: t, explainLanguage: language };
};
