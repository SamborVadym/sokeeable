import type { EnglishLevel } from '../../../types/learner';
import type { Language } from '../../../types/i18n';
import { LEVELS, explainsTrapsInEnglish, wantsTranslation } from '../../../utils/learner';
import type { MistakeItem, MistakeReveal } from '../types/mistakes';

/**
 * The explanation shown after a choice, by its game's own rule. Grammar Quiz: Ukrainian at pre-intermediate and below,
 * English above, whatever the interface language. English Traps: English in the English interface or above
 * pre-intermediate (Ukrainian when there is no English one).
 * Phrasal Verbs has none (its whole verb shows instead): null.
 */
export const explanationOf = (
  item: MistakeItem,
  reveal: Extract<MistakeReveal, { kind: 'choice' }>,
  level: EnglishLevel,
  language: Language,
): { lang: 'en' | 'uk'; text: string } | null => {
  const english = item.game === 'grammar-quiz' ? !wantsTranslation(level) : explainsTrapsInEnglish(level, language);
  if (english && reveal.explanationEn !== null) return { lang: 'en', text: reveal.explanationEn };
  return reveal.explanationUk === null ? null : { lang: 'uk', text: reveal.explanationUk };
};

/** Sentence Builder's rule: up to elementary (A2) the translation shows from the start, above it waits behind a button. */
export const translationOpenAt = (level: EnglishLevel): boolean => LEVELS.indexOf(level) <= LEVELS.indexOf('elementary');
