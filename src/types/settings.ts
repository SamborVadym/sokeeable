import type { Language } from './i18n';
import type { EnglishLevel } from './learner';

export type Theme = 'dark' | 'light';

/** Results to play a day for the daily goal (home page). */
export type DailyGoal = 5 | 10 | 15;

/**
 * Kept in sessionStorage for everyone; when signed in, `language` and `level` also live in the profile, and `theme` and
 * `dailyGoal` in its preferences.
 */
export type Settings = {
  theme: Theme;
  language: Language;
  level: EnglishLevel;
  dailyGoal: DailyGoal;
};
