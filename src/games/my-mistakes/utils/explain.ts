import type { EnglishLevel } from '../../../types/learner';
import type { Language } from '../../../types/i18n';
import { LEVELS, explainsInEnglish } from '../../../utils/learner';
import type { MistakeReveal } from '../types/mistakes';

/**
 * The explanation shown after a choice, in the interface language at every level, as in every game (Ukrainian when there
 * is no English one). Phrasal Verbs has none (its whole verb shows instead): null.
 */
export const explanationOf = (
  reveal: Extract<MistakeReveal, { kind: 'choice' }>,
  language: Language,
): { lang: 'en' | 'uk'; text: string } | null => {
  if (explainsInEnglish(language) && reveal.explanationEn !== null) return { lang: 'en', text: reveal.explanationEn };
  return reveal.explanationUk === null ? null : { lang: 'uk', text: reveal.explanationUk };
};

/** Sentence Builder's rule: up to elementary (A2) the translation shows from the start, above it waits behind a button. */
export const translationOpenAt = (level: EnglishLevel): boolean => LEVELS.indexOf(level) <= LEVELS.indexOf('elementary');
