import { useMemo } from 'react';
import { useI18n as useSokeeableI18n } from '../../../hooks/useI18n';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { explainsTrapsInEnglish } from '../../../utils/learner';
import type { Language, Translate } from '../types/i18n';
import { translator } from '../utils/i18n';

/**
 * `t('key', { count: 3 })` with this game's texts, in Sokeeable's interface language, and `explain` for the lesson
 * texts (rules, the meaning question, why): English, or Ukrainian for a learner at pre-intermediate or below in the
 * Ukrainian interface, like English Traps' explanations. `explainLanguage` says which.
 */
export const useI18n = (): { language: Language; t: Translate; explain: Translate; explainLanguage: Language } => {
  const { language } = useSokeeableI18n();
  const level = usePlayLevel();
  const explainLanguage: Language = explainsTrapsInEnglish(level, language) ? 'en' : 'uk';
  const t = useMemo(() => translator(language), [language]);
  const explain = useMemo(() => translator(explainLanguage), [explainLanguage]);
  return { language, t, explain, explainLanguage };
};
