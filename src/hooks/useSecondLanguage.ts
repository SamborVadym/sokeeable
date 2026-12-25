import { useCallback, useState } from 'react';
import type { SecondLanguage } from '../types/secondLanguage';
import { isLanguageChoice, loadLanguage, saveLanguage } from '../utils/secondLanguage';
import { usePreference } from './usePreference';

/**
 * A game's second language (Ukrainian or Spanish): none until the player picks one (Vadym: nothing chosen at first),
 * then kept in the tab (`storageKey`) and in the account's preferences (`preferenceKey`), so the next round doesn't ask
 * again. `missing` is set when a round was asked for with no language, and cleared by a pick. Shared by Memory Match and
 * Irregular Verbs, with the shared `LanguagePicker`.
 */
export const useSecondLanguage = (storageKey: string, preferenceKey: string) => {
  const [lang, setLang] = useState<SecondLanguage | null>(() => loadLanguage(storageKey));
  const [missing, setMissing] = useState(false);

  const pick = useCallback(
    (next: SecondLanguage) => {
      setLang(next);
      setMissing(false);
      saveLanguage(storageKey, next);
    },
    [storageKey],
  );
  // A saved "none yet" never replaces a language picked in the tab.
  usePreference(preferenceKey, lang, isLanguageChoice, (saved) => {
    if (saved !== null) pick(saved);
  });

  return { lang, missing, pick, ask: useCallback(() => setMissing(true), []) };
};

export type SecondLanguageApi = ReturnType<typeof useSecondLanguage>;
