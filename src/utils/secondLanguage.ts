import type { SecondLanguage } from '../types/secondLanguage';

/** The second languages a game offers, in the order its start screen shows them. */
export const SECOND_LANGUAGES: readonly SecondLanguage[] = ['uk', 'es'];

export const isSecondLanguage = (value: unknown): value is SecondLanguage => value === 'uk' || value === 'es';

/** A saved choice, or none yet (null): the start screen then asks for one. */
export const isLanguageChoice = (value: unknown): value is SecondLanguage | null => value === null || isSecondLanguage(value);

/** The language a game keeps in this tab under `key`; null when there is none. */
export const loadLanguage = (key: string, storage: Storage = sessionStorage): SecondLanguage | null => {
  try {
    const saved = storage.getItem(key);
    return isSecondLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
};

export const saveLanguage = (key: string, lang: SecondLanguage, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(key, lang);
  } catch {
    // Storage full or blocked: the choice just won't survive a reload.
  }
};
