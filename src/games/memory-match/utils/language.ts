import type { SecondLanguage } from '../types/memory';

/** The second languages a board can have, in the order the start screen shows them. */
export const SECOND_LANGUAGES: readonly SecondLanguage[] = ['uk', 'es'];

export const LANGUAGE_KEY = 'memory-match:language';

export const isSecondLanguage = (value: unknown): value is SecondLanguage => value === 'uk' || value === 'es';

/** A saved choice, or none yet (null): the start screen then asks for one. */
export const isLanguageChoice = (value: unknown): value is SecondLanguage | null => value === null || isSecondLanguage(value);

export const loadLanguage = (storage: Storage = sessionStorage): SecondLanguage | null => {
  try {
    const saved = storage.getItem(LANGUAGE_KEY);
    return isSecondLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
};

export const saveLanguage = (lang: SecondLanguage, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(LANGUAGE_KEY, lang);
  } catch {
    // Storage full or blocked: the choice just won't survive a reload.
  }
};
