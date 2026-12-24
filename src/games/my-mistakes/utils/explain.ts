import type { EnglishLevel } from '../../../types/learner';
import type { Language } from '../../../types/i18n';
import { LEVELS } from '../../../utils/learner';
import type { MistakeItem, MistakeReveal } from '../types/mistakes';

/**
 * The explanation shown after a choice, by its game's own rule. Grammar Quiz: Ukrainian up to intermediate (B1), English
 * above, whatever the interface language. English Traps: the interface language (Ukrainian when there is no English one).
 */
export const explanationOf = (
  item: MistakeItem,
  reveal: Extract<MistakeReveal, { kind: 'choice' }>,
  level: EnglishLevel,
  language: Language,
): { lang: 'en' | 'uk'; text: string } => {
  const english = item.game === 'grammar-quiz' ? LEVELS.indexOf(level) > LEVELS.indexOf('intermediate') : language === 'en';
  return english && reveal.explanationEn !== null ? { lang: 'en', text: reveal.explanationEn } : { lang: 'uk', text: reveal.explanationUk };
};

/** Sentence Builder's rule: up to elementary (A2) the translation shows from the start, above it waits behind a button. */
export const translationOpenAt = (level: EnglishLevel): boolean => LEVELS.indexOf(level) <= LEVELS.indexOf('elementary');
