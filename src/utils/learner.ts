import type { AuthStatus } from '../types/auth';
import type { Language } from '../types/i18n';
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

/** What a person with no level yet starts from: the one picked in the sign-up form, and an account that never chose. */
export const DEFAULT_LEVEL: EnglishLevel = 'intermediate';

/**
 * What a signed-out visitor plays at (Vadym, 2026-12-23): the lowest level where no Ukrainian translation shows next to
 * English words (`wantsTranslation`).
 */
export const SIGNED_OUT_LEVEL: EnglishLevel = 'upper-intermediate';

/** Known to be signed out: a guest of a duel link counts, still loading doesn't. */
export const isSignedOut = (status: AuthStatus): boolean => status === 'signedOut' || status === 'guest';

/** The level the games use: the person's own, or the signed-out one (a level a tab still keeps after sign-out is ignored). */
export const playLevel = (status: AuthStatus, own: EnglishLevel): EnglishLevel =>
  isSignedOut(status) ? SIGNED_OUT_LEVEL : own;

export const isLevel = (raw: unknown): raw is EnglishLevel => LEVELS.some((level) => level === raw);

export const parseLevel = (raw: unknown): EnglishLevel => (isLevel(raw) ? raw : DEFAULT_LEVEL);

/** The highest level that gets a Ukrainian translation first instead of an English explanation (as in Word Builder). */
const LAST_TRANSLATED_LEVEL: EnglishLevel = 'pre-intermediate';

/** At pre-intermediate and below a word's Ukrainian translation comes first, so people learn; above it, its English meaning. */
export const wantsTranslation = (level: EnglishLevel): boolean => LEVELS.indexOf(level) <= LEVELS.indexOf(LAST_TRANSLATED_LEVEL);

/**
 * Explanations of a rule (Grammar Quiz, English Traps, Tense Detective, My Mistakes) follow the interface language at
 * every English level (Vadym, 2026-12-31: "we follow the user's level, but don't forget the platform's language").
 * Translations next to English words still follow the level (`wantsTranslation`).
 */
export const explainsInEnglish = (language: Language): boolean => language === 'en';
