import type { EnglishLevel } from '../types/learner';

/** In order, lowest first. */
export const LEVELS: readonly EnglishLevel[] = [
  'beginner',
  'elementary',
  'pre-intermediate',
  'intermediate',
  'upper-intermediate',
  'advanced',
];

/** What a visitor who hasn't chosen gets (as in Word Builder). */
export const DEFAULT_LEVEL: EnglishLevel = 'intermediate';

export const isLevel = (raw: unknown): raw is EnglishLevel => LEVELS.some((level) => level === raw);

export const parseLevel = (raw: unknown): EnglishLevel => (isLevel(raw) ? raw : DEFAULT_LEVEL);

/** The highest level that gets a Ukrainian translation first instead of an English explanation (as in Word Builder). */
const LAST_TRANSLATED_LEVEL: EnglishLevel = 'pre-intermediate';

/** At pre-intermediate and below a word's Ukrainian translation comes first, so people learn; above it, its English meaning. */
export const wantsTranslation = (level: EnglishLevel): boolean => LEVELS.indexOf(level) <= LEVELS.indexOf(LAST_TRANSLATED_LEVEL);
