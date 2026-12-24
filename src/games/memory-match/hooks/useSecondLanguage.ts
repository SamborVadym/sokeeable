import { useCallback, useState } from 'react';
import { usePreference } from '../../../hooks/usePreference';
import type { SecondLanguage } from '../types/memory';
import { isLanguageChoice, loadLanguage, saveLanguage } from '../utils/language';

/**
 * The second language of the cards (Ukrainian or Spanish): none until the player picks one (Vadym: nothing chosen at
 * first), then kept in the tab and in the account's preferences (`memoryLanguage`), so the next round doesn't ask again.
 * `missing` is set when a round was asked for with no language, and cleared by a pick.
 */
export const useSecondLanguage = () => {
  const [lang, setLang] = useState<SecondLanguage | null>(() => loadLanguage());
  const [missing, setMissing] = useState(false);

  const pick = useCallback((next: SecondLanguage) => {
    setLang(next);
    setMissing(false);
    saveLanguage(next);
  }, []);
  // A saved "none yet" never replaces a language picked in the tab.
  usePreference('memoryLanguage', lang, isLanguageChoice, (saved) => {
    if (saved !== null) pick(saved);
  });

  return { lang, missing, pick, ask: useCallback(() => setMissing(true), []) };
};

export type SecondLanguageApi = ReturnType<typeof useSecondLanguage>;
